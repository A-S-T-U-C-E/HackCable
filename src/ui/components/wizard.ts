/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Assistant à étapes : barre de progression, validation avant « Suivant ».
 */

export type WizardStep = {
    label: string;
    /** Construit le contenu de l’étape dans `body` (vidé au préalable). */
    render(body: HTMLElement): void;
    /** Messages bloquants ; vide = étape valide. */
    validate?(): string[];
    /** Appelé en arrivant sur l’étape (valeurs par défaut…). */
    onEnter?(): void;
};

export class Wizard {
    private index = 0;

    /**
     * @param stepsBar - Liste `<ol>` des étapes (`is-active`, `is-done`).
     * @param body - Conteneur du contenu de l’étape courante.
     */
    constructor(
        private readonly steps: readonly WizardStep[],
        private readonly stepsBar: HTMLOListElement,
        private readonly body: HTMLElement,
    ) {}

    get current(): WizardStep {
        return this.steps[this.index]!;
    }

    get isFirst(): boolean {
        return this.index === 0;
    }

    get isLast(): boolean {
        return this.index === this.steps.length - 1;
    }

    /**
     * Valide l’étape courante puis avance.
     * @returns Messages de validation (vide si l’étape a changé).
     */
    next(): string[] {
        const issues = this.current.validate?.() ?? [];
        if (issues.length > 0 || this.isLast) return issues;
        this.goTo(this.index + 1);
        return [];
    }

    prev(): void {
        if (!this.isFirst) this.goTo(this.index - 1);
    }

    goTo(index: number): void {
        this.index = Math.min(this.steps.length - 1, Math.max(0, index));
        this.current.onEnter?.();
        this.render();
    }

    /** Redessine la barre d’étapes et le contenu courant. */
    render(): void {
        this.stepsBar.replaceChildren(...this.steps.map((step, i) => {
            const item = document.createElement("li");
            item.textContent = `${i + 1}. ${step.label}`;
            item.classList.toggle("is-active", i === this.index);
            item.classList.toggle("is-done", i < this.index);
            return item;
        }));
        this.body.replaceChildren();
        this.current.render(this.body);
    }
}
