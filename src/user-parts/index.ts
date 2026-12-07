/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file API publique pièces utilisateur (créateur phase 0–1).
 */
export {
    USER_PART_FORMAT_VERSION,
    USER_PART_ID_OFFSET,
    USER_PART_KINDS,
} from "./types";
export type {
    UserPartAttrs,
    UserPartCatalogEntry,
    UserPartDefinition,
    UserPartKind,
    UserPartPin,
    UserPartPinRoles,
} from "./types";

export {
    USER_PART_KIND_META,
    defaultCategoryForKind,
    isUserPartKind,
    listUserPartKinds,
} from "./kinds";
export type { UserPartKindMeta, UserPartParamField } from "./kinds";

export { validateUserPart, resolveUserPartPinName } from "./validate";
export type { UserPartValidationIssue, UserPartValidationResult } from "./validate";

export { allocateUserPartId, toUserPartCatalogEntry } from "./catalog";

export {
    USER_PART_PHASE1_KINDS,
    deleteUserPartDefinition,
    exportUserPartJson,
    importAndSaveUserPart,
    loadUserPartDefinitions,
    saveUserPartDefinition,
} from "./storage";

export {
    UserPartElement,
    defaultSvgForKind,
    makeUserPartClass,
} from "./element";

export {
    definitionToCatalogInfo,
    getStoredUserCatalogComponents,
} from "./to-catalog";
export type { UserCatalogComponentInfo } from "./to-catalog";

export {
    measureUserPartSvgSize,
    normalizeUserPartSvg,
} from "./normalize-svg";
export type { NormalizedUserSvg } from "./normalize-svg";
