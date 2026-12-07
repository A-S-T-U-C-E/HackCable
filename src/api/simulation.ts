/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file `hc.simulation` : cartes, sketchs, compilation, firmware, exécution, série, sondes.
 */
import type {
    CompileBoardOptions,
    EmulatorManager,
    PushSketchOptions,
    PushSketchResult,
    SimulatableBoardRef,
} from "librecircuit";
import { ComponentFigure } from "../editor/component-figure";
import type { Editor } from "../editor/editor";
import { avrMcuKindForBoard } from "../emulator/avr-mcu-kind";
import { mcuFamilyOf } from "../emulator/board-family";
import type { SimulationBridge } from "../emulator/simulation-bridge";
import { isMicrocontrollerBoard } from "../panels/component";
import type { FirmwareKind, HackCableEvents, SimulationState } from "./events";

/** Fichier firmware (un `File` du navigateur convient). */
export type FirmwareFile = Pick<File, "name" | "text" | "arrayBuffer">;

export type FirmwareLoadResult = { figureId: string; boardName: string; kind: FirmwareKind };

export type CompileProgress = { figureId: string; boardName: string; index: number; total: number };

export type BoardCompileReport = {
    figureId: string;
    boardName: string;
    ok: boolean;
    /** Sortie d’erreur du compilateur ou message d’exception (peut être vide). */
    message: string;
};

export type CompileAllResult =
    | { status: "noBoard" }
    /** Seulement des cartes RP2040 : il faut charger un UF2 (pas de compilation en ligne). */
    | { status: "rp2040Only" }
    | { status: "done"; reports: BoardCompileReport[]; okCount: number; failCount: number };

const NO_FIRMWARE = "Aucun firmware chargé. Compilez au moins une carte d’abord.";

export class SimulationApi {
    constructor(
        private readonly editor: Editor,
        private readonly emulator: EmulatorManager,
        private readonly bridge: SimulationBridge,
        private readonly events: HackCableEvents,
    ) {}

    // —— Cartes et sketchs ————————————————————————————————————————

    /** Cartes MCU présentes sur le plan (cibles pour `pushSketch`). */
    listBoards(): SimulatableBoardRef[] {
        return this.mcuFigures().map((figure) => {
            const info = figure.getComponentInfo();
            return {
                figureId: String(figure.getId()),
                componentId: info.id,
                boardName: info.name,
                source: info.source === "fritzing" ? "fritzing" : "wokwi",
            };
        });
    }

    getSketch(figureId: string): string | undefined {
        return this.resolveBoard(figureId, { optional: true })?.getSketch();
    }

    /** @throws Si la carte est introuvable. */
    setSketch(figureId: string, code: string): void {
        this.resolveBoard(figureId).setSketch(code);
    }

    /**
     * Injecte un sketch depuis un hôte externe (compile ± run).
     * @param code - Source Arduino générée.
     * @param options - Cible, compile, démarrage.
     */
    async pushSketch(code: string, options: PushSketchOptions = {}): Promise<PushSketchResult> {
        const doCompile = options.compile !== false;
        const doRun = options.run ?? doCompile;
        const figure = this.resolveBoard(options.figureId);
        const figureId = String(figure.getId());
        const boardName = figure.getComponentInfo().name;
        if (options.saveSketch !== false) figure.setSketch(code);
        if (!doCompile) return { figureId, boardName, running: this.isRunning() };

        const compile = await this.compileFigure(figure, code);
        const ok = Boolean(compile.hex?.trim());
        if (!ok || !doRun) {
            if (!ok) this.stop();
            return { figureId, boardName, compile, running: false };
        }
        this.run();
        return { figureId, boardName, compile, running: true };
    }

    /** Compile le sketch d’une carte (stocké ou fourni) sans démarrer. */
    async compileBoard(options: CompileBoardOptions = {}) {
        const figure = this.resolveBoard(options.figureId);
        if (options.code !== undefined && options.saveSketch !== false) figure.setSketch(options.code);
        const compile = await this.compileFigure(figure, options.code ?? figure.getSketch());
        return { figureId: String(figure.getId()), boardName: figure.getComponentInfo().name, compile };
    }

