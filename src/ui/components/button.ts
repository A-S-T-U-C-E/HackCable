/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Bouton de dialogue (styles `hackCable-load-merge-btn`).
 */

export type ButtonOptions = {
    primary?: boolean;
    title?: string;
    disabled?: boolean;
    onClick?: (event: MouseEvent) => void;
};

const BASE_CLASS = "hackCable-load-merge-btn";

/**
 * Crée un `<button type="button">` aux styles des dialogues HackCable.
 * @param label - Texte visible.
 */
export function createButton(label: string, options: ButtonOptions = {}): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = options.primary ? `${BASE_CLASS} ${BASE_CLASS}--primary` : BASE_CLASS;
    button.textContent = label;
    if (options.title) button.title = options.title;
    if (options.disabled) button.disabled = true;
    if (options.onClick) button.addEventListener("click", options.onClick);
    return button;
}
