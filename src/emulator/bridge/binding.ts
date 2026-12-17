/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Contrat d’un périphérique simulé (liaison pièce ↔ carte) et services partagés.
 */
import type { AvrGpioPortName, Netlist, WorkerDeviceState } from "librecircuit";
import type { ComponentFigure } from "../../editor/component-figure";
import type { CatalogComponentInfo } from "../../components/catalog-types";
import type { McuDrive, McuPinRef, PinChange } from "./mcu-drive";

export type BridgeFault = { boardId?: string; code: string; message: string };

/** Entrées poussées vers le worker (mode `?worker=exclusive`). */
export type WorkerInputSink = {
    setGpio: (boardId: string, port: AvrGpioPortName, bit: number, high: boolean) => void;
    setAdc: (boardId: string, channel: number, volts: number) => void;
    setRpGpio: (boardId: string, gpio: number, high: boolean) => void;
};

export type WorkerNeoSpec = {
    boardId: string;
    deviceId: string;
    port: AvrGpioPortName;
    bit: number;
    count: number;
};

/**
 * Liaison active entre une pièce du plan et une carte simulée.
 * Toutes les méthodes sont optionnelles : chaque famille n’implémente que son rôle.
 */
export interface DeviceBinding {
    readonly figureId: string;
    readonly mcu: McuDrive;
    /** Ordre de traitement (défaut 0) ; les relais passent après les sorties qu’ils recopient. */
    readonly order?: number;
    /** Overlay cliquable / molette pendant la simulation. */
    readonly hitTarget?: boolean;
    /** Consommation typique (mA) pour le budget du rail 5 V. */
    readonly loadMa?: number;

    /** Écouteurs DOM et périphériques bus (après collecte complète). */
    attach?(): void;
    /** Inverse de `attach` + nettoyage des simulateurs (avant reconstruction / arrêt). */
    detach?(): void;
    /** Écriture GPIO de la carte (ou resynchronisation `sync`). */
    onPinChange?(change: PinChange): void;
    /** Rafraîchissement périodique (~50 ms) : entrées, afficheurs, capteurs. */
    poll?(): void;
    /** Remet l’overlay au repos à l’arrêt de la simulation. */
    reset?(): void;

    /** Niveau d’une broche AVR reçu du worker. */
    applySnapshotPin?(port: AvrGpioPortName, bit: number, high: boolean): void;
    /** État d’afficheur / NeoPixel reçu du worker. */
    applyWorkerState?(state: WorkerDeviceState): void;
    /** Pousse l’état de l’entrée vers le worker. */
    mirrorInput?(sink: WorkerInputSink): void;
    /** Déclaration NeoPixel côté worker. */
    neoSpec?(): WorkerNeoSpec | undefined;
}

/** Services fournis par le bridge aux périphériques. */
export interface BridgeServices {
    /** Overlay courant d’une figure (relu à chaque appel). */
    overlay(figureId: string): HTMLElement | null;
    emitFault(fault: BridgeFault): void;
    readonly netlist: Netlist | undefined;
    readonly bindings: BindingStore;
    readonly persistent: PersistentDeviceState;
}

/** Point de contact pièce ↔ broche MCU découvert en parcourant la netlist. */
export type Endpoint = {
    mcu: McuDrive;
    /** Clé silk de la broche MCU (`13`, `A0`, `GP25`…). */
    mcuPinKey: string;
    drive: McuPinRef;
    /** Canal ADC si la broche MCU est analogique. */
    adcChannel: number | undefined;
    figure: ComponentFigure;
    figureId: string;
    info: CatalogComponentInfo;
    overlay: HTMLElement;
    /** Pastille côté pièce, en majuscules (nom attendu par l’adaptateur). */
    pin: string;
    /** Clé brute de la pastille dans la netlist. */
    port: string;
    /** Clé netlist d’une autre broche de la pièce, nommée comme `pin` (pièces à pastilles renommées). */
    portOf?: (pin: string) => string | undefined;
};

/** Socle commun : carte, figure et accès à l’overlay courant. */
export abstract class BaseBinding {
    constructor(
        protected readonly services: BridgeServices,
        readonly mcu: McuDrive,
        readonly figureId: string,
    ) {}

    protected overlay<T = Record<string, unknown>>(): T | null {
        return this.services.overlay(this.figureId) as T | null;
    }
}

/** Clé de dédoublonnage d’une liaison (carte + figure + rôle). */
export function bindingKey(ep: Endpoint, role: string): string {
    return `${ep.mcu.figureId}|${ep.figureId}|${role}`;
}

/**
 * Liaisons d’une reconstruction, indexées par clé de rôle.
 * Une même pièce peut être vue par plusieurs broches : `ensure` renvoie la liaison existante.
 */
export class BindingStore {
    private readonly byKey = new Map<string, DeviceBinding>();
    private ordered: DeviceBinding[] | null = null;
    private byMcu: Map<string, DeviceBinding[]> | null = null;

    ensure<T extends DeviceBinding>(key: string, create: () => T): T {
        const existing = this.byKey.get(key);
        if (existing) return existing as T;
        const created = create();
        this.byKey.set(key, created);
        this.invalidate();
        return created;
    }

    /** Ajoute une liaison si la clé est libre. */
    addOnce(key: string, create: () => DeviceBinding): void {
        this.ensure(key, create);
    }

    /** Liaisons par ordre de traitement puis d’insertion. */
    all(): readonly DeviceBinding[] {
        if (!this.ordered) {
            this.ordered = [...this.byKey.values()]
                .map((binding, index) => ({ binding, index }))
                .sort((a, b) => (a.binding.order ?? 0) - (b.binding.order ?? 0) || a.index - b.index)
                .map(({ binding }) => binding);
        }
        return this.ordered;
    }

    /** Liaisons d’une carte (index mis en cache : appelé à chaque écriture GPIO). */
    forMcu(mcuFigureId: string): readonly DeviceBinding[] {
        if (!this.byMcu) {
            this.byMcu = new Map();
            for (const binding of this.all()) {
                const list = this.byMcu.get(binding.mcu.figureId);
                if (list) list.push(binding);
                else this.byMcu.set(binding.mcu.figureId, [binding]);
            }
        }
        return this.byMcu.get(mcuFigureId) ?? [];
    }

    ofType<T extends DeviceBinding>(ctor: abstract new (...args: never[]) => T): T[] {
        return this.all().filter((binding): binding is T => binding instanceof ctor);
    }

    clear(): void {
        this.byKey.clear();
        this.invalidate();
    }

    private invalidate(): void {
        this.ordered = null;
        this.byMcu = null;
    }
}

/**
 * État matériel qui survit aux reconstructions de liaisons (recâblage, stop / run) :
 * image de carte SD, heure d’un RTC… Purgé quand la figure quitte le plan.
 */
export class PersistentDeviceState {
    private readonly entries = new Map<string, unknown>();

    getOrCreate<T>(figureId: string, role: string, create: () => T): T {
        const key = `${figureId}|${role}`;
        if (!this.entries.has(key)) this.entries.set(key, create());
        return this.entries.get(key) as T;
    }

    /** Oublie les figures absentes du plan. */
    retain(figureIds: ReadonlySet<string>): void {
        for (const key of this.entries.keys()) {
            if (!figureIds.has(key.slice(0, key.indexOf("|")))) this.entries.delete(key);
        }
    }
}
