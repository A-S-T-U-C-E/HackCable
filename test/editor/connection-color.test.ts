import { describe, expect, it, vi } from "vitest";
import {
    DEFAULT_WIRE_COLOR,
    getConnectionWireColor,
    setConnectionWireColor,
    WIRE_COLOR_PALETTE,
} from "../../src/editor/connection-color";

describe("connection-color", () => {
    it("lit une couleur draw2d (objet hex ou chaîne)", () => {
        expect(getConnectionWireColor({ getColor: () => ({ hex: () => "e53935" }) })).toBe("#e53935");
        expect(getConnectionWireColor({ getColor: () => "#43a047" })).toBe("#43a047");
        expect(getConnectionWireColor({})).toBe(DEFAULT_WIRE_COLOR);
    });

    it("applique setColor + repaint", () => {
        const conn = { setColor: vi.fn(), repaint: vi.fn() };
        setConnectionWireColor(conn, "E53935");
        expect(conn.setColor).toHaveBeenCalledWith("#e53935");
        expect(conn.repaint).toHaveBeenCalled();
    });

    it("expose une palette breadboard avec le bleu par défaut", () => {
        expect(WIRE_COLOR_PALETTE.some((s) => s.hex === DEFAULT_WIRE_COLOR)).toBe(true);
        expect(WIRE_COLOR_PALETTE).toHaveLength(10);
    });
});
