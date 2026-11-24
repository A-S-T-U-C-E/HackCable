/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Options d’accessibilité (labels, police, interligne, focus, couleur UI, routeur).
 *
 * Responsabilités :
 * - Lire / écrire localStorage
 * - Appliquer les classes CSS et préférences routeur
 */
import {
    DEFAULT_WIRE_ROUTER,
    normalizeWireRouterId,
    setPreferredWireRouterId,
    type WireRouterId,
} from "../src/editor/connection-router-preference";

export type A11yLabelMode = "icons" | "text" | "both";
export type A11yTextAlign = "start" | "justify";
export type A11yUiTheme = "dark" | "light";
export type { WireRouterId };

export interface A11ySettings {
    labels: A11yLabelMode;
    font: string;
    fontSize: number;
    lineHeight: number;
    align: A11yTextAlign;
    strongFocus: boolean;
    /** Thème chrome (toolbar / dialogues) : sombre (défaut) ou clair. */
    uiTheme: A11yUiTheme;
    accent: string;
    /** Algorithme de tracé des fils (draw2d connection router). */
    wireRouter: WireRouterId;
}

export const A11Y_STORAGE_KEY = "hackCable-a11y-settings";

/**
 * Aligned with µcBlockly/host `UI_FONT_OPTIONS` (BlocklyDuino / electroBlockly).
 * Sorted alphabetically by id. Bundled faces load from `/webfonts/` when embedded.
 */
export const A11Y_FONTS = [
    { id: "AccessibleDfA", stack: "AccessibleDfA, sans-serif" },
    { id: "Arial", stack: "Arial, sans-serif" },
    { id: "Atkinson Hyperlegible", stack: "\"Atkinson Hyperlegible\", sans-serif" },
    { id: "Bitter", stack: "Bitter, serif" },
    { id: "Comic Sans MS", stack: "\"Comic Sans MS\", cursive, sans-serif" },
    { id: "Luciole", stack: "Luciole, sans-serif" },
    { id: "OpenDyslexic", stack: "OpenDyslexic, sans-serif" },
    { id: "Rubik", stack: "Rubik, sans-serif" },
    { id: "Trebuchet MS", stack: "\"Trebuchet MS\", sans-serif" },
    { id: "Verdana", stack: "Verdana, sans-serif" },
] as const;

export const DEFAULT_A11Y_SETTINGS: A11ySettings = {
    labels: "both",
    font: "Arial",
    fontSize: 13,
    lineHeight: 1.35,
    align: "start",
    strongFocus: false,
    uiTheme: "dark",
    accent: "#2c70ff",
    wireRouter: DEFAULT_WIRE_ROUTER,
};

/**
 * Borne une valeur numérique entre un minimum et un maximum.
 * @param n - Valeur à borner.
 * @param min - Borne inférieure inclusive.
 * @param max - Borne supérieure inclusive.
 * @returns Valeur clampée.
 */
function clamp(n: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, n));
}

/**
 * Vérifie si une chaîne est un mode d’affichage des labels valide.
 * @param value - Valeur à tester.
 * @returns Vrai si la valeur est un `A11yLabelMode`.
 */
function isLabelMode(value: string): value is A11yLabelMode {
    return value === "icons" || value === "text" || value === "both";
}

/**
 * Vérifie si une chaîne est un mode d’alignement de texte valide.
 * @param value - Valeur à tester.
 * @returns Vrai si la valeur est un `A11yTextAlign`.
 */
function isAlign(value: string): value is A11yTextAlign {
    return value === "start" || value === "justify";
}

/**
 * Vérifie si une chaîne est un thème d’interface valide.
 * @param value - Valeur à tester.
 * @returns Vrai si la valeur est un `A11yUiTheme`.
 */
function isUiTheme(value: string): value is A11yUiTheme {
    return value === "dark" || value === "light";
}

/**
 * Normalise une couleur d’accent hexadécimale (#RGB ou #RRGGBB).
 * @param raw - Couleur brute saisie par l’utilisateur.
 * @returns Couleur hex normalisée ou valeur par défaut si invalide.
 */
