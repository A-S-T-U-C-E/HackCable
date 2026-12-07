/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Instance i18next propre à HackCable (n’altère pas l’i18next global de l’hôte).
 */
import i18next, { type i18n } from "i18next";

export const hcI18n: i18n = i18next.createInstance();
