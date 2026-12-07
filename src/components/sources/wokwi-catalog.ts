/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Table des composants Wokwi intégrés (ids, clés stables, classes Lit, i18n).
 *
 * Ne jamais réattribuer un `id` : les sauvegardes v1 référencent ces nombres.
 */
import {
    AnalogJoystickElement,
    ArduinoMegaElement,
    ArduinoNanoElement,
    ArduinoUnoElement,
    BiaxialStepperElement,
    BigSoundSensorElement,
    BuzzerElement,
    Dht22Element,
    DipSwitch8Element,
    Ds1307Element,
    ESP32DevkitV1Element,
    FlameSensorElement,
    FranzininhoElement,
    GasSensorElement,
    HCSR04Element,
    HeartBeatSensorElement,
    HX711Element,
    ILI9341Element,
    IRReceiverElement,
    IRRemoteElement,
    KS2EMDC5Element,
    KY040Element,
    LCD1602Element,
    LCD2004Element,
    LedBarGraphElement,
    LEDElement,
    LEDRingElement,
    MembraneKeypadElement,
    MicrosdCardElement,
    MPU6050Element,
    NanoRP2040ConnectElement,
    NeoPixelElement,
    NeopixelMatrixElement,
    NTCTemperatureSensorElement,
    PhotoresistorSensorElement,
    PIRMotionSensorElement,
    PotentiometerElement,
    Pushbutton6mmElement,
    PushbuttonElement,
    ResistorElement,
    RGBLedElement,
    RotaryDialerElement,
    ServoElement,
    SevenSegmentElement,
    SlidePotentiometerElement,
    SlideSwitchElement,
    SmallSoundSensorElement,
    SSD1306Element,
    StepperMotorElement,
    TiltSwitchElement,
} from "@wokwi/elements";
import { Pca9685Element } from "../../panels/pca9685-element";
import type { FritzingCategory } from "../../panels/fritzing-categories";
import { tr } from "../../ui/i18n/translate";
import { ComponentType, type WokwiClass, type WokwiComponentInfo } from "../catalog-types";

type WokwiEntrySpec = [
    id: number,
    key: string,
    clasz: WokwiClass,
    type: ComponentType,
    category: FritzingCategory,
];

