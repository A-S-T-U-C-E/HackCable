/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Règles de classement « simulation » d’une pièce du catalogue (fonctions pures).
 *
 * Responsabilités :
 * - Déduire comportement, niveau (tier) et disponibilité d’un modèle pour une pièce
 * - Repérer cœur MCU, puce de bus et ligne SPICE Fritzing
 *
 * Les lignes `<spice>` lues ici viennent des pièces Fritzing
 * (https://github.com/fritzing/fritzing-parts, CC-BY-SA 3.0) : seules des métadonnées
 * sont extraites pour le classement, aucun fichier de pièce n’est redistribué.
 */

/** Cœurs MCU que LibreCircuit sait exécuter aujourd’hui. */
export const SUPPORTED_CORES = new Set(["atmega328p", "atmega2560", "rp2040"]);

/** Ordre de détection : le premier motif qui correspond gagne. */
const CORE_RULES = [
    ["atmega2560", /atmega\s?(2560|1280)|\bmega\b(?!.*(328|32u4))/],
    ["atmega32u4", /atmega\s?32u4|leonardo|arduino micro\b|esplora|\byun\b|yún|lilypad usb/],
    ["atmega328p", /atmega\s?(328|168|88)|\buno\b|duemilanove|diecimila|pro mini|\bfio\b|lilypad|arduino (ethernet|bt|nano(?!.*(rp2040|every|33|esp)))/],
    ["attiny", /attiny\s?\d+/],
    ["rp2040", /rp2040|rp2350|\bpico\b/],
    ["esp32", /esp32/],
    ["esp8266", /esp8266|nodemcu|wemos|esp-01/],
    ["samd21", /samd21|arduino (zero|mkr)/],
    ["sam3x", /sam3x|arduino due/],
    ["stm32", /stm32|nucleo|blue ?pill/],
    ["teensy", /teensy/],
    ["picaxe", /picaxe/],
    ["pic", /\bpic\s?(1[0268]|24|32)|\bpic\b.*\buc\b/],
    ["msp430", /msp430|launchpad/],
    ["sbc", /raspberry pi(?! pico)|beaglebone|jetson|odroid/],
    ["basic-stamp", /basic stamp/],
    ["netduino", /netduino/],
    ["mbed", /\bmbed\b|lpc\d{3,4}/],
    ["intel", /intel|galileo|edison|curie/],
    ["spresense", /spresense/],
    ["avr-autre", /atmega\s?\d+/],
];

const MCU_GATE = /microcontroller|arduino|\bboard\b|picaxe|\buc\b|teensy|launchpad|nucleo|esp32|esp8266|attiny|atmega|raspberry pi|\bpico\b|basic stamp|netduino|\bmbed\b|spresense/;
/** Carte ou puce MCU certaine même sans cœur reconnu (évite « inconnu »). */
const MCU_CERTAIN = /microcontroller|atmega|attiny|\buc\b|picaxe|basic stamp|netduino|\bmbed\b|spresense/;

/** Propriétés FZP sans valeur de classement (boîtier « DIP » ≠ interrupteur DIP…). */
const IGNORED_PROPERTIES = new Set(["package", "pins", "pin spacing", "layer", "editable pin labels", "footprint", "form", "hole size"]);

/**
 * Puces de bus / modules à protocole. `model: true` = un modèle existe déjà
 * dans LibreCircuit (src/bus/devices, src/sensors).
 */
const CHIP_RULES = [
    ["ds3231", /ds3231|zs-042/, false],
    ["ds1302", /ds1302/, false],
    ["ds1307", /ds1307/, true],
    ["ssd1306", /ssd1306|\boled\b/, true],
    ["ili9341", /ili9341/, true],
    ["mpu6050", /mpu[\s-]?6050/, true],
    ["pca9685", /pca9685/, true],
    ["hd44780", /hd44780|lcd.*(16\s?x\s?2|1602|20\s?x\s?4|2004)|character lcd/, true],
    ["eeprom-24c", /\b24(c|lc|aa)\d+|at24c/, true],
    ["eeprom-spi", /\b(25|93)(c|lc|aa)\d+|eeprom/, false],
    ["dht", /dht\s?(11|22)|am2302/, true],
    ["hcsr04", /hc[\s-]?sr04|ultrason/, true],
    ["hx711", /hx711/, true],
    ["ir-receiver", /tsop\d+|vs1838|ir receiver|infrared receiver/, true],
    ["ws2812", /ws2812|neopixel|sk6812/, true],
    ["sdcard", /micro ?sd|sd card|sd-card/, true],
    ["bme280", /bme\s?280/, false],
    ["bmp180-280", /bmp\s?(085|180|280)/, false],
    ["adxl345", /adxl\s?345/, false],
    ["hmc5883", /hmc\s?5883|qmc5883/, false],
    ["max7219", /max\s?72(19|21)/, false],
    ["led-driver", /led driver|tlc59\d+|stp16\w*|a6282/, false],
    ["pcf8574", /pcf\s?8574/, false],
    ["usb-uart", /usb.*(uart|serial)|\bft\d{3,4}\w*|cp210\d|ch340/, false],
    ["radio-module", /xbee|wi-?fi module|lora|rfm\d+|cellular|gsm/, false],
    ["ds18b20", /ds18b20|one[\s-]?wire temp/, false],
    ["mcp3008", /mcp\s?300[48]/, false],
    ["mcp23017", /mcp\s?230(08|17)/, false],
    ["shift-595", /74\w*595/, false],
    ["ne555", /\b(ne)?555\b/, false],
    ["l298-l293", /l29[38]/, false],
    ["uln2003", /uln\s?200[34]/, false],
    ["stepper-driver", /a4988|drv8825|easydriver/, false],
    ["nrf24", /nrf24/, false],
    ["bt-uart", /hc[\s-]?0[56]|bluetooth/, false],
    ["rfid", /rc522|rfid/, false],
    ["gps", /\bgps\b/, false],
    ["ads1115", /ads\s?1[01]15/, false],
    ["mcp4725", /mcp\s?4725/, false],
    ["ina219", /ina\s?219/, false],
    ["vl53l0x", /vl53l\dx/, false],
    ["bh1750", /bh\s?1750/, false],
    ["tcs34725", /tcs\s?3472/, false],
    ["mpr121", /mpr\s?121/, false],
    ["lm35-tmp36", /\blm35\b|tmp\s?36/, false],
    ["logic-74xx", /\b74(hc|hct|ls|f|ac|als|lv)?\d{2,3}[a-z]{0,2}\b|\b74xx\b/, false],
    ["logic-4000", /\bcd\s?40\d{2}|\b40\d{2}b\b|\b40xx\b|\b40\d{2}\b.*\b(gate|logic|counter|flip)/, false],
];

/**
 * Comportements génériques. `model: true` = un binder existe déjà dans
 * src/emulator/bridge/adapters.ts (il manque surtout le retour visuel Fritzing).
 * `tier` force le niveau quand ce n’est pas un comportement actif.
 */
const BEHAVIOR_RULES = [
    ["rgb-led", /rgb\s*led|led\s*rgb/, true],
    ["seven-segment", /7[\s-]?seg|seven[\s-]?seg/, true],
    ["led-bar", /bar\s?graph|led\s?bar/, true],
    ["led-matrix", /led matrix|matrix display|dot matrix/, false],
    ["led", /\bleds?\b/, true],
    ["regulator", /regulator|régulateur|\bldo\b|78\d\d|lm317|ams1117/, false],
    ["battery", /batter|\bcell\b|coin|holder|power supply|alimentation/, false],
    ["buzzer", /buzzer|piezo|\bbuzz\b/, true],
    ["speaker", /speaker|haut[\s-]?parleur/, false],
    ["servo", /servo/, true],
    ["stepper", /stepper|pas à pas|28byj/, true],
    ["dc-motor", /motor|moteur|vibration/, false],
    ["relay", /relay|relais/, true],
    ["keypad", /keypad|clavier/, true],
    ["rotary-encoder", /encoder|codeur/, true],
    ["joystick", /joystick/, true],
    ["potentiometer", /potentiometer|potentiomètre|trimmer|trimpot|rheostat/, true],
    ["pushbutton", /push\s?button|pushbutton|tactile|\bbutton\b|bouton/, true],
    ["switch", /\bswitch\b|interrupteur|toggle|slide sw|tilt|dip[\s-]?switch|reed/, true],
    ["pir", /\bpir\b|motion sensor/, true],
    ["ntc", /thermistor|\bntc\b/, true],
    ["ldr", /photocell|photo[\s-]?resistor|\bldr\b|light dependent/, true],
    ["sensor-module", /flame|gas sensor|\bmq[\s-]?\d|sound sensor|microphone/, true],
    ["analog-sensor", /accelerometer|gyro|compass|magnetometer|pressure|humidity|temperature|light sensor|ir sensor|distance|force|flex|hall|soil|sensor/, false],
    ["instrument", /oscilloscope|multimeter|multimètre|function generator|logic analy/, false],
    ["analog-ic", /op[\s-]?amp|comparator|amplifier|\bdac\b|\badc\b|audio ic|analog mux|multiplexer|optoisolator|optocoupler/, false],
    ["level-shifter", /level shift|logic level conver/, false, "netlist"],
    ["diode", /diode|zener|schottky|1n4\d{3}|rectifier/, false],
    ["transistor", /transistor|mosfet|\bbjt\b|\bnpn\b|\bpnp\b|2n\d{4}|\bbc\d{3}|tip1\d\d|irf\w+/, false],
    ["resistor", /resistor|résistance|resistor network/, true],
    ["capacitor", /capacitor|condensateur|\bcap\b/, false, "netlist"],
    ["inductor", /inductor|inductance|ferrite|choke/, false, "netlist"],
    ["crystal", /crystal|quartz|oscillator|resonator/, false, "netlist"],
];

const WIRE_RE = /connector|header|jumper|breadboard|terminal|socket|\bwire\b|cable|molex|\bjst\b|hirose|picoblade|\bdb\d|rj\d\d|\bjack\b|barrel|test point|\bpins?\b|strip|screw terminal|perfboard|stripboard|adapter|shield/;
/** Un circuit intégré n’est jamais un simple fil, même s’il parle d’USB ou de connecteur. */
const NOT_WIRE_RE = /\bic\b|bridge|controller|transceiver/;
const DECOR_RE = /logo|mounting|\bhole\b|\bvia\b|copper|ruler|frame|\blabel\b|\btext\b|image|fiducial|\bscrew\b|standoff|enclosure|heatsink|spacer|mechanical|schematic|power symbol|ground symbol|net label|\bpcb\b|silkscreen|\bpad\b|\bnote\b/;

/** Ligne SPICE : lettre initiale → nature (R/C/L linéaire, D/Q/M/X non linéaire, V/I source). */
export function spiceKind(spiceLine) {
    const head = String(spiceLine ?? "").trim().charAt(0).toUpperCase();
    if (!head) return "";
    if ("RCL".includes(head)) return "linear";
    if ("VI".includes(head)) return "source";
    if ("DQMJX".includes(head)) return "nonlinear";
    return "other";
}

/**
 * Texte de recherche normalisé d’une pièce (titre, famille, propriétés, tags).
 * @param {{ title?: string, family?: string, properties?: Record<string,string>, tags?: string[] }} part
 */
export function searchText(part) {
    const props = Object.entries(part.properties ?? {})
        .filter(([name]) => !IGNORED_PROPERTIES.has(name))
        .map(([, value]) => value);
    return [part.title, part.family, ...props, ...(part.tags ?? [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
}

function firstMatch(rules, text) {
    for (const rule of rules) {
        if (rule[1].test(text)) return rule;
    }
    return undefined;
}

/**
 * Classe une pièce Fritzing.
 * @param {{ title: string, family: string, properties: Record<string,string>, tags: string[], spice: string }} part
 * @returns {{ tier: string, behavior: string, model: boolean, core: string }}
 */
export function classifyFritzing(part) {
    const text = searchText(part);
    const head = `${part.title} ${part.family}`.toLowerCase();
    const sk = spiceKind(part.spice);

    if (MCU_GATE.test(head) && !WIRE_RE.test(part.title.toLowerCase())) {
        const core = firstMatch(CORE_RULES, text)?.[0] ?? (MCU_CERTAIN.test(head) ? "autre" : undefined);
        if (core) {
            const supported = SUPPORTED_CORES.has(core);
            return { tier: supported ? "mcu-supporté" : "mcu-non-supporté", behavior: `mcu:${core}`, model: supported, core };
        }
    }

    const chip = firstMatch(CHIP_RULES, text);
    if (chip) {
        return { tier: chip[2] ? "modèle-existant" : "à-modéliser", behavior: `chip:${chip[0]}`, model: chip[2], core: "" };
    }

    const behavior = firstMatch(BEHAVIOR_RULES, head) ?? firstMatch(BEHAVIOR_RULES, text);
    if (behavior) {
        const [name, , model, forcedTier] = behavior;
        const tier = forcedTier ?? (model ? "modèle-existant" : "à-modéliser");
        return { tier, behavior: name, model, core: "" };
    }

    if (sk === "linear") return { tier: "netlist", behavior: "spice-linear", model: false, core: "" };
    if (sk === "source") return { tier: "à-modéliser", behavior: "spice-source", model: false, core: "" };
    if (sk === "nonlinear") return { tier: "à-modéliser", behavior: "spice-nonlinear", model: false, core: "" };

    if (WIRE_RE.test(head) && !NOT_WIRE_RE.test(head)) return { tier: "netlist", behavior: "wire", model: true, core: "" };
    if (DECOR_RE.test(head)) return { tier: "décoratif", behavior: "decor", model: false, core: "" };
    return { tier: "inconnu", behavior: "", model: false, core: "" };
}

/**
 * Classe une pièce Wokwi intégrée.
 * @param {{ key: string, type: string }} part
 * @param {Set<string>} adapterKeys - Clés présentes dans WOKWI_ADAPTERS.
 */
export function classifyWokwi(part, adapterKeys) {
    if (part.type === "CARD") {
        const core = part.key === "nanoRp2040" ? "rp2040"
            : part.key === "arduinoMega" ? "atmega2560"
                : part.key === "esp32Devkit" ? "esp32"
                    : part.key === "franzininho" ? "attiny"
                        : "atmega328p";
        const supported = SUPPORTED_CORES.has(core);
        return { tier: supported ? "simulé" : "mcu-non-supporté", behavior: `mcu:${core}`, model: supported, core };
    }
    if (adapterKeys.has(part.key)) return { tier: "simulé", behavior: part.key, model: true, core: "" };
    return { tier: "à-modéliser", behavior: part.key, model: false, core: "" };
}
