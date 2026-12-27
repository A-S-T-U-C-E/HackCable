/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Adaptateurs par famille : pièce du catalogue + pastille → liaison simulée.
 *
 * Wokwi : indexés par clé stable (`WokwiComponentInfo.key`). Pièces Perso : par profil.
 * Fritzing : adaptateur Wokwi du comportement résolu par `fritzing-sim.ts`.
 */
import {
    Ds1307Device,
    Eeprom24cChip,
    findSeriesResistanceOhms,
    Ili9341SpiDevice,
    isPoweredNet,
    peersOf,
    resolveI2cAddress,
    SdCardSpiDevice,
    type Netlist,
} from "librecircuit";
import {
    isFritzingComponent,
    isUserComponent,
    isWokwiComponent,
    type CatalogComponentInfo,
    type FritzingComponentInfo,
} from "../../components/catalog-types";
import type { Pca9685Element } from "../../panels/pca9685-element";
import { resolveUserPartPinName } from "../../user-parts/validate";
import { bindingKey, type BridgeServices, type Endpoint } from "./binding";
import { resolveFritzingSim } from "./fritzing-sim";
import { attachFritzingSurface } from "./fritzing-surface";
import { isAvrPin, pinRefKey } from "./mcu-drive";
import {
    biaxialCoilFromPin,
    dipIndexFromPin,
    isCathodePin,
    keypadColFromPin,
    keypadRowFromPin,
    ledBarIndexFromPin,
    parallelLcdPinFromPin,
    rgbChannelFromPin,
    sevenSegmentIndexFromPin,
    stepperCoilFromPin,
    unoDigitalPinNumber,
} from "./pin-mapping";
import { AnalogInput, DigitalInput, QuadratureEncoder, type AnalogInputMode } from "./devices/inputs";
import { Ds1307Binding, Eeprom24cBinding, LcdI2cBinding, Mpu6050Binding, OledBinding, Pca9685Binding } from "./devices/i2c";
import { KeypadBinding, ParallelLcdBinding, RelayBinding, StepperBinding } from "./devices/multi-pin";
import {
    LedOutput,
    NeoPixelOutput,
    PropertyOutput,
    RgbChannelOutput,
    SegmentOutput,
    ServoOutput,
    type NeoLayout,
} from "./devices/outputs";
import { Ili9341Binding, SdCardBinding } from "./devices/spi";
import { Dht22Binding, HcSr04Binding, Hx711Binding, IrReceiverBinding } from "./devices/timed-sensors";

/** Crée ou complète la liaison d’une pièce pour une pastille donnée. */
export type DeviceBinder = (ep: Endpoint, services: BridgeServices) => void;

export type DeviceAdapter =
    | { kind: "device"; bind: DeviceBinder }
    /** Pièce passive traversée : on poursuit vers les pièces branchées de l’autre côté. */
    | { kind: "pass-through" };

const PASS_THROUGH: DeviceAdapter = { kind: "pass-through" };

function device(bind: DeviceBinder): DeviceAdapter {
    return { kind: "device", bind };
}

type I2cHost = HTMLElement & { i2cAddress?: number };

const I2C_PINS = ["SDA", "SCL"];

/** Figures reliées à un contact du relais (hors le relais lui-même). */
function contactPeers(netlist: Netlist | undefined, relayId: string, pin: string): string[] {
    if (!netlist) return [];
    return [...new Set(peersOf(netlist, { partId: relayId, pin }).map((ep) => ep.partId))].filter((id) => id !== relayId);
}

function addDigitalInput(
    ep: Endpoint,
    s: BridgeServices,
    role: string,
    mode: ConstructorParameters<typeof DigitalInput>[5],
    options?: ConstructorParameters<typeof DigitalInput>[6],
): void {
    s.bindings.addOnce(bindingKey(ep, `${role}|${pinRefKey(ep.drive)}`), () =>
        new DigitalInput(s, ep.mcu, ep.figureId, ep.overlay, ep.drive, mode, options));
}

