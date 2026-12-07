import { describe, expect, it } from "vitest";
import { resolveUserPartPinName, validateUserPart } from "../../src/user-parts/validate";
import { USER_PART_FORMAT_VERSION } from "../../src/user-parts/types";
import { ledPartInput } from "./fixtures";

function issuePaths(input: unknown): string[] {
    const result = validateUserPart(input);
    return result.ok ? [] : result.issues.map((i) => i.path);
}

describe("validateUserPart", () => {
    it("accepte une LED complète et applique les valeurs par défaut", () => {
        const result = validateUserPart(ledPartInput());
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.part.category).toBe("User");
        expect(result.part.formatVersion).toBe(USER_PART_FORMAT_VERSION);
        expect(result.part.attrs).toEqual({ color: "#ff0000", activeLow: "false" });
        expect(result.part.type).toMatch(/^custom-ma-led-[a-z0-9]+$/);
    });

    it("conserve un `type` explicite (clé de ré-import / édition)", () => {
        const result = validateUserPart(ledPartInput({ type: "custom-led-fixe" }));
        expect(result.ok && result.part.type).toBe("custom-led-fixe");
    });

    it("rejette les entrées non objet", () => {
        expect(issuePaths(null)).toEqual([""]);
        expect(issuePaths("texte")).toEqual([""]);
    });

    it("signale nom, profil et SVG manquants", () => {
        const paths = issuePaths(ledPartInput({ label: " ", kind: "laser", svg: "<g/>" }));
        expect(paths).toEqual(expect.arrayContaining(["label", "kind", "svg"]));
    });

    it("refuse les broches dupliquées ou sans coordonnées", () => {
        const paths = issuePaths(
            ledPartInput({
                pins: [
                    { name: "A", x: 1, y: 1 },
                    { name: "A", x: 2, y: 2 },
                    { name: "C", x: "3", y: 3 },
                ],
            }),
        );
        expect(paths).toEqual(expect.arrayContaining(["pins[1].name", "pins[2]"]));
    });

    it("exige les rôles du profil (anode/cathode pour une LED)", () => {
        const paths = issuePaths(ledPartInput({ pins: [{ name: "X", x: 0, y: 0 }] }));
        expect(paths).toContain("pins");
    });

    it("résout les rôles via pinRoles", () => {
        const result = validateUserPart(
            ledPartInput({
                pins: [
                    { name: "ANODE", x: 0, y: 0 },
                    { name: "CATH", x: 1, y: 0 },
                ],
                pinRoles: { A: "ANODE", C: "CATH" },
            }),
        );
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(resolveUserPartPinName(result.part, "A")).toBe("ANODE");
        expect(resolveUserPartPinName(result.part, "C")).toBe("CATH");
    });
});
