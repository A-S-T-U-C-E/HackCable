/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Résolution de l’URL de compilation Arduino (proxy same-origin vs LibrEduc).
 *
 * Responsabilités :
 * - Éviter CORS en dev eBlockly (`:8084` proxy `/api/compile`)
 * - Persister une URL publique personnalisable (panneau Options)
 * - Conserver l’URL publique en standalone hors proxy
 */
import {
    DEFAULT_COMPILE_URL,
    getCompileUrl,
    setCompileUrl,
} from "librecircuit";
import { isElectroBlocklyHostContext } from "./eb-host";

export const COMPILE_URL_STORAGE_KEY = "hackCable-compile-url";

/**
 * True when the page is served behind a same-origin `/api/compile` proxy.
 * @returns True for eBlockly embed or local :8084 / :9000 webpack proxy.
 */
export function hasSameOriginCompileProxy(): boolean {
    if (typeof location === "undefined") return false;
    if (isElectroBlocklyHostContext()) return true;
    const host = location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") return false;
    // eBlockly webpack-dev-server ; HackCable `serve:web` (proxy in webpack.config.web.js)
    return location.port === "8084" || location.port === "9000";
}

/**
 * Normalise une saisie utilisateur vers une URL `…/api/compile` absolue.
 * Accepte un hôte seul (ex. le sous-domaine LibrEduc), une URL sans schéma, etc.
 */
export function normalizeCompileUrl(raw: string): string {
    let value = raw.trim();
    if (!value) return DEFAULT_COMPILE_URL;

    if (!/^https?:\/\//i.test(value)) {
        value = `https://${value.replace(/^\/+/, "")}`;
    }

    try {
        const url = new URL(value);
        const path = url.pathname.replace(/\/+$/, "") || "/";
        // Hôte seul → endpoint LibrEduc standard ; chemin déjà fourni → on le respecte.
        if (path === "/") url.pathname = "/api/compile";
        else url.pathname = path;
        return url.toString();
    } catch {
        return DEFAULT_COMPILE_URL;
    }
}

/** `true` si une URL publique personnalisée est mémorisée. */
export function hasCustomCompileUrl(): boolean {
    try {
        return Boolean(localStorage.getItem(COMPILE_URL_STORAGE_KEY)?.trim());
    } catch {
        return false;
    }
}

/** URL publique mémorisée (jamais le proxy relatif `/api/compile`). */
export function readStoredCompileUrl(): string {
    try {
        const raw = localStorage.getItem(COMPILE_URL_STORAGE_KEY);
        if (!raw?.trim()) return DEFAULT_COMPILE_URL;
        return normalizeCompileUrl(raw);
    } catch {
        return DEFAULT_COMPILE_URL;
    }
}

/** Persiste l’URL publique et l’applique à LibreCircuit. */
export function writeStoredCompileUrl(raw: string): string {
    const url = normalizeCompileUrl(raw);
    try {
        if (url === DEFAULT_COMPILE_URL) localStorage.removeItem(COMPILE_URL_STORAGE_KEY);
        else localStorage.setItem(COMPILE_URL_STORAGE_KEY, url);
    } catch {
        // ignore quota / private mode
    }
    setCompileUrl(resolveHackCableCompileUrl());
    return url;
}

/** Remet l’URL publique au défaut LibrEduc. */
export function resetStoredCompileUrl(): string {
    try {
        localStorage.removeItem(COMPILE_URL_STORAGE_KEY);
    } catch {
        // ignore
    }
    setCompileUrl(resolveHackCableCompileUrl());
    return DEFAULT_COMPILE_URL;
}

/**
 * Resolve the compile endpoint (relative when proxied and aucune URL custom).
 * @returns Absolute LibrEduc URL or `/api/compile` for same-origin proxy.
 */
export function resolveHackCableCompileUrl(): string {
    const stored = (() => {
        try {
            return localStorage.getItem(COMPILE_URL_STORAGE_KEY)?.trim() ?? "";
        } catch {
            return "";
        }
    })();
    if (stored) return normalizeCompileUrl(stored);
    if (hasSameOriginCompileProxy()) return "/api/compile";
    return DEFAULT_COMPILE_URL;
}

/**
 * Configure LibreCircuit `compileToHex` for the current host (CORS-safe in eBlockly).
 * @returns URL actually applied.
 */
export function applyHackCableCompileUrl(): string {
    const url = resolveHackCableCompileUrl();
    setCompileUrl(url);
    return url;
}

/** URL actuellement utilisée par LibreCircuit (proxy ou publique). */
export function currentCompileUrl(): string {
    return getCompileUrl();
}

export { DEFAULT_COMPILE_URL };
