import { describe, expect, it } from "vitest";
import { avrMcuKindForBoard } from "../../src/emulator/avr-mcu-kind";

describe("avrMcuKindForBoard", () => {
    it("compile les Mega en ATmega2560", () => {
        expect(avrMcuKindForBoard("Arduino Mega")).toBe("2560");
        expect(avrMcuKindForBoard("arduino MEGA 2560")).toBe("2560");
    });

    it("compile les autres cartes AVR en ATmega328P", () => {
        expect(avrMcuKindForBoard("Arduino Uno")).toBe("328p");
        expect(avrMcuKindForBoard("Arduino Nano")).toBe("328p");
    });

    it("retombe sur 328P sans nom", () => {
        expect(avrMcuKindForBoard(undefined)).toBe("328p");
        expect(avrMcuKindForBoard("")).toBe("328p");
    });
});