    /**
     * Compile toutes les cartes AVR du plan, une par une.
     * Les cartes RP2040 sont ignorées (firmware UF2 à charger).
     */
    async compileAll(onProgress?: (progress: CompileProgress) => void): Promise<CompileAllResult> {
        const boards = this.mcuFigures();
        if (boards.length === 0) return { status: "noBoard" };
        const avrBoards = boards.filter((board) => mcuFamilyOf(board.getComponentInfo()) === "avr");
        if (avrBoards.length === 0) return { status: "rp2040Only" };

        const reports: BoardCompileReport[] = [];
        for (const [index, board] of avrBoards.entries()) {
            const figureId = String(board.getId());
            const boardName = board.getComponentInfo().name;
            onProgress?.({ figureId, boardName, index, total: avrBoards.length });
            try {
                const compile = await this.compileFigure(board, board.getSketch());
                reports.push({ figureId, boardName, ok: Boolean(compile.hex?.trim()), message: (compile.stderr || "").trim() });
            } catch (error) {
                reports.push({ figureId, boardName, ok: false, message: error instanceof Error ? error.message : String(error) });
            }
        }
        const okCount = reports.filter((report) => report.ok).length;
        return { status: "done", reports, okCount, failCount: reports.length - okCount };
    }

    // —— Firmware précompilé ——————————————————————————————————————

    loadHex(figureId: string, hex: string): void {
        const figure = this.resolveBoard(figureId);
        this.emulator.loadCodeForBoard(figureId, hex, { mcu: avrMcuKindForBoard(figure.getComponentInfo().name) });
        this.emitFirmware(figure, "hex");
    }

    loadUf2(figureId: string, uf2: Uint8Array): void {
        const figure = this.resolveBoard(figureId);
        this.emulator.loadUf2ForBoard(figureId, uf2);
        this.emitFirmware(figure, "uf2");
    }

    loadRp2040Hex(figureId: string, hex: string): void {
        const figure = this.resolveBoard(figureId);
        this.emulator.loadRp2040HexForBoard(figureId, hex);
        this.emitFirmware(figure, "rp2040-hex");
    }

    /**
     * Charge un fichier `.hex` / `.uf2` dans la carte adaptée.
     * Sans `figureId` : la seule carte, sinon une RP2040 pour un UF2 et une AVR pour un HEX.
     * @throws Si aucune carte n’est sur le plan, ou si le firmware est refusé.
     */
    async loadFirmwareFile(file: FirmwareFile, figureId?: string): Promise<FirmwareLoadResult> {
        const isUf2 = file.name.toLowerCase().endsWith(".uf2");
        const target = figureId ? this.resolveBoard(figureId) : this.firmwareTarget(isUf2);
        const id = String(target.getId());
        const rp2040 = mcuFamilyOf(target.getComponentInfo()) === "rp2040";
        let kind: FirmwareKind;
        if (isUf2) {
            this.loadUf2(id, new Uint8Array(await file.arrayBuffer()));
            kind = "uf2";
        } else if (rp2040) {
            this.loadRp2040Hex(id, await file.text());
            kind = "rp2040-hex";
        } else {
            this.loadHex(id, await file.text());
            kind = "hex";
        }
        return { figureId: id, boardName: target.getComponentInfo().name, kind };
    }

    hasFirmware(): boolean {
        return this.emulator.hasFirmware();
    }

    // —— Exécution ——————————————————————————————————————————————

    /** @throws Si aucun firmware n’a été chargé. */
    run(): void {
        this.emulator.run();
        this.bridge.attach();
        this.emitState();
    }

    stop(): void {
        this.emulator.stop();
        this.bridge.detach();
        this.emitState();
    }

    setPaused(paused: boolean): void {
        this.emulator.setPaused(paused);
        this.emitState();
    }

    /** @returns `true` si la simulation est désormais en pause. */
    togglePause(): boolean {
        const paused = !this.emulator.isPaused();
        this.setPaused(paused);
        return paused;
    }

    /** `true` si aucune simulation active ou toutes les cartes en pause. */
    isPaused(): boolean {
        return this.emulator.isPaused();
    }

    /** `true` si le bridge est attaché et au moins une carte tourne. */
    isRunning(): boolean {
        return this.bridge.isAttached && this.emulator.hasFirmware() && !this.emulator.isPaused();
    }

    state(): SimulationState {
        if (!this.bridge.isAttached) return "stopped";
        return this.emulator.isPaused() ? "paused" : "running";
    }

    /** Nombre de cartes avec un runner actif. */
    get activeBoardCount(): number {
        return this.emulator.activeBoardCount;
    }

    activeBoardIds(): string[] {
        return [...this.emulator.getActiveRunners().keys()];
    }

    /** Avance d’environ `ms` ms puis reste en pause. */
    step(ms = 1): void {
        this.prepareStep();
        this.emulator.stepMilliseconds(ms);
        this.finishStep();
    }

    /** Avance de `count` instructions puis reste en pause. */
    stepInstructions(count = 1): void {
        this.prepareStep();
        this.emulator.stepInstructions(count);
        this.finishStep();
    }

