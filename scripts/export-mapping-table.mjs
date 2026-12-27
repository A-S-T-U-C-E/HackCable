#!/usr/bin/env node
/**
 * Table de lien HackCable (Wokwi + Fritzing) → eBlockly.
 *
 * But runtime :
 * - poser un MCU → sélectionner `board_id` dans eBlockly
 * - poser des périphériques → proposer un filtre mots-clés / packs de blocs
 *
 * Sorties :
 * - docs/mapping-composants-cartes.csv  (humain + import)
 * - src/eb-component-map.json          (lookup HackCable / bridge)
 *
 * Prérequis : node scripts/export-composants.mjs
 * Usage : node scripts/export-mapping-table.mjs
 */
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  readdirSync,
  unlinkSync,
  renameSync,
  copyFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DOCS = join(ROOT, "docs");
const CATALOG_CSV = join(DOCS, "hackcable-composants.csv");
const OUT_CSV = join(DOCS, "mapping-composants-cartes.csv");
const OUT_JSON = join(ROOT, "src", "eb-component-map.json");

const UCBLOCKLY_CANDIDATES = [
  join(ROOT, "..", "µcBlockly"),
  join(ROOT, "..", "ucBlockly"),
  "f:\\Logiciels\\Arduino_graphique\\µcBlockly",
];

/** boardId Blockly → Wokwi softwareKey / id */
const BOARD_TO_WOKWI = {
  arduino_uno: { key: "arduinoUno", id: 0 },
  arduino_mega: { key: "arduinoMega", id: 26 },
  arduino_megaADK: { key: "arduinoMega", id: 26 },
  arduino_nano: { key: "arduinoNano", id: 27 },
  esp32: { key: "esp32Devkit", id: 28 },
  "esp32-devkit-c": { key: "esp32Devkit", id: 28 },
  franzininho_DIY: { key: "franzininho", id: 29 },
  "pi-pico": { key: "nanoRp2040", id: 30 },
};

/**
 * Wokwi softwareKey → lien eBlockly (packs / blocs cœur).
 * `keywords` = graines du composant ; seuls les blocs du pack dont les
 * keywords croisent une graine « forte » (pas juste grove/pack) sont retenus.
 */
const WOKWI_TO_EBLOCKLY = {
  servo: {
    pack: "servo",
    catKey: "CAT_SERVO",
    label: "servomoteur",
    keywords: ["servo", "motor", "actuator"],
  },
  pca9685: {
    pack: "servo",
    catKey: "CAT_SERVO",
    label: "servomoteur (PCA9685)",
    keywords: ["servo", "motor", "actuator", "pwm"],
  },
  dht22: {
    pack: "dht",
    catKey: "CAT_DHT",
    keywords: ["dht", "temperature", "humidity", "sensor"],
  },
  ks2eRelay: {
    pack: "relay",
    catKey: "CAT_RELAY",
    keywords: ["relay", "actuator"],
  },
  lcd1602: {
    pack: "seeed",
    catKey: "CAT_GROVE_LCD",
    label: "écran LCD",
    keywords: ["grove", "lcd_rgb", "lcd"],
  },
  lcd2004: {
    pack: "seeed",
    catKey: "CAT_GROVE_LCD",
    label: "écran LCD",
    keywords: ["grove", "lcd_rgb", "lcd"],
  },
  ledBar: {
    pack: "seeed",
    label: "bargraphe LED Grove",
    keywords: ["grove", "led_bar", "led"],
  },
  led: {
    label: "LED",
    keywords: ["led", "digital"],
    blockTypes: [
      "board_base_inout_buildin_led",
      "board_base_inout_digital_write",
    ],
  },
  rgbLed: {
    label: "LED RGB",
    keywords: ["led", "rgb", "digital"],
    blockTypes: ["board_base_inout_digital_write"],
  },
  neoPixel: {
    label: "NeoPixel",
    keywords: ["led", "neopixel"],
    blockTypes: ["board_base_inout_digital_write"],
  },
  buzzer: {
    label: "buzzer",
    keywords: ["buzzer", "tone", "sound"],
    blockTypes: ["board_base_inout_tone", "board_base_inout_notone"],
  },
  pushbutton: {
    label: "bouton poussoir",
    keywords: ["sensor", "digital", "button"],
    blockTypes: ["board_base_inout_digital_read"],
  },
  pushbutton6mm: {
    label: "bouton poussoir",
    keywords: ["sensor", "digital", "button"],
    blockTypes: ["board_base_inout_digital_read"],
  },
  potentiometer: {
    label: "potentiomètre",
    keywords: ["sensor", "analog"],
    blockTypes: ["board_base_inout_analog_read"],
  },
  slidePotentiometer: {
    label: "potentiomètre",
    keywords: ["sensor", "analog"],
    blockTypes: ["board_base_inout_analog_read"],
  },
  slideSwitch: {
    label: "interrupteur",
    keywords: ["sensor", "digital"],
    blockTypes: ["board_base_inout_digital_read"],
  },
  ntcTemperature: {
    pack: "ds18b20",
    catKey: "CAT_DS18B20",
    label: "capteur de température",
    keywords: ["temperature", "sensor"],
  },
  ds1307: {
    pack: "ntpclient",
    catKey: "CAT_NTPCLIENT",
    label: "horloge / temps",
    keywords: ["time", "clock", "ntp"],
  },
  hcsr04: {
    label: "HC-SR04",
    keywords: ["ultrasonic", "sensor", "distance"],
  },
  mpu6050: {
    pack: "x-nucleo-iks01a3",
    catKey: "CAT_IKS01A3",
    label: "accéléromètre / gyroscope",
    keywords: ["imu", "accelerometer", "gyroscope", "sensor"],
  },
};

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
 * @param {string} text
 */