function addAnalogInput(ep: Endpoint, s: BridgeServices, role: string, mode: AnalogInputMode): void {
    const channel = ep.adcChannel;
    if (channel === undefined) return;
    s.bindings.addOnce(bindingKey(ep, `${role}|${channel}`), () =>
        new AnalogInput(s, ep.mcu, ep.figureId, ep.overlay, channel, mode));
}

/** Initialise `value` / `min` / `max` d’un overlay réglable s’ils sont absents. */
function initRange(overlay: HTMLElement, min: number, max: number, value: number): void {
    const el = overlay as { value?: number; min?: number; max?: number };
    if (el.value === undefined) {
        el.min = min;
        el.max = max;
        el.value = value;
    }
    el.min ??= min;
    el.max ??= max;
}

// —— Sorties ————————————————————————————————————————————————

/** Résistance série côté anode ou côté cathode (le courant traverse les deux nets). */
function ledSeriesOhms(s: BridgeServices, ep: Endpoint): number | undefined {
    const netlist = s.netlist;
    if (!netlist) return undefined;
    const ports = new Set([ep.port, ep.portOf?.("A") ?? "A", ep.portOf?.("C") ?? "C"]);
    for (const port of ports) {
        const ohms = findSeriesResistanceOhms(netlist, ep.figureId, port);
        if (ohms !== undefined) return ohms;
    }
    return undefined;
}

const bindLed: DeviceBinder = (ep, s) => {
    s.bindings.addOnce(bindingKey(ep, "led"), () =>
        new LedOutput(s, ep.mcu, ep.figureId, ep.drive, ep.mcuPinKey, isCathodePin(ep.pin), ledSeriesOhms(s, ep)));
};

const bindBuzzer: DeviceBinder = (ep, s) => {
    s.bindings.addOnce(bindingKey(ep, "buzzer"), () =>
        new PropertyOutput(s, ep.mcu, ep.figureId, ep.drive, ep.mcuPinKey, "hasSignal"));
};

const bindRgbLed: DeviceBinder = (ep, s) => {
    const channel = rgbChannelFromPin(ep.pin);
    if (!channel) return;
    s.bindings.addOnce(bindingKey(ep, `rgb|${channel}`), () =>
        new RgbChannelOutput(s, ep.mcu, ep.figureId, ep.drive, channel));
};

const bindSevenSegment: DeviceBinder = (ep, s) => {
    const index = sevenSegmentIndexFromPin(ep.pin);
    if (index < 0) return;
    s.bindings.addOnce(bindingKey(ep, `7seg|${index}`), () =>
        new SegmentOutput(s, ep.mcu, ep.figureId, ep.drive, index, false));
};

const bindLedBar: DeviceBinder = (ep, s) => {
    const index = ledBarIndexFromPin(ep.pin);
    if (index < 0) return;
    s.bindings.addOnce(bindingKey(ep, `bar|${index}`), () =>
        new SegmentOutput(s, ep.mcu, ep.figureId, ep.drive, index, isCathodePin(ep.pin) || ep.pin.startsWith("C")));
};

const bindServo: DeviceBinder = (ep, s) => {
    if (ep.pin !== "PWM" || ep.mcu.family !== "avr") return;
    const powered = s.netlist
        ? ["V+", "VCC", "VS"].some((pin) => isPoweredNet(s.netlist!, ep.figureId, ep.portOf?.(pin) ?? pin))
        : true;
    s.bindings.addOnce(bindingKey(ep, "servo"), () =>
        new ServoOutput(s, ep.mcu, ep.figureId, unoDigitalPinNumber(ep.mcuPinKey) ?? 9, powered, ep.drive));
};

