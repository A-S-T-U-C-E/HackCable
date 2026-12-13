/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Branchements UI de la démo web (catalogue, fichiers, langue, undo/redo, URL).
 *
 * Responsabilités :
 * - Handlers boutons toolbar
 * - Sync URL ↔ état (langue, minimap, labels, etc.)
 */
import { hcI18n } from "../src/ui/i18n/instance";
import type { Editor } from "../src/editor/editor";
import type { HackCable } from "../src/main";
import { isMinimapVisible, setMinimapVisible } from "../src/editor/canvas-minimap";
import {
    normalizeHackCableLanguage,
    type HackCableLanguage,
} from "../src/ui/i18n/languages";
import { applyWebDemoUiI18n, buildHackCableExportFilename, buildHackCableSaveFilename, downloadDataUrl, downloadJsonFile, formatSyncProgress, resolveUiLanguage } from "./demo-utils";
import type { ProjectLoadResult } from "../src/editor/editor";
import { askLoadMergeChoice } from "./load-merge-dialog";
import { exportWorkspacePngDataUrl } from "../src/editor/workspace-export";
import {
    applyA11ySettings,
    normalizeA11ySettings,
    readA11ySettings,
    writeA11ySettings,
} from "./a11y-settings";
import { writeUrlDemoOptions } from "./url-options";
import {
    collectEbPushConfig,
    EB_PLUGIN_SET_CODE,
    isElectroBlocklyHostContext,
    postConfigToElectroBlockly,
    requestCodeFromElectroBlockly,
} from "./eb-host";
import { ComponentFigure } from "../src/editor/component-figure";
import { isMicrocontrollerBoard } from "../src/panels/component";
import type { UserPartDefinition } from "../src/user-parts/types";

/**
 * Synchronise l’URL avec l’état courant de la démo.
 * @param hackCable - Instance HackCable dont l’état est reflété dans l’URL.
 */
function syncDemoUrl(hackCable: HackCable): void {
    writeUrlDemoOptions({
        lang: resolveUiLanguage(),
        minimap: isMinimapVisible(),
        autocollapse: hackCable.catalog.isAutoCollapseEnabled(),
        a11y: readA11ySettings(),
    });
}

/**
 * Retourne l’élément libellé d’un bouton toolbar.
 * @param button - Bouton contenant éventuellement `.hackCable-btn-label`.
 * @returns Élément libellé ou `null` si absent.
 */
function getButtonLabelEl(button: HTMLElement): HTMLElement | null {
    return button.querySelector(".hackCable-btn-label");
}

/**
 * Met à jour le texte, le titre et l’aria-label d’un bouton toolbar.
 * @param button - Bouton à mettre à jour.
 * @param text - Nouveau libellé visible.
 */
function setButtonLabelText(button: HTMLElement, text: string): void {
    const label = getButtonLabelEl(button);
    if (label) label.textContent = text;
    else button.textContent = text;
    button.title = text;
    button.setAttribute("aria-label", text);
}

/**
 * Branche le bouton de mise à jour du catalogue Fritzing.
 * @param hackCable - Instance HackCable pour lancer la synchronisation.
 * @param signal - Signal d’annulation pour retirer l’écouteur.
 */
export function setupCatalogUpdate(hackCable: HackCable, signal: AbortSignal): void {
    const updateButton = document.getElementById("update-catalog");
    if (!updateButton) return;

    updateButton.addEventListener("click", () => {
        void (async () => {
            const labelEl = getButtonLabelEl(updateButton);
            const previousLabel = labelEl?.textContent ?? updateButton.textContent ?? "";
            updateButton.setAttribute("disabled", "true");
            updateButton.classList.add("is-syncing");
            try {
                const result = await hackCable.updateFritzingCatalog((progress) => {
                    setButtonLabelText(updateButton, formatSyncProgress(progress));
                });
                const t = (k: string, vars?: Record<string, unknown>) => hcI18n.t(k, { ns: "common", ...vars });
                if (result.upToDate) {
                    alert(t("web.updateUpToDate", { total: result.total }));
                } else {
                    alert(t("web.updateDone", {
                        added: result.added,
                        updated: result.updated,
                        removed: result.removed,
                        total: result.total,
                    }));
                }
            } catch (error) {
                const detail = error instanceof Error ? error.message : String(error);
                alert(`${hcI18n.t("web.updateFailed", { ns: "common" })}:\n\n${detail}`);
            } finally {
                updateButton.classList.remove("is-syncing");
                updateButton.removeAttribute("disabled");
                setButtonLabelText(updateButton, previousLabel);
                applyWebDemoUiI18n();
            }
        })();
    }, { signal });
}

