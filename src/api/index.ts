/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Sous-API publiques de la façade `HackCable`.
 */
export { HackCableEvents, type FirmwareKind, type HackCableEventMap, type SimulationState } from "./events";
export { PinsApi } from "./pins";
export { ProjectApi, type LoadModeChooser, type ProjectOpenOutcome } from "./project";
export {
    SimulationApi,
    type BoardCompileReport,
    type CompileAllResult,
    type CompileProgress,
    type FirmwareFile,
    type FirmwareLoadResult,
} from "./simulation";
export { UserPartsApi } from "./user-parts";
