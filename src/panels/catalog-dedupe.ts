/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Dédoublonnage catalogue : Wokwi prioritaire, puis une seule entrée Fritzing par pièce.
 *
 * Responsabilités :
 * - Normaliser titres / moduleId pour rapprochement
 * - Préférer Wokwi lorsqu’un équivalent Fritzing existe
 * - Fusionner les clones Fritzing (même puce ou même titre + mêmes broches)
 */
import type { FritzingComponentInfo } from "./fritzing-types";

/** Sous-ensemble Wokwi suffisant pour le rapprochement (clé stable du composant). */
export type WokwiDedupeSource = {
    key: string;
};

/**
 * Clés de rapprochement (anglais + aliases Fritzing), indépendantes de la locale UI.
 * Indexées par la clé Wokwi stable (`WokwiComponentInfo.key`).
 */
const WOKWI_DEDUPE_KEYS: Record<string, string[]> = {
    arduinoUno: ["arduino uno"],
    arduinoMega: ["arduino mega", "arduino mega 2560"],
    arduinoNano: ["arduino nano"],
    esp32Devkit: ["esp32 devkit v1", "esp32 devkit"],
    franzininho: ["franzininho"],
    nanoRp2040: ["nano rp2040 connect", "arduino nano rp2040 connect"],
    led: ["led"],
    rgbLed: ["rgb led"],
    ledBar: ["led bar", "led bar graph"],
    neoPixel: ["neopixel", "neo pixel", "ws2812"],
    sevenSegment: ["seven segment display", "7 segment display"],
    ledRing: ["led ring"],
    lcd1602: ["16x2 lcd", "lcd 16x2", "lcd16x2"],
    lcd2004: ["20x4 lcd", "lcd 20x4", "lcd20x4"],
    neopixelMatrix: ["neopixel matrix", "neo pixel matrix"],
    ssd1306: ["ssd1306", "ssd1306 oled"],
    ili9341: ["ili9341", "ili9341 display"],
    buzzer: ["buzzer"],
    servo: ["servo motor", "servo"],
    pca9685: ["pca9685", "pca 9685", "pwm driver"],
    stepperMotor: ["stepper motor"],
    biaxialStepper: ["biaxial stepper"],
    ks2eRelay: ["ks2e m dc5", "ks2e m dc5 relay"],
    irRemote: ["ir remote"],
    pushbutton: ["push button", "pushbutton"],
    pushbutton6mm: ["6 mm push button", "pushbutton 6mm"],
    potentiometer: ["potentiometer"],
    slideSwitch: ["slide switch"],
    analogJoystick: ["joystick", "analog joystick"],
    slidePotentiometer: ["slide potentiometer"],
    dipSwitch8: ["8 switch dip", "dip switch 8"],
    ky040: ["ky040", "ky040 rotary encoder"],
    membraneKeypad: ["membrane keypad"],
    rotaryDialer: ["rotary dialer"],
    dht22: ["dht22"],
    hcsr04: ["hc sr04", "hcsr04"],
    ntcTemperature: ["ntc temperature sensor", "ntc"],
    smallSound: ["small sound sensor"],
    bigSound: ["large sound sensor", "big sound sensor"],
    photoresistor: ["photoresistor", "photocell", "ldr"],
    pirMotion: ["pir motion sensor", "pir"],
    flameSensor: ["flame sensor"],
    gasSensor: ["gas sensor"],
    heartBeat: ["heartbeat sensor", "heart beat sensor"],
    tiltSwitch: ["tilt switch"],
    irReceiver: ["ir receiver"],
    mpu6050: ["mpu6050"],
    hx711: ["hx711"],
    resistor: ["resistor"],
    ds1307: ["ds1307", "ds1307 clock"],
    microsdCard: ["microsd module", "microsd card module", "micro sd card module"],
};

const NOISE_TOKENS = new Set([
    "rev",
    "revision",
    "breakout",
    "module",
    "board",
    "kit",
    "generic",
    "header",
    "usb",
    "icsp",
    "iscp",
]);

/**
 * Normalise un libellé catalogue pour comparaison (casse, ponctuation, entités HTML).
 * @param value - Texte brut à normaliser.
 * @returns Clé de comparaison en minuscules sans accents ni bruit.
 */
export function normalizeCatalogKey(value: string): string {
    return value
        .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
        .replace(/&[a-z]+;/gi, " ")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[×]/g, "x")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
}

function baseKey(value: string): string {
    const tokens = normalizeCatalogKey(value)
        .split(" ")
        .filter((token) => token && !NOISE_TOKENS.has(token) && !/^v\d+$/.test(token));
    return tokens.join(" ");
}

function sortedKey(value: string): string {
    return value.split(" ").filter(Boolean).sort().join(" ");
}

