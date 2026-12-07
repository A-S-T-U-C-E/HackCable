/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Brouillon de pièce Perso en cours d’édition (modèle du créateur, sans DOM).
 */
import { defaultSvgForKind } from "./element";
import { USER_PART_KIND_META } from "./kinds";
import type { UserPartDefinition, UserPartKind, UserPartPin } from "./types";
import { validateUserPart, type UserPartValidationResult } from "./validate";

/** Broches par défaut d’un profil (positions dans le SVG par défaut). */
export function defaultPinsForKind(kind: UserPartKind): UserPartPin[] {
    if (kind === "led") return [{ name: "A", x: 12, y: 50 }, { name: "C", x: 28, y: 50 }];
    if (kind === "pushbutton") return [{ name: "1", x: 8, y: 20 }, { name: "2", x: 40, y: 20 }];
    return [];
}

/** Valeurs par défaut des paramètres d’un profil. */
export function defaultAttrsForKind(kind: UserPartKind): Record<string, string> {
    const attrs: Record<string, string> = {};
    for (const param of USER_PART_KIND_META[kind].params) {
        if (param.default !== undefined) attrs[param.name] = param.default;
    }
    return attrs;
}

export class UserPartDraft {
    /** Type existant (édition) ; absent = nouveau type généré à la validation. */
    type: string | undefined;
    label = "";
    description = "";
    /** Étiquettes saisies, séparées par `,` ou `;`. */
    tags = "";
    /** Markup SVG importé ; vide = SVG par défaut du profil. */
    svg = "";
    pins: UserPartPin[] = [];
    kind: UserPartKind = "cosmetic";
    attrs: Record<string, string> = {};
    pinRoles: Record<string, string> | undefined;

    static fromPart(part: UserPartDefinition): UserPartDraft {
        const draft = new UserPartDraft();
        draft.type = part.type;
        draft.label = part.label;
        draft.description = part.description ?? "";
        draft.tags = (part.tags ?? []).join(", ");
        draft.svg = part.svg;
        draft.pins = part.pins.map((pin) => ({ ...pin }));
        draft.kind = part.kind;
        draft.attrs = { ...part.attrs };
        draft.pinRoles = part.pinRoles ? { ...part.pinRoles } : undefined;
        return draft;
    }

    /** SVG affiché : importé, sinon dessin par défaut du profil. */
    get effectiveSvg(): string {
        return this.svg.trim() || defaultSvgForKind(this.kind, this.label.trim() || "Part");
    }

    useDefaultSvg(): void {
        this.svg = defaultSvgForKind(this.kind, this.label.trim() || "Part");
    }

    /** Change de profil : paramètres réinitialisés, broches par défaut si aucune. */
    setKind(kind: UserPartKind): void {
        this.kind = kind;
        this.attrs = defaultAttrsForKind(kind);
        this.ensureDefaultPins();
    }

    ensureDefaultPins(): void {
        if (this.pins.length === 0) this.pins = defaultPinsForKind(this.kind);
    }

    ensureDefaultAttrs(): void {
        if (Object.keys(this.attrs).length === 0) this.attrs = defaultAttrsForKind(this.kind);
    }

    resetPins(): void {
        this.pins = defaultPinsForKind(this.kind);
    }

    /**
     * Ajoute une broche ; nom = premier rôle requis libre du profil, sinon `P<n>`.
     * @returns La broche créée.
     */
    addPin(x: number, y: number): UserPartPin {
        const used = new Set(this.pins.map((pin) => pin.name));
        const name = USER_PART_KIND_META[this.kind].requiredRoles.find((role) => !used.has(role))
            ?? `P${this.pins.length + 1}`;
        const pin = { name, x: Math.round(x), y: Math.round(y) };
        this.pins.push(pin);
        return pin;
    }

    updatePin(index: number, patch: Partial<UserPartPin>): void {
        const pin = this.pins[index];
        if (pin) this.pins[index] = { ...pin, ...patch };
    }

    removePin(index: number): void {
        this.pins.splice(index, 1);
    }

    /** Message bloquant de l’étape Identité, ou `undefined`. */
    identityIssue(): "labelRequired" | undefined {
        return this.label.trim() ? undefined : "labelRequired";
    }

    /** Objet soumis à `validateUserPart` (valeurs par défaut complétées). */
    toPayload(): Record<string, unknown> {
        const tags = this.tags.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
        return {
            ...(this.type ? { type: this.type } : {}),
            label: this.label.trim(),
            description: this.description.trim() || undefined,
            category: "User",
            kind: this.kind,
            svg: this.effectiveSvg,
            pins: this.pins.length > 0 ? this.pins : defaultPinsForKind(this.kind),
            attrs: { ...defaultAttrsForKind(this.kind), ...this.attrs },
            ...(tags.length ? { tags } : {}),
            ...(this.pinRoles && Object.keys(this.pinRoles).length ? { pinRoles: this.pinRoles } : {}),
        };
    }

    validate(): UserPartValidationResult {
        return validateUserPart(this.toPayload());
    }
}
