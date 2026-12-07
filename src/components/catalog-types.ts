/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2021, Clément Grennerat
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Modèle des entrées catalogue (Wokwi, Fritzing, pièces utilisateur).
 *
 * Union discriminée par `source` : chaque source a son adaptateur
 * (`components/sources/*`) ; le reste du code ne branche pas sur la source.
 */
import type {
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
import type { Pca9685Element } from "../panels/pca9685-element";
import type { FritzingCategory } from "../panels/fritzing-categories";
import type { FritzingComponentInfo } from "../panels/fritzing-types";
import type { UserCatalogComponentInfo } from "../user-parts/to-catalog";

export type { FritzingComponentInfo } from "../panels/fritzing-types";
export type { UserCatalogComponentInfo } from "../user-parts/to-catalog";

export type WokwiComponent =
    | Pca9685Element
    | AnalogJoystickElement
    | ArduinoMegaElement
    | ArduinoNanoElement
    | ArduinoUnoElement
    | BiaxialStepperElement
    | BigSoundSensorElement
    | BuzzerElement
    | Dht22Element
    | DipSwitch8Element
    | Ds1307Element
    | ESP32DevkitV1Element
    | FlameSensorElement
    | FranzininhoElement
    | GasSensorElement
    | HCSR04Element
    | HeartBeatSensorElement
    | HX711Element
    | ILI9341Element
    | IRReceiverElement
    | IRRemoteElement
    | KS2EMDC5Element
    | KY040Element
    | LCD1602Element
    | LCD2004Element
    | LedBarGraphElement
    | LEDElement
    | LEDRingElement
    | MembraneKeypadElement
    | MicrosdCardElement
    | MPU6050Element
    | NanoRP2040ConnectElement
    | NeoPixelElement
    | NeopixelMatrixElement
    | NTCTemperatureSensorElement
    | PhotoresistorSensorElement
    | PIRMotionSensorElement
    | PotentiometerElement
    | Pushbutton6mmElement
    | PushbuttonElement
    | ResistorElement
    | RGBLedElement
    | RotaryDialerElement
    | ServoElement
    | SevenSegmentElement
    | SlidePotentiometerElement
    | SlideSwitchElement
    | SmallSoundSensorElement
    | SSD1306Element
    | StepperMotorElement
    | TiltSwitchElement;

export type WokwiClass = new (...args: never[]) => WokwiComponent;

/** Famille fonctionnelle (tri, catégorie par défaut). */
export enum ComponentType {
    LED,
    MOTOR,
    TRANSMITTER,
    BUTTON,
    SENSOR,
    OTHER,
    CARD,
}

export type WokwiComponentInfo = {
    /** Id runtime (stable pour Wokwi, utilisé par les anciennes sauvegardes). */
    id: number;
    source: "wokwi";
    /** Clé stable, indépendante de la minification (`led`, `arduinoUno`…). */
    key: string;
    clasz: WokwiClass;
    name: string;
    description: string;
    type: ComponentType;
    category: FritzingCategory;
};

export type CatalogComponentInfo =
    | WokwiComponentInfo
    | FritzingComponentInfo
    | UserCatalogComponentInfo;

/** Source d’une pièce catalogue. */
export type PartSource = CatalogComponentInfo["source"];

/**
 * Type guard : composant Wokwi intégré.
 * @param component - Entrée catalogue à tester.
 */
export function isWokwiComponent(component: CatalogComponentInfo): component is WokwiComponentInfo {
    return component.source === "wokwi";
}

/**
 * Type guard : composant issu du catalogue Fritzing.
 * @param component - Entrée catalogue à tester.
 */
export function isFritzingComponent(component: CatalogComponentInfo): component is FritzingComponentInfo {
    return component.source === "fritzing";
}

/**
 * Type guard : pièce utilisateur (créateur).
 * @param component - Entrée catalogue à tester.
 */
export function isUserComponent(component: CatalogComponentInfo): component is UserCatalogComponentInfo {
    return component.source === "user";
}
