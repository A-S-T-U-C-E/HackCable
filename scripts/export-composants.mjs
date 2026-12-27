#!/usr/bin/env node
/**
 * Export HackCable catalog to CSV: built-in Wokwi + Fritzing core (GitHub).
 *
 * Usage:
 *   node scripts/export-composants.mjs
 *   node scripts/export-composants.mjs --wokwi-only
 *   node scripts/export-composants.mjs --refresh-fritzing
 *
 * Fritzing metadata is cached under docs/.cache/ (source repo is read-only upstream).
 * Note: Fritzing numeric ids in this export are sequential from 10000 in GitHub
 * tree order; browser localStorage may differ after incremental sync — prefer
 * `moduleId` / `softwareKey` for stable identity.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DOCS = join(ROOT, "docs");
const CACHE_DIR = join(DOCS, ".cache");
const FRITZING_CACHE = join(CACHE_DIR, "fritzing-parts-meta.json");
const CSV_PATH = join(DOCS, "hackcable-composants.csv");
const MD_PATH = join(DOCS, "hackcable-composants.md");

const FRITZING_REPO = "fritzing/fritzing-parts";
const FRITZING_BRANCH = "develop";
const FRITZING_RAW_BASE = `https://raw.githubusercontent.com/${FRITZING_REPO}/${FRITZING_BRANCH}`;
const FRITZING_ID_OFFSET = 10000;
const CONCURRENCY = 12;

const args = new Set(process.argv.slice(2));
const wokwiOnly = args.has("--wokwi-only");
const refreshFritzing = args.has("--refresh-fritzing");

/**
 * @param {string} text
 * @returns {string}
 */
function csvEscape(text) {
  const s = String(text ?? "");
  if (/[;"\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * @template T
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<unknown>} worker
 */
async function mapWithConcurrency(items, limit, worker) {
  const results = Array.from({ length: items.length });
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run()),
  );
  return results;
}

function loadWokwiRows() {
  const compSrc = readFileSync(join(ROOT, "src/panels/component.ts"), "utf8");
  const fr = JSON.parse(
    readFileSync(join(ROOT, "src/ui/i18n/fr_fr.json"), "utf8"),
  );
  const wokwi = fr.wokwiComponents || {};
  const re =
    /wokwiEntry\(\s*(\d+)\s*,\s*(\w+)\s*,\s*"(wokwiComponents\.(\w+)\.name)"\s*,\s*"[^"]+"\s*,\s*ComponentType\.(\w+)\s*,\s*"([^"]+)"/g;
  const rows = [];
  let m;
  while ((m = re.exec(compSrc)) !== null) {
    const id = Number(m[1]);
    const clasz = m[2];
    const key = m[4];
    const type = m[5];
    const category = m[6];
    rows.push({
      id,
      nom: wokwi[key]?.name || key,
      source: "wokwi",
      category,
      type,
      softwareKey: key,
      className: clasz,
      moduleId: "",
    });
  }
  rows.sort((a, b) => a.id - b.id);
  return rows;
}

/**
 * @param {string} xml
 * @returns {{ moduleId: string, title: string, family: string } | null}
 */
function parseFzpMeta(xml) {
  const moduleId = xml.match(/<module[^>]*\bmoduleId="([^"]+)"/i)?.[1]?.trim();
  if (!moduleId) {
    return null;
  }
  const title =
    xml.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() ||
    moduleId;
  const family =
    xml.match(/<property[^>]*name="family"[^>]*>([^<]*)<\/property>/i)?.[1]?.trim() ||
    "";
  return { moduleId, title, family };
}

/**
 * @returns {Promise<{ path: string, sha: string }[]>}
 */
async function fetchCoreFzpIndex() {
  const response = await fetch(
    `https://api.github.com/repos/${FRITZING_REPO}/git/trees/${FRITZING_BRANCH}:core?recursive=1`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "HackCable-export-composants",
      },
    },
  );
  if (!response.ok) {
    throw new Error(`Index Fritzing HTTP ${response.status}`);
  }
  const json = await response.json();
  return (json.tree ?? []).filter(
    (entry) => entry.type === "blob" && String(entry.path).endsWith(".fzp"),
  );
}

