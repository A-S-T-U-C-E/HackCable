/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Pont émulateur ↔ overlays du plan : orchestration des liaisons simulées.
 *
 * Responsabilités (le reste vit dans `bridge/`) :
 * - Reconstruire les liaisons quand le câblage change (`BindingCollector`)
 * - Router les événements GPIO vers les liaisons de la carte concernée
 * - Rafraîchir entrées / afficheurs toutes les 50 ms
 * - Relayer l’état poussé par le worker (mode `?worker=exclusive`)
 */
import type { AvrGpioPortName, EmulatorManager, Netlist, SimBoardPinSnapshot, WorkerDeviceState } from "librecircuit";
import { isFritzingComponent, isWokwiComponent } from "../components/catalog-types";
import type { Editor } from "../editor/editor";
import { ComponentFigure } from "../editor/component-figure";
import { isMicrocontrollerBoard } from "../panels/component";
import {
    BindingStore,
    PersistentDeviceState,
    type BridgeFault,
    type BridgeServices,
    type DeviceBinding,
    type WorkerInputSink,
    type WorkerNeoSpec,
} from "./bridge/binding";
import { BindingCollector } from "./bridge/collect";
import { emitRailBudgetFaults, emitRailShortFaults } from "./bridge/faults";
import { resolveFritzingSim } from "./bridge/fritzing-sim";
import { attachFritzingSurface, attachWokwiSimControls, fritzingNeedsHitTarget, wokwiNeedsHitTarget } from "./bridge/fritzing-surface";
import type { PinChange } from "./bridge/mcu-drive";
import { buildEditorNetlist } from "./bridge/netlist";
import { SdCardBinding } from "./bridge/devices/spi";
import { IrReceiverBinding } from "./bridge/devices/timed-sensors";
import {
    setComponentFaultVisual,
    type SimFaultVisual,
} from "./component-fault-visual";

const INPUT_POLL_MS = 50;

/**
 * Relie l’émulateur multi-cartes (AVR / RP2040) au canvas HackCable.
 */
export class SimulationBridge {
    private readonly bindings = new BindingStore();
    private readonly persistent = new PersistentDeviceState();
    private readonly services: Omit<BridgeServices, "netlist"> & { netlist: Netlist | undefined };
    private attached = false;
    private unsubscribers: Array<() => void> = [];
    private irRemoteCleanups: Array<() => void> = [];
    private pollTimer: ReturnType<typeof setInterval> | undefined;

    /**
     * @param editor - Éditeur (figures + table MCU).
     * @param emulator - Gestionnaire de simulation multi-cartes.
     */
    constructor(
        private readonly editor: Editor,
        private readonly emulator: EmulatorManager,
    ) {
        this.services = {
            overlay: (figureId) => this.getFigure(figureId)?.getOverlayElement() ?? null,
            emitFault: (fault: BridgeFault) => {
                this.emulator.events.emit("fault", fault);
                this.markMcuFaultFromBridge(fault);
            },
            netlist: undefined,
            bindings: this.bindings,
            persistent: this.persistent,
        };
    }

    /** `true` si le pont écoute actuellement les GPIO. */
    get isAttached(): boolean {
        return this.attached;
    }

    /**
     * Active le pont (après `emulator.run()`) : reconstruit les liaisons,
     * s’abonne aux GPIO et au câblage, puis synchronise les overlays.
     */
    attach(): void {
        this.detach();
        this.rebuildBindings();
        this.unsubscribers = [
            this.emulator.onGpio((_port, portName, mcuFigureId) => {
                this.dispatch(mcuFigureId, { kind: "avr", port: portName });
            }),
            this.emulator.onRpGpio((gpio, _high, mcuFigureId) => {
                this.dispatch(mcuFigureId, { kind: "rp", gpio });
            }),
            this.editor.onMcuPinTableChange(() => {
                this.rebuildBindings();
                this.syncAll();
            }),
        ];
        this.pollTimer = setInterval(() => this.poll(), INPUT_POLL_MS);
        this.attached = true;
        this.editor.canvas.setSimulationInteractionMode(true);
        this.syncAll();
    }

