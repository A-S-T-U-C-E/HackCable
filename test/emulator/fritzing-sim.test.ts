import { describe, expect, it, vi } from "vitest";
import { PinState } from "avr8js";
import { buildNetlist, type EmulatorManager } from "librecircuit";
import type { FritzingComponentInfo } from "../../src/components/catalog-types";
import { deviceAdapterFor } from "../../src/emulator/bridge/adapters";
import { BindingStore, PersistentDeviceState, type BridgeServices, type Endpoint } from "../../src/emulator/bridge/binding";
import {
    resolveFritzingSim,
    type FritzingPinLike,
    type FritzingSimKind,
    type FritzingSimProfile,
} from "../../src/emulator/bridge/fritzing-sim";
import { attachFritzingSurface, attachWokwiSimControls, wokwiNeedsHitTarget, wokwiSensorProfile } from "../../src/emulator/bridge/fritzing-surface";
import { McuDrive } from "../../src/emulator/bridge/mcu-drive";
import { QuadratureEncoder } from "../../src/emulator/bridge/devices/inputs";
import type { ComponentFigure } from "../../src/editor/component-figure";

const pins = (...names: string[]): FritzingPinLike[] => names.map((name, i) => ({ id: `connector${i}`, name }));
const surface = (kind: FritzingSimKind): FritzingSimProfile => ({ kind, adapterKey: kind, pins: {} });

function fritzingInfo(name: string, family: string, pinNames: string[]): FritzingComponentInfo {
    return {
        id: 10001,
        source: "fritzing",
        moduleId: `${name}-${family}-${pinNames.join("_")}`,
        name,
        description: "",
        category: "Output",
        family,
        fzpPath: "",
        fzpSha: "",
        breadboardSvgUrl: "",
        physicalWidthInches: 0.2,
        physicalHeightInches: 0.4,
        viewBoxWidth: 20,
        viewBoxHeight: 40,
        pins: pinNames.map((pinName, i) => ({ id: `connector${i}`, name: pinName, x: 0, y: 0 })),
    } as FritzingComponentInfo;
}

