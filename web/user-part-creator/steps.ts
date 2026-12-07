/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Écrans du créateur Perso : choix, import JSON, et les 4 étapes de l’assistant.
 */
import { USER_PART_KIND_META, type UserPartParamField } from "../../src/user-parts/kinds";
import { USER_PART_PHASE1_KINDS } from "../../src/user-parts/storage";
import type { UserPartDraft } from "../../src/user-parts/draft";
import { fileToSvgMarkup, SvgFileError, type SvgFileErrorCode } from "../../src/user-parts/svg-file";
import type { UserPartKind } from "../../src/user-parts/types";
import { validateUserPart } from "../../src/user-parts/validate";
import { createButton, FileDropZone, type WizardStep } from "../../src/ui/components";
import { PinEditorCanvas } from "./pin-editor-canvas";

export type Translate = (key: string, vars?: Record<string, unknown>) => string;

export type CreatorContext = {
    draft: UserPartDraft;
    t: Translate;
    setIssues(messages: string[]): void;
    /** Redessine l’étape courante (après une modification structurelle). */
    rerender(): void;
    /** Zoom de l’éditeur de broches, conservé entre deux rendus. */
    pinZoom: number;
};

const SVG_ERROR_KEYS: Record<SvgFileErrorCode, string> = {
    tooLarge: "web.userPartDropTooLarge",
    invalidSvg: "web.userPartDropInvalidSvg",
    unsupported: "web.userPartDropUnsupported",
    readFailed: "web.userPartDropFailed",
};

function errorMessage(t: Translate, error: unknown): string {
    if (error instanceof SvgFileError) return t(SVG_ERROR_KEYS[error.code]);
    return error instanceof Error ? error.message : String(error);
}

function hint(text: string): HTMLParagraphElement {
    const p = document.createElement("p");
    p.className = "hackCable-user-part-hint";
    p.textContent = text;
    return p;
}

function field(label: string, control: HTMLElement): HTMLLabelElement {
    const wrap = document.createElement("label");
    wrap.className = "hackCable-user-part-field";
    const span = document.createElement("span");
    span.textContent = label;
    wrap.append(span, control);
    return wrap;
}

function textInput(value: string, onInput: (value: string) => void, multiline = false): HTMLInputElement | HTMLTextAreaElement {
    const input = multiline ? document.createElement("textarea") : document.createElement("input");
    if (input instanceof HTMLTextAreaElement) input.rows = 2;
    else input.type = "text";
    input.value = value;
    input.addEventListener("input", () => onInput(input.value));
    return input;
}

function actionsRow(...buttons: HTMLElement[]): HTMLDivElement {
    const row = document.createElement("div");
    row.className = "hackCable-user-part-visual-actions";
    row.append(...buttons);
    return row;
}

// —— Écrans hors assistant ———————————————————————————————————————

/** Choix Créer / Importer. */
export function renderChooseScreen(body: HTMLElement, t: Translate, onPick: (mode: "create" | "import") => void): void {
    const choice = document.createElement("div");
    choice.className = "hackCable-user-part-choice";
    const card = (mode: "create" | "import", titleKey: string, descKey: string) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "hackCable-user-part-choice-card";
        const title = document.createElement("strong");
        title.textContent = t(titleKey);
        const desc = document.createElement("span");
        desc.textContent = t(descKey);
        button.append(title, desc);
        button.addEventListener("click", () => onPick(mode));
        return button;
    };
    choice.append(
        card("create", "web.userPartModeCreate", "web.userPartModeCreateDesc"),
        card("import", "web.userPartModeImport", "web.userPartModeImportDesc"),
    );
    body.append(hint(t("web.userPartCategoryHint")), choice);
}

/** Fichier JSON validé prêt à importer. */
export type ImportSelection = { payload: unknown; fileName: string; label: string };

/**
 * Import d’un JSON de pièce : validation immédiate, `onChange` à chaque tentative.
 * @param current - Sélection déjà faite (retour sur l’écran).
 */
