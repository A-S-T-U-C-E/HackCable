/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Adaptateur des pièces utilisateur (créateur, stockage de l’onglet).
 */
import { measureUserPartSvgSize } from "../../user-parts/normalize-svg";
import { loadUserPartDefinitions, saveUserPartDefinition } from "../../user-parts/storage";
import { getStoredUserCatalogComponents, type UserCatalogComponentInfo } from "../../user-parts/to-catalog";
import { validateUserPart } from "../../user-parts/validate";
import type { ComponentSourceAdapter } from "../component-source";
import { createCustomElementPreview } from "../preview";
import { CustomElementView } from "./custom-element-view";

export const userSource: ComponentSourceAdapter<UserCatalogComponentInfo> = {
    source: "user",

    list: getStoredUserCatalogComponents,

    refOf: (info) => ({ source: "user", key: info.definition.type }),

    /** Toujours « Perso » : les créations restent regroupées. */
    catalogCategory: () => "User",

    isMicrocontroller: () => false,

    listPins: (info) => info.definition.pins.map((pin) => ({ key: pin.name, label: pin.name })),

    pinLabel: (_info, pinKey) => pinKey,

    /** Taille = viewBox (même espace que les pastilles), jamais la conversion mm Wokwi. */
    createView: (info) => new CustomElementView(new info.clasz(), measureUserPartSvgSize),

    createPreview: (info) => createCustomElementPreview(new info.clasz(), measureUserPartSvgSize),

    /** Les pièces Perso vivent dans l’onglet : le projet transporte leur définition. */
    embed: (info) => info.definition,

    /** Installe la définition si l’onglet ne la connaît pas (la version locale prime). */
    restoreEmbedded(payload) {
        const result = validateUserPart(payload);
        if (!result.ok) return false;
        if (loadUserPartDefinitions().some((part) => part.type === result.part.type)) return false;
        saveUserPartDefinition(result.part);
        return true;
    },
};
