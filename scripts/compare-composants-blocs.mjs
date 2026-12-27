#!/usr/bin/env node
/**
 * Compare HackCable catalog CSV with µcBlockly BOARD_PROFILES (+ cards).
 * HackCable / Fritzing / Wokwi are upstream sources — concordance changes go on the Blockly side.
 *
 * Usage (after export):
 *   node scripts/compare-composants-blocs.mjs
 *   node scripts/export-composants.mjs && node scripts/compare-composants-blocs.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DOCS = join(ROOT, "docs");
const CSV_PATH = join(DOCS, "hackcable-composants.csv");
const REPORT_PATH = join(DOCS, "hackcable-vs-blocs.md");
const UCBLOCKLY_CANDIDATES = [
  join(ROOT, "..", "µcBlockly"),
  join(ROOT, "..", "ucBlockly"),
  "f:\\Logiciels\\Arduino_graphique\\µcBlockly",
];

/**
 * @param {string} s
 */
function normalize(s) {
  return String(s ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * @param {string} path
 */
function parseCsv(path) {
  const text = readFileSync(path, "utf8");
  const lines = text.split(/\r?\n/).filter(Boolean);
  const header = lines[0].split(";");
  return lines.slice(1).map((line) => {
    const cols = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
        continue;
      }
      if (c === ";" && !inQ) {
        cols.push(cur);
        cur = "";
        continue;
      }
      cur += c;
    }
    cols.push(cur);
    const row = {};
    header.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });
    return row;
  });
}

function resolveUcBlocklyRoot() {
  for (const p of UCBLOCKLY_CANDIDATES) {
    if (existsSync(join(p, "src/board_profiles"))) {
      return p;
    }
  }
  throw new Error("µcBlockly introuvable (board_profiles)");
}

/**
 * @param {string} ucRoot
 */
function loadBoardProfiles(ucRoot) {
  const dir = join(ucRoot, "src/board_profiles");
  const files = readdirSync(dir).filter(
    (f) => f.startsWith("profiles_") && f.endsWith(".ts"),
  );
  /** @type {{ id: string, description: string, file: string }[]} */
  const boards = [];
  for (const file of files) {
    const text = readFileSync(join(dir, file), "utf8");
    const re =
      /["']([a-z0-9][a-z0-9_-]*)["']\s*:\s*\{[\s\S]*?["']description["']\s*:\s*["']([^"']+)["']/giu;
    let m;
    while ((m = re.exec(text)) !== null) {
      const id = m[1];
      if (id === "description" || id === "none") {
        continue;
      }
      boards.push({ id, description: m[2], file });
    }
  }
  boards.sort((a, b) => a.id.localeCompare(b.id));
  return boards;
}

/**
 * @param {ReturnType<typeof parseCsv>} rows
 */
function hackCableMcus(rows) {
  return rows.filter((r) => {
    if (r.source === "wokwi") {
      return r.type === "CARD" || r.category === "Microcontroller";
    }
    const cat = normalize(r.category);
    const nom = normalize(r.nom);
    const key = normalize(r.softwareKey || r.moduleId);
    const blob = `${cat} ${nom} ${key}`;
    return (
      cat.includes("microcontroller") ||
      cat.includes("arduino") ||
      cat.includes("raspberry") ||
      cat.includes("esp") ||
      cat.includes("pico") ||
      cat.includes("computer") ||
      cat.includes("platform") ||
      /\b(arduino|leonardo|micro|nano|uno|mega|due|yun|lilypad|teensy|nucleo|pico|esp32|esp8266|xiao|m5stack|nodemcu|franzininho|attiny)\b/.test(
        blob,
      )
    );
  });
}

/**
 * Score name similarity 0..1
 * @param {string} a
 * @param {string} b
 */
function scoreNames(a, b) {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) {
    return 0;
  }
  if (na === nb) {
    return 1;
  }
  if (na.includes(nb) || nb.includes(na)) {
    return 0.85;
  }
  const ta = new Set(na.split(" "));
  const tb = new Set(nb.split(" "));
  let inter = 0;
  for (const t of ta) {
    if (tb.has(t)) {
      inter++;
    }
  }
  const union = new Set([...ta, ...tb]).size;
  return union ? inter / union : 0;
}

/**
 * @param {{ id: string, description: string }} board
 * @param {ReturnType<typeof hackCableMcus>} mcus
 */