function csvEscape(text) {
  const s = String(text ?? "");
  if (/[;"\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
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
  /** @type {{ id: string, description: string }[]} */
  const boards = [];
  const seen = new Set();
  for (const file of files) {
    const text = readFileSync(join(dir, file), "utf8");
    const re =
      /["']([a-z0-9][a-z0-9_-]*)["']\s*:\s*\{[\s\S]*?["']description["']\s*:\s*["']([^"']+)["']/giu;
    let m;
    while ((m = re.exec(text)) !== null) {
      const id = m[1];
      if (id === "none" || seen.has(id)) {
        continue;
      }
      seen.add(id);
      boards.push({ id, description: m[2] });
    }
  }
  boards.sort((a, b) => a.id.localeCompare(b.id));
  return boards;
}

/**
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
 * @returns {Record<string, string>}
 */
function loadWokwiEnNames() {
  const path = join(ROOT, "src/ui/i18n/en_us.json");
  const json = JSON.parse(readFileSync(path, "utf8"));
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, val] of Object.entries(json.wokwiComponents || {})) {
    out[key] = val?.name || key;
  }
  return out;
}

/**
 * @returns {Record<string, string>}
 */
function loadWokwiFrNames() {
  const path = join(ROOT, "src/ui/i18n/fr_fr.json");
  const json = JSON.parse(readFileSync(path, "utf8"));
  /** @type {Record<string, string>} */
  const out = {};
  for (const [key, val] of Object.entries(json.wokwiComponents || {})) {
    out[key] = val?.name || key;
  }
  return out;
}

/**
 * Weak tokens that alone must not match every block of a multi-device pack.
 * @param {string} [packId]
 */
function weakKeywordTokens(packId) {
  return new Set(
    ["grove", "sensor", "actuator", "iot", packId].filter(Boolean).map((s) =>
      String(s).toLowerCase(),
    ),
  );
}

/**
 * @param {string} ucRoot
 * @param {string} packId
 * @returns {{ blocks: Array<{ type: string, keywords: string[] }>, catLabel: string }}
 */
