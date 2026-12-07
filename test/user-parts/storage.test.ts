import { beforeEach, describe, expect, it } from "vitest";
import {
    deleteUserPartDefinition,
    exportUserPartJson,
    importAndSaveUserPart,
    loadUserPartDefinitions,
} from "../../src/user-parts/storage";
import { ledPartInput } from "./fixtures";

describe("stockage des pièces utilisateur (sessionStorage)", () => {
    beforeEach(() => {
        sessionStorage.clear();
        localStorage.clear();
    });

    it("importe, liste puis supprime une pièce", () => {
        const result = importAndSaveUserPart(ledPartInput({ type: "custom-a" }));
        expect(result.ok).toBe(true);
        expect(loadUserPartDefinitions().map((p) => p.type)).toEqual(["custom-a"]);

        expect(deleteUserPartDefinition("custom-a")).toBe(true);
        expect(deleteUserPartDefinition("custom-a")).toBe(false);
        expect(loadUserPartDefinitions()).toEqual([]);
    });

    it("remplace une pièce de même `type` (édition)", () => {
        importAndSaveUserPart(ledPartInput({ type: "custom-a", label: "v1" }));
        importAndSaveUserPart(ledPartInput({ type: "custom-a", label: "v2" }));
        const parts = loadUserPartDefinitions();
        expect(parts).toHaveLength(1);
        expect(parts[0]!.label).toBe("v2");
    });

    it("n’enregistre rien si la validation échoue", () => {
        const result = importAndSaveUserPart({ label: "x" });
        expect(result.ok).toBe(false);
        expect(loadUserPartDefinitions()).toEqual([]);
    });

    it("réimporte à l’identique un export JSON", () => {
        const first = importAndSaveUserPart(ledPartInput({ type: "custom-a" }));
        if (!first.ok) throw new Error("fixture invalide");
        sessionStorage.clear();
        const again = importAndSaveUserPart(JSON.parse(exportUserPartJson(first.part)));
        expect(again.ok && again.part).toEqual(first.part);
    });

    it("tolère un dépôt corrompu", () => {
        sessionStorage.setItem("hackCable-user-parts-v1", "{pas du json");
        expect(loadUserPartDefinitions()).toEqual([]);
    });
});