    /** Instantanés GPIO/ADC des cartes en simulation. */
    pinSnapshots() {
        return this.emulator.getPinSnapshots();
    }

    /** @returns Désabonnement. */
    onGpio(listener: () => void): () => void {
        return this.emulator.onGpio(listener);
    }

    // —— Série, sondes, microSD ————————————————————————————————————

    /** @returns Nombre d’octets acceptés. */
    writeSerial(text: string, figureId?: string): number {
        return this.emulator.writeSerial(text, figureId);
    }

    onSerial(listener: (chunk: string, figureId: string) => void): () => void {
        return this.emulator.onSerial(listener);
    }

    /** Registre de sondes (`boardId:pinKey`, ex. `fig:D13`). */
    get probes() {
        return this.emulator.probes;
    }

    attachProbe(boardId: string, pinKey: string, label?: string) {
        return this.emulator.probes.attach(`${boardId}:${pinKey}`, label ?? pinKey);
    }

    /** @returns `true` si la sonde est désormais attachée. */
    toggleProbe(boardId: string, pinKey: string): boolean {
        const id = `${boardId}:${pinKey}`;
        if (this.emulator.probes.get(id)) {
            this.emulator.probes.detach(id);
            return false;
        }
        this.attachProbe(boardId, pinKey);
        return true;
    }

    /** @returns Désabonnement. */
    onProbeSample(listener: () => void): () => void {
        return this.emulator.events.on("probe", listener);
    }

    loadSdDiskImage(figureId: string, image: Uint8Array): boolean {
        return this.bridge.loadSdDiskImage(figureId, image);
    }

    exportSdDiskImage(figureId: string): Uint8Array | undefined {
        return this.bridge.exportSdDiskImage(figureId);
    }

    // —— Interne ————————————————————————————————————————————————

    private async compileFigure(figure: ComponentFigure, code: string) {
        const figureId = String(figure.getId());
        const compile = await this.emulator.compileAndLoadBoard(figureId, code, {
            mcu: avrMcuKindForBoard(figure.getComponentInfo().name),
        });
        if (compile.hex?.trim()) this.emitFirmware(figure, "compiled");
        return compile;
    }

    private emitFirmware(figure: ComponentFigure, kind: FirmwareKind | "compiled"): void {
        this.events.emit("firmware:loaded", {
            figureId: String(figure.getId()),
            boardName: figure.getComponentInfo().name,
            kind,
        });
    }

    private emitState(): void {
        this.events.emit("simulation:state", { state: this.state() });
    }

    private prepareStep(): void {
        if (!this.emulator.hasFirmware()) throw new Error(NO_FIRMWARE);
        // Premier pas sans run() préalable : créer les runners, en pause.
        if (this.emulator.getActiveRunners().size === 0) {
            this.emulator.run();
            this.emulator.setPaused(true);
        }
    }

    /** `attach()` synchronise déjà : un seul passage dans les deux cas. */
    private finishStep(): void {
        if (this.bridge.isAttached) this.bridge.syncAll();
        else this.bridge.attach();
        this.emitState();
    }

    private firmwareTarget(isUf2: boolean): ComponentFigure {
        const boards = this.mcuFigures();
        if (boards.length === 0) throw new Error("Aucune carte microcontrôleur sur le plan.");
        if (boards.length === 1) return boards[0]!;
        const wanted = isUf2 ? "rp2040" : "avr";
        return boards.find((board) => mcuFamilyOf(board.getComponentInfo()) === wanted) ?? boards[0]!;
    }

    private mcuFigures(): ComponentFigure[] {
        const figures = this.editor.canvas.getFigures?.()?.data ?? [];
        return figures.filter((fig: unknown): fig is ComponentFigure =>
            fig instanceof ComponentFigure && isMicrocontrollerBoard(fig.getComponentInfo()));
    }

    /**
     * Carte MCU par id, ou la première du plan.
     * @param opts - `optional: true` renvoie `undefined` au lieu de lever.
     */
    private resolveBoard(figureId?: string): ComponentFigure;
    private resolveBoard(figureId: string | undefined, opts: { optional: true }): ComponentFigure | undefined;
    private resolveBoard(figureId?: string, opts?: { optional?: boolean }): ComponentFigure | undefined {
        const boards = this.mcuFigures();
        if (figureId) {
            const match = boards.find((figure) => String(figure.getId()) === figureId);
            if (match || opts?.optional) return match;
            throw new Error(`Carte MCU introuvable : figureId=${figureId}`);
        }
        if (boards[0] || opts?.optional) return boards[0];
        throw new Error("Aucune carte microcontrôleur sur le plan. Placez un Uno/Nano (ou passez figureId).");
    }
}