function loadPackBlocks(ucRoot, packId) {
  /** @type {Array<{ type: string, keywords: string[] }>} */
  const blocks = [];
  let catLabel = "";
  const frPath = join(ucRoot, "extensions", packId, "i18n", "fr.json");
  if (existsSync(frPath)) {
    try {
      const fr = JSON.parse(readFileSync(frPath, "utf8"));
      const catKey = Object.keys(fr).find((k) => k.startsWith("CAT_"));
      if (catKey && typeof fr[catKey] === "string") {
        catLabel = fr[catKey].trim();
      }
    } catch {
      /* ignore */
    }
  }
  const blocksPath = join(ucRoot, "extensions", packId, "blocks.json");
  if (existsSync(blocksPath)) {
    try {
      const data = JSON.parse(readFileSync(blocksPath, "utf8"));
      for (const b of data.blocks || []) {
        if (!b?.type) {
          continue;
        }
        blocks.push({
          type: String(b.type),
          keywords: (b.keywords || []).map((k) => String(k).toLowerCase()),
        });
      }
    } catch {
      /* ignore */
    }
  }
  return { blocks, catLabel };
}

/**
 * Keep only pack blocks that belong to this component (keyword ∩ strong seeds).
 * @param {Array<{ type: string, keywords: string[] }>} packBlocks
 * @param {string[]} seedKeywords - Component seeds from WOKWI_TO_EBLOCKLY
 * @param {string[]} [explicitTypes] - If set, only these block types
 * @param {string} [packId]
 */
function selectBlocksForComponent(
  packBlocks,
  seedKeywords,
  explicitTypes,
  packId,
) {
  if (explicitTypes?.length) {
    const want = new Set(explicitTypes);
    return packBlocks.filter((b) => want.has(b.type));
  }
  const seeds = seedKeywords.map((k) => k.toLowerCase());
  if (!seeds.length) {
    return [];
  }
  const weak = weakKeywordTokens(packId);
  const strong = seeds.filter((s) => !weak.has(s));
  const matchSeeds = strong.length > 0 ? strong : seeds;
  return packBlocks.filter((b) =>
    matchSeeds.some((s) => b.keywords.includes(s)),
  );
}

/**
 * @param {string} ucRoot
 * @param {string} wokwiKey
 */
function resolvePeripheralLink(ucRoot, wokwiKey) {
  const map = WOKWI_TO_EBLOCKLY[wokwiKey];
  if (!map) {
    return null;
  }
  const seedKeywords = [...(map.keywords || [])];
  const pack = map.pack
    ? loadPackBlocks(ucRoot, map.pack)
    : { blocks: [], catLabel: "" };
  const matched = selectBlocksForComponent(
    pack.blocks,
    seedKeywords,
    map.blockTypes,
    map.pack,
  );
  /** Component-scoped: seeds + keywords of matched blocks only (not whole pack). */
  const keywords = [
    ...new Set([
      ...seedKeywords.map((k) => k.toLowerCase()),
      ...matched.flatMap((b) => b.keywords),
    ]),
  ];
  const blockTypes = [
    ...new Set([...(map.blockTypes || []), ...matched.map((b) => b.type)]),
  ];
  let label = map.label || "";
  if (!label && map.pack && map.catKey) {
    const frPath = join(ucRoot, "extensions", map.pack, "i18n", "fr.json");
    if (existsSync(frPath)) {
      try {
        const fr = JSON.parse(readFileSync(frPath, "utf8"));
        if (typeof fr[map.catKey] === "string") {
          label = fr[map.catKey].trim();
        }
      } catch {
        /* ignore */
      }
    }
  }
  if (!label) {
    label = pack.catLabel || map.pack || wokwiKey;
  }
  return {
    kind: "peripheral",
    boardIds: [],
    packId: map.pack || "",
    keywords,
    blockTypes,
    label,
  };
}

/**
 * @typedef {{
 *   kind: "board" | "peripheral" | "other",
 *   source: string,
 *   id_hackcable: string,
 *   software_key: string,
 *   nom: string,
 *   board_id: string,
 *   pack_id: string,
 *   keywords: string,
 *   block_types: string,
 *   label_filtre: string,
 * }} MappingRow
 */

/**
 * @returns {MappingRow}
 */
