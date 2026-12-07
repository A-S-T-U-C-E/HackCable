/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file `hc.project` : sauvegarde, chargement (remplacer / ajouter), ouverture d’un fichier.
 */
import type { Editor, EditorLoadMode, EditorSaveData, ProjectLoadResult } from "../editor/editor";
import { isProjectData } from "../persistence/project-format";
import type { HackCableEvents } from "./events";

export type ProjectOpenOutcome =
    | { status: "invalidJson" }
    | { status: "invalidShape" }
    | { status: "cancelled" }
    | { status: "loaded"; result: ProjectLoadResult };

/** Demande remplacer / ajouter quand le plan n’est pas vide. */
export type LoadModeChooser = () => Promise<EditorLoadMode | "cancel">;

export type ProjectCatalogHost = {
    rebuildFromCatalogAsync(): Promise<void>;
};

export class ProjectApi {
    constructor(
        private readonly editor: Editor,
        private readonly catalog: ProjectCatalogHost,
        private readonly events: HackCableEvents,
    ) {}

    /** Plan au format courant (v2, pièces Perso embarquées). */
    save(): EditorSaveData {
        return this.editor.getEditorSaveData();
    }

    isEmpty(): boolean {
        return this.editor.isWorkspaceEmpty();
    }

    /**
     * Charge un projet (toutes versions) ; recharge le catalogue si des pièces Perso
     * embarquées ont été réinstallées.
     * @param mode - `replace` (défaut) ou `append`.
     */
    async load(raw: unknown, mode: EditorLoadMode = "replace"): Promise<ProjectLoadResult> {
        const result = this.editor.loadEditorSaveData(raw, mode);
        if (result.ok && result.restoredParts > 0) await this.catalog.rebuildFromCatalogAsync();
        this.events.emit("project:loaded", { result });
        return result;
    }

    /**
     * Ouvre le texte d’un fichier `.hackcable` : JSON, forme, choix du mode si le plan
     * n’est pas vide, puis chargement.
     */
    async openText(text: string, chooseMode: LoadModeChooser): Promise<ProjectOpenOutcome> {
        let parsed: unknown;
        try {
            parsed = JSON.parse(text);
        } catch {
            return { status: "invalidJson" };
        }
        if (!isProjectData(parsed)) return { status: "invalidShape" };
        const mode = this.isEmpty() ? "replace" : await chooseMode();
        if (mode === "cancel") return { status: "cancelled" };
        return { status: "loaded", result: await this.load(parsed, mode) };
    }
}
