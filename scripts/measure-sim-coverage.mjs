#!/usr/bin/env node
/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Mesure la couverture simulation du catalogue (Wokwi intégré + Fritzing core).
 *
 * Usage :
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/measure-sim-coverage.mjs
 *   node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/measure-sim-coverage.mjs --refresh   (relit les FZP sur GitHub)
 *
 * Sorties : docs/sim-coverage.csv (une ligne par pièce) et docs/sim-coverage.md (synthèse).
 * Les FZP Fritzing (https://github.com/fritzing/fritzing-parts, CC-BY-SA 3.0) sont lus en
 * lecture seule ; seules leurs métadonnées sont mises en cache sous docs/.cache/.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyFritzing, classifyWokwi, spiceKind } from "./sim-coverage/classify.mjs";
import { resolveFritzingSim } from "../src/emulator/bridge/fritzing-sim.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** « simulé » = même résolveur que l’application ; sinon classement par règles. */
function classifyFritzingRuntime(part) {
    const pins = part.connectors.map((name, index) => ({ id: `connector${index}`, name }));
    const profile = resolveFritzingSim({ name: part.title, family: part.family, pins });
    if (profile) return { tier: "simulé", behavior: profile.kind, model: true, core: "" };
    return classifyFritzing(part);
}
const DOCS = join(ROOT, "docs");
const CACHE = join(DOCS, ".cache", "fritzing-sim-meta.json");
const REPO = "fritzing/fritzing-parts";
const BRANCH = "develop";
const RAW = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`;
const CONCURRENCY = 12;
const refresh = process.argv.includes("--refresh");

const TIERS = ["simulé", "modèle-existant", "mcu-supporté", "netlist", "à-modéliser", "mcu-non-supporté", "décoratif", "inconnu"];

function csvCell(value) {
    const s = String(value ?? "");
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function decodeXml(s) {
    return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&").trim();
}

/** Extrait les métadonnées utiles au classement d’un FZP. */
function parseFzp(xml) {
    const moduleId = xml.match(/<module[^>]*\bmoduleId="([^"]+)"/i)?.[1]?.trim();
    if (!moduleId) return null;
    const properties = {};
    for (const m of xml.matchAll(/<property[^>]*name="([^"]+)"[^>]*>([^<]*)<\/property>/gi)) {
        properties[m[1].toLowerCase()] = decodeXml(m[2]);
    }
    const spiceBlock = xml.match(/<spice>([\s\S]*?)<\/spice>/i)?.[1] ?? "";
    return {
        moduleId,
        title: decodeXml(xml.match(/<title>([^<]*)<\/title>/i)?.[1] ?? moduleId),
        family: properties.family ?? "",
        properties,
        tags: [...xml.matchAll(/<tag>([^<]*)<\/tag>/gi)].map((m) => decodeXml(m[1])),
        connectors: [...xml.matchAll(/<connector\b[^>]*\bname="([^"]*)"/gi)].map((m) => decodeXml(m[1])),
        spice: decodeXml(spiceBlock.match(/<line>([\s\S]*?)<\/line>/i)?.[1] ?? ""),
        spiceModel: /<model>/i.test(spiceBlock),
    };
}

async function mapLimit(items, limit, worker) {
    const out = Array.from({ length: items.length });
    let next = 0;
    const run = async () => {
        while (next < items.length) {
            const i = next++;
            out[i] = await worker(items[i], i);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
    return out;
}

async function loadFritzing() {
    if (!refresh && existsSync(CACHE)) {
        const cached = JSON.parse(readFileSync(CACHE, "utf8"));
        console.log(`Fritzing : cache ${cached.parts.length} pièces (${cached.fetchedAt})`);
        return cached.parts;
    }
    const res = await fetch(`https://api.github.com/repos/${REPO}/git/trees/${BRANCH}:core?recursive=1`, {
        headers: { Accept: "application/vnd.github+json", "User-Agent": "HackCable-measure-sim" },
    });
    if (!res.ok) throw new Error(`Index Fritzing HTTP ${res.status}`);
    const index = ((await res.json()).tree ?? []).filter((e) => e.type === "blob" && e.path.endsWith(".fzp"));
    console.log(`Fritzing : ${index.length} FZP à lire…`);
    const parts = (await mapLimit(index, CONCURRENCY, async (entry, i) => {
        if ((i + 1) % 200 === 0) console.log(`  … ${i + 1}/${index.length}`);
        try {
            const r = await fetch(`${RAW}/core/${entry.path}`, { headers: { "User-Agent": "HackCable-measure-sim" } });
            if (!r.ok) return null;
            const meta = parseFzp(await r.text());
            return meta ? { path: `core/${entry.path}`, ...meta } : null;
        } catch {
            return null;
        }
    })).filter(Boolean);
    mkdirSync(dirname(CACHE), { recursive: true });
    writeFileSync(CACHE, JSON.stringify({ fetchedAt: new Date().toISOString(), branch: BRANCH, parts }, null, 1), "utf8");
    return parts;
}