    /** Coupe les abonnements et remet les overlays pilotés au repos. */
    detach(): void {
        for (const off of this.unsubscribers) off();
        this.unsubscribers = [];
        if (this.pollTimer !== undefined) {
            clearInterval(this.pollTimer);
            this.pollTimer = undefined;
        }
        this.releaseBindings();
        for (const binding of this.bindings.all()) binding.reset?.();
        this.bindings.clear();
        this.clearMcuFaultVisuals();
        this.attached = false;
        this.editor.canvas.setSimulationInteractionMode(false);
    }

    /** Applique l’état courant de toutes les cartes (sorties puis entrées / afficheurs). */
    syncAll(): void {
        for (const binding of this.runningBindings()) binding.onPinChange?.({ kind: "sync" });
        this.poll();
    }

    /**
     * Charge une image disque raw (`.img`) dans la microSD liée à `figureId`.
     * L’image est conservée tant que la pièce reste sur le plan (recâblage, stop / run).
     * @returns `true` si une carte SD a été trouvée et chargée.
     */
    loadSdDiskImage(figureId: string, image: Uint8Array): boolean {
        const binding = this.sdCard(figureId);
        if (!binding) return false;
        binding.device.loadImage(image);
        return true;
    }

    /** Exporte l’image disque de la microSD liée à `figureId` (copie). */
    exportSdDiskImage(figureId: string): Uint8Array | undefined {
        return this.sdCard(figureId)?.device.exportImage();
    }

    /**
     * Applique des snapshots worker (GPIO High/Low) aux sorties simples (LED, RGB, segments).
     * I²C / SPI / NeoPixel passent par {@link applyWorkerDeviceStates}.
     */
    applySnapshotOutputs(snapshots: SimBoardPinSnapshot[]): void {
        for (const snap of snapshots) {
            const boardBindings = this.bindings.forMcu(snap.figureId);
            for (const pin of snap.digital) {
                const high = pin.state === "High" || pin.state === "InputPullUp";
                for (const binding of boardBindings) {
                    binding.applySnapshotPin?.(pin.port as AvrGpioPortName, pin.bit, high);
                }
            }
        }
    }

    /** Applique l’état des afficheurs / NeoPixel poussé par le worker. */
    applyWorkerDeviceStates(states: WorkerDeviceState[]): void {
        for (const state of states) {
            for (const binding of this.bindings.all()) binding.applyWorkerState?.(state);
        }
    }

    /** Déclare les NeoPixel du plan auprès du worker (après `attach()`). */
    mirrorNeopixelsToWorker(attachNeo: (spec: WorkerNeoSpec) => void): void {
        for (const binding of this.bindings.all()) {
            const spec = binding.neoSpec?.();
            if (spec) attachNeo(spec);
        }
    }

    /** Pousse boutons / potentiomètres vers le worker (sans boucle CPU côté UI). */
    mirrorInputsToWorker(sink: WorkerInputSink): void {
        for (const binding of this.bindings.all()) binding.mirrorInput?.(sink);
    }

    private dispatch(mcuFigureId: string, change: PinChange): void {
        for (const binding of this.bindings.forMcu(mcuFigureId)) binding.onPinChange?.(change);
    }

    private poll(): void {
        for (const binding of this.runningBindings()) binding.poll?.();
    }

    /** Liaisons dont la carte a un runner local (le worker exclusif pilote les autres). */
    private runningBindings(): DeviceBinding[] {
        return this.bindings.all().filter((binding) => binding.mcu.avr ?? binding.mcu.rp);
    }

    private rebuildBindings(): void {
        this.releaseBindings();
        this.bindings.clear();

        const figures = this.editor.canvas.getFigures?.()?.data ?? [];
        this.persistent.retain(new Set(figures.map((fig: { getId(): unknown }) => String(fig.getId()))));
        const table = this.editor.getMcuPinConnectionTable();
        const netlist = buildEditorNetlist(figures, table);
        this.services.netlist = netlist;
        new BindingCollector(this.services, this.emulator, (id) => this.getFigure(id)).collect(table);

        const emit = this.services.emitFault;
        emitRailShortFaults(netlist, emit);
        const loadMa = this.bindings.all().reduce((sum, binding) => sum + (binding.loadMa ?? 0), 0);
        emitRailBudgetFaults(netlist, loadMa, emit);

        for (const binding of this.bindings.all()) binding.attach?.();
        this.wireIrRemotes(figures);
        this.markHitTargets(figures);
    }

