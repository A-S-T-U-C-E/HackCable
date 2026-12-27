/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Vérifie la parité des locales i18n avec `fr_fr.json` (référence).
 *
 * Contrôles par locale :
 * - clés manquantes / en trop
 * - valeurs vides
 * - variables d’interpolation `{{x}}` différentes de la référence
 *
 * Usage :
 *   npm run check:translations
 *   node scripts/check-i18n.mjs --verbose   (affiche aussi le texte de référence)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, "../src/ui/i18n");
const referenceLocale = "fr_fr";
const verbose = process.argv.includes("--verbose");

/**
 * Aplatit un bundle i18next en `{ "a.b.c": "texte" }`.
 * @param {unknown} node
 * @param {string} prefix
 * @param {Map<string, unknown>} out
 */
function flatten(node, prefix = "", out = new Map()) {
    if (node !== null && typeof node === "object" && !Array.isArray(node)) {
        for (const [key, value] of Object.entries(node)) {
            flatten(value, prefix ? `${prefix}.${key}` : key, out);
        }
    } else {
        out.set(prefix, node);
    }
    return out;
}

/** @param {unknown} value */
function placeholders(value) {
    if (typeof value !== "string") return "";
    return [...value.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)]
        .map((m) => m[1])
        .sort()
        .join(",");
}

/** @param {string} locale */
function loadLocale(locale) {
    const file = path.join(localesDir, `${locale}.json`);
    return flatten(JSON.parse(fs.readFileSync(file, "utf8")));
}

const locales = fs
    .readdirSync(localesDir)
    .filter((f) => /^[a-z]{2}_[a-z]{2}\.json$/.test(f))
    .map((f) => f.replace(/\.json$/, ""));

const reference = loadLocale(referenceLocale);
let problemCount = 0;

for (const locale of locales) {
    const bundle = loadLocale(locale);
    const problems = [];

    for (const [key, refValue] of reference) {
        if (!bundle.has(key)) {
            problems.push(`  manquante : ${key}${verbose ? `  ← « ${refValue} »` : ""}`);
            continue;
        }
        const value = bundle.get(key);
        if (typeof value === "string" && value.trim() === "" && String(refValue).trim() !== "") {
            problems.push(`  vide      : ${key}`);
        }
        if (placeholders(value) !== placeholders(refValue)) {
            problems.push(
                `  variables : ${key} (attendu {${placeholders(refValue)}}, trouvé {${placeholders(value)}})`,
            );
        }
    }
    if (locale !== referenceLocale) {
        for (const key of bundle.keys()) {
            if (!reference.has(key)) problems.push(`  en trop   : ${key}`);
        }
    }

    if (problems.length > 0) {
        console.error(`✗ ${locale}.json — ${problems.length} problème(s)`);
        for (const line of problems) console.error(line);
        problemCount += problems.length;
    } else {
        console.log(`✓ ${locale}.json — ${bundle.size} clés`);
    }
}

/**
 * Clés littérales citées dans le code (`"web.simRun"`…) absentes de la référence.
 * Les clés dynamiques (template literals) ne sont pas vérifiables ici.
 */
function findUnknownCodeKeys() {
    const roots = [...new Set([...reference.keys()].map((k) => k.split(".")[0]))];
    const literal = new RegExp(`["'\`]((?:${roots.join("|")})\\.[\\w.]*\\w)["'\`]`, "g");
    const knownPrefixes = new Set();
    for (const key of reference.keys()) {
        const parts = key.split(".");
        for (let i = 1; i < parts.length; i++) knownPrefixes.add(parts.slice(0, i).join("."));
    }
    const unknown = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (entry.name !== "node_modules") walk(full);
            } else if (/\.tsx?$/.test(entry.name)) {
                const source = fs.readFileSync(full, "utf8");
                for (const match of source.matchAll(literal)) {
                    const key = match[1];
                    if (reference.has(key) || knownPrefixes.has(key)) continue;
                    const line = source.slice(0, match.index).split("\n").length;
                    unknown.push(`  inconnue  : ${key}  (${path.relative(process.cwd(), full)}:${line})`);
                }
            }
        }
    };
    for (const dir of ["src", "web"]) walk(path.resolve(__dirname, "..", dir));
    return unknown;
}

const unknownKeys = findUnknownCodeKeys();
if (unknownKeys.length > 0) {
    console.error(`✗ code — ${unknownKeys.length} clé(s) utilisée(s) absente(s) de ${referenceLocale}.json`);
    for (const line of unknownKeys) console.error(line);
    problemCount += unknownKeys.length;
} else {
    console.log("✓ code — toutes les clés littérales existent");
}

if (problemCount > 0) {
    console.error(`\n${problemCount} problème(s) i18n (référence : ${referenceLocale}.json).`);
    process.exit(1);
}