export function renderImportScreen(
    body: HTMLElement,
    ctx: Pick<CreatorContext, "t" | "setIssues">,
    current: ImportSelection | null,
    onChange: (selection: ImportSelection | null) => void,
): void {
    const { t } = ctx;
    const status = hint("");
    const showReady = (selection: ImportSelection) => {
        status.hidden = false;
        status.textContent = t("web.userPartImportReady", { file: selection.fileName, name: selection.label });
    };
    status.hidden = !current;
    if (current) showReady(current);

    const readFile = async (file: File) => {
        ctx.setIssues([]);
        status.hidden = false;
        status.textContent = t("web.userPartDropReading");
        try {
            const payload: unknown = JSON.parse(await file.text());
            const check = validateUserPart(payload);
            if (!check.ok) {
                ctx.setIssues(check.issues.map((issue) => issue.message));
                status.textContent = t("web.userPartDropFailed");
                onChange(null);
                return;
            }
            const selection = { payload, fileName: file.name, label: check.part.label };
            showReady(selection);
            onChange(selection);
        } catch (error) {
            ctx.setIssues([errorMessage(t, error)]);
            status.textContent = t("web.userPartDropFailed");
            onChange(null);
        }
    };

    const drop = new FileDropZone({
        className: "hackCable-user-part-drop",
        accept: ".json,application/json",
        title: t("web.userPartImportDropTitle"),
        subtitle: t("web.userPartImportDropSub"),
        ariaLabel: t("web.userPartImportDropAria"),
        onFile: (file) => void readFile(file),
    });
    const browse = createButton(t("web.userPartBrowse"), { primary: true, onClick: () => drop.openPicker() });
    body.append(hint(t("web.userPartImportHint")), drop.element, status, browse);
}

// —— Étapes de l’assistant ————————————————————————————————————————

export function identityStep(ctx: CreatorContext): WizardStep {
    const { draft, t } = ctx;
    return {
        label: t("web.userPartStepIdentity"),
        validate: () => (draft.identityIssue() ? [t("web.userPartLabelRequired")] : []),
        render(body) {
            const label = textInput(draft.label, (v) => { draft.label = v; });
            label.required = true;
            const tags = textInput(draft.tags, (v) => { draft.tags = v; });
            tags.placeholder = t("web.userPartTagsHint");
            body.append(
                hint(t("web.userPartCategoryHint")),
                field(t("web.userPartLabel"), label),
                field(t("web.userPartDescription"), textInput(draft.description, (v) => { draft.description = v; }, true)),
                field(t("web.userPartTags"), tags),
            );
        },
    };
}

export function visualStep(ctx: CreatorContext): WizardStep {
    const { draft, t } = ctx;
    return {
        label: t("web.userPartStepVisual"),
        render(body) {
            const status = hint("");
            status.hidden = true;
            const preview = document.createElement("div");
            preview.className = "hackCable-user-part-preview";
            const setStatus = (text: string) => {
                status.hidden = false;
                status.textContent = text;
            };
            const refreshPreview = () => {
                preview.innerHTML = draft.effectiveSvg;
                if (draft.svg.trim()) setStatus(t("web.userPartDropLoaded"));
            };

            const drop = new FileDropZone({
                className: "hackCable-user-part-drop",
                accept: ".svg,image/svg+xml,image/png,image/jpeg,image/webp,image/gif",
                title: t("web.userPartDropTitle"),
                subtitle: t("web.userPartDropSub"),
                ariaLabel: t("web.userPartDropAria"),
                onFile: async (file) => {
                    ctx.setIssues([]);
                    setStatus(t("web.userPartDropReading"));
                    try {
                        draft.svg = await fileToSvgMarkup(file);
                        refreshPreview();
                    } catch (error) {
                        ctx.setIssues([errorMessage(t, error)]);
                        setStatus(t("web.userPartDropFailed"));
                    }
                },
            });
            const actions = actionsRow(
                createButton(t("web.userPartBrowse"), { primary: true, onClick: () => drop.openPicker() }),
                createButton(t("web.userPartUseDefaultSvg"), {
                    onClick: () => {
                        draft.useDefaultSvg();
                        setStatus(t("web.userPartDropDefault"));
                        refreshPreview();
                    },
                }),
            );
            refreshPreview();
            body.append(hint(t("web.userPartVisualHint")), drop.element, status, actions, preview);
        },
    };
}

