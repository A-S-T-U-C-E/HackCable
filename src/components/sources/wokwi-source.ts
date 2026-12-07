/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Adaptateur de la source Wokwi (custom elements `@wokwi/elements`).
 */
import type { ElementPin } from "@wokwi/elements";
import { LCD1602Element, LCD2004Element } from "@wokwi/elements";
import { measureWokwiSvgSize } from "../../utils/dom";
import { ComponentType, type WokwiComponent, type WokwiComponentInfo } from "../catalog-types";
import type { ComponentSourceAdapter, PinDescriptor } from "../component-source";
import { createCustomElementPreview } from "../preview";
import { CustomElementView } from "./custom-element-view";
import { wokwiComponents } from "./wokwi-catalog";

const pinCache = new Map<string, PinDescriptor[]>();

/** Instancie l’élément uniquement pour lire `pinInfo` (échec silencieux). */
function readPins(info: WokwiComponentInfo): PinDescriptor[] {
    try {
        const element = new info.clasz() as WokwiComponent & { pinInfo?: ElementPin[] };
        return (element.pinInfo ?? []).map((pin) => ({ key: pin.name, label: pin.name }));
    } catch {
        return [];
    }
}

export const wokwiSource: ComponentSourceAdapter<WokwiComponentInfo> = {
    source: "wokwi",

    list: wokwiComponents,

    refOf: (info) => ({ source: "wokwi", key: info.key }),

    catalogCategory: () => "Wokwi",

    isMicrocontroller: (info) =>
        info.type === ComponentType.CARD || info.category === "Microcontroller",

    listPins(info) {
        let pins = pinCache.get(info.key);
        if (!pins) {
            pins = readPins(info);
            pinCache.set(info.key, pins);
        }
        return pins;
    },

    pinLabel: (_info, pinKey) => pinKey,

    createView(info) {
        const element = new info.clasz();
        // LCD : mode backpack I²C (SDA/SCL) pour Wire / LiquidCrystal_I2C.
        if (element instanceof LCD1602Element || element instanceof LCD2004Element) {
            element.pins = "i2c";
        }
        return new CustomElementView(element, measureWokwiSvgSize);
    },

    createPreview: (info) => createCustomElementPreview(new info.clasz(), measureWokwiSvgSize),
};
