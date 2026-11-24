/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Résolution de l’URL de compilation Arduino (proxy same-origin vs LibrEduc).
 *
 * Responsabilités :
 * - Éviter CORS en dev eBlockly (`:8084` proxy `/api/compile`)
 * - Conserver l’URL publique en standalone hors proxy
 */
import {
    DEFAULT_COMPILE_URL,
    setCompileUrl,
} from "librecircuit";
import { isElectroBlocklyHostContext } from "./eb-host";

/**
 * True when the page is served behind a same-origin `/api/compile` proxy.
 * @returns True for eBlockly embed or local :8084 / :9000 webpack proxy.
 */
function hasSameOriginCompileProxy(): boolean {
    if (typeof location === "undefined") return false;
    if (isElectroBlocklyHostContext()) return true;
    const host = location.hostname;
    if (host !== "localhost" && host !== "127.0.0.1") return false;
    // eBlockly webpack-dev-server ; HackCable `serve:web` (proxy in webpack.config.web.js)
    return location.port === "8084" || location.port === "9000";
}

/**
 * Resolve the compile endpoint (relative when proxied).
 * @returns Absolute LibrEduc URL or `/api/compile` for same-origin proxy.
 */
export function resolveHackCableCompileUrl(): string {
    if (hasSameOriginCompileProxy()) {
        return "/api/compile";
    }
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