function neoPixelBinder(layoutOf: (overlay: HTMLElement) => NeoLayout): DeviceBinder {
    return (ep, s) => {
        if (!isAvrPin(ep.drive) || !["DIN", "DI", "IN"].includes(ep.pin)) return;
        const drive = ep.drive;
        s.bindings.addOnce(bindingKey(ep, "neo"), () =>
            new NeoPixelOutput(s, ep.mcu, ep.figureId, drive, layoutOf(ep.overlay)));
    };
}

const positive = (value: unknown, fallback: number) => Math.max(1, Number(value ?? fallback));

// —— Afficheurs ———————————————————————————————————————————————

function lcdBinder(cols: number, rows: number): DeviceBinder {
    return (ep, s) => {
        if (I2C_PINS.includes(ep.pin)) {
            const address = resolveI2cAddress(ep.overlay as I2cHost, 0x27);
            s.bindings.addOnce(bindingKey(ep, "lcd-i2c"), () =>
                new LcdI2cBinding(s, ep.mcu, ep.figureId, address, cols, rows));
            return;
        }
        const pin = parallelLcdPinFromPin(ep.pin);
        if (!pin) return;
        const lcd = s.bindings.ensure(bindingKey(ep, "lcd-par"), () =>
            new ParallelLcdBinding(s, ep.mcu, ep.figureId, ep.overlay, cols, rows));
        lcd.pins[pin] = ep.drive;
    };
}

const bindOled: DeviceBinder = (ep, s) => {
    if (!["DATA", "CLK", ...I2C_PINS].includes(ep.pin)) return;
    const address = resolveI2cAddress(ep.overlay as I2cHost, 0x3c);
    s.bindings.addOnce(bindingKey(ep, "oled-i2c"), () => new OledBinding(s, ep.mcu, ep.figureId, address));
};

const bindIli9341: DeviceBinder = (ep, s) => {
    const role = ["D/C", "DC", "RS"].includes(ep.pin) ? "dc"
        : ["CS", "SS"].includes(ep.pin) ? "cs"
        : ["MOSI", "SCK"].includes(ep.pin) ? "bus"
        : undefined;
    if (!role) return;
    const tft = s.bindings.ensure(bindingKey(ep, "ili9341"), () =>
        new Ili9341Binding(s, ep.mcu, ep.figureId, ep.overlay, new Ili9341SpiDevice(`ili9341-${ep.figureId}`)));
    if (role === "dc") tft.dc = ep.drive;
    if (role === "cs") tft.cs = ep.drive;
};

// —— I²C divers ———————————————————————————————————————————————

const bindPca9685: DeviceBinder = (ep, s) => {
    if (!I2C_PINS.includes(ep.pin)) return;
    const address = resolveI2cAddress(ep.overlay as I2cHost, 0x40);
    (ep.overlay as Pca9685Element).i2cAddress = address;
    s.bindings.addOnce(bindingKey(ep, "pca9685"), () => new Pca9685Binding(s, ep.mcu, ep.figureId, address));
};

const bindDs1307: DeviceBinder = (ep, s) => {
    if (!I2C_PINS.includes(ep.pin)) return;
    const address = resolveI2cAddress(ep.overlay as I2cHost, 0x68);
    const rtc = s.persistent.getOrCreate(ep.figureId, `ds1307@${address}`, () => new Ds1307Device(address));
    s.bindings.addOnce(bindingKey(ep, "ds1307"), () => new Ds1307Binding(s, ep.mcu, ep.figureId, rtc));
};

const bindEeprom24c: DeviceBinder = (ep, s) => {
    if (!I2C_PINS.includes(ep.pin)) return;
    const digits = Number(/24(?:aa|lc|c)0*(\d+)/i.exec(ep.info.name)?.[1] ?? 256);
    const kbits = digits === 1025 ? 1024 : digits;
    const address = resolveI2cAddress(ep.overlay as I2cHost, 0x50);
    const chip = s.persistent.getOrCreate(ep.figureId, `eeprom24c@${address}`, () => new Eeprom24cChip(kbits));
    s.bindings.addOnce(bindingKey(ep, "eeprom24c"), () => new Eeprom24cBinding(s, ep.mcu, ep.figureId, chip, address));
};