function emptyRow() {
  return {
    kind: "other",
    source: "",
    id_hackcable: "",
    software_key: "",
    nom: "",
    board_id: "",
    pack_id: "",
    keywords: "",
    block_types: "",
    label_filtre: "",
  };
}

/**
 * @param {MappingRow} row
 * @param {{ kind: string, boardIds: string[], packId: string, keywords: string[], blockTypes: string[], label: string }} link
 */
function applyLink(row, link) {
  row.kind = /** @type {MappingRow["kind"]} */ (link.kind);
  row.board_id = (link.boardIds || []).join("|");
  row.pack_id = link.packId || "";
  row.keywords = (link.keywords || []).join("|");
  row.block_types = (link.blockTypes || []).join("|");
  row.label_filtre = link.label || "";
}

/**
 * @param {ReturnType<typeof parseCsv>} catalog
 * @param {{ id: string, description: string }[]} boards
 * @param {Record<string, string>} enNames
 * @param {Record<string, string>} frNames
 * @param {string} ucRoot
 */
function buildMapping(catalog, boards, enNames, frNames, ucRoot) {
  const wokwi = catalog.filter((r) => r.source === "wokwi");
  const fritzing = catalog.filter((r) => r.source === "fritzing");
  const wokwiById = new Map(wokwi.map((r) => [String(r.id), r]));
  const usedWokwi = new Set();
  const usedFritzing = new Set();

  /** @type {MappingRow[]} */
  const rows = [];

  /**
   * @param {typeof fritzing} pool
   * @param {{ id: string, description: string }} board
   */
  function bestFritzing(board, pool) {
    let best = null;
    let bestScore = 0;
    const boardNorm = normalize(board.description);
    for (const f of pool) {
      if (usedFritzing.has(String(f.id))) {
        continue;
      }
      const hackNorm = normalize(f.nom);
      if (
        /\b(shield|pcb|motor|sensor|vibe|mic|microphone)\b/.test(hackNorm) &&
        !/\bshield\b/.test(boardNorm)
      ) {
        continue;
      }
      if (
        /\bmega\b/.test(boardNorm) &&
        !/\badk\b/.test(boardNorm) &&
        /\badk\b/.test(hackNorm)
      ) {
        continue;
      }
      const s = Math.max(
        scoreNames(board.description, f.nom),
        scoreNames(board.id.replace(/_/g, " "), f.moduleId || f.softwareKey),
      );
      if (s > bestScore) {
        bestScore = s;
        best = f;
      }
    }
    return { match: best, score: bestScore };
  }

  /**
   * Merge boards that share the same Wokwi id (Mega / ESP32 aliases).
   * @param {MappingRow[]} boardRows
   */
  function mergeSharedWokwiBoards(boardRows) {
    /** @type {Map<string, MappingRow[]>} */
    const byWokwi = new Map();
    /** @type {MappingRow[]} */
    const singles = [];
    for (const r of boardRows) {
      if (!r.software_key || r.kind !== "board") {
        singles.push(r);
        continue;
      }
      const key = `${r.source}:${r.id_hackcable}`;
      const list = byWokwi.get(key) || [];
      list.push(r);
      byWokwi.set(key, list);
    }
    /** @type {MappingRow[]} */
    const out = [];
    for (const group of byWokwi.values()) {
      if (group.length === 1) {
        out.push(group[0]);
        continue;
      }
      const merged = emptyRow();
      merged.kind = "board";
      merged.source = group[0].source;
      merged.id_hackcable = group[0].id_hackcable;
      merged.software_key = group[0].software_key;
      merged.nom = group[0].nom;
      merged.board_id = [
        ...new Set(group.flatMap((g) => g.board_id.split("|").filter(Boolean))),
      ].join("|");
      merged.label_filtre = [
        ...new Set(
          group.map((g) => g.label_filtre).filter(Boolean),
        ),
      ].join("|");
      out.push(merged);
    }
    return [...out, ...singles];
  }

  /** @type {MappingRow[]} */
  const boardRows = [];
  for (const board of boards) {
    const row = emptyRow();
    row.kind = "board";
    row.board_id = board.id;
    row.label_filtre = board.description;
    row.nom = board.description;

    const alias = BOARD_TO_WOKWI[board.id];
    let wokwiRow = null;
    if (alias) {
      wokwiRow = wokwiById.get(String(alias.id));
    }
    if (!wokwiRow) {
      let best = null;
      let bestScore = 0;
      for (const w of wokwi) {
        if (w.type !== "CARD" && w.category !== "Microcontroller") {
          continue;
        }
        if (usedWokwi.has(String(w.id))) {
          continue;
        }
        const s = Math.max(
          scoreNames(board.description, w.nom),
          scoreNames(board.description, enNames[w.softwareKey] || ""),
          scoreNames(board.id.replace(/_/g, " "), w.softwareKey),
        );
        if (s > bestScore) {
          bestScore = s;
          best = w;
        }
      }
      if (best && bestScore >= 0.85) {
        wokwiRow = best;
      }
    }

    if (wokwiRow) {
      usedWokwi.add(String(wokwiRow.id));
      const key = wokwiRow.softwareKey;
      const en = enNames[key] || wokwiRow.nom;
      const fr = frNames[key] || wokwiRow.nom;
      row.source = "wokwi";
      row.id_hackcable = String(wokwiRow.id);
      row.software_key = key;
      row.nom = fr && normalize(fr) !== normalize(en) ? `${en} / ${fr}` : en;
    }

    const { match: fz, score: fzScore } = bestFritzing(board, fritzing);
    if (fz && fzScore >= 0.7) {
      usedFritzing.add(String(fz.id));
      if (!row.source) {
        row.source = "fritzing";
        row.id_hackcable = String(fz.id);
        row.software_key = fz.moduleId || fz.softwareKey || "";
        row.nom = fz.nom;
      }
      /* Keep Fritzing id in software_key note via secondary? Prefer wokwi as primary. */
    }

    boardRows.push(row);
  }

  rows.push(...mergeSharedWokwiBoards(boardRows));

  /* Wokwi restants (périphériques + MCU non liés) */
  for (const w of wokwi) {
    if (usedWokwi.has(String(w.id))) {
      continue;
    }
    const row = emptyRow();
    const key = w.softwareKey;
    const en = enNames[key] || w.nom;
    const fr = frNames[key] || w.nom;
    row.source = "wokwi";
    row.id_hackcable = String(w.id);
    row.software_key = key;
    row.nom = fr && normalize(fr) !== normalize(en) ? `${en} / ${fr}` : en;

    const isMcu =
      w.type === "CARD" || w.category === "Microcontroller";
    const link = resolvePeripheralLink(ucRoot, key);
    if (link) {
      applyLink(row, link);
    } else if (isMcu) {
      row.kind = "board";
      row.label_filtre = fr || en;
    } else {
      row.kind = "other";
    }
    rows.push(row);
  }

  /* Fritzing restants */
  for (const f of fritzing) {
    if (usedFritzing.has(String(f.id))) {
      continue;
    }
    const row = emptyRow();
    row.source = "fritzing";
    row.id_hackcable = String(f.id);
    row.software_key = f.moduleId || f.softwareKey || "";
    row.nom = f.nom;
    row.kind = "other";
    rows.push(row);
  }

  return rows;
}

