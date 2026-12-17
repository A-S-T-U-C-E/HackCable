/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Pièce Fritzing → comportement simulé (adaptateur + rôle de chaque pastille).
 *
 * Titres, familles et noms de connecteurs viennent des FZP de fritzing-parts
 * (https://github.com/fritzing/fritzing-parts, CC-BY-SA 3.0).
 *
 * Module sans import : `scripts/measure-sim-coverage.mjs` le charge tel quel (Node, types effacés).
 */

export type FritzingPinLike = { id: string; name?: string };
export type FritzingPartLike = { name: string; family?: string; pins: readonly FritzingPinLike[] };

export type FritzingSimKind =
    | "led"
    | "rgbLed"
    | "pushbutton"
    | "switch"
    | "potentiometer"
    | "buzzer"
    | "servo"
    | "resistor"
    | "sevenSegment"
    | "relay"
    | "lcd"
    | "sdCard"
    | "ds1307"
    | "mpu6050"
    | "eeprom24c"
    | "hcsr04"
    | "irReceiver"
    | "joystick"
    | "neoPixel"
    | "encoder"
    | "stepper"
    | "ldr"
    | "ntc"
    | "dht"
    | "analogSensor";

export type FritzingSimProfile = {
    kind: FritzingSimKind;
    /** Clé de l’adaptateur réutilisé (Wokwi, ou propre à Fritzing comme `eeprom24c`). */
    adapterKey: string;
    /** Id de pastille en majuscules → nom de broche attendu par l’adaptateur. */
    pins: Record<string, string>;
    /** Couleur du halo (LED). */
    color?: string;
    /** Anode commune : segment allumé quand sa broche est basse (7 segments). */
    commonAnode?: boolean;
    /** Colonnes de texte (LCD). */
    cols?: number;
    /** Capteur de température (TMP36, LM35…) : cadran en °C. */
    asTemperature?: boolean;
    /** Bornes °C du cadran (défaut TMP36 : −40…125). */
    tempMin?: number;
    tempMax?: number;
};

type PinRoles = Record<string, string>;
type PinProfile = (pins: readonly FritzingPinLike[]) => PinRoles | undefined;

const nameOf = (pin: FritzingPinLike) => (pin.name ?? pin.id).trim().toLowerCase();

/** Chaque pastille reçoit le rôle de la première règle qui la reconnaît ; rôles requis obligatoires. */
function rolesBy(rules: ReadonlyArray<[string, RegExp]>, required: readonly string[], maxPins: number): PinProfile {
    return (pins) => {
        if (pins.length === 0 || pins.length > maxPins) return undefined;
        const roles: PinRoles = {};
        for (const pin of pins) {
            const role = rules.find(([, re]) => re.test(nameOf(pin)))?.[0];
            if (role) roles[pin.id.toUpperCase()] = role;
        }
        const found = new Set(Object.values(roles));
        return required.every((role) => found.has(role)) ? roles : undefined;
    };
}

/** Toutes les pastilles ont le même rôle, à condition que leurs noms restent génériques. */
function uniformRole(role: string, generic: RegExp, minPins: number, maxPins: number): PinProfile {
    return (pins) => {
        if (pins.length < minPins || pins.length > maxPins) return undefined;
        if (!pins.every((pin) => generic.test(nameOf(pin)))) return undefined;
        return Object.fromEntries(pins.map((pin) => [pin.id.toUpperCase(), role]));
    };
}

const GENERIC_CONTACT = /^(\d{1,2}|leg\s?\d|pin\s?\d|p\$?\d|[ab]\d?|[ops]|l\d|com(mon)?|n\.?[oc]\.?)$/;

const TWO_LEADS = /^(\d|pin\s?\d|p\$?\d|leg\s?\d)$/;

const I2C_ROLES: ReadonlyArray<[string, RegExp]> = [["SDA", /^sda\b/], ["SCL", /^scl\b/]];

/** Afficheur d’un seul chiffre : segments A…G (+DP), sans broches de multiplexage. */
const sevenSegmentPins: PinProfile = (pins) => {
    if (pins.some((pin) => /^dig|^d\d$|apos|^col|^[a-g]\d$/.test(nameOf(pin)))) return undefined;
    return rolesBy([
        ["COM", /^comm?(on)?\s*(anode|cathode)$/],
        ["DP", /^(segment\s*|cathode|anode)?dp$/],
        ...["a", "b", "c", "d", "e", "f", "g"].map((s): [string, RegExp] =>
            [s.toUpperCase(), new RegExp(`^(segment\\s*|cathode|anode)?${s}$`)]),
    ], ["A", "B", "C", "D", "E", "F", "G"], 12)(pins);
};

/** Broches d’un bus numérique : le capteur demande alors un vrai modèle de puce. */
const BUS_PIN = /^(sda|scl|sclk|miso|mosi|sck|cs|csb|ss|sdi|sdo|clk)\b|^(sda|scl)_|_(sda|scl)\b|\/(sda|scl)/;

/** Sortie analogique unique (ou par axe) ; « OUT+ / OUT- » différentiels exclus. */
const SENSOR_OUT = /^(v?out(put)?|vo|v0\+?|aout|sig|[xyz]-?out|out[xyz]|rateout|[xyz])$/;

/** Capteur à sortie analogique, ou capteur résistif à deux pattes (FSR, flex…). */
const analogSensorPins: PinProfile = (pins) => {
    if (pins.some((pin) => BUS_PIN.test(nameOf(pin)))) return undefined;
    return uniformRole("OUT", TWO_LEADS, 2, 2)(pins) ?? rolesBy([["OUT", SENSOR_OUT]], ["OUT"], 12)(pins);
};

const PIN_PROFILES: Record<FritzingSimKind, PinProfile> = {
    led: rolesBy([
        ["A", /^(a|anode|\+|anode\s*\(\+\))$/],
        ["C", /^(c|k|cathode|-|cathode\s*\(-\))$/],
    ], ["A", "C"], 4),
    rgbLed: rolesBy([
        ["R", /(^|[^a-z])red/],
        ["G", /(^|[^a-z])(green|grn)/],
        ["B", /(^|[^a-z])(blue|blu)/],
    ], ["R", "G", "B"], 6),
    pushbutton: uniformRole("1", GENERIC_CONTACT, 1, 4),
    switch: uniformRole("1", GENERIC_CONTACT, 2, 6),
    potentiometer: rolesBy([["WIPER", /^(wiper|s|w1?)$/]], ["WIPER"], 5),
    buzzer: (pins) => rolesBy([["SIG", /^(s|sig|signal)$/]], ["SIG"], 3)(pins)
        ?? uniformRole("1", /^(\d|pin\s?\d|[+-])$/, 2, 2)(pins),
    servo: rolesBy([
        ["PWM", /^(pulse|signal|sig|pwm|s)$/],
        ["V+", /^(vcc|v\+|\+|5v)$/],
        ["GND", /^(gnd|-)$/],
    ], ["PWM"], 3),
    resistor: (pins) => (pins.length === 2 ? {} : undefined),
    sevenSegment: sevenSegmentPins,
    relay: rolesBy([
        ["COIL1", /^(coil\s?1\b.*|(\d+\s)?\+|86)$/],
        ["P1", /^((\d+\s)?com|main|30|c)$/],
        ["NO1", /^((\d+\s)?n\.o\.|no|87)$/],
        ["NC1", /^((\d+\s)?n\.c\.|nc|87a)$/],
    ], ["COIL1", "P1"], 8),
    lcd: rolesBy([
        ["RS", /^rs$/],
        ["E", /^(e|en|enable)$/],
        ["D4", /^d?b?4$/],
        ["D5", /^d?b?5$/],
        ["D6", /^d?b?6$/],
        ["D7", /^d?b?7$/],
    ], ["RS", "E", "D4", "D5", "D6", "D7"], 18),
    sdCard: rolesBy([
        ["CS", /^(cs|ss|cd_dat3)$/],
        ["DI", /^(di|mosi|cmd)$/],
        ["DO", /^(do|miso|dat0)$/],
        ["SCK", /^(sck|clk)$/],
    ], ["CS", "DI", "DO", "SCK"], 14),
    ds1307: rolesBy(I2C_ROLES, ["SDA", "SCL"], 10),
    mpu6050: rolesBy(I2C_ROLES, ["SDA", "SCL"], 10),
    eeprom24c: rolesBy(I2C_ROLES, ["SDA", "SCL"], 8),
    hcsr04: rolesBy([["TRIG", /^trig/], ["ECHO", /^echo/]], ["TRIG", "ECHO"], 5),
    irReceiver: rolesBy([["OUT", /^(out|data|rx|dat|sig)$/]], ["OUT"], 5),
    joystick: rolesBy([
        ["HORZ", /^(x|h|horz|vrx)$/],
        ["VERT", /^(y|v|vert|vry)$/],
        ["SEL", /^(sel-?|sw)$/],
    ], ["HORZ", "VERT"], 8),
    neoPixel: rolesBy([["DIN", /^(din|di|data in)$/]], ["DIN"], 6),
    encoder: rolesBy([
        ["CLK", /^((encoder)?pin\s?)?a$|^clk$/],
        ["DT", /^((encoder)?pin\s?)?b$|^dt$/],
        ["SW", /^sw$/],
    ], ["CLK", "DT"], 8),
    // Fils A…D : bobine 1 = A / C, bobine 2 = B / D (communs des unipolaires ignorés).
    stepper: rolesBy([["A+", /^a$/], ["A-", /^c$/], ["B+", /^b$/], ["B-", /^d$/]], ["A+", "A-", "B+", "B-"], 6),
    ldr: uniformRole("AO", TWO_LEADS, 2, 2),
    ntc: uniformRole("OUT", TWO_LEADS, 2, 2),
    dht: rolesBy([["DATA", /^(data|sda|out|signal)\b|^data-signal$/]], ["DATA"], 4),
    analogSensor: analogSensorPins,
};

const ADAPTER_KEYS: Record<FritzingSimKind, string> = {
    led: "led",
    rgbLed: "rgbLed",
    pushbutton: "pushbutton",
    switch: "slideSwitch",
    potentiometer: "potentiometer",
    buzzer: "buzzer",
    servo: "servo",
    resistor: "resistor",
    sevenSegment: "sevenSegment",
    relay: "ks2eRelay",
    lcd: "lcd1602",
    sdCard: "microsdCard",
    ds1307: "ds1307",
    mpu6050: "mpu6050",
    eeprom24c: "eeprom24c",
    hcsr04: "hcsr04",
    irReceiver: "irReceiver",
    joystick: "analogJoystick",
    neoPixel: "neoPixel",
    encoder: "ky040",
    stepper: "stepperMotor",
    ldr: "photoresistor",
    ntc: "ntcTemperature",
    dht: "dht22",
    analogSensor: "analogSensor",
};

/** Pièces composites qui ressemblent à un composant simple (pilote de LED, bargraph…). */
const SIMPLE_EXCLUDED = /driver|\bic\b|controller|matrix|display|segment|bar ?graph|shield|array|network|ws28|neopixel|apa10|sk68|strip|digit|photo|light sensor|ldr|\bfsr\b|flex|force|header|mounting/;

const ANALOG_SENSOR = /sensor|accelerometer|gyro|temperature|humidity|pressure|light|proximity|distance|hall|flex|\bfsr\b|force|stretch|soil|moisture|ph meter|current|magnetic/;

/** Ordre = priorité ; le premier profil de pastilles valide gagne (capteur générique en dernier). */
const KIND_RULES: ReadonlyArray<[FritzingSimKind, RegExp, RegExp?]> = [
    ["eeprom24c", /\b24(aa|lc|c)\d+/],
    ["ds1307", /ds1307/],
    ["mpu6050", /mpu-?6050/],
    ["sdCard", /micro ?sd|sd ?card|transflash/, /shield/],
    ["hcsr04", /hc-?sr04|us-100|ultrasonic/],
    ["irReceiver", /ir receiver|infrared receiver|irreceiver|tsop/],
    ["lcd", /\blcd\b/, /graphic|oled|tft/],
    ["sevenSegment", /7[\s-]?segment|seven segment/],
    ["relay", /\brelay\b/, /shield/],
    ["joystick", /joystick/],
    ["encoder", /rotary encoder|encoder-quadrature|quadrature|\bencoder\b/, /decoder|hexadecimal|shaft/],
    ["stepper", /stepper motor/, /driver|carrier|\bic\b/],
    ["ldr", /photocell|\bldr\b|photo-?resistor/],
    ["ntc", /thermistor|\bntc\b/],
    ["dht", /rht03|\bdht\s?(11|22)\b|am2302/],
    ["neoPixel", /ws2812|neopixel/, /strip|shield|matrix|ring/],
    ["rgbLed", /\brgb\b|tri-?colou?r/, SIMPLE_EXCLUDED],
    ["led", /\bleds?\b/, SIMPLE_EXCLUDED],
    ["pushbutton", /push ?button|tactile|\bbutton\b|taster/, SIMPLE_EXCLUDED],
    ["switch", /\bswitch\b|toggle|slide sw|tilt|reed/, SIMPLE_EXCLUDED],
    ["potentiometer", /potentiometer|\bpot\b|trimmer|trim ?pot/, SIMPLE_EXCLUDED],
    ["buzzer", /buzzer|piezo|\bbuzz\b/, SIMPLE_EXCLUDED],
    ["servo", /servo/, SIMPLE_EXCLUDED],
    ["resistor", /\bresistor\b/, SIMPLE_EXCLUDED],
    ["analogSensor", ANALOG_SENSOR, /shield|camera|image|mouse/],
];

const LED_COLORS: ReadonlyArray<[RegExp, string]> = [
    [/\bred\b|rouge/, "#ff3b30"],
    [/green|vert/, "#34c759"],
    [/blue|bleu/, "#0a84ff"],
    [/yellow|jaune|amber/, "#ffd60a"],
    [/orange/, "#ff9f0a"],
    [/white|blanc|warm/, "#fff8e7"],
    [/purple|violet|\buv\b|infrared|\bir\b/, "#bf5af2"],
];

function ledColor(text: string): string {
    return LED_COLORS.find(([re]) => re.test(text))?.[1] ?? "#ff3b30";
}

/** IC température analogique (sortie tension ∝ °C), distinct d’une NTC 2 pattes. */
const TEMP_IC = /\btmp36\b|\blm35\b|\blm34\b|\bmcp9700\b|\btmp3[567]\b/;

function extras(kind: FritzingSimKind, head: string, part: FritzingPartLike): Partial<FritzingSimProfile> {
    if (kind === "led") return { color: ledColor(head) };
    if (kind === "sevenSegment") {
        const names = part.pins.map(nameOf);
        return { commonAnode: names.some((n) => /comm?\w*\s*anode/.test(n) || /^cathode[a-g]/.test(n)) };
    }
    if (kind === "lcd") return /20\s?x\s?4/.test(head) ? { adapterKey: "lcd2004", cols: 20 } : { cols: 16 };
    if (kind === "analogSensor" && TEMP_IC.test(head)) {
        // TMP36 / LM35 : −40…+125 °C (fiche constructeur typique).
        return { asTemperature: true, tempMin: -40, tempMax: 125 };
    }
    return {};
}

/**
 * Comportement simulé d’une pièce Fritzing, ou `undefined` si aucun profil ne colle.
 * @param part - Titre, famille et pastilles (id + nom FZP).
 */
export function resolveFritzingSim(part: FritzingPartLike): FritzingSimProfile | undefined {
    const head = `${part.name} ${part.family ?? ""}`.toLowerCase();
    for (const [kind, include, exclude] of KIND_RULES) {
        if (!include.test(head) || exclude?.test(head)) continue;
        const pins = PIN_PROFILES[kind](part.pins);
        if (!pins) continue;
        return { kind, adapterKey: ADAPTER_KEYS[kind], pins, ...extras(kind, head, part) };
    }
    return undefined;
}