/** `key` = segment i18n `wokwiComponents.<key>` = clé stable de sauvegarde. */
const WOKWI_ENTRIES: readonly WokwiEntrySpec[] = [
    // Cartes / MCU
    [0, "arduinoUno", ArduinoUnoElement, ComponentType.CARD, "Microcontroller"],
    [26, "arduinoMega", ArduinoMegaElement, ComponentType.CARD, "Microcontroller"],
    [27, "arduinoNano", ArduinoNanoElement, ComponentType.CARD, "Microcontroller"],
    [28, "esp32Devkit", ESP32DevkitV1Element, ComponentType.CARD, "Microcontroller"],
    [29, "franzininho", FranzininhoElement, ComponentType.CARD, "Microcontroller"],
    [30, "nanoRp2040", NanoRP2040ConnectElement, ComponentType.CARD, "Microcontroller"],
    // Affichage / LED
    [1, "led", LEDElement, ComponentType.LED, "Output"],
    [2, "rgbLed", RGBLedElement, ComponentType.LED, "Output"],
    [3, "ledBar", LedBarGraphElement, ComponentType.LED, "Output"],
    [4, "neoPixel", NeoPixelElement, ComponentType.LED, "Output"],
    [5, "sevenSegment", SevenSegmentElement, ComponentType.LED, "Output"],
    [6, "ledRing", LEDRingElement, ComponentType.LED, "Output"],
    [7, "lcd1602", LCD1602Element, ComponentType.LED, "Output"],
    [8, "lcd2004", LCD2004Element, ComponentType.LED, "Output"],
    [31, "neopixelMatrix", NeopixelMatrixElement, ComponentType.LED, "Output"],
    [32, "ssd1306", SSD1306Element, ComponentType.LED, "Output"],
    [33, "ili9341", ILI9341Element, ComponentType.LED, "Output"],
    // Actionneurs / sortie
    [9, "buzzer", BuzzerElement, ComponentType.TRANSMITTER, "Output"],
    [21, "servo", ServoElement, ComponentType.MOTOR, "Output"],
    [50, "pca9685", Pca9685Element, ComponentType.MOTOR, "Output"],
    [34, "stepperMotor", StepperMotorElement, ComponentType.MOTOR, "Output"],
    [35, "biaxialStepper", BiaxialStepperElement, ComponentType.MOTOR, "Output"],
    [36, "ks2eRelay", KS2EMDC5Element, ComponentType.OTHER, "Output"],
    [37, "irRemote", IRRemoteElement, ComponentType.TRANSMITTER, "Output"],
    // Entrées
    [10, "pushbutton", PushbuttonElement, ComponentType.BUTTON, "Input"],
    [38, "pushbutton6mm", Pushbutton6mmElement, ComponentType.BUTTON, "Input"],
    [11, "potentiometer", PotentiometerElement, ComponentType.BUTTON, "Input"],
    [12, "slideSwitch", SlideSwitchElement, ComponentType.BUTTON, "Input"],
    [13, "analogJoystick", AnalogJoystickElement, ComponentType.BUTTON, "Input"],
    [14, "slidePotentiometer", SlidePotentiometerElement, ComponentType.BUTTON, "Input"],
    [15, "dipSwitch8", DipSwitch8Element, ComponentType.BUTTON, "Input"],
    [22, "ky040", KY040Element, ComponentType.BUTTON, "Input"],
    [39, "membraneKeypad", MembraneKeypadElement, ComponentType.BUTTON, "Input"],
    [40, "rotaryDialer", RotaryDialerElement, ComponentType.BUTTON, "Input"],
    // Capteurs
    [16, "dht22", Dht22Element, ComponentType.SENSOR, "Input"],
    [17, "hcsr04", HCSR04Element, ComponentType.SENSOR, "Input"],
    [18, "ntcTemperature", NTCTemperatureSensorElement, ComponentType.SENSOR, "Input"],
    [19, "smallSound", SmallSoundSensorElement, ComponentType.SENSOR, "Input"],
    [20, "bigSound", BigSoundSensorElement, ComponentType.SENSOR, "Input"],
    [23, "photoresistor", PhotoresistorSensorElement, ComponentType.SENSOR, "Input"],
    [41, "pirMotion", PIRMotionSensorElement, ComponentType.SENSOR, "Input"],
    [42, "flameSensor", FlameSensorElement, ComponentType.SENSOR, "Input"],
    [43, "gasSensor", GasSensorElement, ComponentType.SENSOR, "Input"],
    [44, "heartBeat", HeartBeatSensorElement, ComponentType.SENSOR, "Input"],
    [45, "tiltSwitch", TiltSwitchElement, ComponentType.SENSOR, "Input"],
    [46, "irReceiver", IRReceiverElement, ComponentType.SENSOR, "Input"],
    [47, "mpu6050", MPU6050Element, ComponentType.SENSOR, "Input"],
    [48, "hx711", HX711Element, ComponentType.SENSOR, "Input"],
    // Divers / CI
    [24, "resistor", ResistorElement, ComponentType.OTHER, "Basic"],
    [25, "ds1307", Ds1307Element, ComponentType.OTHER, "ICs"],
    [49, "microsdCard", MicrosdCardElement, ComponentType.OTHER, "ICs"],
];

/**
 * Composants Wokwi intégrés, libellés traduits dans la langue courante.
 * @returns Une entrée par composant, ordre d’affichage.
 */
export function wokwiComponents(): WokwiComponentInfo[] {
    return WOKWI_ENTRIES.map(([id, key, clasz, type, category]) => ({
        id,
        source: "wokwi",
        key,
        clasz,
        name: tr(`wokwiComponents.${key}.name`),
        description: tr(`wokwiComponents.${key}.description`),
        type,
        category,
    }));
}
