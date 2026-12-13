import { describe, expect, it, vi } from "vitest";
import { PinState } from "avr8js";
import { Ds1307Device, type EmulatorManager } from "librecircuit";
import {
    BindingStore,
    PersistentDeviceState,
    type BridgeServices,
    type DeviceBinding,
} from "../../src/emulator/bridge/binding";
import { changeTouches, McuDrive, pinRefKey } from "../../src/emulator/bridge/mcu-drive";
import {
    analogChannelFromPinKey,
    biaxialCoilFromPin,
    dipIndexFromPin,
    isCathodePin,
    ledBarIndexFromPin,
    sevenSegmentIndexFromPin,
} from "../../src/emulator/bridge/pin-mapping";
import { Ds1307Binding, LcdI2cBinding } from "../../src/emulator/bridge/devices/i2c";
import { LedOutput } from "../../src/emulator/bridge/devices/outputs";
import { RelayBinding } from "../../src/emulator/bridge/devices/multi-pin";

/** Port AVR factice : niveaux pilotés par le test, entrées forcées enregistrées. */
function fakePort() {
    const states = new Map<number, PinState>();
    const inputs = new Map<number, boolean>();
    return {
        states,
        inputs,
        pinState: (bit: number) => states.get(bit) ?? PinState.Input,
        setPin: (bit: number, high: boolean) => inputs.set(bit, high),
    };
}

function fakeEmulator(running = true) {
    const portB = fakePort();
    const runner = { portB, portC: fakePort(), portD: fakePort(), adc: { channelValues: [] as number[] }, cpu: { cycles: 0 } };
    const emulator = {
        getRunner: () => (running ? runner : undefined),
        getRp2040Runner: () => undefined,
        attachI2cDevice: vi.fn(),
        attachSpiDevice: vi.fn(),
    } as unknown as EmulatorManager;
    return { emulator, runner, portB };
}

function fakeServices(overlays: Record<string, Record<string, unknown>>): BridgeServices {
    return {
        overlay: (id) => (overlays[id] ?? null) as unknown as HTMLElement | null,
        emitFault: vi.fn(),
        netlist: undefined,
        bindings: new BindingStore(),
        persistent: new PersistentDeviceState(),
    };
}

describe("pin-mapping", () => {
    it("reconnaît segments, barres, DIP et bobines", () => {
        expect(sevenSegmentIndexFromPin("DP")).toBe(7);
        expect(ledBarIndexFromPin("A10")).toBe(9);
        expect(ledBarIndexFromPin("A11")).toBe(-1);
        expect(dipIndexFromPin("3B")).toBe(2);
        expect(isCathodePin("C3")).toBe(true);
        expect(biaxialCoilFromPin("B2-")).toEqual({ angleProp: "innerHandAngle", coil: "bm" });
    });

    it("déduit le canal ADC (Uno et Mega)", () => {
        expect(analogChannelFromPinKey("A0")).toBe(0);
        expect(analogChannelFromPinKey("A15")).toBe(15);
        expect(analogChannelFromPinKey("13")).toBeUndefined();
    });
});

describe("McuDrive", () => {
    it("lit les niveaux pilotés et force les entrées AVR", () => {
        const { emulator, portB } = fakeEmulator();
        const mcu = new McuDrive(emulator, "uno", "avr");
        portB.states.set(5, PinState.High);
        portB.states.set(4, PinState.Low);
        expect(mcu.isHigh({ port: "B", bit: 5 })).toBe(true);
        expect(mcu.isDrivenLow({ port: "B", bit: 4 })).toBe(true);
        expect(mcu.isDrivenLow({ port: "B", bit: 3 })).toBe(false);
        mcu.setInput({ port: "B", bit: 2 }, false);
        expect(portB.inputs.get(2)).toBe(false);
        expect(mcu.isHigh({ port: "G", bit: 0 })).toBe(false);
    });

    it("filtre les changements par broche", () => {
        expect(changeTouches({ kind: "avr", port: "B" }, { port: "B", bit: 1 })).toBe(true);
        expect(changeTouches({ kind: "avr", port: "D" }, { port: "B", bit: 1 })).toBe(false);
        expect(changeTouches({ kind: "rp", gpio: 25 }, { gpio: 25 })).toBe(true);
        expect(changeTouches({ kind: "sync" }, undefined)).toBe(true);
        expect(pinRefKey({ gpio: 3 })).toBe("GP3");
    });
});