function keysForWokwi(component: WokwiDedupeSource): string[] {
    return [...new Set((WOKWI_DEDUPE_KEYS[component.key] ?? []).map(baseKey).filter(Boolean))];
}

function candidateKeys(part: FritzingComponentInfo): string[] {
    const raw = [
        part.name,
        part.moduleId,
        part.family ?? "",
        part.fzpPath.replace(/^.*\//, "").replace(/\.fzp$/i, ""),
    ];
    return [...new Set(raw.map(baseKey).filter(Boolean))];
}

function matchesKey(candidate: string, key: string): boolean {
    if (!candidate || !key) return false;
    if (candidate === key || sortedKey(candidate) === sortedKey(key)) return true;
    // Variantes plus précises uniquement en préfixe (« arduino uno rev3 »).
    // Pas de suffixe : évite « lilypad slide switch » ↔ « slide switch ».
    if (!key.includes(" ")) return false;
    return candidate.startsWith(`${key} `);
}

/**
 * Indique si une pièce Fritzing est un équivalent d’un composant Wokwi.
 * @param part - Entrée Fritzing candidate au dédoublonnage.
 * @param wokwi - Liste des composants Wokwi de référence.
 * @returns `true` si la pièce Fritzing doit être masquée.
 */
export function isFritzingDuplicateOfWokwi(
    part: FritzingComponentInfo,
    wokwi: WokwiDedupeSource[],
): boolean {
    const candidates = candidateKeys(part);
    for (const component of wokwi) {
        for (const key of keysForWokwi(component)) {
            if (candidates.some((candidate) => matchesKey(candidate, key))) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Retire les pièces Fritzing qui ont un équivalent Wokwi (Wokwi prioritaire).
 * @param fritzing - Pièces Fritzing candidates.
 * @param wokwi - Composants Wokwi de référence.
 * @returns Pièces Fritzing conservées, ordre d’origine.
 */
export function filterFritzingDuplicatesOfWokwi(
    fritzing: FritzingComponentInfo[],
    wokwi: WokwiDedupeSource[],
): FritzingComponentInfo[] {
    const wokwiKeys = [...new Set(wokwi.flatMap(keysForWokwi))];
    return fritzing.filter((part) => {
        const candidates = candidateKeys(part);
        return !wokwiKeys.some((key) => candidates.some((candidate) => matchesKey(candidate, key)));
    });
}

/** Signature des pastilles (noms triés) : anode commune ≠ cathode commune. */
function pinSignature(part: FritzingComponentInfo): string {
    return part.pins
        .map((pin) => normalizeCatalogKey(pin.name || pin.id))
        .filter(Boolean)
        .sort()
        .join("|");
}

/**
 * Identité catalogue d’une pièce Fritzing.
 * Une référence de puce (`tmp36`, `lm35`, `24lc256`) fusionne tous les boîtiers ;
 * sinon titre normalisé + broches (anode commune ≠ cathode commune).
 */
export function fritzingIdentityKey(part: FritzingComponentInfo): string {
    const name = normalizeCatalogKey(part.name);
    const chip = /\b([a-z]{1,8}\d{2,}[a-z0-9]*)\b/.exec(name)?.[1];
    if (chip) return `chip:${chip}`;
    return `name:${baseKey(part.name)}#${pinSignature(part)}`;
}

/** Garde le libellé le plus court, puis le `moduleId` stable le plus petit. */
function preferFritzingPart(a: FritzingComponentInfo, b: FritzingComponentInfo): FritzingComponentInfo {
    if (a.name.length !== b.name.length) return a.name.length < b.name.length ? a : b;
    return a.moduleId <= b.moduleId ? a : b;
}

/**
 * Une seule entrée catalogue par identité (ex. trois TMP36 → une).
 * @param fritzing - Pièces déjà filtrées contre Wokwi, ou brutes.
 * @returns Ordre de première apparition, clone préféré dans chaque groupe.
 */
export function filterFritzingSelfDuplicates(fritzing: FritzingComponentInfo[]): FritzingComponentInfo[] {
    const best = new Map<string, FritzingComponentInfo>();
    const order: string[] = [];
    for (const part of fritzing) {
        const key = fritzingIdentityKey(part);
        const previous = best.get(key);
        if (!previous) {
            best.set(key, part);
            order.push(key);
            continue;
        }
        best.set(key, preferFritzingPart(previous, part));
    }
    return order.map((key) => best.get(key)!);
}

/**
 * Catalogue Fritzing affiché : sans équivalent Wokwi, sans clones internes.
 */
export function filterFritzingCatalog(
    fritzing: FritzingComponentInfo[],
    wokwi: WokwiDedupeSource[],
): FritzingComponentInfo[] {
    return filterFritzingSelfDuplicates(filterFritzingDuplicatesOfWokwi(fritzing, wokwi));
}