    private releaseBindings(): void {
        for (const off of this.irRemoteCleanups) off();
        this.irRemoteCleanups = [];
        for (const binding of this.bindings.all()) binding.detach?.();
    }

    /** Télécommandes IR : chaque touche est diffusée à tous les récepteurs du plan. */
    private wireIrRemotes(figures: readonly unknown[]): void {
        const receivers = this.bindings.ofType(IrReceiverBinding);
        if (receivers.length === 0) return;
        for (const fig of figures) {
            if (!(fig instanceof ComponentFigure)) continue;
            const info = fig.getComponentInfo();
            if (!isWokwiComponent(info) || info.key !== "irRemote") continue;
            const overlay = fig.getOverlayElement();
            const onPress = (ev: Event) => {
                const code = Number((ev as CustomEvent<{ irCode?: number }>).detail?.irCode ?? 0) & 0xff;
                for (const receiver of receivers) receiver.transmit(code);
            };
            overlay.addEventListener("button-press", onPress);
            this.irRemoteCleanups.push(() => overlay.removeEventListener("button-press", onPress));
        }
    }

    /**
     * Clics / molette autorisés sur les overlays d’entrée.
     * Pour Fritzing : pose aussi le cadran ± dès le run, même si le fil ADC n’est pas encore tiré.
     */
    private markHitTargets(figures: readonly unknown[]): void {
        const hitIds = new Set(this.bindings.all().filter((b) => b.hitTarget).map((b) => b.figureId));
        for (const fig of figures) {
            if (!(fig instanceof ComponentFigure)) continue;
            const info = fig.getComponentInfo();
            if (isFritzingComponent(info)) {
                const profile = resolveFritzingSim(info);
                if (profile) {
                    attachFritzingSurface(fig.getOverlayElement(), profile);
                    if (fritzingNeedsHitTarget(profile.kind)) hitIds.add(String(fig.getId()));
                }
            } else if (isWokwiComponent(info) && wokwiNeedsHitTarget(info.key)) {
                attachWokwiSimControls(fig.getOverlayElement(), info.key);
                hitIds.add(String(fig.getId()));
            }
            fig.setSimulationHitTarget(hitIds.has(String(fig.getId())));
        }
    }

    private sdCard(figureId: string): SdCardBinding | undefined {
        return this.bindings.ofType(SdCardBinding).find((binding) => binding.figureId === figureId);
    }

    private getFigure(figureId: string): ComponentFigure | undefined {
        const fig = this.editor.canvas.getFigure(figureId);
        return fig instanceof ComponentFigure ? fig : undefined;
    }

    /** Marque les overlays MCU pour les défauts rail / fusible (feedback pédagogique). */
    private markMcuFaultFromBridge(fault: BridgeFault): void {
        const visual = faultVisualForCode(fault.code, fault.message);
        if (!visual) return;
        for (const figure of this.mcuFigures()) {
            setComponentFaultVisual(figure.getOverlayElement(), visual);
        }
    }

    private clearMcuFaultVisuals(): void {
        for (const figure of this.mcuFigures()) {
            setComponentFaultVisual(figure.getOverlayElement(), null);
        }
    }

    private mcuFigures(): ComponentFigure[] {
        const figures = this.editor.canvas.getFigures?.()?.data ?? [];
        return figures.filter((fig: unknown): fig is ComponentFigure =>
            fig instanceof ComponentFigure && isMicrocontrollerBoard(fig.getComponentInfo()));
    }
}

function faultVisualForCode(code: string, message: string): SimFaultVisual | null {
    if (code === "fuse-blown") return { kind: "blown", message };
    if (code === "rail-overload") return { kind: "overload", message };
    if (code === "rail-short" || code === "gpio-short") return { kind: "short", message };
    return null;
}