describe("BindingStore / PersistentDeviceState", () => {
    const stub = (figureId: string, mcuId: string, order?: number): DeviceBinding =>
        ({ figureId, mcu: { figureId: mcuId }, order }) as unknown as DeviceBinding;

    it("dédoublonne par clé, trie par ordre puis insertion, indexe par carte", () => {
        const store = new BindingStore();
        const relay = store.ensure("k1", () => stub("relay", "m1", 10));
        store.addOnce("k2", () => stub("led", "m1"));
        expect(store.ensure("k1", () => stub("other", "m1"))).toBe(relay);
        store.addOnce("k3", () => stub("btn", "m2"));
        expect(store.all().map((b) => b.figureId)).toEqual(["led", "btn", "relay"]);
        expect(store.forMcu("m1").map((b) => b.figureId)).toEqual(["led", "relay"]);
    });

    it("conserve l’état matériel des figures présentes uniquement", () => {
        const state = new PersistentDeviceState();
        const sd = state.getOrCreate("fig-a", "sd", () => ({ image: 1 }));
        expect(state.getOrCreate("fig-a", "sd", () => ({ image: 2 }))).toBe(sd);
        state.getOrCreate("fig-b", "sd", () => ({ image: 3 }));
        state.retain(new Set(["fig-a"]));
        expect(state.getOrCreate("fig-a", "sd", () => ({ image: 4 }))).toBe(sd);
        expect(state.getOrCreate("fig-b", "sd", () => ({ image: 5 }))).toEqual({ image: 5 });
    });
});

describe("périphériques", () => {
    it("efface un LCD 20×4 avec 80 espaces", () => {
        const overlays = { lcd: {} as Record<string, unknown> };
        const { emulator } = fakeEmulator();
        const lcd = new LcdI2cBinding(fakeServices(overlays), new McuDrive(emulator, "uno", "avr"), "lcd", 0x27, 20, 4);
        lcd.reset();
        expect(overlays.lcd.text).toBe(" ".repeat(80));
    });

    it("fait avancer chaque DS1307 indépendamment", () => {
        let now = 5000;
        const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
        const overlays = { a: {}, b: {} };
        const services = fakeServices(overlays);
        const mcu = new McuDrive(fakeEmulator().emulator, "uno", "avr");
        const rtcA = new Ds1307Device(0x68);
        const rtcB = new Ds1307Device(0x68);
        const tickA = vi.spyOn(rtcA, "tickSeconds");
        const tickB = vi.spyOn(rtcB, "tickSeconds");
        const a = new Ds1307Binding(services, mcu, "a", rtcA);
        const b = new Ds1307Binding(services, mcu, "b", rtcB);
        a.poll();
        b.poll();
        now += 2000;
        a.poll();
        b.poll();
        expect(tickA).toHaveBeenCalledWith(2);
        expect(tickB).toHaveBeenCalledWith(2);
        clock.mockRestore();
    });

    it("recopie le contact du relais sur les LED NO / NC", () => {
        const overlays: Record<string, Record<string, unknown>> = { relay: {}, ledNo: {}, ledNc: {} };
        const services = fakeServices(overlays);
        const { emulator, portB } = fakeEmulator();
        const mcu = new McuDrive(emulator, "uno", "avr");
        const ledNo = services.bindings.ensure("no", () => new LedOutput(services, mcu, "ledNo", { port: "B", bit: 0 }, "8", false, 220));
        services.bindings.ensure("nc", () => new LedOutput(services, mcu, "ledNc", { port: "B", bit: 0 }, "8", false, 220));
        const relay = services.bindings.ensure("relay", () => new RelayBinding(services, mcu, "relay", ["ledNo"], ["ledNc"]));
        relay.coil = { port: "B", bit: 1 };
        relay.common = { port: "B", bit: 2 };
        portB.states.set(2, PinState.High);

        relay.poll();
        expect(overlays.ledNc!.value).toBe(true);
        expect(overlays.ledNo!.value).toBe(false);

        portB.states.set(1, PinState.High);
        relay.poll();
        expect(overlays.relay!.energized).toBe(true);
        expect(overlays.ledNo!.value).toBe(true);
        expect(overlays.ledNc!.value).toBe(false);
        expect(ledNo).toBeInstanceOf(LedOutput);
    });
});