/**
 * @param {{ path: string, sha: string }[]} index
 */
async function fetchFritzingRows(index) {
  console.log(`Fritzing: ${index.length} FZP à lire…`);
  const metas = await mapWithConcurrency(index, CONCURRENCY, async (entry, i) => {
    if ((i + 1) % 50 === 0 || i === 0) {
      console.log(`  … ${i + 1}/${index.length}`);
    }
    try {
      const res = await fetch(`${FRITZING_RAW_BASE}/core/${entry.path}`, {
        headers: { "User-Agent": "HackCable-export-composants" },
      });
      if (!res.ok) {
        return null;
      }
      const xml = await res.text();
      const meta = parseFzpMeta(xml);
      if (!meta) {
        return null;
      }
      return {
        path: entry.path,
        sha: entry.sha,
        ...meta,
      };
    } catch {
      return null;
    }
  });

  const rows = [];
  let nextId = FRITZING_ID_OFFSET;
  for (let i = 0; i < index.length; i++) {
    const meta = metas[i];
    const id = nextId++;
    if (!meta) {
      continue;
    }
    rows.push({
      id,
      nom: meta.title,
      source: "fritzing",
      category: meta.family || "Fritzing",
      type: "",
      softwareKey: meta.moduleId,
      className: "",
      moduleId: meta.moduleId,
      fzpPath: `core/${meta.path}`,
    });
  }
  return rows;
}

async function loadFritzingRows() {
  if (!refreshFritzing && existsSync(FRITZING_CACHE)) {
    const cached = JSON.parse(readFileSync(FRITZING_CACHE, "utf8"));
    console.log(
      `Fritzing: cache ${cached.rows?.length ?? 0} pièces (${cached.fetchedAt ?? "?"})`,
    );
    return cached.rows ?? [];
  }
  const index = await fetchCoreFzpIndex();
  const rows = await fetchFritzingRows(index);
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(
    FRITZING_CACHE,
    JSON.stringify(
      {
        fetchedAt: new Date().toISOString(),
        branch: FRITZING_BRANCH,
        count: rows.length,
        rows,
      },
      null,
      2,
    ),
    "utf8",
  );
  return rows;
}

function writeOutputs(rows) {
  mkdirSync(DOCS, { recursive: true });
  const header = [
    "id",
    "nom",
    "source",
    "category",
    "type",
    "softwareKey",
    "className",
    "moduleId",
  ];
  const csv =
    header.join(";") +
    "\n" +
    rows
      .map((r) =>
        [
          r.id,
          csvEscape(r.nom),
          r.source,
          csvEscape(r.category),
          r.type || "",
          csvEscape(r.softwareKey),
          csvEscape(r.className),
          csvEscape(r.moduleId),
        ].join(";"),
      )
      .join("\n") +
    "\n";
  writeFileSync(CSV_PATH, csv, "utf8");

  const wokwi = rows.filter((r) => r.source === "wokwi");
  const fritzing = rows.filter((r) => r.source === "fritzing");
  const md = [
    "# Catalogue HackCable (export)",
    "",
    `- Wokwi intégré : **${wokwi.length}**`,
    `- Fritzing core (upstream read-only) : **${fritzing.length}**`,
    `- Total : **${rows.length}**`,
    "",
    "Fichier machine : `hackcable-composants.csv`",
    "",
    "## Wokwi (extrait)",
    "",
    "| Id | Nom (FR) | Catégorie | Clé |",
    "| ---: | --- | --- | --- |",
    ...wokwi.map(
      (r) =>
        `| ${r.id} | ${r.nom} | ${r.category} | \`${r.softwareKey}\` |`,
    ),
    "",
  ].join("\n");
  writeFileSync(MD_PATH, md, "utf8");
}

async function main() {
  const wokwiRows = loadWokwiRows();
  console.log(`Wokwi: ${wokwiRows.length}`);
  const fritzingRows = wokwiOnly ? [] : await loadFritzingRows();
  const rows = [...wokwiRows, ...fritzingRows].sort((a, b) => a.id - b.id);
  writeOutputs(rows);
  console.log(`CSV → ${CSV_PATH}`);
  console.log(`MD  → ${MD_PATH}`);
  console.log(`Total: ${rows.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
