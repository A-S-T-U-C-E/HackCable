import { describe, expect, it, vi } from "vitest";

import { HackCableEvents } from "../../src/api/events";
import { ProjectApi } from "../../src/api/project";
import { TypedEmitter } from "../../src/utils/typed-emitter";

describe("TypedEmitter", () => {
    it("isole un écouteur qui lève et gère once / off", () => {
        const emitter = new TypedEmitter<{ ping: number }>();
        const seen: number[] = [];
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        emitter.on("ping", () => { throw new Error("boom"); });
        emitter.once("ping", (n) => seen.push(n * 10));
        const off = emitter.on("ping", (n) => seen.push(n));
        emitter.emit("ping", 1);
        off();
        emitter.emit("ping", 2);
        expect(seen).toEqual([10, 1]);
        expect(emitter.listenerCount("ping")).toBe(1);
    });
});

describe("ProjectApi.openText", () => {
    const project = (empty: boolean) => {
        const editor = {
            isWorkspaceEmpty: () => empty,
            loadEditorSaveData: vi.fn(() => ({ ok: true, restoredParts: 0, missingParts: [], droppedConnections: 0 })),
        };
        const catalog = { rebuildFromCatalogAsync: vi.fn(async () => undefined) };
        return { api: new ProjectApi(editor as never, catalog, new HackCableEvents()), editor };
    };
    const valid = JSON.stringify({ figures: [], connections: [] });

    it("signale JSON invalide et forme invalide", async () => {
        const { api } = project(true);
        expect(await api.openText("{", async () => "replace")).toEqual({ status: "invalidJson" });
        expect(await api.openText("[1]", async () => "replace")).toEqual({ status: "invalidShape" });
    });

    it("ne demande le mode que si le plan n’est pas vide", async () => {
        const chooser = vi.fn(async () => "append" as const);
        const empty = project(true);
        expect((await empty.api.openText(valid, chooser)).status).toBe("loaded");
        expect(chooser).not.toHaveBeenCalled();

        const busy = project(false);
        await busy.api.openText(valid, chooser);
        expect(busy.editor.loadEditorSaveData).toHaveBeenCalledWith(expect.anything(), "append");
        expect(await busy.api.openText(valid, async () => "cancel")).toEqual({ status: "cancelled" });
    });
});
