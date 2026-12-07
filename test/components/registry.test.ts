import { describe, expect, it, vi } from "vitest";
import type { CatalogComponentInfo } from "../../src/components/catalog-types";
import type { ComponentSourceAdapter } from "../../src/components/component-source";
import { ComponentRegistry } from "../../src/components/registry";

type FakeInfo = { id: number; source: "wokwi" | "user"; key: string; name: string };

const store = vi.hoisted(() => ({
    wokwi: [] as FakeInfo[],
    user: [] as FakeInfo[],
    adapters: [] as unknown[],
}));

function fakeAdapter(source: "wokwi" | "user", withEmbed: boolean): ComponentSourceAdapter {
    return {
        source,
        list: () => store[source] as unknown as CatalogComponentInfo[],
        refOf: (info: CatalogComponentInfo) => ({ source, key: (info as unknown as FakeInfo).key }),
        catalogCategory: () => "Other",
        isMicrocontroller: () => false,
        listPins: () => [],
        pinLabel: (_info: CatalogComponentInfo, key: string) => key,
        createView: () => { throw new Error("non utilisé"); },
        createPreview: () => { throw new Error("non utilisé"); },
        ...(withEmbed ? {
            embed: (info: CatalogComponentInfo) => ({ type: (info as unknown as FakeInfo).key }),
            restoreEmbedded: (payload: unknown) => {
                const key = (payload as { type: string }).type;
                if (store.user.some((p) => p.key === key)) return false;
                store.user.push({ id: 1000 + store.user.length, source: "user", key, name: key });
                return true;
            },
        } : {}),
    } as unknown as ComponentSourceAdapter;
}

vi.mock("../../src/components/sources", () => ({
    get COMPONENT_SOURCES() { return store.adapters; },
    sourceAdapterFor: (info: { source: string }) =>
        (store.adapters as ComponentSourceAdapter[]).find((a) => a.source === info.source),
}));

function setup() {
    store.wokwi = [{ id: 0, source: "wokwi", key: "led", name: "LED" }, { id: 9, source: "wokwi", key: "arduinoUno", name: "Uno" }];
    store.user = [{ id: 500, source: "user", key: "custom-a", name: "A" }];
    store.adapters = [fakeAdapter("wokwi", false), fakeAdapter("user", true)];
    return new ComponentRegistry(store.adapters as ComponentSourceAdapter[]);
}

describe("ComponentRegistry", () => {
    it("indexe par id runtime et par PartRef", () => {
        const registry = setup();
        expect(registry.all()).toHaveLength(3);
        expect(registry.getById(9)?.name).toBe("Uno");
        expect(registry.resolve({ source: "user", key: "custom-a" })?.id).toBe(500);
        expect(registry.resolve({ source: "wokwi", key: "custom-a" })).toBeUndefined();
    });

    it("classe les sources par priorité", () => {
        const registry = setup();
        const [led, , user] = registry.all();
        expect(registry.sourceRank(led!)).toBe(0);
        expect(registry.sourceRank(user!)).toBe(1);
    });

    it("ignore un id en double en avertissant", () => {
        const registry = setup();
        store.user.push({ id: 0, source: "user", key: "dup", name: "Dup" });
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        registry.refresh();
        expect(registry.getById(0)?.name).toBe("LED");
        expect(registry.resolve({ source: "user", key: "dup" })).toBeUndefined();
        expect(warn).toHaveBeenCalledOnce();
        warn.mockRestore();
    });

    it("n’embarque que les sources qui le demandent", () => {
        const registry = setup();
        expect(registry.embed(registry.getById(0)!)).toBeUndefined();
        expect(registry.embed(registry.getById(500)!)).toEqual({
            part: { source: "user", key: "custom-a" },
            payload: { type: "custom-a" },
        });
    });

    it("réinstalle les pièces embarquées absentes et relit le catalogue", () => {
        const registry = setup();
        const restored = registry.restoreEmbedded([
            { part: { source: "user", key: "custom-a" }, payload: { type: "custom-a" } },
            { part: { source: "user", key: "custom-b" }, payload: { type: "custom-b" } },
            { part: { source: "wokwi", key: "led" }, payload: null },
        ]);
        expect(restored).toBe(1);
        expect(registry.resolve({ source: "user", key: "custom-b" })).toBeDefined();
    });
});
