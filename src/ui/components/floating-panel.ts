/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Panneau flottant non modal : en-tête déplaçable, outils, bouton fermer.
 */

export type PanelPosition = { x: number; y: number };

export type FloatingPanelOptions = {
    /** Id DOM (un panneau existant avec cet id est remplacé). */
    id: string;
    /**
     * Préfixe CSS : `<prefix>-dialog`, `<prefix>-dialog-header`,
     * `<prefix>-dialog-title`, `<prefix>-dialog-close`.
     */
    classPrefix: string;
    /** Position initiale ; `"bottom-right"` = calculée à la première ouverture. */
    initialPosition: PanelPosition | "bottom-right";
    /** Fermeture par la croix (après masquage). */
    onClose?: () => void;
    /** Retire le panneau du DOM à l’annulation. */
    signal?: AbortSignal;
};

const VIEWPORT_MARGIN = 8;

export class FloatingPanel {
    readonly element: HTMLDivElement;
    readonly header: HTMLDivElement;
    readonly titleEl: HTMLHeadingElement;
    readonly closeButton: HTMLButtonElement;
    private position: PanelPosition | null;
    private drag: { startX: number; startY: number; origin: PanelPosition } | null = null;

    constructor(private readonly options: FloatingPanelOptions) {
        document.getElementById(options.id)?.remove();
        const p = options.classPrefix;
        this.position = options.initialPosition === "bottom-right" ? null : { ...options.initialPosition };

        this.element = document.createElement("div");
        this.element.id = options.id;
        this.element.className = `${p}-dialog`;
        this.element.setAttribute("role", "dialog");
        this.element.setAttribute("aria-modal", "false");
        this.element.hidden = true;

        this.titleEl = document.createElement("h2");
        this.titleEl.id = `${options.id}-title`;
        this.titleEl.className = `${p}-dialog-title`;
        this.element.setAttribute("aria-labelledby", this.titleEl.id);

        this.closeButton = document.createElement("button");
        this.closeButton.type = "button";
        this.closeButton.className = `${p}-dialog-close`;
        this.closeButton.textContent = "×";
        this.closeButton.addEventListener("click", () => {
            this.hide();
            options.onClose?.();
        });

        this.header = document.createElement("div");
        this.header.className = `${p}-dialog-header`;
        this.header.dataset.dragHandle = "true";
        this.header.append(this.titleEl, this.closeButton);
        this.element.appendChild(this.header);

        this.wireDrag();
        document.body.appendChild(this.element);
        options.signal?.addEventListener("abort", () => this.element.remove());
    }

    get visible(): boolean {
        return !this.element.hidden;
    }

    setTitle(text: string): void {
        this.titleEl.textContent = text;
    }

    setCloseLabel(text: string): void {
        this.closeButton.setAttribute("aria-label", text);
        this.closeButton.title = text;
    }

    /** Insère un outil dans l’en-tête, avant la croix. */
    addHeaderTool(tool: HTMLElement): void {
        this.header.insertBefore(tool, this.closeButton);
    }

    /** Ajoute du contenu sous l’en-tête. */
    append(...nodes: Node[]): void {
        this.element.append(...nodes);
    }

    show(): void {
        this.element.hidden = false;
        this.element.setAttribute("aria-hidden", "false");
        if (!this.position) {
            const width = this.element.offsetWidth || 420;
            const height = this.element.offsetHeight || 200;
            this.position = {
                x: Math.max(12, window.innerWidth - width - 24),
                y: Math.max(56, window.innerHeight - height - 48),
            };
        }
        this.applyPosition();
    }

    hide(): void {
        this.element.hidden = true;
        this.element.setAttribute("aria-hidden", "true");
    }

    setVisible(visible: boolean): void {
        if (visible) this.show();
        else this.hide();
    }

    private applyPosition(): void {
        if (!this.position) return;
        const style = this.element.style;
        style.left = `${this.position.x}px`;
        style.top = `${this.position.y}px`;
        style.right = "auto";
        style.bottom = "auto";
    }

    private wireDrag(): void {
        const handle = this.header;
        const opts = this.options.signal ? { signal: this.options.signal } : undefined;
        handle.addEventListener("pointerdown", (event) => {
            if (event.button !== 0 || !this.position) return;
            if (event.target instanceof Element && event.target.closest("button, input, select")) return;
            this.drag = { startX: event.clientX, startY: event.clientY, origin: { ...this.position } };
            handle.setPointerCapture?.(event.pointerId);
            event.preventDefault();
        }, opts);
        handle.addEventListener("pointermove", (event) => {
            if (!this.drag) return;
            const maxX = Math.max(0, window.innerWidth - this.element.offsetWidth - VIEWPORT_MARGIN);
            const maxY = Math.max(0, window.innerHeight - 40);
            this.position = {
                x: Math.min(maxX, Math.max(VIEWPORT_MARGIN, this.drag.origin.x + event.clientX - this.drag.startX)),
                y: Math.min(maxY, Math.max(VIEWPORT_MARGIN, this.drag.origin.y + event.clientY - this.drag.startY)),
            };
            this.applyPosition();
        }, opts);
        const endDrag = () => {
            this.drag = null;
        };
        handle.addEventListener("pointerup", endDrag, opts);
        handle.addEventListener("pointercancel", endDrag, opts);
    }
}
