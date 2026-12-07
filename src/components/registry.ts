/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Registre du catalogue : agrège les sources, index par id runtime et par `PartRef`.
 */
import type { FritzingCategory } from "../panels/fritzing-categories";
import type { EmbeddedPart } from "../persistence/project-format";
import type { CatalogComponentInfo } from "./catalog-types";
import type { ComponentSourceAdapter, ComponentView, PinDescriptor } from "./component-source";
import { partRefToString, type PartRef } from "./part-ref";
import { COMPONENT_SOURCES, sourceAdapterFor } from "./sources";

export class ComponentRegistry {
    private entries: CatalogComponentInfo[] = [];
    private readonly byId = new Map<number, CatalogComponentInfo>();
    private readonly byRef = new Map<string, CatalogComponentInfo>();
    private loaded = false;

    /** @param sources - Adaptateurs, par ordre de priorité d’affichage. */
    constructor(private readonly sources: readonly ComponentSourceAdapter[] = COMPONENT_SOURCES) {}

    /**
     * Relit toutes les sources (stockage Fritzing / Perso, libellés i18n courants).
     * À appeler après un changement de langue, une synchro ou une édition de pièce.
     */
    refresh(): void {
        this.entries = this.sources.flatMap((source) => source.list());
        this.byId.clear();
        this.byRef.clear();
        for (const info of this.entries) {
            if (this.byId.has(info.id)) {
                console.warn(`[HackCable] Id catalogue en double (${info.id}) : « ${info.name} » ignoré.`);
                continue;
            }
            this.byId.set(info.id, info);
            this.byRef.set(partRefToString(this.refOf(info)), info);
        }
        this.loaded = true;
    }

    /** Entrées du catalogue, ordre d’affichage (chargées à la première demande). */
    all(): readonly CatalogComponentInfo[] {
        this.ensureLoaded();
        return this.entries;
    }

    /**
     * Recherche par id runtime (glisser-déposer, anciennes sauvegardes).
     * @param id - Id numérique catalogue.
     */
    getById(id: number): CatalogComponentInfo | undefined {
        this.ensureLoaded();
        return this.byId.get(id);
    }

    /**
     * Recherche par référence stable (sauvegardes v2).
     * @param ref - Source + clé de la pièce.
     */
    resolve(ref: PartRef): CatalogComponentInfo | undefined {
        this.ensureLoaded();
        return this.byRef.get(partRefToString(ref));
    }

    /** Priorité d’affichage de la source (0 = première). */
    sourceRank(info: CatalogComponentInfo): number {
        const rank = this.sources.findIndex((source) => source.source === info.source);
        return rank < 0 ? this.sources.length : rank;
    }

    refOf(info: CatalogComponentInfo): PartRef {
        return sourceAdapterFor(info).refOf(info);
    }

    categoryOf(info: CatalogComponentInfo): FritzingCategory {
        return sourceAdapterFor(info).catalogCategory(info);
    }

    isMicrocontroller(info: CatalogComponentInfo): boolean {
        return sourceAdapterFor(info).isMicrocontroller(info);
    }

    listPins(info: CatalogComponentInfo): PinDescriptor[] {
        return sourceAdapterFor(info).listPins(info);
    }

    pinLabel(info: CatalogComponentInfo, pinKey: string): string {
        return sourceAdapterFor(info).pinLabel(info, pinKey);
    }

    createView(info: CatalogComponentInfo): ComponentView {
        return sourceAdapterFor(info).createView(info);
    }

    createPreview(info: CatalogComponentInfo): HTMLElement {
        return sourceAdapterFor(info).createPreview(info);
    }

    /**
     * Définition à embarquer dans un projet, si la source en a besoin.
     * @param info - Pièce utilisée sur le plan.
     */
    embed(info: CatalogComponentInfo): EmbeddedPart | undefined {
        const adapter = sourceAdapterFor(info);
        if (!adapter.embed) return undefined;
        return { part: adapter.refOf(info), payload: adapter.embed(info) };
    }

    /**
     * Réinstalle les définitions embarquées d’un projet, puis relit le catalogue si besoin.
     * @param parts - Définitions lues dans le fichier.
     * @returns Nombre de pièces ajoutées au catalogue.
     */
    restoreEmbedded(parts: readonly EmbeddedPart[]): number {
        let restored = 0;
        for (const { part, payload } of parts) {
            const adapter = this.sources.find((source) => source.source === part.source);
            if (adapter?.restoreEmbedded?.(payload)) restored += 1;
        }
        if (restored > 0) this.refresh();
        return restored;
    }

    private ensureLoaded(): void {
        if (!this.loaded) this.refresh();
    }
}

/** Registre de la page (catalogue, éditeur, exports et simulation le partagent). */
export const componentRegistry = new ComponentRegistry();
