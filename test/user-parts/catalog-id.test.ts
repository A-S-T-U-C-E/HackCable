import { describe, expect, it } from "vitest";
import { allocateUserPartId } from "../../src/user-parts/catalog";
import { USER_PART_ID_OFFSET } from "../../src/user-parts/types";

describe("allocateUserPartId", () => {
    it("est déterministe (les sauvegardes référencent cet id)", () => {
        expect(allocateUserPartId("custom-led-abc123")).toBe(allocateUserPartId("custom-led-abc123"));
    });

    it("reste dans la plage réservée aux pièces utilisateur", () => {
        for (const type of ["", "a", "custom-x", "z".repeat(200)]) {
            const id = allocateUserPartId(type);
            expect(id).toBeGreaterThanOrEqual(USER_PART_ID_OFFSET);
            expect(id).toBeLessThan(USER_PART_ID_OFFSET + 100_000);
        }
    });
});
