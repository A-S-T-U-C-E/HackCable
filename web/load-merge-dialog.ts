/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Dialogue de fusion à l’ouverture d’un fichier (remplacer / ajouter / annuler).
 */
import { hcI18n } from "../src/ui/i18n/instance";
import { chooseInModal } from "../src/ui/components";

export type LoadMergeChoice = "replace" | "append" | "cancel";

/**
 * Propose Remplacer / Ajouter / Annuler lorsque le plan n’est pas vide.
 * @returns Promesse résolue avec le choix de l’utilisateur.
 */
export function askLoadMergeChoice(): Promise<LoadMergeChoice> {
    const t = (key: string) => hcI18n.t(key, { ns: "common" });
    return chooseInModal<LoadMergeChoice>({
        classPrefix: "hackCable-load-merge",
        title: t("web.loadMergeTitle"),
        message: t("web.loadMergeMessage"),
        choices: [
            { value: "append", label: t("web.loadAppend"), primary: true },
            { value: "replace", label: t("web.loadReplace") },
            { value: "cancel", label: t("web.loadCancel") },
        ],
        cancelValue: "cancel",
    });
}
