/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file `hc.userParts` : pièces Perso (liste, enregistrement, import, suppression, édition).
 */
import type { CatalogBootProgressCallback } from "../panels/catalog-boot";
import { componentRegistry } from "../components";
import {
    deleteUserPartDefinition,
    exportUserPartJson,
    loadUserPartDefinitions,
    saveUserPartDefinition,
} from "../user-parts/storage";
import type { UserPartDefinition } from "../user-parts/types";
import { validateUserPart, type UserPartValidationResult } from "../user-parts/validate";
import type { HackCableEvents } from "./events";

/** Partie du catalogue utilisée ici (reconstruction et navigation). */
export type UserPartsCatalogHost = {
    rebuildFromCatalogAsync(onProgress?: CatalogBootProgressCallback): Promise<void>;
    revealCategory(category: "User"): void;
};

export class UserPartsApi {
    private editHandler: ((part: UserPartDefinition) => void) | null = null;

    constructor(
        private readonly catalog: UserPartsCatalogHost,
        private readonly events: HackCableEvents,
    ) {}

    list(): UserPartDefinition[] {
        return loadUserPartDefinitions();
    }

    get(type: string): UserPartDefinition | undefined {
        return this.list().find((part) => part.type === type);
    }

    /** Enregistre (ou remplace) une pièce déjà validée et met le catalogue à jour. */
    async save(part: UserPartDefinition): Promise<void> {
        saveUserPartDefinition(part);
        await this.refreshCatalog();
        this.events.emit("userParts:changed", { part });
    }

    /** Valide un JSON de pièce puis l’enregistre si valide. */
    async import(payload: unknown): Promise<UserPartValidationResult> {
        const result = validateUserPart(payload);
        if (result.ok) await this.save(result.part);
        return result;
    }

    /** @returns `false` si la pièce n’existait pas. */
    async remove(type: string): Promise<boolean> {
        const removed = deleteUserPartDefinition(type);
        if (!removed) return false;
        await this.refreshCatalog();
        this.events.emit("userParts:changed", { removed: type });
        return true;
    }

    /** JSON indenté prêt à télécharger. */
    export(part: UserPartDefinition): string {
        return exportUserPartJson(part);
    }

    /** Reconstruit le catalogue (ajout / suppression hors API, ex. stockage modifié). */
    async refreshCatalog(onProgress?: CatalogBootProgressCallback): Promise<void> {
        componentRegistry.refresh();
        await this.catalog.rebuildFromCatalogAsync(onProgress);
    }

    /** Ouvre le catalogue sur la catégorie Perso. */
    reveal(): void {
        this.catalog.revealCategory("User");
    }

    /** Branche l’éditeur appelé par le bouton « Modifier » des vignettes Perso. */
    setEditHandler(handler: ((part: UserPartDefinition) => void) | null): void {
        this.editHandler = handler;
    }

    requestEdit(part: UserPartDefinition): void {
        this.editHandler?.(part);
    }
}