/**
 * Branche « Créer pièce » + édition depuis les vignettes Perso.
 */
export function setupUserPartCreator(hackCable: HackCable, signal: AbortSignal): void {
    const applySaved = async (part: UserPartDefinition) => {
        await hackCable.userParts.save(part);
        hackCable.userParts.reveal();
        applyWebDemoUiI18n();
        alert(
            hcI18n.t("web.userPartSaved", {
                ns: "common",
                name: part.label,
                category: hcI18n.t("catalog.fritzing.user", { ns: "common" }),
            }),
        );
    };

    const createBtn = document.getElementById("create-user-part");
    createBtn?.addEventListener("click", () => {
        void (async () => {
            const { openUserPartCreator } = await import("./user-part-creator");
            const result = await openUserPartCreator();
            if (!result.ok) return;
            await applySaved(result.part);
        })();
    }, { signal });

    hackCable.userParts.setEditHandler((part) => {
        void (async () => {
            const { openUserPartCreator } = await import("./user-part-creator");
            const result = await openUserPartCreator({ edit: part });
            if (!result.ok) return;
            await applySaved(result.part);
        })();
    });

    signal.addEventListener("abort", () => {
        hackCable.userParts.setEditHandler(null);
    });
}

/**
 * Signale les pièces introuvables et les fils ignorés après un chargement.
 * @param result - Bilan renvoyé par `HackCable.loadProject`.
 */
function reportProjectLoad(result: ProjectLoadResult): void {
    const t = (key: string, vars?: Record<string, unknown>) => hcI18n.t(key, { ns: "common", ...vars });
    if (!result.ok) {
        alert(`${t("web.loadInvalidShape")}\n${result.error}`);
        return;
    }
    if (result.missingParts.length === 0 && result.droppedConnections === 0) return;
    const names = result.missingParts
        .map((missing) => (missing.part ? `${missing.part.source}:${missing.part.key}` : `#${missing.componentId}`))
        .filter((name, index, all) => all.indexOf(name) === index);
    alert(t("web.loadMissingParts", {
        count: result.missingParts.length,
        wires: result.droppedConnections,
        parts: names.join(", ") || "—",
    }));
}

/**
 * Branche sauvegarde et restauration de schéma (.hackcable / JSON).
 * @param hackCable - Instance dont le projet est sauvegardé / chargé.
 * @param signal - Signal d’annulation pour retirer les écouteurs.
 * @returns Input fichier caché utilisé pour l’import.
 */
