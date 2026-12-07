import { describe, expect, it } from "vitest";
import { measureUserPartSvgSize, normalizeUserPartSvg } from "../../src/user-parts/normalize-svg";

function parse(markup: string): SVGSVGElement {
    return new DOMParser().parseFromString(markup, "image/svg+xml").querySelector("svg")!;
}

describe("normalizeUserPartSvg", () => {
    it("aligne width/height sur le viewBox (pastilles en unités viewBox)", () => {
        const result = normalizeUserPartSvg(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20" width="10mm" height="5mm"></svg>',
        );
        expect(result.width).toBe(40);
        expect(result.height).toBe(20);
        const svg = parse(result.svg);
        expect(svg.getAttribute("width")).toBe("40");
        expect(svg.getAttribute("height")).toBe("20");
        expect(svg.getAttribute("viewBox")).toBe("0 0 40 20");
        expect(svg.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
    });

    it("crée un viewBox à partir de width/height sans unité", () => {
        const result = normalizeUserPartSvg(
            '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32"></svg>',
        );
        expect(parse(result.svg).getAttribute("viewBox")).toBe("0 0 64 32");
    });

    it("conserve l’origine d’un viewBox décalé", () => {
        const result = normalizeUserPartSvg(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 30 30"></svg>',
        );
        expect(parse(result.svg).getAttribute("viewBox")).toBe("-5 -5 30 30");
    });

    it("renvoie le texte tel quel s’il ne contient pas de <svg>", () => {
        expect(normalizeUserPartSvg("  pas un svg ")).toEqual({ svg: "pas un svg", width: 72, height: 48 });
    });
});

describe("measureUserPartSvgSize", () => {
    it("privilégie le viewBox sur width/height en mm", () => {
        const svg = parse('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20" width="10mm" height="5mm"/>');
        expect(measureUserPartSvgSize(svg)).toEqual({ width: 40, height: 20 });
    });

    it("retombe sur 100×100 sans dimensions exploitables", () => {
        expect(measureUserPartSvgSize(parse('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toEqual({
            width: 100,
            height: 100,
        });
    });
});