const bindMpu6050: DeviceBinder = (ep, s) => {
    if (!I2C_PINS.includes(ep.pin)) return;
    const address = resolveI2cAddress(ep.overlay as I2cHost, 0x68);
    s.bindings.addOnce(bindingKey(ep, "mpu6050"), () =>
        new Mpu6050Binding(s, ep.mcu, ep.figureId, address, ep.overlay));
};

// —— Stockage / capteurs temporisés ——————————————————————————————

const SD_SEED_FILES = { "README.TXT": "LibreCircuit microSD\n", "HELLO.TXT": "Hello from FAT16\n" };

const bindMicroSd: DeviceBinder = (ep, s) => {
    const isCs = ep.pin === "CS" || ep.pin === "SS";
    if (!isCs && !["DI", "DO", "SCK", "MOSI", "MISO"].includes(ep.pin)) return;
    const card = s.persistent.getOrCreate(ep.figureId, "sd", () => {
        const created = new SdCardSpiDevice(`sd-${ep.figureId}`);
        created.seedFat16(SD_SEED_FILES);
        return created;
    });
    const sd = s.bindings.ensure(bindingKey(ep, "sd"), () => new SdCardBinding(s, ep.mcu, ep.figureId, card));
    if (isCs) sd.cs = ep.drive;
};

const bindHcSr04: DeviceBinder = (ep, s) => {
    if (ep.mcu.family !== "avr" || (ep.pin !== "TRIG" && ep.pin !== "ECHO")) return;
    const sonar = s.bindings.ensure(bindingKey(ep, "hcsr04"), () =>
        new HcSr04Binding(s, ep.mcu, ep.figureId, ep.overlay));
    if (ep.pin === "TRIG") sonar.trig = ep.drive;
    else sonar.echo = ep.drive;
};

const bindDht22: DeviceBinder = (ep, s) => {
    if (ep.mcu.family !== "avr" || !["SDA", "DATA", "OUT"].includes(ep.pin)) return;
    s.bindings.addOnce(bindingKey(ep, "dht22"), () =>
        new Dht22Binding(s, ep.mcu, ep.figureId, ep.overlay, ep.drive));
};

const bindHx711: DeviceBinder = (ep, s) => {
    const isData = ep.pin === "DT" || ep.pin === "DOUT";
    if (!isData && ep.pin !== "SCK" && ep.pin !== "CLK") return;
    const scale = s.bindings.ensure(bindingKey(ep, "hx711"), () =>
        new Hx711Binding(s, ep.mcu, ep.figureId, ep.overlay));
    if (isData) scale.dt = ep.drive;
    else scale.sck = ep.drive;
};

const bindIrReceiver: DeviceBinder = (ep, s) => {
    if (!["DAT", "OUT", "DATA"].includes(ep.pin)) return;
    s.bindings.addOnce(bindingKey(ep, "ir-rx"), () => new IrReceiverBinding(s, ep.mcu, ep.figureId, ep.drive));
};

// —— Moteurs / relais / clavier ————————————————————————————————————

const bindStepper: DeviceBinder = (ep, s) => {
    const coil = stepperCoilFromPin(ep.pin);
    if (!coil) return;
    const motor = s.bindings.ensure(bindingKey(ep, "stepper"), () =>
        new StepperBinding(s, ep.mcu, ep.figureId, ep.overlay, "angle"));
    motor.coils[coil] = ep.drive;
};

const bindBiaxialStepper: DeviceBinder = (ep, s) => {
    const mapped = biaxialCoilFromPin(ep.pin);
    if (!mapped) return;
    const axis = s.bindings.ensure(bindingKey(ep, `biaxial|${mapped.angleProp}`), () =>
        new StepperBinding(s, ep.mcu, ep.figureId, ep.overlay, mapped.angleProp));
    axis.coils[mapped.coil] = ep.drive;
};

