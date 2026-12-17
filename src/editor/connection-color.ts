/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Couleur des fils draw2d (palette breadboard + lecture / écriture).
 */

/** Couleur par défaut à la création d’un fil (`createWiringConnection`). */
export const DEFAULT_WIRE_COLOR = "#2c70ff";

export type WireColorSwatch = {
    /** Identifiant stable (i18n / tests). */
    id: string;
    /** Hex `#rrggbb`. */
    hex: string;
};

/** Palette pédagogique type plaque d’essai. */
export const WIRE_COLOR_PALETTE: readonly WireColorSwatch[] = [
    { id: "black", hex: "#1a1a1a" },
    { id: "brown", hex: "#8b4513" },
    { id: "red", hex: "#e53935" },
    { id: "orange", hex: "#fb8c00" },
    { id: "yellow", hex: "#fdd835" },
    { id: "green", hex: "#43a047" },
    { id: "blue", hex: "#2c70ff" },
    { id: "violet", hex: "#8e24aa" },
    { id: "gray", hex: "#9e9e9e" },
    { id: "white", hex: "#f5f5f5" },
];

type ColorLike = string | { hex?: () => string; hash?: () => string; toString?: () => string };

type ColoredConnection = {
    getColor?: () => ColorLike;
    setColor?: (color: string) => void;
    repaint?: () => void;
};

function normalizeHex(raw: string): string {
    const trimmed = raw.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
    if (/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`;
    if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
        const [, a, b, c] = trimmed.toLowerCase();
        return `#${a}${a}${b}${b}${c}${c}`;
    }
    return DEFAULT_WIRE_COLOR;
}

/**
 * Couleur courante d’un fil draw2d.
 * @param conn - Connexion (typage large : API draw2d).
 */
export function getConnectionWireColor(conn: unknown): string {
    const color = (conn as ColoredConnection).getColor?.();
    if (color == null) return DEFAULT_WIRE_COLOR;
    if (typeof color === "string") return normalizeHex(color);
    const hex = color.hex?.() ?? color.hash?.() ?? color.toString?.() ?? "";
    return normalizeHex(String(hex).replace(/^#?/, "#"));
}

/**
 * Applique une couleur au fil et force un repaint.
 * @param conn - Connexion draw2d.
 * @param hex - Couleur `#rrggbb`.
 */
export function setConnectionWireColor(conn: unknown, hex: string): void {
    const target = conn as ColoredConnection;
    const next = normalizeHex(hex);
    target.setColor?.(next);
    target.repaint?.();
}
