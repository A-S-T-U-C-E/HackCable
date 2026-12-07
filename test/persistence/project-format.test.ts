import { describe, expect, it } from "vitest";
import { isProjectData, parseProject, PROJECT_FORMAT_VERSION } from "../../src/persistence/project-format";
import type { PartRef } from "../../src/components/part-ref";

const LEGACY: Record<number, PartRef> = {
    0: { source: "wokwi", key: "led" },
    9: { source: "wokwi", key: "arduinoUno" },
};
const resolveLegacy = (id: number) => LEGACY[id];

const wire = {
    svgPath: [{ x: 0, y: 0 }],
    fromFigure: "a",
    fromPortName: "A",
    targetFigure: "b",
    targetPortName: "13",
};

describe("isProjectData", () => {
    it("reconnaît v1 et v2, rejette le reste", () => {
        expect(isProjectData({ figures: [], connections: [] })).toBe(true);
        expect(isProjectData({ version: 2, figures: [], connections: [] })).toBe(true);
        expect(isProjectData({ figures: [] })).toBe(false);
        expect(isProjectData([])).toBe(false);
        expect(isProjectData(null)).toBe(false);
    });
});

describe("parseProject", () => {
    it("migre un projet v1 en résolvant les componentId", () => {
        const result = parseProject({
            figures: [
                { componentId: 0, figureId: "a", x: 10, y: 20 },
                { componentId: 9, figureId: "b", x: 0, y: 0, sketch: "void setup(){}" },
            ],
            connections: [wire],
        }, resolveLegacy);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.migratedFrom).toBe(1);
        expect(result.data.version).toBe(PROJECT_FORMAT_VERSION);
        expect(result.data.figures[0]).toMatchObject({ part: LEGACY[0], componentId: 0 });
        expect(result.data.figures[1]).toMatchObject({ part: LEGACY[9], sketch: "void setup(){}" });
        expect(result.data.connections).toHaveLength(1);
    });

    it("garde le componentId d’une pièce v1 inconnue pour la signaler", () => {
        const result = parseProject({
            figures: [{ componentId: 999, figureId: "x", x: 0, y: 0 }],
            connections: [],
        }, resolveLegacy);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.data.figures[0]).toEqual({ componentId: 999, figureId: "x", x: 0, y: 0 });
    });

    it("préfère le PartRef v2 au componentId", () => {
        const part: PartRef = { source: "fritzing", key: "ResistorModuleID" };
        const result = parseProject({
            version: 2,
            figures: [{ part, componentId: 0, figureId: "r", x: 1, y: 2, rotation: 90 }],
            connections: [],
        }, resolveLegacy);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.migratedFrom).toBeNull();
        expect(result.data.figures[0]).toMatchObject({ part, rotation: 90 });
    });

    it("conserve les pièces embarquées valides", () => {
        const part: PartRef = { source: "user", key: "custom-led-abc" };
        const result = parseProject({
            version: 2,
            figures: [],
            connections: [],
            embeddedParts: [{ part, payload: { type: "custom-led-abc" } }, { part: "bad" }],
        }, resolveLegacy);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.data.embeddedParts).toEqual([{ part, payload: { type: "custom-led-abc" } }]);
    });

    it("écarte figures et fils mal formés sans échouer", () => {
        const result = parseProject({
            version: 2,
            figures: [{ figureId: "a", x: 0, y: 0 }, { part: { source: "wokwi", key: "led" }, figureId: 3, x: 0, y: 0 }],
            connections: [{ fromFigure: "a" }, wire],
        }, resolveLegacy);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.data.figures).toHaveLength(0);
        expect(result.data.connections).toHaveLength(1);
    });

    it("refuse un format plus récent", () => {
        const result = parseProject({ version: 3, figures: [], connections: [] }, resolveLegacy);
        expect(result.ok).toBe(false);
    });
});