describe("resolveFritzingSim", () => {
    it("reconnaît LED, bouton, interrupteur, potentiomètre, buzzer, servo et résistance", () => {
        expect(resolveFritzingSim({ name: "Red LED - 5mm", family: "LED", pins: pins("cathode", "anode") }))
            .toMatchObject({ kind: "led", adapterKey: "led", pins: { CONNECTOR0: "C", CONNECTOR1: "A" }, color: "#ff3b30" });
        expect(resolveFritzingSim({ name: "Pushbutton", family: "Switch", pins: pins("leg0", "leg1") })?.kind).toBe("pushbutton");
        expect(resolveFritzingSim({ name: "Toggle Switch", family: "Switch - 3 pin", pins: pins("O", "P", "S") })?.kind).toBe("switch");
        expect(resolveFritzingSim({ name: "TRIMPOT", family: "sparkfun Trimpot", pins: pins("CCW", "CW", "WIPER") })?.pins)
            .toEqual({ CONNECTOR2: "WIPER" });
        expect(resolveFritzingSim({ name: "Buzzer 12mm", family: "sparkfun Buzzer", pins: pins("1", "2") })?.kind).toBe("buzzer");
        expect(resolveFritzingSim({ name: "Dagu DGServo 9g", family: "Dagu DGServo 9g", pins: pins("gnd", "vcc", "pulse") })?.pins)
            .toEqual({ CONNECTOR0: "GND", CONNECTOR1: "V+", CONNECTOR2: "PWM" });
        expect(resolveFritzingSim({ name: "220 Ω Resistor", family: "Resistor", pins: pins("Pin 0", "Pin 1") })?.kind).toBe("resistor");
        expect(resolveFritzingSim({ name: "Tri-Color LED SMD", family: "sparkfun LED (RGB)", pins: pins("A", "BLU", "GRN", "RED") })?.pins)
            .toEqual({ CONNECTOR1: "B", CONNECTOR2: "G", CONNECTOR3: "R" });
    });

    it("écarte les puces et modules dont les pastilles ne collent pas au comportement", () => {
        expect(resolveFritzingSim({ name: "STP16CP05", family: "sparkfun LED Driver", pins: pins("SDI", "CLK", "LE") })).toBeUndefined();
        expect(resolveFritzingSim({ name: "AD5206 Digital Potentiometer", family: "IC-Poti", pins: pins(...Array.from({ length: 24 }, (_, i) => `W${i}`)) })).toBeUndefined();
        expect(resolveFritzingSim({ name: "Grove Button", family: "Grove", pins: pins("GND", "VCC", "NC", "SIG") })).toBeUndefined();
        expect(resolveFritzingSim({ name: "Basic Flex Resistor", family: "FSR", pins: pins("1", "2") })?.kind).toBe("analogSensor");
    });

    it("reconnaît afficheurs, relais, bus et capteurs", () => {
        const seg = resolveFritzingSim({ name: "7 Segment Display", family: "Character Display", pins: pins("Segment E", "Segment D", "common anode", "Segment C", "Segment DP", "Segment B", "Segment A", "common anode", "Segment F", "Segment G") });
        expect(seg).toMatchObject({ kind: "sevenSegment", commonAnode: true, pins: { CONNECTOR6: "A", CONNECTOR4: "DP", CONNECTOR2: "COM" } });
        expect(resolveFritzingSim({ name: "7 Segment 4 digits", family: "Character Display", pins: pins("A", "B", "C", "D", "E", "F", "G", "DP", "DIG1", "DIG2") })).toBeUndefined();
        expect(resolveFritzingSim({ name: "CAR RELAY", family: "relay", pins: pins("86", "87", "87A", "85", "30") })?.pins)
            .toEqual({ CONNECTOR0: "COIL1", CONNECTOR1: "NO1", CONNECTOR2: "NC1", CONNECTOR4: "P1" });
        expect(resolveFritzingSim({ name: "LCD-16X2", family: "sparkfun LCD (Text-only)", pins: pins("A", "DB0", "DB4", "DB5", "DB6", "DB7", "E", "K", "R_W", "RS") }))
            .toMatchObject({ kind: "lcd", adapterKey: "lcd1602", cols: 16 });
        expect(resolveFritzingSim({ name: "24LC256", family: "EEPROM", pins: pins("A0", "0V", "SDA - I2C Data", "SCL - I2C Clock", "+V") }))
            .toMatchObject({ kind: "eeprom24c", pins: { CONNECTOR2: "SDA", CONNECTOR3: "SCL" } });
        expect(resolveFritzingSim({ name: "microSD Socket", family: "Storage Connector", pins: pins("NC", "CS", "DI", "VCC", "SCK", "GND", "DO") })?.kind).toBe("sdCard");
        expect(resolveFritzingSim({ name: "HC-SR04 Ultrasonic Distance Sensor", family: "distance sensor", pins: pins("VCC", "TRIG", "ECHO", "GND") })?.kind).toBe("hcsr04");
        expect(resolveFritzingSim({ name: "JOYSTICK-PSP1000", family: "sparkfun Joystick", pins: pins("GND", "VCC", "X", "Y") })?.pins)
            .toEqual({ CONNECTOR2: "HORZ", CONNECTOR3: "VERT" });
        expect(resolveFritzingSim({ name: "ws2812b", family: "rgb Led", pins: pins("VDD", "DOUT", "VSS", "DIN") })?.kind).toBe("neoPixel");
    });

    it("reconnaît encodeur, pas-à-pas, LDR et thermistance", () => {
        expect(resolveFritzingSim({ name: "Rotary Encoder", family: "rotary encoder", pins: pins("EncoderPinA", "EncoderPinC", "EncoderPinB") })?.pins)
            .toEqual({ CONNECTOR0: "CLK", CONNECTOR2: "DT" });
        expect(resolveFritzingSim({ name: "Hexadecimal Rotary Encoder", family: "APEM-PT65", pins: pins("Output1Pin", "Output2Pin") })).toBeUndefined();
        expect(resolveFritzingSim({ name: "Stepper Motor - Bipolar", family: "Stepper Motor", pins: pins("D", "A", "C", "B") })?.pins)
            .toEqual({ CONNECTOR0: "B-", CONNECTOR1: "A+", CONNECTOR2: "A-", CONNECTOR3: "B+" });
        expect(resolveFritzingSim({ name: "Photocell (LDR)", family: "Photo-Resistor", pins: pins("pin 0", "pin 1") })?.adapterKey).toBe("photoresistor");
        expect(resolveFritzingSim({ name: "Temperature Sensor (Thermistor)", family: "temperature sensor", pins: pins("pin 0", "pin 1") })?.adapterKey).toBe("ntcTemperature");
    });

    it("capteur analogique générique : sortie unique ou deux pattes, bus exclus", () => {
        expect(resolveFritzingSim({ name: "LM34 Temperature Sensor", family: "temperature sensor", pins: pins("+Vs", "Vout", "GND") }))
            .toMatchObject({
                kind: "analogSensor", pins: { CONNECTOR1: "OUT" },
                asTemperature: true, tempMin: -40, tempMax: 125,
            });
        expect(resolveFritzingSim({ name: "TMP36", family: "SparkFun-Sensors-TMP36-GT9", pins: pins("+Vs", "Vout", "GND") }))
            .toMatchObject({ kind: "analogSensor", asTemperature: true, tempMin: -40, tempMax: 125 });
        expect(resolveFritzingSim({ name: "ADXL335", family: "sparkfun Accelerometer", pins: pins("COM", "ST", "VS", "XOUT", "YOUT", "ZOUT") })?.pins)
            .toEqual({ CONNECTOR3: "OUT", CONNECTOR4: "OUT", CONNECTOR5: "OUT" });
        expect(resolveFritzingSim({ name: "Basic Force Sensing Resistor (FSR)", family: "FSR", pins: pins("pin 1", "pin 2") })?.kind).toBe("analogSensor");
        expect(resolveFritzingSim({ name: "TMP102", family: "sparkfun Temperature Sensor", pins: pins("ADD0", "ALERT", "GND", "SCL", "SDA", "VCC") })).toBeUndefined();
        expect(resolveFritzingSim({ name: "Humidity and Temperature Sensor RHT03", family: "MaxDetect", pins: pins("Vcc", "Data-signal", "GND 1", "GND 2") }))
            .toMatchObject({ kind: "dht", adapterKey: "dht22" });
    });

    it("préfère le premier profil valide : bouton lumineux sans anode → bouton", () => {
        expect(resolveFritzingSim({ name: "LED Tactile Button Breakout", family: "Button", pins: pins("1", "2") })?.kind).toBe("pushbutton");
    });
});