const bindKeypad: DeviceBinder = (ep, s) => {
    const row = keypadRowFromPin(ep.pin);
    const col = keypadColFromPin(ep.pin);
    if (row < 0 && col < 0) return;
    const keypad = s.bindings.ensure(bindingKey(ep, "keypad"), () =>
        new KeypadBinding(s, ep.mcu, ep.figureId, ep.overlay));
    if (row >= 0) keypad.rows[row] = ep.drive;
    if (col >= 0) keypad.cols[col] = ep.drive;
};

const bindRelay: DeviceBinder = (ep, s) => {
    const relay = s.bindings.ensure(bindingKey(ep, "relay"), () => new RelayBinding(
        s,
        ep.mcu,
        ep.figureId,
        contactPeers(s.netlist, ep.figureId, ep.portOf?.("NO1") ?? "NO1"),
        contactPeers(s.netlist, ep.figureId, ep.portOf?.("NC1") ?? "NC1"),
    ));
    if (ep.pin === "COIL1") relay.coil = ep.drive;
    else if (ep.pin === "P1") relay.common = ep.drive;
};

// —— Entrées ——————————————————————————————————————————————————

const bindPushbutton: DeviceBinder = (ep, s) => addDigitalInput(ep, s, "btn", "button");

const bindSlideSwitch: DeviceBinder = (ep, s) => addDigitalInput(ep, s, "sw", "switch");

const bindDipSwitch: DeviceBinder = (ep, s) => {
    const dipIndex = dipIndexFromPin(ep.pin);
    if (dipIndex >= 0) addDigitalInput(ep, s, `dip|${dipIndex}`, "dip", { dipIndex });
};

const bindKy040: DeviceBinder = (ep, s) => {
    if (ep.pin === "SW") {
        addDigitalInput(ep, s, "ky040sw", "button");
        return;
    }
    if (ep.pin !== "CLK" && ep.pin !== "DT") return;
    const encoder = s.bindings.ensure(bindingKey(ep, "encoder"), () =>
        new QuadratureEncoder(s, ep.mcu, ep.figureId, ep.overlay));
    if (ep.pin === "CLK") encoder.a = ep.drive;
    else encoder.b = ep.drive;
};

const bindJoystick: DeviceBinder = (ep, s) => {
    if (ep.pin === "SEL") {
        addDigitalInput(ep, s, "joy-sel", "button");
        return;
    }
    if (!["VERT", "HORZ", "VRX", "VRY"].includes(ep.pin)) return;
    const mode = ep.pin === "HORZ" || ep.pin === "VRX" ? "joystick-x" : "joystick-y";
    addAnalogInput(ep, s, `joy|${mode}`, mode);
};

const bindPotentiometer: DeviceBinder = (ep, s) => {
    if (["SIG", "OUT", "WIPER", "AO", "AOUT"].includes(ep.pin)) addAnalogInput(ep, s, "pot", "pot");
};

function clickToggleBinder(role: string, title?: string): DeviceBinder {
    return (ep, s) => {
        if (ep.pin !== "OUT") return;
        addDigitalInput(ep, s, role, "toggle", { activeHigh: true });
        if (title) ep.overlay.title = ep.overlay.title || title;
    };
}

const bindNtc: DeviceBinder = (ep, s) => {
    if (ep.adcChannel === undefined || !["OUT", "SIG", "AO"].includes(ep.pin)) return;
    const el = ep.overlay as { temperature?: number; value?: number; min?: number; max?: number };
    el.temperature ??= 25;
    el.min = -10;
    el.max = 50;
    el.value = el.temperature;
    addAnalogInput(ep, s, "ntc", "ntc");
};

type SensorProfile = { digitalPins: string[]; analogPins: string[]; ledProp: string; analogMode: "lux" | "sensor" };