function loadWokwi() {
    const src = readFileSync(join(ROOT, "src/components/sources/wokwi-catalog.ts"), "utf8");
    return [...src.matchAll(/\[(\d+),\s*"(\w+)",\s*\w+,\s*ComponentType\.(\w+),\s*"([^"]+)"\]/g)]
        .map((m) => ({ id: Number(m[1]), key: m[2], type: m[3], category: m[4] }));
}

function loadAdapterKeys() {
    const src = readFileSync(join(ROOT, "src/emulator/bridge/adapters.ts"), "utf8");
    const block = src.match(/const WOKWI_ADAPTERS[^{]*\{([\s\S]*?)\n\};/)?.[1] ?? "";
    return new Set([...block.matchAll(/^\s{4}(\w+):/gm)].map((m) => m[1]));
}

function loadEbMapped() {
    const map = JSON.parse(readFileSync(join(ROOT, "src/eb-component-map.json"), "utf8"));
    return {
        wokwi: new Set(Object.keys(map.byWokwiKey ?? {})),
        fritzing: new Set(Object.keys(map.byFritzingModuleId ?? {})),
    };
}

function countBy(rows, key) {
    const out = new Map();
    for (const row of rows) {
        const k = typeof key === "function" ? key(row) : row[key];
        if (!k) continue;
        out.set(k, (out.get(k) ?? 0) + 1);
    }
    return [...out.entries()].sort((a, b) => b[1] - a[1]);
}

const pct = (n, total) => (total ? `${((100 * n) / total).toFixed(1)} %` : "0 %");

function tierTable(rows) {
    const lines = ["| Niveau | Total | Wokwi | Fritzing | Part |", "| --- | ---: | ---: | ---: | ---: |"];
    for (const tier of TIERS) {
        const all = rows.filter((r) => r.tier === tier);
        if (!all.length) continue;
        const w = all.filter((r) => r.source === "wokwi").length;
        lines.push(`| ${tier} | ${all.length} | ${w} | ${all.length - w} | ${pct(all.length, rows.length)} |`);
    }
    return lines;
}

function behaviorTable(rows, filter, limit) {
    const lines = ["| Comportement | Pièces | Modèle existant |", "| --- | ---: | :---: |"];
    const picked = rows.filter(filter);
    for (const [behavior, n] of countBy(picked, "behavior").slice(0, limit)) {
        const model = picked.find((r) => r.behavior === behavior)?.model;
        lines.push(`| \`${behavior}\` | ${n} | ${model ? "oui" : "non"} |`);
    }
    return lines;
}

function writeReport(rows, fritzing) {
    const header = ["source", "id", "titre", "famille", "niveau", "comportement", "modele", "coeur", "spice", "eblockly"];
    const csv = [header.join(";"), ...rows.map((r) =>
        [r.source, r.id, r.title, r.family, r.tier, r.behavior, r.model ? "oui" : "non", r.core, r.spice, r.eb ? "oui" : "non"]
            .map(csvCell).join(";"))].join("\n");
    writeFileSync(join(DOCS, "sim-coverage.csv"), `${csv}\n`, "utf8");

    const n = (tier) => rows.filter((r) => r.tier === tier).length;
    const simulated = n("simulé");
    const withModels = simulated + n("modèle-existant") + n("mcu-supporté");
    const withNetlist = withModels + n("netlist");
    const spiceRows = fritzing.filter((p) => p.spice);
    const eb = rows.filter((r) => r.eb);

    const md = [
        "# Couverture simulation du catalogue",
        "",
        `Généré par \`node scripts/measure-sim-coverage.mjs\` le ${new Date().toISOString().slice(0, 10)}. Détail par pièce : [sim-coverage.csv](sim-coverage.csv).`,
        "Classement par règles (titre, famille, propriétés, ligne SPICE) : à affiner via surcharges, pas parole d’évangile.",
        "",
        "## Potentiel",
        "",
        `- Simulé aujourd’hui : **${simulated}** / ${rows.length} (${pct(simulated, rows.length)})`,
        `- Avec les modèles déjà écrits (mapping + retour visuel Fritzing) : **${withModels}** (${pct(withModels, rows.length)})`,
        `- En ajoutant les pièces « netlist » (fils, connecteurs, passifs linéaires) : **${withNetlist}** (${pct(withNetlist, rows.length)})`,
        "",
        "## Répartition par niveau",
        "",
        ...tierTable(rows),
        "",
        "## Modèle existant, à brancher (Fritzing)",
        "",
        ...behaviorTable(rows, (r) => r.source === "fritzing" && r.tier === "modèle-existant", 30),
        "",
        "## À modéliser (par nombre de pièces couvertes)",
        "",
        ...behaviorTable(rows, (r) => r.tier === "à-modéliser", 30),
        "",
        "## Cartes MCU par cœur",
        "",
        "| Cœur | Cartes | Supporté |",
        "| --- | ---: | :---: |",
        ...countBy(rows.filter((r) => r.core), "core").map(([core, count]) =>
            `| \`${core}\` | ${count} | ${rows.find((r) => r.core === core)?.model ? "oui" : "non"} |`),
        "",
        "## Lignes SPICE Fritzing",
        "",
        `- FZP avec \`<spice>\` : **${spiceRows.length}** / ${fritzing.length} (dont ${fritzing.filter((p) => p.spiceModel).length} avec \`<model>\`)`,
        "",
        "| Nature | Pièces |",
        "| --- | ---: |",
        ...countBy(spiceRows, (p) => spiceKind(p.spice)).map(([kind, count]) => `| ${kind} | ${count} |`),
        "",
        "## Pièces ayant des blocs eBlockly",
        "",
        `${eb.length} pièces mappées vers des blocs. Priorité pédagogique : celles-ci d’abord.`,
        "",
        ...tierTable(eb),
        "",
        "## Familles Fritzing encore inconnues (à classer)",
        "",
        "| Famille | Pièces |",
        "| --- | ---: |",
        ...countBy(rows.filter((r) => r.tier === "inconnu"), "family").slice(0, 25).map(([f, c]) => `| ${f} | ${c} |`),
        "",
    ].join("\n");
    writeFileSync(join(DOCS, "sim-coverage.md"), md, "utf8");
    return { simulated, withModels, withNetlist, total: rows.length };
}

async function main() {
    const adapterKeys = loadAdapterKeys();
    const ebMapped = loadEbMapped();
    const wokwiRows = loadWokwi().map((p) => ({
        source: "wokwi", id: p.key, title: p.key, family: p.category, spice: "",
        eb: ebMapped.wokwi.has(p.key), ...classifyWokwi(p, adapterKeys),
    }));
    const fritzing = await loadFritzing();
    const fritzingRows = fritzing.map((p) => ({
        source: "fritzing", id: p.moduleId, title: p.title, family: p.family, spice: p.spice,
        eb: ebMapped.fritzing.has(p.moduleId), ...classifyFritzingRuntime(p),
    }));
    const rows = [...wokwiRows, ...fritzingRows];
    const s = writeReport(rows, fritzing);
    console.log(`Adaptateurs Wokwi : ${adapterKeys.size}`);
    console.log(`Simulé ${s.simulated} · avec modèles ${s.withModels} · avec netlist ${s.withNetlist} · total ${s.total}`);
    console.log("→ docs/sim-coverage.md, docs/sim-coverage.csv");
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
