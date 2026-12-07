/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Validation / normalisation du JSON pièce utilisateur.
 */
import { defaultCategoryForKind, isUserPartKind, USER_PART_KIND_META } from "./kinds";
import { normalizeUserPartSvg } from "./normalize-svg";
import {
    USER_PART_FORMAT_VERSION,
    type UserPartDefinition,
    type UserPartPin,
} from "./types";

export type UserPartValidationIssue = {
    path: string;
    message: string;
};

export type UserPartValidationResult =
    | { ok: true; part: UserPartDefinition }
    | { ok: false; issues: UserPartValidationIssue[] };

function isFiniteNumber(n: unknown): n is number {
    return typeof n === "number" && Number.isFinite(n);
}

function parsePins(raw: unknown, issues: UserPartValidationIssue[]): UserPartPin[] {
    if (!Array.isArray(raw) || raw.length === 0) {
        issues.push({ path: "pins", message: "Au moins une broche est requise." });
        return [];
    }
    const pins: UserPartPin[] = [];
    const names = new Set<string>();
    raw.forEach((item, index) => {
        if (!item || typeof item !== "object") {
            issues.push({ path: `pins[${index}]`, message: "Broche invalide." });
            return;
        }
        const { name, x, y } = item as Record<string, unknown>;
        if (typeof name !== "string" || !name.trim()) {
            issues.push({ path: `pins[${index}].name`, message: "Nom de broche requis." });
            return;
        }
        const trimmed = name.trim();
        if (names.has(trimmed)) {
            issues.push({ path: `pins[${index}].name`, message: `Nom dupliqué « ${trimmed} ».` });
            return;
        }
        if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
            issues.push({ path: `pins[${index}]`, message: "x/y numériques requis." });
            return;
        }
        names.add(trimmed);
        pins.push({ name: trimmed, x, y });
    });
    return pins;
}

function resolvePinName(
    role: string,
    pins: UserPartPin[],
    pinRoles: Record<string, string> | undefined,
): string | undefined {
    const mapped = pinRoles?.[role];
    if (mapped) {
        return pins.some((p) => p.name === mapped) ? mapped : undefined;
    }
    return pins.some((p) => p.name === role) ? role : undefined;
}

function slugifyType(label: string): string {
    const base = label
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40);
    return `custom-${base || "part"}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Valide et normalise un objet JSON (import créateur / fichier).
 */
export function validateUserPart(input: unknown): UserPartValidationResult {
    const issues: UserPartValidationIssue[] = [];
    if (!input || typeof input !== "object") {
        return { ok: false, issues: [{ path: "", message: "Objet JSON attendu." }] };
    }
    const raw = input as Record<string, unknown>;

    const label = typeof raw.label === "string" ? raw.label.trim() : "";
    if (!label) issues.push({ path: "label", message: "Nom requis." });

    if (!isUserPartKind(raw.kind)) {
        issues.push({
            path: "kind",
            message: `Profil inconnu (attendu : ${Object.keys(USER_PART_KIND_META).join(", ")}).`,
        });
    }
    const kind = isUserPartKind(raw.kind) ? raw.kind : "cosmetic";

    const svg = typeof raw.svg === "string" ? raw.svg.trim() : "";
    if (!svg.includes("<svg")) {
        issues.push({ path: "svg", message: "SVG complet requis (balise <svg>…)." });
    }

    const pins = parsePins(raw.pins, issues);

    let pinRoles: Record<string, string> | undefined;
    if (raw.pinRoles !== undefined) {
        if (!raw.pinRoles || typeof raw.pinRoles !== "object" || Array.isArray(raw.pinRoles)) {
            issues.push({ path: "pinRoles", message: "Objet rôle→broche attendu." });
        } else {
            pinRoles = {};
            for (const [role, pinName] of Object.entries(raw.pinRoles as Record<string, unknown>)) {
                if (typeof pinName !== "string" || !pinName.trim()) {
                    issues.push({ path: `pinRoles.${role}`, message: "Nom de broche invalide." });
                    continue;
                }
                pinRoles[role] = pinName.trim();
            }
        }
    }

    const meta = USER_PART_KIND_META[kind];
    for (const role of meta.requiredRoles) {
        if (!resolvePinName(role, pins, pinRoles)) {
            issues.push({
                path: "pins",
                message: `Rôle « ${role} » manquant (broche homonyme ou pinRoles).`,
            });
        }
    }

    let attrs: Record<string, string> | undefined;
    if (raw.attrs !== undefined) {
        if (!raw.attrs || typeof raw.attrs !== "object" || Array.isArray(raw.attrs)) {
            issues.push({ path: "attrs", message: "Objet attrs attendu." });
        } else {
            attrs = {};
            for (const [key, value] of Object.entries(raw.attrs as Record<string, unknown>)) {
                attrs[key] = value == null ? "" : String(value);
            }
        }
    } else {
        attrs = {};
        for (const param of meta.params) {
            if (param.default !== undefined) attrs[param.name] = param.default;
        }
    }

    for (const param of meta.params) {
        if (!param.required) continue;
        const value = attrs?.[param.name];
        if (value === undefined || value === "") {
            issues.push({ path: `attrs.${param.name}`, message: `Paramètre « ${param.name} » requis.` });
        }
    }

    if (issues.length > 0) return { ok: false, issues };

    const type =
        typeof raw.type === "string" && raw.type.trim()
            ? raw.type.trim()
            : slugifyType(label);

    const description =
        typeof raw.description === "string" && raw.description.trim()
            ? raw.description.trim()
            : meta.description;

    const category =
        typeof raw.category === "string" && raw.category
            ? (raw.category as UserPartDefinition["category"])
            : defaultCategoryForKind(kind);

    const tags = Array.isArray(raw.tags)
        ? raw.tags.filter((t): t is string => typeof t === "string" && t.trim() !== "").map((t) => t.trim())
        : undefined;

    const part: UserPartDefinition = {
        type,
        label,
        kind,
        svg: normalizeUserPartSvg(svg).svg,
        pins,
        formatVersion: USER_PART_FORMAT_VERSION,
        description,
        category,
        ...(tags && tags.length ? { tags } : {}),
        ...(pinRoles && Object.keys(pinRoles).length ? { pinRoles } : {}),
        ...(attrs && Object.keys(attrs).length ? { attrs } : {}),
    };

    return { ok: true, part };
}

/**
 * Résout le nom de broche pour un rôle modèle (`A`, `DIN`…).
 */
export function resolveUserPartPinName(
    part: UserPartDefinition,
    role: string,
): string | undefined {
    return resolvePinName(role, part.pins, part.pinRoles);
}