describe("attachFritzingSurface", () => {
    it("allume le halo d’une LED et étiquette un potentiomètre", () => {
        const led = document.createElement("div") as HTMLDivElement & { value?: boolean; brightness?: number };
        attachFritzingSurface(led, { kind: "led", adapterKey: "led", pins: {}, color: "#34c759" });
        led.brightness = 0.5;
        led.value = true;
        expect(led.hasAttribute("data-sim-on")).toBe(true);
        expect(led.style.getPropertyValue("--hc-sim-glow")).toBe("#34c759");
        led.value = false;
        expect(led.hasAttribute("data-sim-on")).toBe(false);

        const pot = document.createElement("div") as HTMLDivElement & { value?: number };
        attachFritzingSurface(pot, surface("potentiometer"));
        expect(pot.querySelector(".hackCable-sim-dial")).toBeTruthy();
        expect(pot.dataset.simLabel).toBe("50 %");
        pot.value = 100;
        expect(pot.dataset.simLabel).toBe("100 %");
    });

    it("pose un cadran ± en % sur un capteur analogique générique", () => {
        const sensor = document.createElement("div") as HTMLDivElement & { value?: number };
        attachFritzingSurface(sensor, surface("analogSensor"));
        const dial = sensor.querySelector(".hackCable-sim-dial");
        expect(dial?.textContent).toContain("50 %");
        dial!.querySelector("button:first-of-type")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(Number(sensor.value)).toBe(45);
        expect(sensor.dataset.simLabel).toBe("45 %");
    });

    it("pose un cadran ± en cm sur un HC-SR04 et change la distance au clic", () => {
        const sonar = document.createElement("div") as HTMLDivElement & { value?: number };
        const host = document.createElement("div");
        host.className = "hackCable-wokwi-overlay";
        host.append(sonar);
        const profile = wokwiSensorProfile("hcsr04");
        expect(profile?.kind).toBe("hcsr04");
        expect(wokwiNeedsHitTarget("hcsr04")).toBe(true);
        expect(wokwiNeedsHitTarget("potentiometer")).toBe(true);
        expect(wokwiNeedsHitTarget("led")).toBe(false);
        attachFritzingSurface(sonar, profile!);
        expect(sonar.querySelector(".hackCable-sim-sonar")).toBeNull();
        const panel = host.querySelector(".hackCable-sim-sonar");
        const slider = panel?.querySelector("input[type=range]") as HTMLInputElement;
        expect(panel?.textContent).toContain("100 cm");
        slider.value = "110";
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        expect(Number(sonar.value)).toBe(110);
        expect(sonar.dataset.simLabel).toBe("110 cm");
        slider.value = "100";
        slider.dispatchEvent(new Event("input", { bubbles: true }));
        expect(Number(sonar.value)).toBe(100);
    });

    it("pose un cadran sur la photorésistance et le HX711 Wokwi", () => {
        const photo = document.createElement("div") as HTMLDivElement & { value?: number };
        const photoHost = document.createElement("div");
        photoHost.className = "hackCable-wokwi-overlay";
        photoHost.append(photo);
        expect(wokwiSensorProfile("photoresistor")?.kind).toBe("ldr");
        attachWokwiSimControls(photo, "photoresistor");
        const photoDial = photoHost.querySelector(".hackCable-sim-dial");
        expect(photoDial?.textContent).toContain("50 % lumière");
        photoDial!.querySelector("button:last-of-type")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(Number(photo.value)).toBe(55);

        const scale = document.createElement("div") as HTMLDivElement & { value?: number };
        const scaleHost = document.createElement("div");
        scaleHost.className = "hackCable-wokwi-overlay";
        scaleHost.append(scale);
        attachWokwiSimControls(scale, "hx711");
        const scaleDial = scaleHost.querySelector(".hackCable-sim-dial");
        expect(scaleDial?.textContent).toContain("0 g");
        scaleDial!.querySelector("button:last-of-type")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(Number(scale.value)).toBe(100);
    });

    it("bascule le PIR Wokwi au clic et allume le halo", () => {
        const pir = document.createElement("div") as HTMLDivElement & { value?: number };
        const host = document.createElement("div");
        host.className = "hackCable-wokwi-overlay";
        host.append(pir);
        attachWokwiSimControls(pir, "pirMotion");
        host.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(pir.hasAttribute("data-sim-on")).toBe(true);
        expect(Number(pir.value)).toBe(90);
        host.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(pir.hasAttribute("data-sim-on")).toBe(false);
        expect(Number(pir.value)).toBe(10);
    });

    it("pose un cadran ± en °C (−40…125) sur un TMP36", () => {
        const sensor = document.createElement("div") as HTMLDivElement & { value?: number; temperature?: number };
        attachFritzingSurface(sensor, {
            ...surface("analogSensor"),
            asTemperature: true, tempMin: -40, tempMax: 125,
        });
        const dial = sensor.querySelector(".hackCable-sim-dial");
        expect(dial?.textContent).toContain("25 °C");
        expect(sensor.temperature).toBe(25);
        dial!.querySelector("button:last-of-type")!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(Number(sensor.value)).toBe(30);
        expect(sensor.dataset.simLabel).toBe("30 °C");
    });

    it("émet button-press / button-release et bascule un interrupteur au clic", () => {
        const button = document.createElement("div") as HTMLDivElement & { pressed?: boolean };
        button.setPointerCapture = vi.fn();
        attachFritzingSurface(button, surface("pushbutton"));
        const events: string[] = [];
        button.addEventListener("button-press", () => events.push("press"));
        button.addEventListener("button-release", () => events.push("release"));
        button.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1 }));
        expect(button.pressed).toBe(true);
        button.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
        expect(events).toEqual(["press", "release"]);

        const sw = document.createElement("div") as HTMLDivElement & { value?: number };
        attachFritzingSurface(sw, surface("switch"));
        sw.click();
        expect(sw.value).toBe(1);
        expect(sw.dataset.simLabel).toBe("ON");
    });

    it("décode le chiffre d’un 7 segments (anode commune = segment bas) et le texte d’un LCD", () => {
        const seg = document.createElement("div") as HTMLDivElement & { values?: number[] };
        attachFritzingSurface(seg, { ...surface("sevenSegment"), commonAnode: true });
        // « 2 » = A B D E G allumés → broches basses en anode commune
        seg.values = [0, 0, 1, 0, 0, 1, 0, 1];
        expect(seg.dataset.simLabel).toBe("2");

        const lcd = document.createElement("div") as HTMLDivElement & { text?: string };
        attachFritzingSurface(lcd, { ...surface("lcd"), cols: 4 });
        lcd.text = "Hi  you!";
        expect(lcd.dataset.simLabel).toBe("Hi  \nyou!");
    });
});