export function setupSaveRestore(hackCable: HackCable, signal: AbortSignal): HTMLInputElement {
    const save = document.getElementById("save");
    const restore = document.getElementById("restore");
    const restoreFileInput = document.createElement("input");
    restoreFileInput.type = "file";
    restoreFileInput.accept = ".hackcable,.json,application/json";
    restoreFileInput.hidden = true;
    document.body.appendChild(restoreFileInput);

    const tWarn = (key: string) => hcI18n.t(key, { ns: "common" });

    const doSave = () => {
        downloadJsonFile(buildHackCableSaveFilename(), hackCable.project.save());
    };

    const doOpen = () => {
        restoreFileInput.value = "";
        restoreFileInput.click();
    };

    save?.addEventListener("click", doSave, { signal });
    restore?.addEventListener("click", doOpen, { signal });

    const isEditableTarget = (target: EventTarget | null): boolean => {
        if (!(target instanceof HTMLElement)) return false;
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
        return target.isContentEditable;
    };

    document.addEventListener("keydown", (event) => {
        if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (isEditableTarget(event.target)) return;
        const key = event.key.toLowerCase();
        if (key === "s") {
            event.preventDefault();
            doSave();
        } else if (key === "o") {
            event.preventDefault();
            doOpen();
        }
    }, { signal });

    restoreFileInput.addEventListener("change", () => {
        const file = restoreFileInput.files?.[0];
        if (!file) return;
        void (async () => {
            let text: string;
            try {
                text = await file.text();
            } catch {
                alert(tWarn("web.loadFileError"));
                return;
            }
            const outcome = await hackCable.project.openText(text, askLoadMergeChoice);
            if (outcome.status === "invalidJson") alert(tWarn("web.loadInvalidJson"));
            else if (outcome.status === "invalidShape") alert(tWarn("web.loadInvalidShape"));
            else if (outcome.status === "loaded") reportProjectLoad(outcome.result);
        })();
    }, { signal });

    return restoreFileInput;
}

/**
 * Branche l’export PNG du plan de travail.
 * @param editor - Éditeur dont le canvas est exporté.
 * @param signal - Signal d’annulation pour retirer l’écouteur.
 */
export function setupExportImage(editor: Editor, signal: AbortSignal): void {
    const button = document.getElementById("export-image");
    if (!button) return;

    const t = (key: string) => hcI18n.t(key, { ns: "common" });

    button.addEventListener("click", () => {
        void (async () => {
            button.setAttribute("disabled", "true");
            try {
                const dataUrl = await exportWorkspacePngDataUrl(editor.canvas);
                downloadDataUrl(buildHackCableExportFilename("png"), dataUrl);
            } catch (error) {
                const empty = error instanceof Error && error.message === "empty";
                alert(empty ? t("web.exportEmpty") : t("web.exportFailed"));
            } finally {
                button.removeAttribute("disabled");
            }
        })();
    }, { signal });
}

/**
 * Branche les exports schéma vers Wokwi (`diagram.json`) et Velxio (`.vlx`).
 * @param editor - Éditeur source du câblage.
 * @param signal - Signal d’annulation pour retirer les écouteurs.
 */
export function setupExportSimCircuits(editor: Editor, signal: AbortSignal): void {
    const t = (key: string, opts?: Record<string, string | number>) =>
        hcI18n.t(key, { ns: "common", ...opts });

    const warnSkipped = (skippedFritzing: number, skippedUnsupported: number) => {
        const parts: string[] = [];
        if (skippedFritzing > 0) {
            parts.push(t("web.exportSimSkippedFritzing", { count: skippedFritzing }));
        }
        if (skippedUnsupported > 0) {
            parts.push(t("web.exportSimSkippedUnsupported", { count: skippedUnsupported }));
        }
        if (parts.length) alert(parts.join("\n"));
    };

    const wokwiBtn = document.getElementById("export-wokwi");
    wokwiBtn?.addEventListener("click", () => {
        const { diagram, exportedCount, skippedFritzing, skippedUnsupported } =
            editor.exportWokwiDiagram();
        if (exportedCount === 0) {
            alert(t("web.exportEmpty"));
            return;
        }
        downloadJsonFile(buildHackCableExportFilename("diagram.json"), diagram);
        warnSkipped(skippedFritzing, skippedUnsupported);
    }, { signal });

    const velxioBtn = document.getElementById("export-velxio");
    velxioBtn?.addEventListener("click", () => {
        const { payload, exportedCount, skippedFritzing, skippedUnsupported } =
            editor.exportVelxioVlx({ name: "HackCable export" });
        if (exportedCount === 0) {
            alert(t("web.exportEmpty"));
            return;
        }
        downloadJsonFile(buildHackCableExportFilename("vlx"), payload);
        warnSkipped(skippedFritzing, skippedUnsupported);
    }, { signal });
}