/**
 * @param {MappingRow[]} rows
 */
function buildRuntimeJson(rows) {
  /** @type {Record<string, object>} */
  const byWokwiId = {};
  /** @type {Record<string, object>} */
  const byWokwiKey = {};
  /** @type {Record<string, object>} */
  const byFritzingId = {};
  /** @type {Record<string, object>} */
  const byFritzingModuleId = {};

  for (const r of rows) {
    if (r.kind === "other" && !r.board_id && !r.keywords) {
      continue;
    }
    const entry = {
      kind: r.kind,
      boardIds: r.board_id ? r.board_id.split("|").filter(Boolean) : [],
      packId: r.pack_id || "",
      keywords: r.keywords ? r.keywords.split("|").filter(Boolean) : [],
      blockTypes: r.block_types
        ? r.block_types.split("|").filter(Boolean)
        : [],
      label: r.label_filtre || r.nom || "",
      softwareKey: r.software_key || "",
      source: r.source,
      id: r.id_hackcable,
    };
    if (r.source === "wokwi" && r.id_hackcable) {
      byWokwiId[r.id_hackcable] = entry;
      if (r.software_key) {
        byWokwiKey[r.software_key] = entry;
      }
    }
    if (r.source === "fritzing" && r.id_hackcable) {
      byFritzingId[r.id_hackcable] = entry;
      if (r.software_key) {
        byFritzingModuleId[r.software_key] = entry;
      }
    }
  }

  return {
    version: 1,
    purpose:
      "Lookup HackCable → eBlockly (board_id + keywords filtre blocs)",
    generatedAt: new Date().toISOString(),
    byWokwiId,
    byWokwiKey,
    byFritzingId,
    byFritzingModuleId,
  };
}

