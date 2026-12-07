import { describe, expect, it } from "vitest";
import {
    filterFritzingDuplicatesOfWokwi,
    isFritzingDuplicateOfWokwi,
    normalizeCatalogKey,
} from "../../src/panels/catalog-dedupe";
import type { FritzingComponentInfo } from "../../src/panels/fritzing-types";

function fritzing(name: string, moduleId = `${name.replace(/\W+/g, "")}ModuleID`): FritzingComponentInfo {
    return {
        id: 0,
        source: "fritzing",
        moduleId,
        name,
        description: "",
        category: "Other",
        fzpPath: `core/${moduleId}.fzp`,
        fzpSha: "",
        breadboardSvgUrl: "",
        physicalWidthInches: 1,
        physicalHeightInches: 1,
        viewBoxWidth: 1,
        viewBoxHeight: 1,
        pins: [],
    } as unknown as FritzingComponentInfo;
}

const WOKWI = [{ key: "arduinoUno" }, { key: "slideSwitch" }, { key: "led" }];

describe("normalizeCatalogKey", () => {
    it("normalise casse, accents, entités et ×", () => {
        expect(normalizeCatalogKey("LCD 16×2 &amp; Écran")).toBe("lcd 16x2 ecran");
    });
});

describe("dédoublonnage Fritzing / Wokwi", () => {
    it("masque une variante préfixée (« Arduino Uno (Rev3) »)", () => {
        expect(isFritzingDuplicateOfWokwi(fritzing("Arduino Uno (Rev3)"), WOKWI)).toBe(true);
    });

    it("ne masque pas un suffixe (« LilyPad Slide Switch »)", () => {
        expect(isFritzingDuplicateOfWokwi(fritzing("LilyPad Slide Switch"), WOKWI)).toBe(false);
    });

    it("filtre en conservant l’ordre", () => {
        const parts = [fritzing("Capacitor"), fritzing("LED"), fritzing("Arduino Uno"), fritzing("Inductor")];
        expect(filterFritzingDuplicatesOfWokwi(parts, WOKWI).map((p) => p.name)).toEqual(["Capacitor", "Inductor"]);
    });
});