/**
 * Branche le sélecteur de langue et synchronise l’URL.
 * @param hackCable - Instance HackCable pour changer la langue.
 * @param signal - Signal d’annulation pour retirer l’écouteur.
 * @param onAfterChange - Callback après changement de langue (dialogues, statut eBlockly…).
 */
export function setupLanguageSelect(
    hackCable: HackCable,
    signal: AbortSignal,
    onAfterChange?: () => void,
): void {
    const select = document.getElementById("language-select");
    if (!(select instanceof HTMLSelectElement)) return;

    const syncSelect = () => {
        select.value = resolveUiLanguage();
    };
    syncSelect();

    const applyLanguage = async (raw: string): Promise<void> => {
        const code = normalizeHackCableLanguage(raw) ?? "fr_fr";
        if (code === resolveUiLanguage()) return;
        localStorage.setItem("hackCable-webExample-language", code);
        await hackCable.changeLanguage(code);
        applyWebDemoUiI18n();
        onAfterChange?.();
        syncSelect();
        syncDemoUrl(hackCable);
    };

    const applyHostFont = (fontId: string): void => {
        const next = normalizeA11ySettings({
            ...readA11ySettings(),
            font: fontId,
        });
        writeA11ySettings(next);
        applyA11ySettings(next);
        syncDemoUrl(hackCable);
    };

    select.addEventListener("change", () => {
        void applyLanguage(select.value);
    }, { signal });

    /* electroBlockly host → iframe / popup (lang + font). */
    window.addEventListener("message", (event) => {
        const data = event.data as {
            source?: string;
            type?: string;
            lang?: string;
            font?: string;
        } | null;
        if (data?.source !== "electroBlockly") {
            return;
        }
        if (data.type === "eb-plugin-set-lang" && typeof data.lang === "string") {
            void applyLanguage(data.lang);
            return;
        }
        if (
            (data.type === "eb-plugin-set-font" || data.type === "eb-plugin-set-chrome") &&
            typeof data.font === "string"
        ) {
            applyHostFont(data.font);
        }
    }, { signal });

    try {
        const channel = new BroadcastChannel("electroBlockly-plugin-chrome");
        const onChannel = (event: MessageEvent) => {
            const data = event.data as {
                source?: string;
                type?: string;
                lang?: string;
                font?: string;
            } | null;
            if (data?.source !== "electroBlockly") {
                return;
            }
            if (data.type === "eb-plugin-set-lang" && typeof data.lang === "string") {
                void applyLanguage(data.lang);
                return;
            }
            if (data.type === "eb-plugin-set-font" && typeof data.font === "string") {
                applyHostFont(data.font);
            }
        };
        channel.addEventListener("message", onChannel);
        signal.addEventListener("abort", () => {
            channel.removeEventListener("message", onChannel);
            channel.close();
        });
    } catch {
        /* BroadcastChannel unavailable */
    }
}

/**
 * Branche le bouton d’affichage de la minimap (état `aria-pressed`).
 * @param hackCable - Instance HackCable pour synchroniser l’URL.
 * @param signal - Signal d’annulation pour retirer l’écouteur.
 */
export function setupMinimapToggle(hackCable: HackCable, signal: AbortSignal): void {
    const button = document.getElementById("show-minimap");
    if (!(button instanceof HTMLButtonElement)) return;

    const syncPressed = (visible: boolean) => {
        button.setAttribute("aria-pressed", visible ? "true" : "false");
        button.classList.toggle("is-active", visible);
    };

    syncPressed(isMinimapVisible());
    setMinimapVisible(isMinimapVisible());

    button.addEventListener("click", () => {
        const next = button.getAttribute("aria-pressed") !== "true";
        setMinimapVisible(next);
        syncPressed(next);
        syncDemoUrl(hackCable);
    }, { signal });
}