function bestHackMatch(board, mcus) {
  let best = null;
  let bestScore = 0;
  const boardNorm = normalize(board.description);
  for (const m of mcus) {
    const hackNorm = normalize(m.nom);
    /* Reject accessory false-positives (shield / motor / sensor named like a board). */
    if (
      /\b(shield|motor|sensor|vibe|module)\b/.test(hackNorm) &&
      !/\b(uno|nano|mega|leonardo|micro|due|yun|pico|esp|teensy|nucleo|xiao)\b/.test(
        hackNorm,
      )
    ) {
      continue;
    }
    const s1 = scoreNames(board.description, m.nom);
    const s2 = scoreNames(board.id.replace(/_/g, " "), m.nom);
    const s3 = scoreNames(board.id.replace(/_/g, " "), m.softwareKey);
    const s4 = scoreNames(board.id, m.moduleId);
    let s = Math.max(s1, s2, s3, s4);
    if (
      boardNorm.includes("leonardo") &&
      hackNorm.includes("leonardo")
    ) {
      s = Math.max(s, 0.95);
    }
    if (boardNorm.includes("micro") && /\barduino micro\b/.test(hackNorm)) {
      s = Math.max(s, 0.95);
    }
    if (s > bestScore) {
      bestScore = s;
      best = m;
    }
  }
  return { match: best, score: bestScore };
}