/** Modules capteurs : clic = bascule DO ; AO → ADC (molette = intensité). */
function sensorBinder(profile: SensorProfile): DeviceBinder {
    return (ep, s) => {
        if (profile.analogPins.includes(ep.pin) && ep.adcChannel !== undefined) {
            addAnalogInput(ep, s, "sensor-ao", profile.analogMode);
            initRange(ep.overlay, 0, 100, 50);
            return;
        }
        if (profile.digitalPins.includes(ep.pin)) {
            addDigitalInput(ep, s, "sensor-do", "toggle", { ledProp: profile.ledProp });
        }
    };
}

/** Capteur analogique générique, ou IC température (TMP36…) si la surface a posé `temperature`. */
const bindAnalogSensor: DeviceBinder = (ep, s) => {
    if (ep.pin !== "OUT" || ep.adcChannel === undefined) return;
    const el = ep.overlay as { temperature?: number; value?: number; min?: number; max?: number };
    if (typeof el.temperature === "number" || (typeof el.min === "number" && el.min < 0)) {
        el.temperature ??= 25;
        el.min ??= -40;
        el.max ??= 125;
        el.value = el.temperature;
        // Formule TMP36 (10 mV/°C, 500 mV à 0 °C) si plage large ; sinon mapping NTC.
        const mode = el.min <= -40 && el.max >= 100 ? "tmp36" : "ntc";
        addAnalogInput(ep, s, mode, mode);
        return;
    }
    addAnalogInput(ep, s, "sensor-ao", "sensor");
    initRange(ep.overlay, 0, 100, 50);
};

const WOKWI_ADAPTERS: Record<string, DeviceAdapter> = {
    led: device(bindLed),
    buzzer: device(bindBuzzer),
    rgbLed: device(bindRgbLed),
    sevenSegment: device(bindSevenSegment),
    ledBar: device(bindLedBar),
    servo: device(bindServo),
    neoPixel: device(neoPixelBinder(() => ({ mode: "single" }))),
    ledRing: device(neoPixelBinder((el) => ({ mode: "ring", count: positive((el as { pixels?: number }).pixels, 16) }))),
    neopixelMatrix: device(neoPixelBinder((el) => {
        const { rows, cols } = el as { rows?: number; cols?: number };
        return { mode: "matrix", rows: positive(rows, 8), cols: positive(cols, 8) };
    })),
    lcd1602: device(lcdBinder(16, 2)),
    lcd2004: device(lcdBinder(20, 4)),
    ssd1306: device(bindOled),
    ili9341: device(bindIli9341),
    pca9685: device(bindPca9685),
    ds1307: device(bindDs1307),
    mpu6050: device(bindMpu6050),
    microsdCard: device(bindMicroSd),
    hcsr04: device(bindHcSr04),
    dht22: device(bindDht22),
    hx711: device(bindHx711),
    irReceiver: device(bindIrReceiver),
    stepperMotor: device(bindStepper),
    biaxialStepper: device(bindBiaxialStepper),
    membraneKeypad: device(bindKeypad),
    ks2eRelay: device(bindRelay),
    pushbutton: device(bindPushbutton),
    pushbutton6mm: device(bindPushbutton),
    slideSwitch: device(bindSlideSwitch),
    dipSwitch8: device(bindDipSwitch),
    ky040: device(bindKy040),
    analogJoystick: device(bindJoystick),
    potentiometer: device(bindPotentiometer),
    slidePotentiometer: device(bindPotentiometer),
    tiltSwitch: device(clickToggleBinder("tilt-hb", "Clic : inclinaison (tilt)")),
    heartBeat: device(clickToggleBinder("tilt-hb", "Clic : battement cardiaque")),
    pirMotion: device(clickToggleBinder("pir")),
    ntcTemperature: device(bindNtc),
    photoresistor: device(sensorBinder({ digitalPins: ["DO"], analogPins: ["AO"], ledProp: "ledDO", analogMode: "lux" })),
    flameSensor: device(sensorBinder({ digitalPins: ["DO", "DOUT", "D0"], analogPins: ["AO", "AOUT", "A0"], ledProp: "ledSignal", analogMode: "sensor" })),
    gasSensor: device(sensorBinder({ digitalPins: ["DO", "DOUT", "D0"], analogPins: ["AO", "AOUT", "A0"], ledProp: "ledD0", analogMode: "sensor" })),
    bigSound: device(sensorBinder({ digitalPins: ["DOUT", "DO"], analogPins: ["AOUT", "AO"], ledProp: "led2", analogMode: "sensor" })),
    smallSound: device(sensorBinder({ digitalPins: ["DO", "DOUT"], analogPins: ["AO", "AOUT"], ledProp: "ledSignal", analogMode: "sensor" })),
    resistor: PASS_THROUGH,
};