export function pinsStep(ctx: CreatorContext): WizardStep {
    const { draft, t } = ctx;
    return {
        label: t("web.userPartStepPins"),
        onEnter: () => draft.ensureDefaultPins(),
        render(body) {
            draft.ensureDefaultPins();
            const editor = new PinEditorCanvas(
                draft,
                ctx.pinZoom,
                { zoomIn: t("web.userPartPinZoomIn"), zoomOut: t("web.userPartPinZoomOut"), zoomReset: t("web.userPartPinZoomReset") },
                () => ctx.rerender(),
                (zoom) => { ctx.pinZoom = zoom; },
            );

            const list = document.createElement("div");
            list.className = "hackCable-user-part-pin-list";
            draft.pins.forEach((pin, index) => {
                const row = document.createElement("div");
                row.className = "hackCable-user-part-pin-row";
                const name = textInput(pin.name, (value) => {
                    draft.updatePin(index, { name: value });
                    editor.paintMarkers();
                });
                name.title = t("web.userPartPinName");
                const coord = (axis: "x" | "y") => {
                    const input = document.createElement("input");
                    input.type = "number";
                    input.value = String(pin[axis]);
                    input.addEventListener("input", () => {
                        draft.updatePin(index, { [axis]: Number(input.value) || 0 });
                        editor.paintMarkers();
                    });
                    return input;
                };
                const remove = createButton("×", {
                    title: t("web.userPartPinRemove"),
                    onClick: () => {
                        draft.removePin(index);
                        ctx.rerender();
                    },
                });
                row.append(name, coord("x"), coord("y"), remove);
                list.appendChild(row);
            });

            const actions = actionsRow(
                createButton(t("web.userPartPinAdd"), {
                    onClick: () => {
                        draft.pins.push({ name: `P${draft.pins.length + 1}`, x: 10, y: 10 });
                        ctx.rerender();
                    },
                }),
                createButton(t("web.userPartPinReset"), {
                    onClick: () => {
                        draft.resetPins();
                        ctx.rerender();
                    },
                }),
            );
            body.append(hint(t("web.userPartPinsHint")), editor.element, list, actions);
            editor.layout();
        },
    };
}

export function behaviorStep(ctx: CreatorContext): WizardStep {
    const { draft, t } = ctx;
    return {
        label: t("web.userPartStepBehavior"),
        onEnter: () => draft.ensureDefaultAttrs(),
        render(body) {
            const kindSelect = document.createElement("select");
            for (const kind of USER_PART_PHASE1_KINDS) {
                const option = document.createElement("option");
                option.value = kind;
                option.textContent = USER_PART_KIND_META[kind].label;
                option.selected = kind === draft.kind;
                kindSelect.appendChild(option);
            }
            kindSelect.addEventListener("change", () => {
                draft.setKind(kindSelect.value as UserPartKind);
                ctx.rerender();
            });
            const meta = USER_PART_KIND_META[draft.kind];
            body.append(field(t("web.userPartKind"), kindSelect), hint(meta.description));
            for (const param of meta.params) body.appendChild(field(param.label, paramControl(draft, param)));
        },
    };
}

function paramControl(draft: UserPartDraft, param: UserPartParamField): HTMLElement {
    const current = draft.attrs[param.name] ?? param.default;
    const store = (value: string) => {
        draft.attrs[param.name] = value;
    };
    if (param.kind === "boolean") {
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = current === "true";
        input.addEventListener("change", () => store(input.checked ? "true" : "false"));
        return input;
    }
    if (param.kind === "select" && param.options) {
        const select = document.createElement("select");
        for (const opt of param.options) {
            const option = document.createElement("option");
            option.value = opt.value;
            option.textContent = opt.label;
            option.selected = current === opt.value;
            select.appendChild(option);
        }
        select.addEventListener("change", () => store(select.value));
        return select;
    }
    const input = document.createElement("input");
    input.type = param.kind === "color" ? "color" : param.kind === "number" ? "number" : "text";
    input.value = current ?? (param.kind === "color" ? "#ff0000" : "");
    if (param.min !== undefined) input.min = String(param.min);
    if (param.max !== undefined) input.max = String(param.max);
    if (param.step !== undefined) input.step = String(param.step);
    input.addEventListener("input", () => store(input.value));
    return input;
}
