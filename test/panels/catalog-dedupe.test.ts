import { describe, expect, it } from "vitest";
import {
    filterFritzingCatalog,
    filterFritzingDuplicatesOfWokwi,
    filterFritzingSelfDuplicates,
    fritzingIdentityKey,
    isFritzingDuplicateOfWokwi,
    normalizeCatalogKey,
} from "../../src/panels/catalog-dedupe";
import type { FritzingComponentInfo, FritzingPin } from "../../src/panels/fritzing-types";

function fritzing(
    name: string,
    moduleId = `${name.replace(/\W+/g, "")}ModuleID`,
    pinNames: string[] = [],
): FritzingComponentInfo {
    const pins: FritzingPin[] = pinNames.map((pinName, index) => ({
        id: `connector${index}`,
        name: pinName,
        x: 0,
        y: 0,
    }));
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
        pins,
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

describe("dédoublonnage Fritzing entre eux", () => {
    const pins = ["GND", "VCC", "VOUT"];

    it("fusionne les TMP36 (tous boîtiers) en gardant le titre le plus court", () => {
        const parts = [
            fritzing("TMP36 Temperature Sensor", "TMP36_THT", ["+Vs", "Vout", "GND"]),
            fritzing("TMP36", "SparkFun-Sensors-TMP36-TO-92-KIT", pins),
            fritzing("TMP36", "SparkFun-Sensors-TMP36-GT9", pins),
        ];
        const kept = filterFritzingSelfDuplicates(parts);
        expect(kept).toHaveLength(1);
        expect(kept[0]!.name).toBe("TMP36");
        expect(kept[0]!.moduleId).toBe("SparkFun-Sensors-TMP36-GT9");
    });

    it("garde anode commune et cathode commune distinctes", () => {
        const anode = fritzing("7 Segment Display", "7seg-ca", ["Segment A", "common anode"]);
        const cathode = fritzing("7 Segment Display", "7seg-cc", ["Segment A", "common cathode"]);
        expect(filterFritzingSelfDuplicates([anode, anode, cathode])).toHaveLength(2);
        expect(fritzingIdentityKey(anode)).not.toBe(fritzingIdentityKey(cathode));
    });

    it("enchaîne Wokwi puis clones internes", () => {
        const parts = [
            fritzing("TMP36", "a", pins),
            fritzing("TMP36", "b", pins),
            fritzing("LED", "led1", ["A", "C"]),
        ];
        expect(filterFritzingCatalog(parts, WOKWI).map((p) => p.name)).toEqual(["TMP36"]);
    });
});
