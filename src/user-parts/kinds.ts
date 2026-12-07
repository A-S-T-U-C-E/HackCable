/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Métadonnées des 7 profils MVP du créateur de pièces.
 */
import type { FritzingCategory } from "../panels/fritzing-categories";
import type { UserPartKind } from "./types";

/** Champ de formulaire associé à un profil. */
export type UserPartParamField = {
    /** Clé dans `attrs`. */
    name: string;
    /** Libellé UI (clé i18n plus tard : `userParts.params.${name}`). */
    label: string;
    kind: "text" | "number" | "boolean" | "select" | "color";
    required?: boolean;
    default?: string;
    min?: number;
    max?: number;
    step?: number;
    /** Options pour `select` (`value` stocké dans attrs). */
    options?: Array<{ value: string; label: string }>;
    /** Rôle de broche attendu (doc / validation souple). */
    pinRole?: string;
};

export type UserPartKindMeta = {
    kind: UserPartKind;
    /** Titre UI. */
    label: string;
    /** Aide courte. */
    description: string;
    /** Catégorie catalogue par défaut. */
    category: FritzingCategory;
    /**
     * Rôles de broches du modèle (doivent exister via `pins[].name` ou `pinRoles`).
     * Vide = aucune contrainte (cosmétique).
     */
    requiredRoles: string[];
    /** Champs attrs du créateur. */
    params: UserPartParamField[];
};

/** Les 7 profils phase 0–2. */
export const USER_PART_KIND_META: Record<UserPartKind, UserPartKindMeta> = {
    cosmetic: {
        kind: "cosmetic",
        label: "Cosmétique",
        description: "Dessin et câblage uniquement — pas de comportement en simulation.",
        category: "Basic",
        requiredRoles: [],
        params: [],
    },
    led: {
        kind: "led",
        label: "LED",
        description: "Indicateur piloté par une GPIO (anode / cathode).",
        category: "Output",
        requiredRoles: ["A", "C"],
        params: [
            {
                name: "color",
                label: "Couleur",
                kind: "color",
                default: "#ff0000",
            },
            {
                name: "activeLow",
                label: "Actif bas (cathode vers GPIO)",
                kind: "boolean",
                default: "false",
            },
        ],
    },
    pushbutton: {
        kind: "pushbutton",
        label: "Bouton / switch",
        description: "Entrée digitale (momentanée ou bascule).",
        category: "Input",
        requiredRoles: ["1", "2"],
        params: [
            {
                name: "mode",
                label: "Mode",
                kind: "select",
                default: "momentary",
                options: [
                    { value: "momentary", label: "Momentané" },
                    { value: "toggle", label: "Bascule" },
                ],
            },
            {
                name: "pullUp",
                label: "Pull-up (actif bas)",
                kind: "boolean",
                default: "true",
            },
        ],
    },
    "analog-source": {
        kind: "analog-source",
        label: "Pot / capteur analogique",
        description: "Tension 0–5 V injectée sur un canal ADC (curseur en simu).",
        category: "Input",
        requiredRoles: ["SIG", "VCC", "GND"],
        params: [
            {
                name: "minV",
                label: "Tension min (V)",
                kind: "number",
                default: "0",
                min: 0,
                max: 5,
                step: 0.1,
            },
            {
                name: "maxV",
                label: "Tension max (V)",
                kind: "number",
                default: "5",
                min: 0,
                max: 5,
                step: 0.1,
            },
            {
                name: "unit",
                label: "Unité affichée",
                kind: "text",
                default: "%",
            },
        ],
    },
    neopixel: {
        kind: "neopixel",
        label: "NeoPixel / WS2812",
        description: "Chaîne adressable sur une broche DIN.",
        category: "Output",
        requiredRoles: ["DIN", "VCC", "GND"],
        params: [
            {
                name: "count",
                label: "Nombre de LEDs",
                kind: "number",
                default: "8",
                min: 1,
                max: 256,
                step: 1,
                required: true,
            },
            {
                name: "layout",
                label: "Forme",
                kind: "select",
                default: "strip",
                options: [
                    { value: "strip", label: "Bande" },
                    { value: "ring", label: "Anneau" },
                    { value: "matrix", label: "Matrice" },
                ],
            },
            {
                name: "rows",
                label: "Lignes (matrice)",
                kind: "number",
                default: "8",
                min: 1,
                max: 32,
            },
            {
                name: "cols",
                label: "Colonnes (matrice)",
                kind: "number",
                default: "8",
                min: 1,
                max: 32,
            },
        ],
    },
    "i2c-lcd": {
        kind: "i2c-lcd",
        label: "LCD I²C",
        description: "Afficheur HD44780 via backpack PCF8574.",
        category: "Output",
        requiredRoles: ["SDA", "SCL", "VCC", "GND"],
        params: [
            {
                name: "address",
                label: "Adresse I²C (hex)",
                kind: "text",
                default: "0x27",
                required: true,
            },
            {
                name: "cols",
                label: "Colonnes",
                kind: "number",
                default: "16",
                min: 8,
                max: 40,
            },
            {
                name: "rows",
                label: "Lignes",
                kind: "number",
                default: "2",
                min: 1,
                max: 4,
            },
        ],
    },
    resistor: {
        kind: "resistor",
        label: "Résistance",
        description: "Passif ohmique (physique rail / LED série).",
        category: "Basic",
        requiredRoles: ["1", "2"],
        params: [
            {
                name: "ohms",
                label: "Valeur (Ω)",
                kind: "number",
                default: "220",
                min: 0.1,
                max: 10_000_000,
                step: 1,
                required: true,
            },
        ],
    },
};

export function isUserPartKind(value: unknown): value is UserPartKind {
    return typeof value === "string" && value in USER_PART_KIND_META;
}

export function listUserPartKinds(): UserPartKindMeta[] {
    return Object.values(USER_PART_KIND_META);
}

export function defaultCategoryForKind(_kind: UserPartKind): FritzingCategory {
    return "User";
}
