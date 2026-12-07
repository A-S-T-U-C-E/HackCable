/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Adaptation pièce utilisateur → entrée catalogue HackCable.
 */
import { ComponentType } from "../components/catalog-types";
import type { FritzingCategory } from "../panels/fritzing-categories";
import { toUserPartCatalogEntry } from "./catalog";
import { makeUserPartClass } from "./element";
import { loadUserPartDefinitions } from "./storage";
import type { UserPartDefinition, UserPartKind } from "./types";

export type UserCatalogComponentInfo = {
    id: number;
    source: "user";
    clasz: new () => HTMLElement;
    name: string;
    description: string;
    type: ComponentType;
    category: FritzingCategory;
    definition: UserPartDefinition;
};

function componentTypeForKind(kind: UserPartKind): ComponentType {
    if (kind === "led") return ComponentType.LED;
    if (kind === "pushbutton") return ComponentType.BUTTON;
    return ComponentType.OTHER;
}

/** Convertit une définition en entrée catalogue (classe overlay liée). */
export function definitionToCatalogInfo(part: UserPartDefinition): UserCatalogComponentInfo {
    const entry = toUserPartCatalogEntry(part);
    return {
        id: entry.id,
        source: "user",
        clasz: makeUserPartClass(part),
        name: part.label,
        description: part.description ?? "",
        type: componentTypeForKind(part.kind),
        category: "User",
        definition: part,
    };
}

/** Entrées catalogue des pièces stockées dans l’onglet. */
export function getStoredUserCatalogComponents(): UserCatalogComponentInfo[] {
    return loadUserPartDefinitions().map(definitionToCatalogInfo);
}