/**
 * @param {string} path
 * @param {string} payload
 */
function writeMaybeLocked(path, payload) {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, payload, "utf8");
  try {
    copyFileSync(tmp, path);
    unlinkSync(tmp);
    return path;
  } catch (err) {
    const code =
      err && typeof err === "object" && "code" in err ? err.code : "";
    if (code === "EBUSY" || code === "EPERM") {
      const alt = path.replace(/\.csv$/i, ".merged.csv");
      try {
        renameSync(tmp, alt);
      } catch {
        copyFileSync(tmp, alt);
        try {
          unlinkSync(tmp);
        } catch {
          /* ignore */
        }
      }
      console.warn(
        `CSV verrouillé.\nÉcrit : ${alt}\nFerme le CSV puis : Move-Item -Force "${alt}" "${path}"`,
      );
      return alt;
    }
    throw err;
  }
}

function main() {
  if (!existsSync(CATALOG_CSV)) {
    console.error(`Manquant: ${CATALOG_CSV}\nLance: node scripts/export-composants.mjs`);
    process.exit(1);
  }

  const catalog = parseCsv(CATALOG_CSV);
  const ucRoot = resolveUcBlocklyRoot();
  const boards = loadBoardProfiles(ucRoot);
  const enNames = loadWokwiEnNames();
  const frNames = loadWokwiFrNames();
  const mapped = buildMapping(catalog, boards, enNames, frNames, ucRoot);

  const header = [
    "numero",
    "kind",
    "source",
    "id_hackcable",
    "software_key",
    "nom",
    "board_id",
    "pack_id",
    "keywords",
    "block_types",
    "label_filtre",
  ];

  const lines = [header.join(";")];
  mapped.forEach((r, i) => {
    lines.push(
      [
        String(i + 1),
        csvEscape(r.kind),
        csvEscape(r.source),
        csvEscape(r.id_hackcable),
        csvEscape(r.software_key),
        csvEscape(r.nom),
        csvEscape(r.board_id),
        csvEscape(r.pack_id),
        csvEscape(r.keywords),
        csvEscape(r.block_types),
        csvEscape(r.label_filtre),
      ].join(";"),
    );
  });

  mkdirSync(DOCS, { recursive: true });
  const csvPath = writeMaybeLocked(OUT_CSV, lines.join("\n") + "\n");

  const runtime = buildRuntimeJson(mapped);
  writeFileSync(OUT_JSON, JSON.stringify(runtime, null, 2) + "\n", "utf8");

  const boardsN = mapped.filter((r) => r.kind === "board" && r.board_id).length;
  const periN = mapped.filter((r) => r.kind === "peripheral").length;
  console.log(`CSV  → ${csvPath}`);
  console.log(`JSON → ${OUT_JSON}`);
  console.log(
    `lignes=${mapped.length} boards_liés=${boardsN} périphériques_liés=${periN} runtime_entries=${Object.keys(runtime.byWokwiId).length + Object.keys(runtime.byFritzingId).length}`,
  );
}

main();
