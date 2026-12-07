/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Dialogue modal accessible : fond, titre, Échap, clic extérieur, focus piégé et restauré.
 */
import { createButton } from "./button";

export type ModalOptions = {
    /** Préfixe CSS : `<prefix>-backdrop`, `<prefix>-dialog`. */
    classPrefix: string;
    title?: string;
    /** Échap et clic sur le fond ferment le dialogue (défaut `true`). */
    dismissible?: boolean;
    /** Appelé après une fermeture par Échap / fond. */
    onDismiss?: () => void;
    /** Parent du dialogue (défaut `document.body`). */
    container?: HTMLElement;
};

const FOCUSABLE = "button:not([disabled]), input:not([disabled]):not([type=hidden]), select, textarea, [tabindex]:not([tabindex='-1'])";

let nextTitleId = 0;

export class Modal {
    readonly backdrop: HTMLDivElement;
    readonly dialog: HTMLDivElement;
    readonly titleEl: HTMLHeadingElement;
    private previousFocus: Element | null = null;
    private isOpen = false;

    constructor(private readonly options: ModalOptions) {
        this.backdrop = document.createElement("div");
        this.backdrop.className = `${options.classPrefix}-backdrop`;
        this.backdrop.setAttribute("role", "presentation");

        this.titleEl = document.createElement("h2");
        this.titleEl.id = `hackCable-modal-title-${++nextTitleId}`;
        this.titleEl.textContent = options.title ?? "";

        this.dialog = document.createElement("div");
        this.dialog.className = `${options.classPrefix}-dialog`;
        this.dialog.setAttribute("role", "dialog");
        this.dialog.setAttribute("aria-modal", "true");
        this.dialog.setAttribute("aria-labelledby", this.titleEl.id);
        this.dialog.appendChild(this.titleEl);
        this.backdrop.appendChild(this.dialog);

        this.backdrop.addEventListener("click", (event) => {
            if (event.target === this.backdrop && this.dismissible) this.dismiss();
        });
    }

    private get dismissible(): boolean {
        return this.options.dismissible !== false;
    }

    setTitle(text: string): void {
        this.titleEl.textContent = text;
    }

    /** Ajoute du contenu sous le titre. */
    append(...nodes: Node[]): void {
        this.dialog.append(...nodes);
    }

    open(): void {
        if (this.isOpen) return;
        this.isOpen = true;
        this.previousFocus = document.activeElement;
        document.addEventListener("keydown", this.onKeyDown, true);
        (this.options.container ?? document.body).appendChild(this.backdrop);
        this.focusFirst();
    }

    close(): void {
        if (!this.isOpen) return;
        this.isOpen = false;
        document.removeEventListener("keydown", this.onKeyDown, true);
        this.backdrop.remove();
        if (this.previousFocus instanceof HTMLElement) this.previousFocus.focus();
    }

    /** Place le focus sur le premier champ (ou bouton) du dialogue. */
    focusFirst(selector = "input, textarea, select, button"): void {
        (this.dialog.querySelector(selector) as HTMLElement | null)?.focus();
    }

    private dismiss(): void {
        this.close();
        this.options.onDismiss?.();
    }

    private readonly onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === "Escape" && this.dismissible) {
            event.preventDefault();
            this.dismiss();
            return;
        }
        if (event.key === "Tab") this.trapTab(event);
    };

    private trapTab(event: KeyboardEvent): void {
        const focusables = [...this.dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.hidden);
        if (focusables.length === 0) return;
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }
}

export type ModalChoice<T extends string> = { value: T; label: string; primary?: boolean };

/**
 * Dialogue à boutons : résout avec le choix, ou `cancelValue` sur Échap / fond.
 * @param classPrefix - Préfixe CSS (`<prefix>-actions` pour la barre de boutons).
 */
export function chooseInModal<T extends string>(options: {
    classPrefix: string;
    title: string;
    message: string;
    choices: ModalChoice<T>[];
    cancelValue: T;
}): Promise<T> {
    return new Promise((resolve) => {
        const modal = new Modal({
            classPrefix: options.classPrefix,
            title: options.title,
            onDismiss: () => resolve(options.cancelValue),
        });
        const message = document.createElement("p");
        message.textContent = options.message;
        const actions = document.createElement("div");
        actions.className = `${options.classPrefix}-actions`;
        for (const choice of options.choices) {
            actions.appendChild(createButton(choice.label, {
                primary: choice.primary,
                onClick: () => {
                    modal.close();
                    resolve(choice.value);
                },
            }));
        }
        modal.append(message, actions);
        modal.open();
        modal.focusFirst("button");
    });
}
