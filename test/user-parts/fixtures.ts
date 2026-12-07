/** Pièce LED minimale valide (anode `A`, cathode `C`). */
export function ledPartInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        label: "Ma LED",
        kind: "led",
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 30"><circle cx="10" cy="10" r="8"/></svg>',
        pins: [
            { name: "A", x: 5, y: 30 },
            { name: "C", x: 15, y: 30 },
        ],
        ...overrides,
    };
}
