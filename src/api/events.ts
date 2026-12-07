/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Événements publics de HackCable (`hc.events.on("simulation:state", …)`).
 *
 * La table des broches a son propre canal (`hc.pins.onChange`) : la recalculer a un coût.
 */
import type { ProjectLoadResult } from "../editor/editor";
import type { UserPartDefinition } from "../user-parts/types";
import { TypedEmitter } from "../utils/typed-emitter";

export type SimulationState = "stopped" | "running" | "paused";

/** Format de firmware chargé sans compilation. */
export type FirmwareKind = "hex" | "rp2040-hex" | "uf2";

export type HackCableEventMap = {
    /** Démarrage, pause, reprise, pas à pas ou arrêt. */
    "simulation:state": { state: SimulationState };
    /** Firmware chargé dans une carte (compilation ou fichier). */
    "firmware:loaded": { figureId: string; boardName: string; kind: FirmwareKind | "compiled" };
    /** Projet chargé (y compris en échec : voir `result.ok`). */
    "project:loaded": { result: ProjectLoadResult };
    /** Pièce Perso enregistrée (`part`) ou supprimée (`removed`). */
    "userParts:changed": { part?: UserPartDefinition; removed?: string };
    "language:changed": { language: string };
};

export class HackCableEvents extends TypedEmitter<HackCableEventMap> {}