/**
 * Synchronise l’URL lorsque l’auto-repli du catalogue change.
 * @param hackCable - Instance HackCable écoutée pour les changements de repli.
 */
export function setupCatalogUrlSync(hackCable: HackCable): void {
    hackCable.catalog.setAutoCollapseChangeListener(() => {
        syncDemoUrl(hackCable);
    });
    syncDemoUrl(hackCable);
}

/**
 * Active ou désactive les boutons undo/redo selon la pile de commandes.
 * @param editor - Éditeur dont l’état undo/redo est consulté.
 */
function refreshUndoRedoButtons(editor: Editor): void {
    const undoBtn = document.getElementById("undo");
    const redoBtn = document.getElementById("redo");
    if (undoBtn instanceof HTMLButtonElement) undoBtn.disabled = !editor.canUndo();
    if (redoBtn instanceof HTMLButtonElement) redoBtn.disabled = !editor.canRedo();
}

/**
 * Branche undo/redo (boutons et raccourcis clavier Ctrl+Z / Ctrl+Y).
 * @param editor - Éditeur piloté par la pile de commandes.
 * @param signal - Signal d’annulation pour retirer les écouteurs.
 */
export function setupUndoRedo(editor: Editor, signal: AbortSignal): void {
    const undoBtn = document.getElementById("undo");
    const redoBtn = document.getElementById("redo");

    undoBtn?.addEventListener("click", () => {
        editor.undo();
        refreshUndoRedoButtons(editor);
    }, { signal });

    redoBtn?.addEventListener("click", () => {
        editor.redo();
        refreshUndoRedoButtons(editor);
    }, { signal });

    const onKeyDown = (event: KeyboardEvent) => {
        if (!(event.ctrlKey || event.metaKey)) return;
        const key = event.key.toLowerCase();
        if (key === "z" && !event.shiftKey) {
            event.preventDefault();
            editor.undo();
            refreshUndoRedoButtons(editor);
        } else if (key === "y" || (key === "z" && event.shiftKey)) {
            event.preventDefault();
            editor.redo();
            refreshUndoRedoButtons(editor);
        }
    };
    document.addEventListener("keydown", onKeyDown, { signal });

    const canvas = editor.canvas;
    const onCanvasChange = () => refreshUndoRedoButtons(editor);
    canvas.on("figure:add", onCanvasChange);
    canvas.on("figure:remove", onCanvasChange);
    canvas.on("figure:move", onCanvasChange);
    canvas.on("connect", onCanvasChange);
    canvas.on("disconnect", onCanvasChange);

    const stack = canvas.getCommandStack() as {
        addEventListener?: (listener: unknown) => void;
        removeEventListener?: (listener: unknown) => void;
    };
    const onStackEvent = () => refreshUndoRedoButtons(editor);
    stack.addEventListener?.(onStackEvent);

    signal.addEventListener("abort", () => {
        canvas.off("figure:add", onCanvasChange);
        canvas.off("figure:remove", onCanvasChange);
        canvas.off("figure:move", onCanvasChange);
        canvas.off("connect", onCanvasChange);
        canvas.off("disconnect", onCanvasChange);
        stack.removeEventListener?.(onStackEvent);
    });

    refreshUndoRedoButtons(editor);
}

/**
 * Branche l’intégration electroBlockly (iframe hôte) : bouton « → eBlockly » et
 * réception du code généré (`eb-plugin-set-code`) stocké comme sketch de la carte.
 * @param hackCable - Instance HackCable (figures du plan).
 * @param signal - Signal d’annulation pour retirer les écouteurs.
 * @returns Fonction de refresh i18n du statut.
 */