describe("QuadratureEncoder", () => {
    it("émet la séquence de Gray d’un cran, un quart par rafraîchissement, dans le bon sens", () => {
        const inputs = new Map<number, boolean>();
        const port = { pinState: () => PinState.Input, setPin: (bit: number, high: boolean) => inputs.set(bit, high) };
        const runner = { portB: port, portC: port, portD: port, adc: { channelValues: [] }, cpu: { cycles: 0 } };
        const emulator = { getRunner: () => runner, getRp2040Runner: () => undefined } as unknown as EmulatorManager;
        const overlay = document.createElement("div");
        const services = { overlay: () => overlay, emitFault: vi.fn(), netlist: undefined, bindings: new BindingStore(), persistent: new PersistentDeviceState() };
        const encoder = new QuadratureEncoder(services, new McuDrive(emulator, "uno", "avr"), "enc", overlay);
        encoder.a = { port: "B", bit: 0 };
        encoder.b = { port: "B", bit: 1 };
        encoder.attach();
        const levels = () => `${Number(inputs.get(0))}${Number(inputs.get(1))}`;
        expect(levels()).toBe("11");

        overlay.dispatchEvent(new Event("rotate-cw"));
        const seen: string[] = [];
        for (let i = 0; i < 5; i++) {
            encoder.poll();
            seen.push(levels());
        }
        expect(seen).toEqual(["01", "00", "10", "11", "11"]);

        overlay.dispatchEvent(new Event("rotate-ccw"));
        encoder.poll();
        expect(levels()).toBe("10");
        encoder.detach();
    });
});