function normalizeAccent(raw: string): string {
    const value = raw.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(value)) return value.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(value)) {
        const r = value[1];
        const g = value[2];
        const b = value[3];
        return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    return DEFAULT_A11Y_SETTINGS.accent;
}

/**
 * Fusionne et valide des réglages d’accessibilité partiels.
 * @param partial - Réglages partiels ou null pour les valeurs par défaut.
 * @returns Objet `A11ySettings` complet et normalisé.
 */
export function normalizeA11ySettings(partial: Partial<A11ySettings> | null | undefined): A11ySettings {
    const base = { ...DEFAULT_A11Y_SETTINGS, ...(partial ?? {}) };
    const font = A11Y_FONTS.some((f) => f.id === base.font) ? base.font : DEFAULT_A11Y_SETTINGS.font;
    return {
        labels: isLabelMode(base.labels) ? base.labels : DEFAULT_A11Y_SETTINGS.labels,
        font,
        fontSize: clamp(Number(base.fontSize) || DEFAULT_A11Y_SETTINGS.fontSize, 11, 22),
        lineHeight: clamp(Number(base.lineHeight) || DEFAULT_A11Y_SETTINGS.lineHeight, 1.1, 2.2),
        align: isAlign(base.align) ? base.align : DEFAULT_A11Y_SETTINGS.align,
        strongFocus: Boolean(base.strongFocus),
        uiTheme: isUiTheme(String(base.uiTheme)) ? base.uiTheme : DEFAULT_A11Y_SETTINGS.uiTheme,
        accent: normalizeAccent(String(base.accent ?? DEFAULT_A11Y_SETTINGS.accent)),
        wireRouter: normalizeWireRouterId(base.wireRouter),
    };
}

/**
 * Lit les réglages d’accessibilité depuis le localStorage.
 * @returns Réglages persistés ou valeurs par défaut en cas d’erreur.
 */
export function readA11ySettings(): A11ySettings {
    try {
        const raw = localStorage.getItem(A11Y_STORAGE_KEY);
        if (!raw) return { ...DEFAULT_A11Y_SETTINGS };
        return normalizeA11ySettings(JSON.parse(raw) as Partial<A11ySettings>);
    } catch {
        return { ...DEFAULT_A11Y_SETTINGS };
    }
}

/**
 * Persiste les réglages d’accessibilité dans le localStorage.
 * @param settings - Réglages à enregistrer (normalisés avant écriture).
 */
export function writeA11ySettings(settings: A11ySettings): void {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(normalizeA11ySettings(settings)));
}

/**
 * Retourne la pile CSS associée à un identifiant de police.
 * @param fontId - Identifiant de police (`A11Y_FONTS`).
 * @returns Pile `font-family` CSS.
 */
function fontStackFor(fontId: string): string {
    return A11Y_FONTS.find((f) => f.id === fontId)?.stack ?? "Arial, sans-serif";
}

const HOST_WEBFONT_STYLE_ID = "hc-host-webfonts";

/**
 * Inject @font-face rules pointing at electroBlockly/BlocklyDuino `/webfonts/`.
 * Safe no-op when the host does not serve those files (standalone HackCable).
 */
