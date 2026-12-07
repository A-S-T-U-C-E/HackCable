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
import i18next from "i18next";
import type { Editor } from "../src/editor/editor";
import type { HackCable } from "../src/main";
import { isMinimapVisible, setMinimapVisible } from "../src/editor/canvas-minimap";
import {
    normalizeHackCableLanguage,
    type HackCableLanguage,
} from "../src/ui/i18n/languages";
import { applyWebDemoUiI18n, buildHackCableExportFilename, buildHackCableSaveFilename, downloadDataUrl, downloadJsonFile, formatSyncProgress, isEditorSaveData, resolveUiLanguage } from "./demo-utils";
import { askLoadMergeChoice } from "./load-merge-dialog";
import { exportWorkspacePngDataUrl } from "../src/editor/workspace-export";
import {
    applyA11ySettings,
    normalizeA11ySettings,
    readA11ySettings,
    writeA11ySettings,
} from "./a11y-settings";
import { writeUrlDemoOptions } from "./url-options";
import { createMcuCodeDialog } from "./mcu-code-dialog";
import {
    collectEbPushConfig,
    EB_PLUGIN_SET_CODE,
    isElectroBlocklyHostContext,
    postConfigToElectroBlockly,
    requestCodeFromElectroBlockly,
} from "./eb-host";
import { setupSimPinPanel } from "./sim-pin-panel";
import { setupSimProbePanel } from "./sim-probe-panel";
import { setupSimSerialPanel } from "./sim-serial-panel";
import {
    attachWorkerFirmwareMirror,
    connectOptionalSimWorker,
} from "./sim-worker-host";
import { ComponentFigure } from "../src/editor/component-figure";
import { isMicrocontrollerBoard, isWokwiComponent } from "../src/panels/component";
import { NanoRP2040ConnectElement } from "@wokwi/elements";
import { parseUrlDemoOptions } from "./url-options";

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
                const t = (k: string, vars?: Record<string, unknown>) => i18next.t(k, { ns: "common", ...vars });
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
                alert(`${i18next.t("web.updateFailed", { ns: "common" })}:\n\n${detail}`);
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
 * Branche sauvegarde et restauration de schéma (.hackcable / JSON).
 * @param editor - Éditeur source des données de sauvegarde.
 * @param signal - Signal d’annulation pour retirer les écouteurs.
 * @returns Input fichier caché utilisé pour l’import.
 */