export function setupElectroBlocklyHost(hackCable: HackCable, signal: AbortSignal): () => void {
    const group = document.getElementById("eblockly-group");
    const pushEbBtn = document.getElementById("push-to-eblockly");
    const statusEl = document.getElementById("eb-status");

    const ebHost = isElectroBlocklyHostContext();
    if (group instanceof HTMLElement) group.hidden = !ebHost;
    if (pushEbBtn instanceof HTMLButtonElement) pushEbBtn.hidden = !ebHost;
    if (!ebHost) return () => undefined;

    let lastFigureId = "";
    let statusKey: string | null = null;
    let statusVars: Record<string, unknown> | undefined;
    let statusIsError = false;
    let statusRaw: string | null = null;

    const t = (k: string, vars?: Record<string, unknown>) =>
        hcI18n.t(k, { ns: "common", ...vars });

    const paintStatus = () => {
        if (!(statusEl instanceof HTMLElement)) return;
        const text = statusRaw ?? (statusKey ? t(statusKey, statusVars) : "");
        statusEl.textContent = text;
        statusEl.classList.toggle("is-error", statusIsError);
        statusEl.title = text;
    };

    const setStatusKey = (key: string, vars?: Record<string, unknown>, isError = false) => {
        statusKey = key;
        statusVars = vars;
        statusIsError = isError;
        statusRaw = null;
        paintStatus();
    };

    const setStatusRaw = (text: string, isError = false) => {
        statusKey = null;
        statusVars = undefined;
        statusIsError = isError;
        statusRaw = text;
        paintStatus();
    };

    const listAllComponentFigures = (): ComponentFigure[] => {
        const canvas = hackCable.editor.canvas as unknown as {
            getFigures?: () => { data?: unknown[] };
        };
        const out: ComponentFigure[] = [];
        for (const fig of canvas.getFigures?.()?.data ?? []) {
            if (fig instanceof ComponentFigure) out.push(fig);
        }
        return out;
    };

    const listMcuFigures = (): ComponentFigure[] =>
        listAllComponentFigures().filter((fig) => isMicrocontrollerBoard(fig.getComponentInfo()));

    const resolvePrimaryMcu = (): ComponentFigure | null => {
        const boards = listMcuFigures();
        if (lastFigureId) {
            const match = boards.find((b) => String(b.getId()) === lastFigureId);
            if (match) return match;
        }
        return boards[0] ?? null;
    };

    window.addEventListener(
        "message",
        (event) => {
            if (event.origin !== window.location.origin) return;
            const data = event.data as {
                source?: string;
                type?: string;
                code?: string;
                figureId?: string | null;
            } | null;
            if (
                data?.source !== "electroBlockly" ||
                data.type !== EB_PLUGIN_SET_CODE ||
                typeof data.code !== "string"
            ) {
                return;
            }
            const targetId =
                (typeof data.figureId === "string" && data.figureId) ||
                lastFigureId ||
                resolvePrimaryMcu()?.getId();
            if (!targetId) return;
            const figure = listMcuFigures().find((f) => String(f.getId()) === String(targetId));
            if (!figure) return;
            figure.setSketch(data.code);
            lastFigureId = String(targetId);
            setStatusKey("web.ebCodeApplied", { board: figure.getComponentInfo().name });
        },
        { signal },
    );

    pushEbBtn?.addEventListener(
        "click",
        () => {
            const figure = resolvePrimaryMcu();
            if (!figure) {
                setStatusKey("web.pushToEblocklyNoMcu", undefined, true);
                return;
            }
            const payload = collectEbPushConfig(figure, listAllComponentFigures());
            if (!payload) {
                setStatusKey("web.pushToEblocklyNoBoard", undefined, true);
                return;
            }
            try {
                postConfigToElectroBlockly(payload);
                requestCodeFromElectroBlockly(payload.figureId);
                lastFigureId = payload.figureId;
                setStatusKey("web.pushToEblocklyOk", {
                    board: payload.boardName,
                    pins: payload.connectedPins.length,
                });
            } catch (e) {
                setStatusRaw(e instanceof Error ? e.message : String(e), true);
            }
        },
        { signal },
    );

    return paintStatus;
}

export type { HackCableLanguage };
