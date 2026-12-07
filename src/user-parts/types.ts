/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Modèle JSON des pièces utilisateur (créateur type Kablix / Electra).
 *
 * Sous-ensemble volontairement aligné sur le JSON d’import Kablix
 * (`label`, `kind`, `svg`, `pins`, `pinRoles`, `attrs`) pour une interop future.
 */
import type { FritzingCategory } from "../panels/fritzing-categories";

/** Version du format d’échange (incrémenter si breaking). */
export const USER_PART_FORMAT_VERSION = 1 as const;

/** Prefixe d’ids catalogue numériques (Fritzing = 10000+). */
export const USER_PART_ID_OFFSET = 20000;

/** Profils de simulation MVP (phase 0–2). */
export const USER_PART_KINDS = [
    "cosmetic",
    "led",
    "pushbutton",
    "analog-source",
    "neopixel",
    "i2c-lcd",
    "resistor",
] as const;

export type UserPartKind = (typeof USER_PART_KINDS)[number];

/** Broche posée sur le dessin (px relatifs au coin haut-gauche du SVG). */
export type UserPartPin = {
    /** Nom unique sur la pièce (`A`, `C`, `DIN`, `VCC`…). */
    name: string;
    x: number;
    y: number;
};

/**
 * Correspondance rôle du modèle → nom de broche.
 * Ex. LED : `{ "A": "plus", "C": "moins" }` si les pastilles s’appellent autrement.
 */
export type UserPartPinRoles = Record<string, string>;

/** Attributs typés en chaînes (compat JSON / HTML attrs Kablix). */
export type UserPartAttrs = Record<string, string>;

/**
 * Descripteur d’une pièce utilisateur exportable / importable.
 *
 * Champs obligatoires créateur : `label`, `kind`, `svg`, `pins`.
 */
export type UserPartDefinition = {
    /** Identifiant stable (projets / localStorage). Généré si absent à l’import. */
    type: string;
    /** Nom affiché catalogue. */
    label: string;
    /** Profil de simulation. */
    kind: UserPartKind;
    /** SVG complet (`<svg width height …>`). */
    svg: string;
    /** Points de connexion. */
    pins: UserPartPin[];
    /** Version format (défaut {@link USER_PART_FORMAT_VERSION}). */
    formatVersion?: number;
    /** Description courte (catalogue). */
    description?: string;
    /** Catégorie palette (défaut selon kind). */
    category?: FritzingCategory;
    /** Tags recherche. */
    tags?: string[];
    /** Mapping rôles modèle → noms de broches. */
    pinRoles?: UserPartPinRoles;
    /** Paramètres du profil (`color`, `activeLow`, `address`…). */
    attrs?: UserPartAttrs;
};

/** Entrée catalogue dérivée (runtime HackCable). */
export type UserPartCatalogEntry = UserPartDefinition & {
    source: "user";
    /** Id numérique catalogue (≥ {@link USER_PART_ID_OFFSET}). */
    id: number;
};
