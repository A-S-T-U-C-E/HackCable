import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../src/editor/component-figure", () => ({
    ComponentFigure: class {
        sketch = "";
        constructor(private readonly id: string, private readonly info: Record<string, unknown>) {}
        getId() { return this.id; }
        getComponentInfo() { return this.info; }
        getSketch() { return this.sketch; }
        setSketch(code: string) { this.sketch = code; }
    },
}));
vi.mock("../../src/panels/component", () => ({ isMicrocontrollerBoard: () => true }));

import { ComponentFigure } from "../../src/editor/component-figure";
import { HackCableEvents, type SimulationState } from "../../src/api/events";
import { ProjectApi } from "../../src/api/project";
import { SimulationApi } from "../../src/api/simulation";
import { TypedEmitter } from "../../src/utils/typed-emitter";

const Figure = ComponentFigure as unknown as new (id: string, info: Record<string, unknown>) => ComponentFigure;
const uno = () => new Figure("uno", { source: "wokwi", key: "arduinoUno", name: "Arduino Uno", id: 1 });
const pico = () => new Figure("pico", { source: "wokwi", key: "nanoRp2040", name: "Nano RP2040", id: 2 });

function setup(figures: ComponentFigure[]) {
    const emulator = {
        paused: false,
        runners: new Map<string, unknown>(),
        loaded: [] as string[],
        compileAndLoadBoard: vi.fn(async (id: string) => (id === "bad" ? { hex: "", stderr: "erreur" } : { hex: ":00", stderr: "" })),
        loadCodeForBoard: vi.fn((id: string) => emulator.loaded.push(`hex:${id}`)),
        loadUf2ForBoard: vi.fn((id: string) => emulator.loaded.push(`uf2:${id}`)),
        loadRp2040HexForBoard: vi.fn((id: string) => emulator.loaded.push(`rphex:${id}`)),
        hasFirmware: () => true,
        isPaused: () => emulator.paused,
        setPaused: (p: boolean) => { emulator.paused = p; },
        run: vi.fn(() => { emulator.runners.set("uno", {}); }),
        stop: vi.fn(),
        getActiveRunners: () => emulator.runners,
        stepMilliseconds: vi.fn(),
    };
    const bridge = {
        isAttached: false,
        attach: vi.fn(() => { bridge.isAttached = true; }),
        detach: vi.fn(() => { bridge.isAttached = false; }),
        syncAll: vi.fn(),
    };
    const editor = { canvas: { getFigures: () => ({ data: figures }) } };
    const events = new HackCableEvents();
    const states: SimulationState[] = [];
    events.on("simulation:state", ({ state }) => states.push(state));
    const api = new SimulationApi(editor as never, emulator as never, bridge as never, events);
    return { api, emulator, bridge, states, events };
}

const file = (name: string) => ({
    name,
    text: async () => ":00000001FF",
    arrayBuffer: async () => new ArrayBuffer(4),
});

describe("TypedEmitter", () => {
    it("isole un écouteur qui lève et gère once / off", () => {
        const emitter = new TypedEmitter<{ ping: number }>();
        const seen: number[] = [];
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        emitter.on("ping", () => { throw new Error("boom"); });
        emitter.once("ping", (n) => seen.push(n * 10));
        const off = emitter.on("ping", (n) => seen.push(n));
        emitter.emit("ping", 1);
        off();
        emitter.emit("ping", 2);
        expect(seen).toEqual([10, 1]);
        expect(emitter.listenerCount("ping")).toBe(1);
    });
});

describe("SimulationApi", () => {
    beforeEach(() => vi.restoreAllMocks());

    it("compileAll : aucun MCU, RP2040 seul, puis bilan par carte", async () => {
        expect((await setup([]).api.compileAll()).status).toBe("noBoard");
        expect((await setup([pico()]).api.compileAll()).status).toBe("rp2040Only");

        const bad = new Figure("bad", { source: "wokwi", key: "arduinoUno", name: "Uno KO", id: 3 });
        const { api } = setup([uno(), pico(), bad]);
        const progress: string[] = [];
        const result = await api.compileAll((p) => progress.push(`${p.index + 1}/${p.total}`));
        expect(progress).toEqual(["1/2", "2/2"]);
        expect(result).toMatchObject({ status: "done", okCount: 1, failCount: 1 });
    });

    it("loadFirmwareFile : UF2 vers la RP2040, HEX vers l’AVR", async () => {
        const { api, emulator, events } = setup([uno(), pico()]);
        const loaded: string[] = [];
        events.on("firmware:loaded", ({ kind }) => loaded.push(kind));
        expect(await api.loadFirmwareFile(file("blink.uf2"))).toMatchObject({ figureId: "pico", kind: "uf2" });
        expect(await api.loadFirmwareFile(file("blink.hex"))).toMatchObject({ figureId: "uno", kind: "hex" });
        expect(await api.loadFirmwareFile(file("blink.hex"), "pico")).toMatchObject({ kind: "rp2040-hex" });
        expect(emulator.loaded).toEqual(["uf2:pico", "hex:uno", "rphex:pico"]);
        expect(loaded).toEqual(["uf2", "hex", "rp2040-hex"]);
    });

    it("step crée les runners en pause et n’attache qu’une fois", () => {
        const { api, bridge, emulator, states } = setup([uno()]);
        api.step(5);
        expect(emulator.run).toHaveBeenCalledTimes(1);
        expect(emulator.stepMilliseconds).toHaveBeenCalledWith(5);
        expect(bridge.attach).toHaveBeenCalledTimes(1);
        expect(bridge.syncAll).not.toHaveBeenCalled();
        api.step(1);
        expect(bridge.syncAll).toHaveBeenCalledTimes(1);
        expect(states).toEqual(["paused", "paused"]);
    });

    it("run / togglePause / stop émettent l’état", () => {
        const { api, states } = setup([uno()]);
        api.run();
        expect(api.togglePause()).toBe(true);
        api.togglePause();
        api.stop();
        expect(states).toEqual(["running", "paused", "running", "stopped"]);
    });
});

describe("ProjectApi.openText", () => {
    const project = (empty: boolean) => {
        const editor = {
            isWorkspaceEmpty: () => empty,
            loadEditorSaveData: vi.fn(() => ({ ok: true, restoredParts: 0, missingParts: [], droppedConnections: 0 })),
        };
        const catalog = { rebuildFromCatalogAsync: vi.fn(async () => undefined) };
        return { api: new ProjectApi(editor as never, catalog, new HackCableEvents()), editor };
    };
    const valid = JSON.stringify({ figures: [], connections: [] });

    it("signale JSON invalide et forme invalide", async () => {
        const { api } = project(true);
        expect(await api.openText("{", async () => "replace")).toEqual({ status: "invalidJson" });
        expect(await api.openText("[1]", async () => "replace")).toEqual({ status: "invalidShape" });
    });

    it("ne demande le mode que si le plan n’est pas vide", async () => {
        const chooser = vi.fn(async () => "append" as const);
        const empty = project(true);
        expect((await empty.api.openText(valid, chooser)).status).toBe("loaded");
        expect(chooser).not.toHaveBeenCalled();

        const busy = project(false);
        await busy.api.openText(valid, chooser);
        expect(busy.editor.loadEditorSaveData).toHaveBeenCalledWith(expect.anything(), "append");
        expect(await busy.api.openText(valid, async () => "cancel")).toEqual({ status: "cancelled" });
    });
});
