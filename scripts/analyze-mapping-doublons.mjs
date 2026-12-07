#!/usr/bin/env node
/**
 * Analyse des doublons dans docs/mapping-composants-cartes.csv (schéma runtime).
 * Usage: node scripts/analyze-mapping-doublons.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CSV = process.argv[2] || join(ROOT, "docs/mapping-composants-cartes.csv");
const OUT = join(ROOT, "docs/mapping-doublons.md");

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

function findDupes(rows, field) {
  const map = new Map();
  for (const r of rows) {
    const v = (r[field] || "").trim();
    if (!v) continue;
    if (!map.has(v)) map.set(v, []);
    map.get(v).push(r);
  }
  return [...map.entries()]
    .filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length);
}

function rowKey(r) {
  return [
    r.kind,
    r.source,
    r.id_hackcable,
    r.software_key,
    r.board_id,
    r.pack_id,
    r.keywords,
  ].join("|");
}

if (!existsSync(CSV)) {
  console.error(`Manquant: ${CSV}`);
  process.exit(1);
}

const rows = parseCsv(CSV);
const dHc = findDupes(rows, "id_hackcable");
const dKey = findDupes(rows, "software_key");
const dBoard = findDupes(
  rows.filter((r) => r.kind === "board"),
  "board_id",
);
const dLabel = findDupes(
  rows.filter((r) => r.kind === "peripheral"),
  "label_filtre",
);

const fullMap = new Map();
for (const r of rows) {
  const k = rowKey(r);
  if (!fullMap.has(k)) fullMap.set(k, []);
  fullMap.get(k).push(r.numero);
}
const fullDupes = [...fullMap.entries()].filter(([, nums]) => nums.length > 1);

const linked = rows.filter(
  (r) => r.kind === "board" || r.kind === "peripheral",
);
const boards = rows.filter((r) => r.kind === "board" && r.board_id);
const peri = rows.filter((r) => r.kind === "peripheral");

const lines = [];
lines.push("# Analyse doublons — mapping-composants-cartes.csv");
lines.push("");
lines.push(`Généré: ${new Date().toISOString()}`);
lines.push(`Source: \`${CSV}\``);
lines.push("");
lines.push(`- Lignes: **${rows.length}**`);
lines.push(`- Cartes liées (\`board\` + board_id): **${boards.length}**`);
lines.push(`- Périphériques liés: **${peri.length}**`);
lines.push(`- Entrées runtime (board|peripheral): **${linked.length}**`);
lines.push(`- Doublons de ligne logique: **${fullDupes.length}**`);
lines.push(`- id_hackcable dupliqués: **${dHc.length}**`);
lines.push(`- software_key dupliqués: **${dKey.length}**`);
lines.push(`- board_id dupliqués (cartes): **${dBoard.length}**`);
lines.push(`- label_filtre dupliqués (périphériques): **${dLabel.length}**`);
lines.push("");

lines.push("## Verdict");
lines.push("");
if (fullDupes.length === 0 && dHc.length === 0) {
  lines.push(
    "Pas de doublon d’identité stricte (`id_hackcable`, ligne logique).",
  );
} else {
  lines.push("Des doublons d’identité ont été détectés (détail ci-dessous).");
}
if (dBoard.length) {
  lines.push("");
  lines.push(
    "Plusieurs lignes `board` partagent un `board_id` (aliases fusionnés ou fuzzy Fritzing).",
  );
}
if (dLabel.length) {
  lines.push("");
  lines.push(
    "Plusieurs périphériques partagent le même `label_filtre` (ex. LCD 1602/2004) — normal pour le filtre.",
  );
}
lines.push("");

function section(title, dupes, field, max = 25) {
  lines.push(`## ${title}`);
  lines.push("");
  if (!dupes.length) {
    lines.push("_Aucun_");
    lines.push("");
    return;
  }
  lines.push(`| ${field} | × | numeros | détail |`);
  lines.push("| --- | ---: | --- | --- |");
  for (const [val, list] of dupes.slice(0, max)) {
    const detail = list
      .slice(0, 3)
      .map((r) => {
        const bits = [];
        if (r.kind) bits.push(r.kind);
        if (r.source) bits.push(r.source);
        if (r.board_id) bits.push(`board:${r.board_id}`);
        if (r.pack_id) bits.push(`pack:${r.pack_id}`);
        if (r.software_key) bits.push(`key:${r.software_key}`);
        return bits.join(" ");
      })
      .join(" · ");
    lines.push(
      `| \`${val.replace(/\|/g, "\\|")}\` | ${list.length} | ${list
        .map((r) => r.numero)
        .join(", ")} | ${detail} |`,
    );
  }
  if (dupes.length > max) {
    lines.push("");
    lines.push(`_… ${dupes.length - max} groupes supplémentaires_`);
  }
  lines.push("");
}

section("id_hackcable", dHc, "id_hackcable");
section("software_key", dKey, "software_key");
section("board_id (cartes)", dBoard, "board_id");
section("label_filtre (périphériques)", dLabel, "label_filtre");

lines.push("## Périphériques liés (aperçu)");
lines.push("");
lines.push("| id | key | label | pack | keywords |");
lines.push("| ---: | --- | --- | --- | --- |");
for (const r of peri.slice(0, 40)) {
  lines.push(
    `| ${r.id_hackcable} | \`${r.software_key}\` | ${r.label_filtre} | \`${r.pack_id}\` | \`${r.keywords}\` |`,
  );
}
if (peri.length > 40) {
  lines.push("");
  lines.push(`_… ${peri.length - 40} autres_`);
}
lines.push("");

writeFileSync(OUT, lines.join("\n") + "\n", "utf8");
console.log(`Rapport → ${OUT}`);
