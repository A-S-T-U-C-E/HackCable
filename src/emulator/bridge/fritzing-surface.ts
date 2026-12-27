/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Overlay Fritzing (SVG statique) doté du contrat de propriétés des éléments Wokwi.
 *
 * Les liaisons écrivent `value`, `brightness`, `hasSignal`… comme sur un élément Wokwi ;
 * la surface traduit ces écritures en attributs `data-sim-*` stylés dans `src/ui/css.styl`
 * (halo, badge, cadran ±) et émet les événements attendus (`button-press` / `button-release`).
 */
import type { FritzingSimKind, FritzingSimProfile } from "./fritzing-sim";
import { clamp, wheelControl, wheelValueControl } from "./wheel-control";

type SurfaceState = Record<string, unknown>;

const attached = new WeakSet<HTMLElement>();

const POT_RANGE = { min: 0, max: 100, value: 50 };

/** Pièces cliquables / réglables : overlay `hackCable-sim-hit` même sans fil encore. */
const HIT_KINDS = new Set<FritzingSimKind>([
    "pushbutton", "switch", "potentiometer", "encoder", "analogSensor", "ldr", "ntc",
    "hcsr04", "mpu6050", "joystick", "dht",
]);

export function fritzingNeedsHitTarget(kind: FritzingSimKind): boolean {
    return HIT_KINDS.has(kind);
}

/** Capteurs Wokwi dont l’élément ne porte pas de cadran (contrairement au potentiomètre). */
const WOKWI_SENSOR_KIND: Record<string, FritzingSimKind> = {
    hcsr04: "hcsr04",
    dht22: "dht",
    ntcTemperature: "ntc",
    mpu6050: "mpu6050",
    photoresistor: "ldr",
    flameSensor: "analogSensor",
    gasSensor: "analogSensor",
    smallSound: "analogSensor",
    bigSound: "analogSensor",
};

/** Modules Wokwi à bascule : l’élément n’a ni LED ni geste natif. */
const WOKWI_DETECT_TITLE: Record<string, string> = {
    pirMotion: "Clic : mouvement PIR",
    tiltSwitch: "Clic : inclinaison (tilt)",
    heartBeat: "Clic : battement cardiaque",
};

export function wokwiSensorProfile(key: string): FritzingSimProfile | undefined {
    const kind = WOKWI_SENSOR_KIND[key];
    return kind ? { kind, adapterKey: key, pins: {} } : undefined;
}

const wokwiControls = new WeakSet<HTMLElement>();

/**
 * Cadrans / bascules des capteurs Wokwi, posés dès le run (même sans fil).
 * @param el - Custom element Wokwi (getOverlayElement).
 * @param key - Clé catalogue (`photoresistor`, `hx711`…).
 */
export function attachWokwiSimControls(el: HTMLElement, key: string): void {
    const profile = wokwiSensorProfile(key);
    if (profile) {
        attachFritzingSurface(el, profile);
        return;
    }
    if (wokwiControls.has(el)) return;
    if (key === "hx711") {
        wokwiControls.add(el);
        const state: SurfaceState = {};
        installDial(el, state, {
            min: 0, max: 5000, value: 0, steps: 50,
            title: "Molette ou ± : masse HX711 (g)",
            format: (v) => `${Math.round(v)} g`,
        });
        return;
    }
    const title = WOKWI_DETECT_TITLE[key];
    if (!title) return;
    wokwiControls.add(el);
    installDetectToggle(el, title);
}

/** Entrées Wokwi dont le custom element gère déjà le geste (bouton du pot, clic…). */
const WOKWI_INPUT_HIT = new Set([
    "potentiometer", "slidePotentiometer", "pushbutton", "pushbutton6mm", "slideSwitch",
    "dipSwitch8", "ky040", "analogJoystick", "membraneKeypad", "rotaryDialer", "irRemote",
    "pirMotion", "tiltSwitch", "heartBeat", "photoresistor", "flameSensor", "gasSensor",
    "smallSound", "bigSound", "hx711",
]);

export function wokwiNeedsHitTarget(key: string): boolean {
    return key in WOKWI_SENSOR_KIND || WOKWI_INPUT_HIT.has(key);
}

