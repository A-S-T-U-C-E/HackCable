/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Zone de dépôt de fichier : glisser-déposer, clic, Entrée / Espace.
 */

export type FileDropZoneOptions = {
    /** Classe de la zone (l’état survol ajoute `is-dragover`). */
    className: string;
    /** Filtre du sélecteur natif (`.json,application/json`). */
    accept: string;
    title: string;
    subtitle?: string;
    ariaLabel: string;
    onFile: (file: File) => void;
};

export class FileDropZone {
    readonly element: HTMLDivElement;
    private readonly input: HTMLInputElement;

    constructor(private readonly options: FileDropZoneOptions) {
        this.input = document.createElement("input");
        this.input.type = "file";
        this.input.accept = options.accept;
        this.input.hidden = true;
        this.input.addEventListener("change", () => {
            const file = this.input.files?.[0];
            this.input.value = "";
            if (file) options.onFile(file);
        });

        this.element = document.createElement("div");
        this.element.className = options.className;
        this.element.tabIndex = 0;
        this.element.setAttribute("role", "button");
        this.element.setAttribute("aria-label", options.ariaLabel);

        const title = document.createElement("strong");
        title.textContent = options.title;
        this.element.append(title);
        if (options.subtitle) {
            const subtitle = document.createElement("span");
            subtitle.textContent = options.subtitle;
            this.element.append(subtitle);
        }
        this.element.append(this.input);
        this.wire();
    }

    /** Ouvre le sélecteur de fichiers natif. */
    openPicker(): void {
        this.input.click();
    }

    private wire(): void {
        const zone = this.element;
        zone.addEventListener("click", (event) => {
            if (event.target !== this.input) this.openPicker();
        });
        zone.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            this.openPicker();
        });
        for (const type of ["dragenter", "dragover"] as const) {
            zone.addEventListener(type, (event) => {
                event.preventDefault();
                zone.classList.add("is-dragover");
            });
        }
        zone.addEventListener("dragleave", () => zone.classList.remove("is-dragover"));
        zone.addEventListener("drop", (event) => {
            event.preventDefault();
            zone.classList.remove("is-dragover");
            const file = event.dataTransfer?.files?.[0];
            if (file) this.options.onFile(file);
        });
    }
}