function ensureHostWebfonts(): void {
    if (document.getElementById(HOST_WEBFONT_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = HOST_WEBFONT_STYLE_ID;
    style.textContent = `
@font-face { font-family: "AccessibleDfA"; src: url("/webfonts/AccessibleDfA.woff") format("woff"); font-weight: 400; font-style: normal; font-display: swap; }
@font-face { font-family: "AccessibleDfA"; src: url("/webfonts/AccessibleDfA-bold.woff") format("woff"); font-weight: 700; font-style: normal; font-display: swap; }
@font-face { font-family: "AccessibleDfA"; src: url("/webfonts/AccessibleDfA-italic.woff") format("woff"); font-weight: 400; font-style: italic; font-display: swap; }
@font-face { font-family: "Bitter"; src: url("/webfonts/Bitter-Regular.otf") format("opentype"); font-weight: 400; font-style: normal; font-display: swap; }
@font-face { font-family: "Bitter"; src: url("/webfonts/Bitter-Bold.otf") format("opentype"); font-weight: 700; font-style: normal; font-display: swap; }
@font-face { font-family: "Bitter"; src: url("/webfonts/Bitter-Italic.otf") format("opentype"); font-weight: 400; font-style: italic; font-display: swap; }
@font-face { font-family: "Bitter"; src: url("/webfonts/Bitter-BoldItalic.otf") format("opentype"); font-weight: 700; font-style: italic; font-display: swap; }
@font-face { font-family: "Luciole"; src: url("/webfonts/Luciole-Regular.ttf") format("truetype"); font-weight: 400; font-style: normal; font-display: swap; }
@font-face { font-family: "Luciole"; src: url("/webfonts/Luciole-Bold.ttf") format("truetype"); font-weight: 700; font-style: normal; font-display: swap; }
@font-face { font-family: "Luciole"; src: url("/webfonts/Luciole-Regular-Italic.ttf") format("truetype"); font-weight: 400; font-style: italic; font-display: swap; }
@font-face { font-family: "Luciole"; src: url("/webfonts/Luciole-Bold-Italic.ttf") format("truetype"); font-weight: 700; font-style: italic; font-display: swap; }
@font-face { font-family: "OpenDyslexic"; src: url("/webfonts/OpenDyslexic-Regular.otf") format("opentype"); font-weight: 400; font-style: normal; font-display: swap; }
@font-face { font-family: "OpenDyslexic"; src: url("/webfonts/OpenDyslexic-Bold.otf") format("opentype"); font-weight: 700; font-style: normal; font-display: swap; }
@font-face { font-family: "OpenDyslexic"; src: url("/webfonts/OpenDyslexic-Italic.otf") format("opentype"); font-weight: 400; font-style: italic; font-display: swap; }
@font-face { font-family: "OpenDyslexic"; src: url("/webfonts/OpenDyslexic-BoldItalic.otf") format("opentype"); font-weight: 700; font-style: italic; font-display: swap; }
`;
    document.head.appendChild(style);
}

/**
 * Convertit une couleur hexadécimale en composantes RGB.
 * @param hex - Couleur au format `#RGB` ou `#RRGGBB`.
 * @returns Composantes `{ r, g, b }` ou bleu par défaut si invalide.
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
    const raw = hex.replace("#", "").trim();
    const full = raw.length === 3
        ? raw.split("").map((c) => c + c).join("")
        : raw;
    const n = Number.parseInt(full, 16);
    if (!Number.isFinite(n) || full.length !== 6) {
        return { r: 44, g: 112, b: 255 };
    }
    return {
        r: (n >> 16) & 255,
        g: (n >> 8) & 255,
        b: n & 255,
    };
}

/**
 * Calcule la palette dérivée de la couleur d’accent (CSS + canvas).
 * @param accentHex - Couleur d’accent hexadécimale.
 * @returns Palette `{ hex, rgb, soft, muted, strong }`.
 */
export function getUiAccentPalette(accentHex = DEFAULT_A11Y_SETTINGS.accent): {
    hex: string;
    rgb: string;
    soft: string;
    muted: string;
    strong: string;
} {
    const hex = normalizeAccent(accentHex);
    const { r, g, b } = hexToRgb(hex);
    return {
        hex,
        rgb: `${r}, ${g}, ${b}`,
        soft: `rgba(${r}, ${g}, ${b}, 0.18)`,
        muted: `rgba(${r}, ${g}, ${b}, 0.45)`,
        strong: `rgba(${r}, ${g}, ${b}, 0.85)`,
    };
}

/**
 * Applique les réglages via variables CSS et attributs sur `<html>`.
 * @param settings - Réglages d’accessibilité à appliquer au DOM.
 */
export function applyA11ySettings(settings: A11ySettings): void {
    const s = normalizeA11ySettings(settings);
    if (
        s.font === "OpenDyslexic" ||
        s.font === "Luciole" ||
        s.font === "Bitter" ||
        s.font === "AccessibleDfA"
    ) {
        ensureHostWebfonts();
    }

    const palette = getUiAccentPalette(s.accent);
    const root = document.documentElement;
    root.style.setProperty("--hc-ui-font", fontStackFor(s.font));
        s.font === "AccessibleDfA" ||
        s.font === "Atkinson Hyperlegible" ||
        s.font === "Rubik"
    root.style.setProperty("--hc-ui-line-height", String(s.lineHeight));
    root.style.setProperty("--hc-ui-text-align", s.align);
    root.style.setProperty("--hc-accent", palette.hex);
    root.style.setProperty("--hc-accent-rgb", palette.rgb);
    root.style.setProperty("--hc-accent-soft", palette.soft);
    root.style.setProperty("--hc-accent-muted", palette.muted);
    root.style.setProperty("--hc-accent-strong", palette.strong);
    root.style.setProperty("--hc-focus-outline-width", s.strongFocus ? "4px" : "2px");
    root.style.setProperty("--hc-focus-outline-offset", s.strongFocus ? "3px" : "2px");
    root.dataset.a11yLabels = s.labels;
    root.dataset.a11yStrongFocus = s.strongFocus ? "true" : "false";
    root.dataset.a11yAlign = s.align;
    root.dataset.a11yWireRouter = s.wireRouter;
    root.dataset.uiTheme = s.uiTheme;
    root.style.colorScheme = s.uiTheme;
    setPreferredWireRouterId(s.wireRouter);

    document.dispatchEvent(new CustomEvent("hackcable:a11y-changed", { detail: s }));
}

/**
 * Extrait les réglages d’accessibilité depuis les paramètres d’URL.
 * @param params - Paramètres de requête à analyser.
 * @returns Réglages partiels reconnus dans l’URL.
 */
export function parseA11yFromUrlParams(params: URLSearchParams): Partial<A11ySettings> {
    const partial: Partial<A11ySettings> = {};

    const labels = params.get("labels") ?? params.get("a11yLabels");
    if (labels && isLabelMode(labels)) partial.labels = labels;

    const font = params.get("font") ?? params.get("a11yFont");
    if (font) partial.font = decodeURIComponent(font);

    const fontSize = params.get("fontsize") ?? params.get("fontSize");
    if (fontSize != null && fontSize !== "") partial.fontSize = Number(fontSize);

    const lineHeight = params.get("lineheight") ?? params.get("lineHeight");
    if (lineHeight != null && lineHeight !== "") partial.lineHeight = Number(lineHeight);

    const align = params.get("align") ?? params.get("textalign");
    if (align && isAlign(align)) partial.align = align;

    if (params.has("focus") || params.has("strongfocus")) {
        const raw = params.get("focus") ?? params.get("strongfocus");
        partial.strongFocus = raw === null || raw === "" || raw === "1" || raw === "true" || raw === "on";
    }
    if (params.has("nofocus")) partial.strongFocus = false;

    const uiTheme = params.get("theme") ?? params.get("uiTheme") ?? params.get("uitheme");
    if (uiTheme && isUiTheme(uiTheme)) partial.uiTheme = uiTheme;

    const accent = params.get("accent") ?? params.get("color") ?? params.get("couleur");
    if (accent) partial.accent = decodeURIComponent(accent.startsWith("#") ? accent : `#${accent}`);

    const wireRouter = params.get("router") ?? params.get("wireRouter") ?? params.get("wirerouter");
    if (wireRouter) partial.wireRouter = normalizeWireRouterId(decodeURIComponent(wireRouter));

    return partial;
}

/**
 * Écrit les réglages d’accessibilité dans les paramètres d’URL.
 * @param params - Objet `URLSearchParams` à modifier.
 * @param settings - Réglages à sérialiser dans l’URL.
 */
export function writeA11yToUrlParams(params: URLSearchParams, settings: A11ySettings): void {
    const s = normalizeA11ySettings(settings);
    params.set("labels", s.labels);
    params.set("font", s.font);
    params.set("fontsize", String(s.fontSize));
    params.set("lineheight", String(s.lineHeight));
    params.set("align", s.align);
    params.set("focus", s.strongFocus ? "1" : "0");
    params.set("theme", s.uiTheme);
    params.set("accent", s.accent.replace(/^#/, ""));
    params.set("router", s.wireRouter);
}