describe("deviceAdapterFor (Fritzing)", () => {
    function setup(info: FritzingComponentInfo) {
        const portB = { states: new Map<number, PinState>(), pinState(bit: number) { return this.states.get(bit) ?? PinState.Input; }, setPin: vi.fn() };
        const runner = { portB, portC: portB, portD: portB, adc: { channelValues: [] as number[] }, cpu: { cycles: 0 } };
        const emulator = { getRunner: () => runner, getRp2040Runner: () => undefined } as unknown as EmulatorManager;
        const overlay = document.createElement("div");
        const services: BridgeServices = {
            overlay: () => overlay,
            emitFault: vi.fn(),
            netlist: undefined,
            bindings: new BindingStore(),
            persistent: new PersistentDeviceState(),
        };
        const mcu = new McuDrive(emulator, "uno", "avr");
        const endpoint = (port: string): Endpoint => ({
            mcu,
            mcuPinKey: "13",
            drive: { port: "B", bit: 5 },
            adcChannel: undefined,
            figure: {} as ComponentFigure,
            figureId: "fz1",
            info,
            overlay,
            pin: port.toUpperCase(),
            port,
        });
        return { services, overlay, portB, endpoint };
    }

    it("pilote le halo d’une LED Fritzing depuis la broche MCU", () => {
        const info = fritzingInfo("Red LED - 5mm", "LED", ["cathode", "anode"]);
        const { services, overlay, portB, endpoint } = setup(info);
        const adapter = deviceAdapterFor(info);
        expect(adapter?.kind).toBe("device");
        if (adapter?.kind !== "device") return;

        adapter.bind(endpoint("connector1"), services);
        const [binding] = services.bindings.all();
        portB.states.set(5, PinState.High);
        binding!.onPinChange?.({ kind: "avr", port: "B" });
        expect(overlay.dataset.simKind).toBe("led");
        expect(overlay.hasAttribute("data-sim-on")).toBe(true);
    });

    it.each([
        ["côté anode", "connector1", "connector0"],
        ["côté cathode", "connector0", "connector1"],
    ])("trouve la résistance série %s (fil résistance ↔ LED hors table MCU)", (_label, ledToMcu, ledToR) => {
        const info = fritzingInfo("Red LED - 5mm", "LED", ["cathode", "anode"]);
        const { services, overlay, portB, endpoint } = setup(info);
        const netlist = buildNetlist({
            parts: [
                { id: "uno", type: "mcu", role: "mcu" },
                { id: "fz1", type: info.name },
                { id: "r1", type: "220 Ω Resistor" },
            ],
            wires: [
                { id: "w0", a: { partId: "uno", pin: "13" }, b: { partId: "fz1", pin: ledToMcu } },
                { id: "w1", a: { partId: "fz1", pin: ledToR }, b: { partId: "r1", pin: "connector0" } },
                { id: "w2", a: { partId: "r1", pin: "connector1" }, b: { partId: "uno", pin: "GND.1" } },
            ],
        });
        const adapter = deviceAdapterFor(info);
        if (adapter?.kind !== "device") throw new Error("LED Fritzing non simulée");
        adapter.bind(endpoint(ledToMcu), { ...services, netlist });
        const [binding] = services.bindings.all();
        portB.states.set(5, PinState.High);
        binding!.onPinChange?.({ kind: "avr", port: "B" });
        expect(services.emitFault).not.toHaveBeenCalled();
        expect(overlay.title).toContain("(220 Ω)");
        expect(overlay.classList.contains("hackCable-led-burned")).toBe(false);
    });

    it("traverse une résistance Fritzing et ignore une pièce non simulée", () => {
        expect(deviceAdapterFor(fritzingInfo("Resistor", "Resistor", ["Pin 0", "Pin 1"]))).toEqual({ kind: "pass-through" });
        expect(deviceAdapterFor(fritzingInfo("HCMS-29xx", "LED Display", ["VLED", "Data In", "RS"]))).toBeUndefined();
    });
});