function reactive(el: HTMLElement, state: SurfaceState, props: readonly string[], render: () => void): void {
    for (const prop of props) {
        Object.defineProperty(el, prop, {
            configurable: true,
            get: () => state[prop],
            set: (next: unknown) => {
                state[prop] = next;
                render();
            },
        });
    }
}

function setLabel(el: HTMLElement, label: string | undefined): void {
    if (label === undefined) delete el.dataset.simLabel;
    else el.dataset.simLabel = label;
}

function glow(el: HTMLElement, color: string | undefined, level: number): void {
    el.toggleAttribute("data-sim-on", color !== undefined && level > 0);
    if (color) el.style.setProperty("--hc-sim-glow", color);
    el.style.setProperty("--hc-sim-level", String(clamp(level, 0, 1)));
}

function emitButton(el: HTMLElement, state: SurfaceState, pressed: boolean): void {
    if (Boolean(state.pressed) === pressed) return;
    state.pressed = pressed;
    el.toggleAttribute("data-sim-pressed", pressed);
    el.dispatchEvent(new Event(pressed ? "button-press" : "button-release"));
}

/** Clic maintenu = appui (`pressed` + `button-press` / `button-release`). */
function pressable(el: HTMLElement, state: SurfaceState): void {
    Object.defineProperty(el, "pressed", { configurable: true, get: () => Boolean(state.pressed) });
    el.addEventListener("pointerdown", (ev) => {
        el.setPointerCapture(ev.pointerId);
        emitButton(el, state, true);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        el.addEventListener(type, () => emitButton(el, state, false));
    }
}

/** Segments allumés (bit 0 = A … bit 6 = G) → caractère affiché. */
const SEVEN_SEGMENT_GLYPHS: Record<number, string> = {
    0x00: " ", 0x3f: "0", 0x06: "1", 0x5b: "2", 0x4f: "3", 0x66: "4", 0x6d: "5", 0x7d: "6",
    0x07: "7", 0x27: "7", 0x7f: "8", 0x6f: "9", 0x67: "9", 0x77: "A", 0x7c: "b", 0x39: "C",
    0x58: "c", 0x5e: "d", 0x79: "E", 0x71: "F", 0x76: "H", 0x38: "L", 0x54: "n", 0x5c: "o",
    0x73: "P", 0x50: "r", 0x3e: "U", 0x40: "-",
};

function sevenSegmentLabel(values: readonly number[], commonAnode: boolean): string {
    const lit = (i: number) => (commonAnode ? values[i] === 0 : values[i] === 1);
    let mask = 0;
    for (let i = 0; i < 7; i++) if (lit(i)) mask |= 1 << i;
    return `${SEVEN_SEGMENT_GLYPHS[mask] ?? "?"}${lit(7) ? "." : ""}`;
}

type DialSpec = {
    min: number;
    max: number;
    value: number;
    steps: number;
    title: string;
    format: (value: number) => string;
    /** Recopie `value` → `temperature` (NTC / DHT). */
    asTemperature?: boolean;
    /** `false` : pas de molette (ex. DHT, qui gère Maj+molette à part). */
    wheel?: boolean;
};

/**
 * Cadran visible (− / valeur / +) + molette : la valeur vit sur l’overlay (`value`).
 * Visible dès que l’overlay est `hackCable-sim-hit` (CSS).
 */
/** Lit n’affiche pas le light DOM : le cadran va sur le wrapper Wokwi s’il existe. */
function dialMount(el: HTMLElement): HTMLElement {
    const parent = el.parentElement;
    return parent?.classList.contains("hackCable-wokwi-overlay") ? parent : el;
}

function setDetectVisual(el: HTMLElement, on: boolean): void {
    el.toggleAttribute("data-sim-on", on);
    dialMount(el).toggleAttribute("data-sim-on", on);
    (el as unknown as { value: number }).value = on ? 90 : 10;
}

/** Clic = bascule visuelle (PIR, tilt, rythme cardiaque), même hors câblage. */
function installDetectToggle(el: HTMLElement, title: string): void {
    const mount = dialMount(el);
    const current = () => el.hasAttribute("data-sim-on") || Number((el as unknown as { value?: number }).value) >= 50;
    setDetectVisual(el, current());
    el.title = el.title || title;
    mount.title = mount.title || title;
    mount.addEventListener("click", (ev) => {
        // Le binding câblé écoute déjà le custom element et stoppe la propagation.
        if (ev.target !== mount && mount.contains(ev.target as Node) && ev.target !== el) return;
        setDetectVisual(el, !current());
    });
}

function installDial(el: HTMLElement, state: SurfaceState, spec: DialSpec): void {
    state.min = spec.min;
    state.max = spec.max;
    state.value = spec.value;
    if (spec.asTemperature) state.temperature = spec.value;

    const dial = document.createElement("div");
    dial.className = "hackCable-sim-dial";
    const minus = document.createElement("button");
    minus.type = "button";
    minus.setAttribute("aria-label", "Diminuer");
    minus.textContent = "−";
    const readout = document.createElement("span");
    readout.className = "hackCable-sim-dial-value";
    const plus = document.createElement("button");
    plus.type = "button";
    plus.setAttribute("aria-label", "Augmenter");
    plus.textContent = "+";
    dial.append(minus, readout, plus);
    dialMount(el).append(dial);

    const props = ["value", "min", "max"] as const;
    const paint = () => {
        const value = Number(state.value ?? spec.value);
        readout.textContent = spec.format(value);
        setLabel(el, readout.textContent);
    };
    reactive(el, state, props, () => {
        if (spec.asTemperature) state.temperature = state.value;
        paint();
    });
    // `temperature` externe (bindings NTC / DHT) → même source que `value`.
    if (spec.asTemperature) {
        Object.defineProperty(el, "temperature", {
            configurable: true,
            get: () => state.temperature,
            set: (next: unknown) => {
                state.temperature = next;
                state.value = next;
                paint();
            },
        });
    }

    const nudge = (direction: 1 | -1, ev?: Event) => {
        ev?.stopPropagation();
        ev?.preventDefault();
        const min = Number(state.min ?? spec.min);
        const max = Number(state.max ?? spec.max);
        const step = (max - min) / spec.steps || 1;
        (el as unknown as { value: number }).value = clamp(Number(state.value ?? spec.value) + direction * step, min, max);
    };
    minus.addEventListener("click", (ev) => nudge(-1, ev));
    plus.addEventListener("click", (ev) => nudge(1, ev));
    if (spec.wheel !== false) {
        const range = { min: spec.min, max: spec.max, value: spec.value };
        wheelValueControl(el, spec.title, range, spec.steps);
        const mount = dialMount(el);
        if (mount !== el) wheelValueControl(mount, spec.title, range, spec.steps);
    }
    el.title = el.title || spec.title;
    paint();
}

/**
 * Télémètre : champ ultrason + cible déplaçable + curseur.
 * La distance vit sur l’overlay (`value`, 2…400 cm).
 */
function installSonarField(el: HTMLElement, state: SurfaceState): void {
    const min = 2;
    const max = 400;
    const initial = 100;
    state.min = min;
    state.max = max;
    state.value = initial;

    const panel = document.createElement("div");
    panel.className = "hackCable-sim-sonar";

    const field = document.createElement("div");
    field.className = "hackCable-sim-sonar-field";
    const beam = document.createElement("div");
    beam.className = "hackCable-sim-sonar-beam";
    const target = document.createElement("button");
    target.type = "button";
    target.className = "hackCable-sim-sonar-target";
    target.setAttribute("aria-label", "Cible");
    field.append(beam, target);

    const slider = document.createElement("input");
    slider.type = "range";
    slider.min = String(min);
    slider.max = String(max);
    slider.step = "1";
    slider.value = String(initial);
    slider.setAttribute("aria-label", "Distance HC-SR04 (cm)");

    const readout = document.createElement("span");
    readout.className = "hackCable-sim-sonar-value";
    panel.append(field, slider, readout);
    dialMount(el).append(panel);

    const paint = () => {
        const value = clamp(Number(state.value ?? initial), min, max);
        const t = (value - min) / (max - min);
        target.style.top = `${t * 100}%`;
        slider.value = String(Math.round(value));
        slider.style.setProperty("--control-value", String(value));
        readout.textContent = `${Math.round(value)} cm`;
        slider.setAttribute("aria-valuetext", readout.textContent);
        setLabel(el, readout.textContent);
    };
    reactive(el, state, ["value", "min", "max"], paint);

    slider.addEventListener("input", (ev) => {
        ev.stopPropagation();
        (el as unknown as { value: number }).value = Number(slider.value);
    });
    slider.addEventListener("pointerdown", (ev) => ev.stopPropagation());

    const setFromPointer = (ev: PointerEvent) => {
        const box = field.getBoundingClientRect();
        const t = clamp((ev.clientY - box.top) / (box.height || 1), 0, 1);
        (el as unknown as { value: number }).value = min + t * (max - min);
    };
    const drag = (ev: PointerEvent) => {
        ev.preventDefault();
        ev.stopPropagation();
        field.setPointerCapture(ev.pointerId);
        setFromPointer(ev);
    };
    field.addEventListener("pointerdown", drag);
    field.addEventListener("pointermove", (ev) => {
        if (field.hasPointerCapture(ev.pointerId)) setFromPointer(ev);
    });

    const title = "Curseur ou cible : distance (cm)";
    wheelValueControl(el, title, { min, max, value: initial }, 40);
    const mount = dialMount(el);
    if (mount !== el) wheelValueControl(mount, title, { min, max, value: initial }, 40);
    el.title = el.title || title;
    paint();
}

/** Glisser sur l’overlay : position relative au centre → `xValue` / `yValue` (0…1), retour au centre. */
function dragStick(el: HTMLElement, state: SurfaceState): void {
    const move = (ev: PointerEvent) => {
        const box = el.getBoundingClientRect();
        state.xValue = clamp((ev.clientX - box.left) / (box.width || 1), 0, 1);
        state.yValue = clamp((ev.clientY - box.top) / (box.height || 1), 0, 1);
        setLabel(el, `${Math.round(Number(state.xValue) * 100)} / ${Math.round(Number(state.yValue) * 100)}`);
    };
    const center = () => {
        state.xValue = 0.5;
        state.yValue = 0.5;
        setLabel(el, undefined);
    };
    center();
    reactive(el, state, ["xValue", "yValue"], () => undefined);
    el.addEventListener("pointerdown", (ev) => {
        el.setPointerCapture(ev.pointerId);
        move(ev);
    });
    el.addEventListener("pointermove", (ev) => {
        if (el.hasPointerCapture(ev.pointerId)) move(ev);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(type, center);
    el.title = el.title || "Glisser : incliner le joystick";
}

/**
 * Installe (une seule fois par overlay) propriétés réactives et interactions.
 * @param el - Wrapper `.hackCable-fritzing-overlay`.
 * @param profile - Comportement résolu de la pièce.
 */
export function attachFritzingSurface(el: HTMLElement, profile: FritzingSimProfile): void {
    if (attached.has(el)) return;
    attached.add(el);
    el.dataset.simKind = profile.kind;
    const state: SurfaceState = {};

    switch (profile.kind) {
        case "led":
            reactive(el, state, ["value", "brightness"], () =>
                glow(el, profile.color, state.value ? Number(state.brightness ?? 1) : 0));
            break;
        case "rgbLed":
            reactive(el, state, ["ledRed", "ledGreen", "ledBlue"], () => {
                const [r, g, b] = [state.ledRed, state.ledGreen, state.ledBlue].map((v) => (Number(v) > 0 ? 255 : 0));
                glow(el, `rgb(${r} ${g} ${b})`, r! + g! + b! > 0 ? 1 : 0);
            });
            break;
        case "neoPixel":
            reactive(el, state, ["r", "g", "b"], () => {
                const [r, g, b] = [state.r, state.g, state.b].map((v) => clamp(Number(v ?? 0), 0, 255));
                glow(el, `rgb(${r} ${g} ${b})`, Math.max(r!, g!, b!) / 255);
            });
            break;
        case "buzzer":
            reactive(el, state, ["hasSignal"], () => el.toggleAttribute("data-sim-on", Boolean(state.hasSignal)));
            break;
        case "servo":
            reactive(el, state, ["angle"], () => setLabel(el, `${Math.round(Number(state.angle ?? 0))}°`));
            break;
        case "pushbutton":
            pressable(el, state);
            el.title = el.title || "Clic maintenu : appui";
            break;
        case "encoder":
            pressable(el, state);
            wheelControl(el, "Molette : tourner l’encodeur · clic maintenu : bouton", (direction) => {
                state.turns = Number(state.turns ?? 0) + direction;
                setLabel(el, `${state.turns} cran${Math.abs(Number(state.turns)) > 1 ? "s" : ""}`);
                el.dispatchEvent(new Event(direction > 0 ? "rotate-cw" : "rotate-ccw"));
            });
            break;
        case "stepper":
            reactive(el, state, ["angle", "value", "units"], () => setLabel(el, `${Math.round(Number(state.angle ?? 0))}°`));
            break;
        case "ldr":
            installDial(el, state, {
                ...POT_RANGE, steps: 20, title: "Molette ou ± : luminosité",
                format: (v) => `${Math.round(v)} % lumière`,
            });
            break;
        case "analogSensor":
            if (profile.asTemperature) {
                const min = profile.tempMin ?? -40;
                const max = profile.tempMax ?? 125;
                installDial(el, state, {
                    min, max, value: 25, steps: Math.max(20, Math.round((max - min) / 5)),
                    asTemperature: true,
                    title: "Molette ou ± : température (°C)",
                    format: (v) => `${Math.round(v)} °C`,
                });
                break;
            }
            installDial(el, state, {
                ...POT_RANGE, steps: 20, title: "Molette ou ± : signal du capteur",
                format: (v) => `${Math.round(v)} %`,
            });
            break;
        case "dht":
            state.humidity = 50;
            installDial(el, state, {
                min: -40, max: 80, value: 25, steps: 24, asTemperature: true, wheel: false,
                title: "Molette ou ± : température (°C) — Maj+molette : humidité",
                format: (v) => `${v.toFixed(1)} °C · ${Math.round(Number(state.humidity ?? 50))} %`,
            });
            wheelControl(el, "Molette : température — Maj+molette : humidité", (direction, event) => {
                if (event.shiftKey) {
                    state.humidity = clamp(Number(state.humidity ?? 50) + direction * 2, 0, 100);
                    (el as unknown as { temperature: number }).temperature = Number(state.temperature ?? state.value ?? 25);
                    return;
                }
                const min = Number(state.min ?? -40);
                const max = Number(state.max ?? 80);
                (el as unknown as { value: number }).value = clamp(Number(state.value ?? 25) + direction * 0.5, min, max);
            });
            break;
        case "ntc":
            installDial(el, state, {
                min: -10, max: 50, value: 25, steps: 20, asTemperature: true,
                title: "Molette ou ± : température NTC (°C)",
                format: (v) => `${Math.round(v)} °C`,
            });
            break;
        case "switch":
            reactive(el, state, ["value"], () => setLabel(el, Number(state.value ?? 0) ? "ON" : "OFF"));
            el.addEventListener("click", () => {
                (el as unknown as { value: number }).value = Number(state.value ?? 0) ? 0 : 1;
            });
            el.title = el.title || "Clic : basculer";
            break;
        case "potentiometer":
            installDial(el, state, {
                ...POT_RANGE, steps: 20, title: "Molette ou ± : tourner le potentiomètre",
                format: (v) => `${Math.round(v)} %`,
            });
            break;
        case "sevenSegment":
            reactive(el, state, ["values"], () => {
                const values = state.values as number[] | undefined;
                const label = values ? sevenSegmentLabel(values, profile.commonAnode === true) : undefined;
                setLabel(el, label);
                glow(el, "#ff3b30", label && label.trim() ? 1 : 0);
            });
            break;
        case "relay":
            reactive(el, state, ["energized"], () => setLabel(el, state.energized ? "ON" : "OFF"));
            break;
        case "lcd": {
            const cols = profile.cols ?? 16;
            reactive(el, state, ["text", "backlight"], () => {
                const text = String(state.text ?? "");
                const rows = Array.from({ length: Math.ceil(text.length / cols) }, (_, i) => text.slice(i * cols, (i + 1) * cols));
                setLabel(el, rows.length ? rows.join("\n") : undefined);
            });
            break;
        }
        case "hcsr04":
            installSonarField(el, state);
            break;
        case "mpu6050":
            installDial(el, state, {
                min: -90, max: 90, value: 0, steps: 36, title: "Molette ou ± : inclinaison (°)",
                format: (v) => `${Math.round(v)}°`,
            });
            break;
        case "ds1307":
            reactive(el, state, ["timeLabel"], () => setLabel(el, state.timeLabel as string | undefined));
            break;
        case "joystick":
            dragStick(el, state);
            break;
        case "resistor":
        case "sdCard":
        case "eeprom24c":
        case "irReceiver":
            break;
    }
}