function main() {
  if (!existsSync(CSV_PATH)) {
    console.error(`Manquant: ${CSV_PATH}\nLance d'abord: node scripts/export-composants.mjs`);
    process.exit(1);
  }
  const rows = parseCsv(CSV_PATH);
  const mcus = hackCableMcus(rows);
  const ucRoot = resolveUcBlocklyRoot();
  const boards = loadBoardProfiles(ucRoot);

  /** Manual / known aliases: Blockly boardId → HackCable softwareKey or nom fragment */
  const KNOWN = {
    arduino_uno: { wokwiKey: "arduinoUno", wokwiId: 0 },
    arduino_mega: { wokwiKey: "arduinoMega", wokwiId: 26 },
    arduino_nano: { wokwiKey: "arduinoNano", wokwiId: 27 },
    esp32: { wokwiKey: "esp32Devkit", wokwiId: 28 },
    "esp32-devkit-c": { wokwiKey: "esp32Devkit", wokwiId: 28 },
    franzininho_DIY: { wokwiKey: "franzininho", wokwiId: 29 },
    franzininho_wifi: {
      note: "Franzininho WiFi (ESP32-S2) — HackCable n’a que Franzininho ATtiny85 (id 29) ; mapper vers esp32 DevKit ou accepter l’écart",
    },
    "pi-pico": {
      note: "Nano RP2040 Connect (HackCable id 30) ≠ Pico pur — alias host possible vers id 30 ou pièce Fritzing Pico",
    },
    pico: {
      note: "Pas de Pico Wokwi dédié ; utiliser Fritzing ou alias vers Nano RP2040 Connect",
    },
    lilypad: {
      note: "Chercher pièce Fritzing « LilyPad Arduino » (éviter faux positifs type vibe motor)",
    },
  };

  const matched = [];
  const weak = [];
  const missingInHackCable = [];

  for (const board of boards) {
    const known = KNOWN[board.id];
    if (known?.wokwiId != null) {
      const row = rows.find(
        (r) => r.source === "wokwi" && Number(r.id) === known.wokwiId,
      );
      matched.push({
        boardId: board.id,
        boardName: board.description,
        hackId: row?.id ?? known.wokwiId,
        hackName: row?.nom ?? known.wokwiKey,
        score: 1,
        via: "alias",
      });
      continue;
    }
    if (known?.note) {
      missingInHackCable.push({
        boardId: board.id,
        boardName: board.description,
        reason: known.note,
      });
      continue;
    }
    const { match, score } = bestHackMatch(board, mcus);
    if (score >= 0.7 && match) {
      matched.push({
        boardId: board.id,
        boardName: board.description,
        hackId: match.id,
        hackName: match.nom,
        score,
        via: "fuzzy",
      });
    } else if (score >= 0.4 && match) {
      weak.push({
        boardId: board.id,
        boardName: board.description,
        hackId: match.id,
        hackName: match.nom,
        score,
      });
    } else {
      missingInHackCable.push({
        boardId: board.id,
        boardName: board.description,
        reason: "Aucun composant MCU HackCable proche (source externe non modifiable)",
      });
    }
  }

  const matchedHackIds = new Set(
    matched.map((m) => String(m.hackId)).concat(weak.map((w) => String(w.hackId))),
  );
  const hackOrphans = mcus.filter((m) => !matchedHackIds.has(String(m.id)));

  /** Wokwi peripherals → typical Blockly / extension keywords */
  const PERIPH_HINTS = [
    { hackKey: "servo", blocks: ["servo", "servomotor"], action: "OK si keywords `servo`" },
    { hackKey: "dht22", blocks: ["dht", "dht22", "temperature"], action: "OK si keywords dht / température" },
    { hackKey: "lcd1602", blocks: ["lcd", "lcd1602"], action: "Vérifier blocs LCD Grove/seeed" },
    { hackKey: "hcsr04", blocks: ["ultrasonic", "hcsr04"], action: "Vérifier ultrason" },
    { hackKey: "neoPixel", blocks: ["neopixel", "ws2812"], action: "Vérifier LED RGB adresseable" },
    { hackKey: "pca9685", blocks: ["pca9685", "pwm"], action: "Pas de bloc dédié → keyword ou extension" },
    { hackKey: "mpu6050", blocks: ["mpu6050", "gyroscope"], action: "Vérifier IMU / seeed" },
  ];

  const periphLines = [];
  for (const hint of PERIPH_HINTS) {
    const row = rows.find(
      (r) => r.source === "wokwi" && r.softwareKey === hint.hackKey,
    );
    if (!row) {
      continue;
    }
    periphLines.push(
      `| ${row.id} | ${row.nom} | ${hint.blocks.join(", ")} | ${hint.action} |`,
    );
  }

  const lines = [
    "# Concordance HackCable ↔ blocs / cartes (µcBlockly)",
    "",
    "> HackCable est alimenté par **Wokwi elements** + **fritzing/fritzing-parts** (sources externes non modifiables).",
    "> Les écarts se corrigent côté **µcBlockly / BlocklyDuino / electroBlockly** (ids cartes, aliases SysML `µc`/`uc`, keywords).",
    "",
    `Généré: ${new Date().toISOString()}`,
    "",
    `- Cartes Blockly (BOARD_PROFILES) : **${boards.length}**`,
    `- MCU / cartes dans export HackCable : **${mcus.length}**`,
    `- Correspondances nettes : **${matched.length}**`,
    `- Correspondances faibles : **${weak.length}**`,
    `- Cartes Blockly sans équivalent HackCable : **${missingInHackCable.length}**`,
    `- MCU HackCable sans carte Blockly : **${hackOrphans.length}**`,
    "",
    "## Actions recommandées (côté blocs uniquement)",
    "",
    "1. **Aliases SysML / import** : pour chaque carte Blockly utilisée dans Draw.io, documenter la valeur `µc=` attendue = `boardId` Blockly (ex. `µc=arduino_uno`), pas l’id numérique HackCable.",
    "2. **Cartes présentes dans HackCable mais absentes ou mal nommées dans Blockly** : ajouter un `BOARD_PROFILES` ou un alias de résolution (`resolveBoardMenuId`) — ne pas modifier HackCable.",
    "3. **Cartes Blockly sans pièce HackCable** : pas de rendu câblage possible ; soit accepter l’écart, soit mapper vers la pièce Wokwi/Fritzing la plus proche via une table d’alias côté host.",
    "4. **Composants périphériques** : la concordance se fait par **keywords / blocs d’extension**, pas par id HackCable.",
    "",
    "## Correspondances cartes (alias / fuzzy ≥ 0.7)",
    "",
    "| boardId Blockly | Nom Blockly | Id HackCable | Nom HackCable | Score | Via |",
    "| --- | --- | ---: | --- | ---: | --- |",
    ...matched.map(
      (m) =>
        `| \`${m.boardId}\` | ${m.boardName} | ${m.hackId} | ${m.hackName} | ${m.score.toFixed(2)} | ${m.via} |`,
    ),
    "",
    "## Correspondances faibles (à valider)",
    "",
    "| boardId Blockly | Nom Blockly | Id HackCable | Nom HackCable | Score |",
    "| --- | --- | ---: | --- | ---: |",
    ...(weak.length
      ? weak.map(
          (m) =>
            `| \`${m.boardId}\` | ${m.boardName} | ${m.hackId} | ${m.hackName} | ${m.score.toFixed(2)} |`,
        )
      : ["| — | — | — | — | — |"]),
    "",
    "## Cartes Blockly sans équivalent fiable dans HackCable",
    "",
    "| boardId | Nom | Raison / action |",
    "| --- | --- | --- |",
    ...missingInHackCable.map(
      (m) => `| \`${m.boardId}\` | ${m.boardName} | ${m.reason} |`,
    ),
    "",
    "## MCU HackCable sans boardId Blockly dédié",
    "",
    "| Id | Nom | Source | Clé | Action côté blocs |",
    "| ---: | --- | --- | --- | --- |",
    ...hackOrphans.map((m) => {
      const action =
        m.source === "wokwi"
          ? "Ajouter boardId ou alias de résolution si la carte doit être sélectionnable"
          : "Pièce Fritzing — mapper via alias nom→boardId seulement si besoin pédagogique";
      return `| ${m.id} | ${m.nom} | ${m.source} | \`${m.softwareKey || m.moduleId}\` | ${action} |`;
    }),
    "",
    "## Périphériques Wokwi ↔ blocs / keywords (indicatif)",
    "",
    "| Id | Nom HackCable | Tokens blocs suggérés | Action |",
    "| ---: | --- | --- | --- |",
    ...periphLines,
    "",
  ];

  mkdirSync(DOCS, { recursive: true });
  writeFileSync(REPORT_PATH, lines.join("\n"), "utf8");
  console.log(`Rapport → ${REPORT_PATH}`);
  console.log(
    `match=${matched.length} weak=${weak.length} missing=${missingInHackCable.length} hackOrphans=${hackOrphans.length}`,
  );
}

main();
