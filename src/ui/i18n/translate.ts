/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Helper i18n : traduction courte depuis le namespace `common`.
 *
 * Responsabilités :
 * - Wrapper `hcI18n.t` → `tr(key)`
 */
import { hcI18n } from "./instance";

/**
 * Traduit une clé du namespace `common`.
 * @param key - Clé i18n (ex. `catalog.searchLabel`).
 * @param vars - Variables d’interpolation optionnelles.
 * @returns Chaîne traduite pour la locale courante.
 */
export function tr(key: string, vars?: Record<string, unknown>): string {
    return String(hcI18n.t(key, { ns: "common", ...vars }));
}
