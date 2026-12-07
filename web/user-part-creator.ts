/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Créateur de pièces Perso : choix Créer / Importer, assistant en 4 étapes.
 *
 * Modèle : `UserPartDraft` (src/user-parts/draft.ts). Écrans : `user-part-creator/steps.ts`.
 */
import { hcI18n } from "../src/ui/i18n/instance";
import { UserPartDraft } from "../src/user-parts/draft";
import type { UserPartDefinition } from "../src/user-parts/types";
import { validateUserPart } from "../src/user-parts/validate";
import { downloadJsonFile } from "../src/utils/download";
import { createButton, Modal, Wizard } from "../src/ui/components";
import {
    behaviorStep,
    identityStep,
    pinsStep,
    renderChooseScreen,
    renderImportScreen,
    visualStep,
    type CreatorContext,
    type ImportSelection,
} from "./user-part-creator/steps";

export type UserPartCreatorResult =
    | { ok: true; part: UserPartDefinition }
    | { ok: false; cancelled: true };

export type OpenUserPartCreatorOptions = {
    /** Ouvre directement l’assistant prérempli (édition Perso). */
    edit?: UserPartDefinition;
};

type CreatorPhase = "choose" | "create" | "import";

function t(key: string, vars?: Record<string, unknown>): string {
    return String(hcI18n.t(key, { ns: "common", ...vars }));
}

/**
 * Ouvre le créateur (choix Créer / Importer, ou édition d’une pièce existante).
 * Rien n’est enregistré ici : l’appelant persiste `result.part` (`hc.userParts.save`).
 */
export function openUserPartCreator(options?: OpenUserPartCreatorOptions): Promise<UserPartCreatorResult> {
    return new Promise((resolve) => new UserPartCreatorDialog(options?.edit, resolve).open());
}

class UserPartCreatorDialog {
    private readonly editing: boolean;
    private phase: CreatorPhase;
    private importSelection: ImportSelection | null = null;
    private readonly modal: Modal;
    private readonly stepsBar = document.createElement("ol");
    private readonly body = document.createElement("div");
    private readonly issues = document.createElement("p");
    private readonly actions = document.createElement("div");
    private readonly context: CreatorContext;
    private readonly wizard: Wizard;

    constructor(edit: UserPartDefinition | undefined, private readonly resolve: (result: UserPartCreatorResult) => void) {
        this.editing = Boolean(edit);
        this.phase = edit ? "create" : "choose";
        this.modal = new Modal({
            classPrefix: "hackCable-user-part",
            onDismiss: () => resolve({ ok: false, cancelled: true }),
        });
        this.stepsBar.className = "hackCable-user-part-steps";
        this.body.className = "hackCable-user-part-body";
        this.issues.className = "hackCable-user-part-issues";
        this.issues.hidden = true;
        this.actions.className = "hackCable-user-part-actions";
        this.modal.append(this.stepsBar, this.body, this.issues, this.actions);

        this.context = {
            draft: edit ? UserPartDraft.fromPart(edit) : new UserPartDraft(),
            t,
            setIssues: (messages) => this.setIssues(messages),
            rerender: () => this.render(),
            pinZoom: 1,
        };
        this.wizard = new Wizard(
            [identityStep(this.context), visualStep(this.context), pinsStep(this.context), behaviorStep(this.context)],
            this.stepsBar,
            this.body,
        );
    }

    open(): void {
        this.render();
        this.modal.open();
        this.modal.focusFirst("input, textarea, select");
    }

    private get draft(): UserPartDraft {
        return this.context.draft;
    }

    private finish(result: UserPartCreatorResult): void {
        this.modal.close();
        this.resolve(result);
    }

    private setIssues(messages: string[]): void {
        this.issues.hidden = messages.length === 0;
        this.issues.textContent = messages.join(" · ");
    }

    private setPhase(phase: CreatorPhase): void {
        this.phase = phase;
        this.importSelection = null;
        if (phase === "create") this.wizard.goTo(0);
        this.render();
    }

    private render(): void {
        this.setIssues([]);
        const title = this.editing ? t("web.userPartEditorTitle") : t("web.userPartCreatorTitle");
        this.stepsBar.hidden = this.phase !== "create";
        if (this.phase === "create") {
            this.modal.setTitle(`${title} — ${this.wizard.current.label}`);
            this.wizard.render();
        } else {
            this.body.replaceChildren();
            if (this.phase === "choose") {
                this.modal.setTitle(title);
                renderChooseScreen(this.body, t, (mode) => this.setPhase(mode));
            } else {
                this.modal.setTitle(`${title} — ${t("web.userPartModeImport")}`);
                renderImportScreen(this.body, this.context, this.importSelection, (selection) => {
                    this.importSelection = selection;
                    this.renderActions();
                });
            }
        }
        this.renderActions();
    }

    private renderActions(): void {
        const cancel = createButton(t("web.userPartCancel"), { onClick: () => this.finish({ ok: false, cancelled: true }) });
        if (this.phase === "choose") {
            this.actions.replaceChildren(cancel);
            return;
        }
        const atStart = this.phase === "import" || this.wizard.isFirst;
        const prev = createButton(t("web.userPartPrev"), {
            disabled: this.editing && atStart,
            onClick: () => {
                if (!atStart) {
                    this.wizard.prev();
                    this.render();
                } else if (!this.editing) {
                    this.setPhase("choose");
                }
            },
        });

        if (this.phase === "import") {
            const save = createButton(t("web.userPartSave"), {
                primary: true,
                disabled: !this.importSelection,
                onClick: () => this.saveImport(),
            });
            this.actions.replaceChildren(cancel, prev, save);
            return;
        }

        if (!this.wizard.isLast) {
            const next = createButton(t("web.userPartNext"), {
                primary: true,
                onClick: () => {
                    const issues = this.wizard.next();
                    if (issues.length > 0) this.setIssues(issues);
                    else this.render();
                },
            });
            this.actions.replaceChildren(cancel, prev, next);
            return;
        }

        const exportButton = createButton(t("web.userPartExport"), { onClick: () => this.exportDraft() });
        const save = createButton(t("web.userPartSave"), { primary: true, onClick: () => this.saveDraft() });
        this.actions.replaceChildren(cancel, prev, exportButton, save);
    }

    private saveImport(): void {
        if (!this.importSelection) {
            this.setIssues([t("web.userPartImportNeeded")]);
            return;
        }
        const result = validateUserPart(this.importSelection.payload);
        if (!result.ok) {
            this.setIssues(result.issues.map((issue) => issue.message));
            return;
        }
        this.finish({ ok: true, part: result.part });
    }

    private saveDraft(): void {
        const result = this.draft.validate();
        if (!result.ok) {
            this.setIssues(result.issues.map((issue) => issue.message));
            return;
        }
        this.finish({ ok: true, part: result.part });
    }

    private exportDraft(): void {
        const result = this.draft.validate();
        if (!result.ok) {
            this.setIssues(result.issues.map((issue) => issue.message));
            return;
        }
        downloadJsonFile(`${result.part.type}.json`, result.part);
    }
}