export function setupSaveRestore(editor: Editor, signal: AbortSignal): HTMLInputElement {
    const save = document.getElementById("save");
    const restore = document.getElementById("restore");
    const restoreFileInput = document.createElement("input");
    restoreFileInput.type = "file";
    restoreFileInput.accept = ".hackcable,.json,application/json";
    restoreFileInput.hidden = true;
    document.body.appendChild(restoreFileInput);

    const tWarn = (key: string) => i18next.t(key, { ns: "common" });

    const doSave = () => {
        const data = editor.getEditorSaveData();
        downloadJsonFile(buildHackCableSaveFilename(), data);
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
        const reader = new FileReader();
        reader.onload = () => {
            void (async () => {
                try {
                    const text = typeof reader.result === "string" ? reader.result : "";
                    const parsed: unknown = JSON.parse(text);
                    if (!isEditorSaveData(parsed)) {
                        alert(tWarn("web.loadInvalidShape"));
                        return;
                    }

                    if (editor.isWorkspaceEmpty()) {
                        editor.loadEditorSaveData(parsed, "replace");
                        return;
                    }

                    const choice = await askLoadMergeChoice();
                    if (choice === "cancel") return;
                    editor.loadEditorSaveData(parsed, choice);
                } catch {
                    alert(tWarn("web.loadInvalidJson"));
                }
            })();
        };
        reader.onerror = () => alert(tWarn("web.loadFileError"));
        reader.readAsText(file, "UTF-8");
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

    const t = (key: string) => i18next.t(key, { ns: "common" });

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
        i18next.t(key, { ns: "common", ...opts });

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
 * @param onAfterChange - Callback après changement de langue (dialogues, statut sim…).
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
 * Branche Compile / Run / Pause / Step / Stop + édition sketch via menu contextuel MCU.
 * Compile et exécute **toutes** les cartes MCU du plan (runners en parallèle).
 * @param hackCable - Instance HackCable (émulateur + bridge).
 * @param signal - Signal d’annulation pour retirer les écouteurs.
 * @returns Fonction de refresh i18n de la modale Code / panneau broches.
 */
export function setupSimulation(hackCable: HackCable, signal: AbortSignal): () => void {
    const compileBtn = document.getElementById("sim-compile");
    const pushEbBtn = document.getElementById("push-to-eblockly");
    const loadFwBtn = document.getElementById("sim-load-fw");
    const loadFwInput = document.getElementById("sim-load-fw-input");
    const runBtn = document.getElementById("sim-run");
    const pauseBtn = document.getElementById("sim-pause");
    const stepBtn = document.getElementById("sim-step");
    const stopBtn = document.getElementById("sim-stop");
    const pinsBtn = document.getElementById("sim-pins");
    const probeBtn = document.getElementById("sim-probe");
    const serialBtn = document.getElementById("sim-serial");
    const statusEl = document.getElementById("sim-status");

    if (!(compileBtn && runBtn && pauseBtn && stopBtn)) {
        return () => undefined;
    }

    const ebHost = isElectroBlocklyHostContext();
    if (pushEbBtn instanceof HTMLButtonElement) {
        pushEbBtn.hidden = !ebHost;
    }

    /** Dernière carte dont le Code a été ouvert (statut UI). */
    let lastEditedBoardName = "";
    let lastEditedFigureId = "";
    let running = false;
    let pinsVisible = false;
    let probeVisible = false;
    let serialVisible = false;
    let statusKey: string | null = null;
    let statusVars: Record<string, unknown> | undefined;
    let statusIsError = false;
    let statusRaw: string | null = null;

    const pinPanel = setupSimPinPanel(hackCable, signal);
    const probePanel = setupSimProbePanel(hackCable, signal);
    const serialPanel = setupSimSerialPanel(hackCable, signal);

    const t = (k: string, vars?: Record<string, unknown>) =>
        i18next.t(k, { ns: "common", ...vars });

    const paintStatus = () => {
        if (!(statusEl instanceof HTMLElement)) return;
        const text = statusRaw ?? (statusKey ? t(statusKey, statusVars) : "");
        statusEl.textContent = text;
        statusEl.classList.toggle("is-error", statusIsError);
        statusEl.title = text;
    };

    const setStatusKey = (
        key: string,
        vars?: Record<string, unknown>,
        isError = false,
    ) => {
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

    const refreshButtons = () => {
        const firmwareReady = hackCable.emulatorManager.hasFirmware();
        const paused = hackCable.emulatorManager.isPaused();
        runBtn.toggleAttribute("disabled", !firmwareReady);
        pauseBtn.toggleAttribute("disabled", !running);
        stopBtn.toggleAttribute("disabled", !running);
        if (stepBtn) {
            // Pas : firmware prêt (peut démarrer en pause) ou simu déjà lancée
            stepBtn.toggleAttribute("disabled", !firmwareReady);
        }
        setButtonLabelText(
            pauseBtn,
            paused && running ? t("web.simResume") : t("web.simPause"),
        );
        pauseBtn.setAttribute("aria-pressed", running && paused ? "true" : "false");
        if (pinsBtn) {
            setButtonLabelText(pinsBtn, t("web.simPins"));
            pinsBtn.setAttribute("aria-pressed", pinsVisible ? "true" : "false");
        }
        if (probeBtn) {
            setButtonLabelText(probeBtn, t("web.simProbe") || "Sondes");
            probeBtn.setAttribute("aria-pressed", probeVisible ? "true" : "false");
        }
        if (serialBtn) {
            setButtonLabelText(serialBtn, t("web.simSerial"));
            serialBtn.setAttribute("aria-pressed", serialVisible ? "true" : "false");
        }
        if (stepBtn) setButtonLabelText(stepBtn, t("web.simStep"));
        pinPanel.paint();
    };

    const listAllComponentFigures = (): ComponentFigure[] => {
        const canvas = hackCable.editor.canvas as unknown as {
            getFigures?: () => { data?: unknown[] };
        };
        const out: ComponentFigure[] = [];
        for (const fig of canvas.getFigures?.()?.data ?? []) {
            if (fig instanceof ComponentFigure) {
                out.push(fig);
            }
        }
        return out;
    };

    const listMcuFigures = (): ComponentFigure[] =>
        listAllComponentFigures().filter((fig) =>
            isMicrocontrollerBoard(fig.getComponentInfo()),
        );

    const codeDialog = createMcuCodeDialog((figure) => {
        lastEditedBoardName = figure.getComponentInfo().name;
        lastEditedFigureId = String(figure.getId());
        refreshButtons();
        setStatusKey("web.simCodeSaved", { board: lastEditedBoardName });
    });

    const resolvePrimaryMcu = (): ComponentFigure | null => {
        const boards = listMcuFigures();
        if (boards.length === 0) return null;
        if (lastEditedFigureId) {
            const match = boards.find((b) => String(b.getId()) === lastEditedFigureId);
            if (match) return match;
        }
        return boards[0] ?? null;
    };

    const openCodeFor = (figure: ComponentFigure) => {
        if (!isMicrocontrollerBoard(figure.getComponentInfo())) return;
        lastEditedBoardName = figure.getComponentInfo().name;
        lastEditedFigureId = String(figure.getId());
        codeDialog.open(figure);
        if (ebHost) {
            requestCodeFromElectroBlockly(lastEditedFigureId);
        }
    };

    if (ebHost) {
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
                    lastEditedFigureId ||
                    resolvePrimaryMcu()?.getId();
                if (!targetId) return;
                const figure =
                    listMcuFigures().find((f) => String(f.getId()) === String(targetId)) ??
                    null;
                if (!figure) return;
                try {
                    hackCable.setBoardSketch(String(targetId), data.code);
                } catch {
                    figure.setSketch(data.code);
                }
                codeDialog.applyExternalCode(String(targetId), data.code, figure);
                lastEditedBoardName = figure.getComponentInfo().name;
                lastEditedFigureId = String(targetId);
                setStatusKey("web.ebCodeApplied", { board: lastEditedBoardName });
            },
            { signal },
        );
    }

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
                lastEditedFigureId = payload.figureId;
                lastEditedBoardName = payload.boardName;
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

    const onEditCodeDraw2d = (_emitter: unknown, payload: { figure?: ComponentFigure }) => {
        const figure = payload?.figure;
        if (figure instanceof ComponentFigure) openCodeFor(figure);
    };

    const onEditCodeDom = (ev: Event) => {
        const figure = (ev as CustomEvent<{ figure?: ComponentFigure }>).detail?.figure;
        if (figure instanceof ComponentFigure) openCodeFor(figure);
    };

    hackCable.editor.canvas.on("figure:editCode", onEditCodeDraw2d);
    document.addEventListener("hackcable:edit-mcu-code", onEditCodeDom);

    const isPicoBoard = (board: ComponentFigure): boolean => {
        const info = board.getComponentInfo();
        return isWokwiComponent(info) && info.clasz === NanoRP2040ConnectElement;
    };

    loadFwBtn?.addEventListener("click", () => {
        if (loadFwInput instanceof HTMLInputElement) loadFwInput.click();
    }, { signal });

    loadFwInput?.addEventListener("change", () => {
        void (async () => {
            if (!(loadFwInput instanceof HTMLInputElement)) return;
            const file = loadFwInput.files?.[0];
            loadFwInput.value = "";
            if (!file) return;
            const boards = listMcuFigures();
            if (boards.length === 0) {
                setStatusKey("web.simNoMcu", undefined, true);
                return;
            }
            // Une seule carte : elle ; sinon préférer Pico si UF2, sinon première
            const lower = file.name.toLowerCase();
            const isUf2 = lower.endsWith(".uf2");
            const target =
                boards.length === 1
                    ? boards[0]
                    : (isUf2 ? boards.find(isPicoBoard) : boards.find((b) => !isPicoBoard(b))) ??
                      boards[0];
            if (!target) return;
            const figureId = String(target.getId());
            const name = target.getComponentInfo().name;
            try {
                if (isUf2) {
                    const buf = new Uint8Array(await file.arrayBuffer());
                    hackCable.loadBoardUf2(figureId, buf);
                    setStatusKey("web.simFirmwareOk", { board: name, kind: "UF2" });
                } else {
                    const text = await file.text();
                    if (isPicoBoard(target)) {
                        hackCable.loadBoardRp2040Hex(figureId, text);
                        setStatusKey("web.simFirmwareOk", { board: name, kind: "HEX (RP2040)" });
                    } else {
                        hackCable.loadBoardHex(figureId, text);
                        setStatusKey("web.simFirmwareOk", { board: name, kind: "HEX" });
                    }
                }
            } catch (e) {
                setStatusRaw(
                    e instanceof Error ? e.message : t("web.simFirmwareFailed"),
                    true,
                );
            }
            refreshButtons();
        })();
    }, { signal });

    compileBtn.addEventListener("click", () => {
        void (async () => {
            const boards = listMcuFigures();
            if (boards.length === 0) {
                setStatusKey("web.simNoMcu", undefined, true);
                return;
            }
            compileBtn.setAttribute("disabled", "true");
            let okCount = 0;
            let failCount = 0;
            const errors: string[] = [];

            const avrBoards = boards.filter((b) => !isPicoBoard(b));
            if (avrBoards.length === 0) {
                setStatusKey("web.simCompilePicoHint", undefined, true);
                compileBtn.removeAttribute("disabled");
                refreshButtons();
                return;
            }
            for (let i = 0; i < avrBoards.length; i++) {
                const board = avrBoards[i];
                if (!board) continue;
                const name = board.getComponentInfo().name;
                setStatusKey("web.simCompilingBoard", {
                    board: `${name} (${i + 1}/${avrBoards.length})`,
                });
                try {
                    const result = await hackCable.emulatorManager.compileAndLoadBoard(
                        String(board.getId()),
                        board.getSketch(),
                    );
                    const err = (result.stderr || "").trim();
                    if (result.hex?.trim()) {
                        okCount += 1;
                        if (err) errors.push(`${name}: ${err}`);
                    } else {
                        failCount += 1;
                        errors.push(`${name}: ${err || t("web.simCompileFailed")}`);
                    }
                } catch (e) {
                    failCount += 1;
                    errors.push(`${name}: ${e instanceof Error ? e.message : t("web.simCompileFailed")}`);
                }
            }

            if (okCount === 0) {
                setStatusRaw(errors.join(" · ") || t("web.simCompileFailed"), true);
            } else if (failCount === 0) {
                setStatusKey("web.simCompileOkMulti", { count: okCount });
            } else {
                const partial = t("web.simCompilePartial", { ok: okCount, fail: failCount });
                setStatusRaw(
                    errors.length ? `${partial} — ${errors[0]}` : partial,
                    true,
                );
            }
            compileBtn.removeAttribute("disabled");
            refreshButtons();
        })();
    }, { signal });

    runBtn.addEventListener("click", () => {
        try {
            hackCable.emulatorManager.run();
            hackCable.simulationBridge.attach();
            running = true;
            const n = hackCable.emulatorManager.activeBoardCount;
            setStatusKey("web.simRunningMulti", { count: n });
        } catch (e) {
            setStatusRaw(e instanceof Error ? e.message : t("web.simRunFailed"), true);
            running = false;
        }
        refreshButtons();
    }, { signal });

    pauseBtn.addEventListener("click", () => {
        if (!running) return;
        const next = !hackCable.emulatorManager.isPaused();
        hackCable.emulatorManager.setPaused(next);
        setStatusKey(next ? "web.simPaused" : "web.simRunning");
        refreshButtons();
    }, { signal });

    stepBtn?.addEventListener("click", () => {
        try {
            hackCable.stepSimulation(1);
            running = true;
            setStatusKey("web.simStepped", { ms: 1 });
        } catch (e) {
            setStatusRaw(e instanceof Error ? e.message : t("web.simRunFailed"), true);
        }
        refreshButtons();
    }, { signal });

    pinsBtn?.addEventListener("click", () => {
        pinsVisible = !pinsVisible;
        pinPanel.setVisible(pinsVisible);
        refreshButtons();
    }, { signal });

    probeBtn?.addEventListener("click", () => {
        probeVisible = !probeVisible;
        probePanel.setVisible(probeVisible);
        refreshButtons();
    }, { signal });

    serialBtn?.addEventListener("click", () => {
        serialVisible = !serialVisible;
        serialPanel.setVisible(serialVisible);
        refreshButtons();
    }, { signal });

    document.addEventListener("hackcable:sim-pins-closed", () => {
        pinsVisible = false;
        refreshButtons();
    }, { signal });

    document.addEventListener("hackcable:sim-probe-closed", () => {
        probeVisible = false;
        refreshButtons();
    }, { signal });

    document.addEventListener("hackcable:sim-serial-closed", () => {
        serialVisible = false;
        refreshButtons();
    }, { signal });

    // Faute pédagogique (LED sans R, court-circuit…) → barre de statut.
    const unsubFault = hackCable.emulatorManager.events.on(
        "fault",
        (payload: { message?: string; code?: string }) => {
            const msg = (payload.message ?? payload.code ?? "").trim();
            if (msg) setStatusRaw(msg, true);
        },
    );
    signal.addEventListener("abort", () => unsubFault(), { once: true });

    stopBtn.addEventListener("click", () => {
        hackCable.emulatorManager.stop();
        hackCable.simulationBridge.detach();
        running = false;
        setStatusKey("web.simStopped");
        refreshButtons();
    }, { signal });

    signal.addEventListener("abort", () => {
        hackCable.emulatorManager.stop();
        hackCable.simulationBridge.detach();
        hackCable.editor.canvas.off("figure:editCode", onEditCodeDraw2d);
        document.removeEventListener("hackcable:edit-mcu-code", onEditCodeDom);
        codeDialog.destroy();
    });

    void (async () => {
        const mode = parseUrlDemoOptions().worker ?? false;
        if (!mode) return;
        const host = await connectOptionalSimWorker(mode, signal);
        if (!host) {
            setStatusKey("web.simWorkerFailed", undefined, true);
            return;
        }
        const unmirror = attachWorkerFirmwareMirror(hackCable, host);
        signal.addEventListener("abort", unmirror, { once: true });
        setStatusKey(host.exclusive ? "web.simWorkerExclusive" : "web.simWorkerReady");
    })();

    refreshButtons();
    return () => {
        codeDialog.refreshI18n();
        pinPanel.refreshI18n();
        probePanel.refreshI18n();
        serialPanel.refreshI18n();
        paintStatus();
        refreshButtons();
    };
}

export type { HackCableLanguage };