/** Pièces Perso : profils LED et bouton (les autres profils sont décoratifs). */
const userPartAdapter = device((ep, s) => {
    const info = ep.info;
    if (!isUserComponent(info)) return;
    const def = info.definition;
    const pinOf = (role: string) => resolveUserPartPinName(def, role)?.toUpperCase();
    if (def.kind === "led") {
        const cathode = pinOf("C");
        if (ep.pin !== pinOf("A") && ep.pin !== cathode) return;
        const activeLow = def.attrs?.activeLow === "true" || ep.pin === cathode;
        s.bindings.addOnce(bindingKey(ep, "user-led"), () =>
            new LedOutput(s, ep.mcu, ep.figureId, ep.drive, ep.mcuPinKey, activeLow,
                ledSeriesOhms(s, { ...ep, portOf: (role) => resolveUserPartPinName(def, role) })));
        return;
    }
    if (def.kind === "pushbutton" && (ep.pin === pinOf("1") || ep.pin === pinOf("2"))) {
        addDigitalInput(ep, s, "user-btn", "button");
    }
});

/** Pièce Fritzing : adaptateur Wokwi du comportement résolu, pastilles renommées. */
/** Comportements sans équivalent Wokwi, propres aux pièces Fritzing. */
const FRITZING_ONLY_ADAPTERS: Record<string, DeviceAdapter> = {
    eeprom24c: device(bindEeprom24c),
    // Sortie sur entrée analogique : molette ; sur broche numérique : clic = bascule.
    analogSensor: device(bindAnalogSensor),
};

function fritzingAdapter(info: FritzingComponentInfo): DeviceAdapter | undefined {
    const profile = resolveFritzingSim(info);
    const inner = profile && (WOKWI_ADAPTERS[profile.adapterKey] ?? FRITZING_ONLY_ADAPTERS[profile.adapterKey]);
    if (!profile || !inner || inner.kind === "pass-through") return inner;
    const portByRole = new Map(Object.entries(profile.pins).map(([id, role]) => [role, id]));
    const rawPort = (id: string) => info.pins.find((pin) => pin.id.toUpperCase() === id)?.id;
    return device((ep, s) => {
        const role = profile.pins[ep.pin];
        if (!role) return;
        attachFritzingSurface(ep.overlay, profile);
        inner.bind({
            ...ep,
            pin: role,
            portOf: (pin) => {
                const id = portByRole.get(pin);
                return id === undefined ? undefined : rawPort(id);
            },
        }, s);
    });
}

const fritzingAdapters = new Map<string, DeviceAdapter | undefined>();

/**
 * Adaptateur de simulation d’une pièce, ou `undefined` si elle n’est pas simulée.
 * @param info - Entrée catalogue de la figure.
 */
export function deviceAdapterFor(info: CatalogComponentInfo): DeviceAdapter | undefined {
    if (isWokwiComponent(info)) return WOKWI_ADAPTERS[info.key];
    if (isUserComponent(info)) return userPartAdapter;
    if (isFritzingComponent(info)) {
        if (!fritzingAdapters.has(info.moduleId)) fritzingAdapters.set(info.moduleId, fritzingAdapter(info));
        return fritzingAdapters.get(info.moduleId);
    }
    return undefined;
}
