/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Persistance sessionStorage des pièces utilisateur (scopée à l’onglet).
 */
import type { UserPartDefinition, UserPartKind } from "./types";
import { validateUserPart } from "./validate";

const STORAGE_KEY = "hackCable-user-parts-v1";

/** Kinds exposés en phase 1 (créateur + catalogue). */
export const USER_PART_PHASE1_KINDS: UserPartKind[] = ["cosmetic", "led", "pushbutton"];

type UserPartsStore = {
    formatVersion: number;
    parts: UserPartDefinition[];
};

let migratedLegacy = false;

/** Une fois : retire l’ancien dépôt localStorage (partagé entre onglets). */
function clearLegacyLocalStorage(): void {
    if (migratedLegacy) return;
    migratedLegacy = true;
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // ignore
    }
}

function readStore(): UserPartsStore {
    clearLegacyLocalStorage();
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY);
        if (!raw) return { formatVersion: 1, parts: [] };
        const parsed = JSON.parse(raw) as UserPartsStore;
        if (!parsed || !Array.isArray(parsed.parts)) return { formatVersion: 1, parts: [] };
        return { formatVersion: parsed.formatVersion ?? 1, parts: parsed.parts };
    } catch {
        return { formatVersion: 1, parts: [] };
    }
}

function writeStore(store: UserPartsStore): void {
    clearLegacyLocalStorage();
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

/** Liste brute des définitions stockées (onglet courant). */
export function loadUserPartDefinitions(): UserPartDefinition[] {
    return readStore().parts.slice();
}

/** Enregistre (upsert par `type`) une pièce déjà validée. */
export function saveUserPartDefinition(part: UserPartDefinition): void {
    const store = readStore();
    const idx = store.parts.findIndex((p) => p.type === part.type);
    if (idx >= 0) store.parts[idx] = part;
    else store.parts.push(part);
    writeStore(store);
}

/** Supprime une pièce par `type`. */
export function deleteUserPartDefinition(type: string): boolean {
    const store = readStore();
    const next = store.parts.filter((p) => p.type !== type);
    if (next.length === store.parts.length) return false;
    writeStore({ ...store, parts: next });
    return true;
}

/**
 * Valide + sauvegarde un JSON brut.
 * @returns Pièce normalisée ou issues.
 */
export function importAndSaveUserPart(input: unknown): ReturnType<typeof validateUserPart> {
    const result = validateUserPart(input);
    if (result.ok) saveUserPartDefinition(result.part);
    return result;
}

/** Sérialise une définition pour export fichier `.json`. */
export function exportUserPartJson(part: UserPartDefinition): string {
    return JSON.stringify(part, null, 2);
}
