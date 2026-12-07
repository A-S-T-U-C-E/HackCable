/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Custom element générique pour une pièce utilisateur (SVG + pinInfo).
 */
import type { ElementPin } from "@wokwi/elements";
import { normalizeUserPartSvg } from "./normalize-svg";
import type { UserPartDefinition } from "./types";

const TAG = "hackcable-user-part";

/**
 * Overlay canvas / vignette : dessine le SVG et expose `pinInfo` façon Wokwi.
 */
export class UserPartElement extends HTMLElement {
    /** Définition active (posée à la construction). */
    definition: UserPartDefinition | null = null;

    private root: ShadowRoot;
    private _value = 0;
    private _pressed = false;
    private pointerBound = false;

    constructor() {
        super();
        this.root = this.attachShadow({ mode: "open" });
    }

    /** Luminosité LED 0–1 (bridge / Wokwi-compat boolean). */
    get value(): number {
        return this._value;
    }
    set value(v: number | boolean) {
        this._value = typeof v === "boolean" ? (v ? 1 : 0) : Math.max(0, Math.min(1, Number(v) || 0));
        this.refreshVisual();
    }

    /** Alias bridge LED physique. */
    get brightness(): number {
        return this._value;
    }
    set brightness(v: number) {
        this._value = Math.max(0, Math.min(1, Number(v) || 0));
        this.refreshVisual();
    }

    /** Bouton enfoncé (bridge). */
    get pressed(): boolean {
        return this._pressed;
    }
    set pressed(v: boolean) {
        this._pressed = Boolean(v);
        this.refreshVisual();
    }

    /** Applique une définition et re-rend. */
    applyDefinition(definition: UserPartDefinition): void {
        this.definition = definition;
        this.render();
        this.bindPointerIfNeeded();
    }

    get pinInfo(): ElementPin[] {
        const pins = this.definition?.pins ?? [];
        return pins.map((p) => ({ name: p.name, x: p.x, y: p.y, signals: [] }));
    }

    connectedCallback(): void {
        this.render();
        this.bindPointerIfNeeded();
    }

    disconnectedCallback(): void {
        this.unbindPointer();
    }

    /** Rafraîchit l’état visuel (LED / bouton). */
    refreshVisual(): void {
        const host = this.root.querySelector(".part");
        if (!(host instanceof HTMLElement)) return;
        const kind = this.definition?.kind;
        if (kind === "led") {
            const glow = Math.max(0, Math.min(1, this._value));
            const color = this.definition?.attrs?.color?.trim() || "#e53935";
            host.style.filter = glow > 0.05 ? `brightness(${1 + glow * 1.4})` : "none";
            host.style.opacity = String(0.45 + glow * 0.55);
            const painted = host.querySelector("[data-led-body], circle, ellipse");
            if (painted instanceof SVGElement) {
                painted.setAttribute("fill", color);
            }
        } else if (kind === "pushbutton") {
            host.style.transform = this._pressed ? "translateY(2px)" : "none";
        }
    }

    private render(): void {
        const def = this.definition;
        const raw = def?.svg?.trim() || defaultSvgForKind(def?.kind ?? "cosmetic", def?.label ?? "Part");
        // width/height = viewBox (px) : aligne pastilles CoordinatePortLocator et rendu.
        const { svg, width, height } = normalizeUserPartSvg(raw);
        this.root.innerHTML = `
      <style>
        :host {
          display: block;
          line-height: 0;
          width: ${width}px;
          height: ${height}px;
          box-sizing: border-box;
        }
        .part {
          display: block;
          width: 100%;
          height: 100%;
          transition: filter 80ms linear, opacity 80ms linear, transform 80ms linear;
        }
        .part svg {
          display: block;
          width: 100%;
          height: 100%;
          max-width: none;
        }
      </style>
      <div class="part">${svg}</div>
    `;
        this.refreshVisual();
    }

    private bindPointerIfNeeded(): void {
        this.unbindPointer();
        if (this.definition?.kind !== "pushbutton") return;
        this.addEventListener("pointerdown", this.onPointerDown);
        this.addEventListener("pointerup", this.onPointerUp);
        this.addEventListener("pointerleave", this.onPointerUp);
        this.addEventListener("pointercancel", this.onPointerUp);
        this.pointerBound = true;
    }

    private unbindPointer(): void {
        if (!this.pointerBound) return;
        this.removeEventListener("pointerdown", this.onPointerDown);
        this.removeEventListener("pointerup", this.onPointerUp);
        this.removeEventListener("pointerleave", this.onPointerUp);
        this.removeEventListener("pointercancel", this.onPointerUp);
        this.pointerBound = false;
    }

    private onPointerDown = (ev: PointerEvent): void => {
        if (this.definition?.kind !== "pushbutton") return;
        ev.preventDefault();
        const mode = this.definition.attrs?.mode ?? "momentary";
        if (mode === "toggle") {
            this.pressed = !this._pressed;
            this.dispatchEvent(new Event(this._pressed ? "button-press" : "button-release"));
            return;
        }
        this.pressed = true;
        this.dispatchEvent(new Event("button-press"));
        try {
            this.setPointerCapture(ev.pointerId);
        } catch {
            // ignore
        }
    };

    private onPointerUp = (): void => {
        if (this.definition?.kind !== "pushbutton") return;
        if ((this.definition.attrs?.mode ?? "momentary") === "toggle") return;
        if (!this._pressed) return;
        this.pressed = false;
        this.dispatchEvent(new Event("button-release"));
    };
}

if (!customElements.get(TAG)) {
    customElements.define(TAG, UserPartElement);
}

/**
 * Fabrique un constructeur compatible catalogue (`new clasz()`).
 * Ne pas sous-classer HTMLElement sans `customElements.define` → Illegal constructor.
 */
export function makeUserPartClass(definition: UserPartDefinition): new () => UserPartElement {
    return function BoundUserPartElement(this: UserPartElement) {
        const el = document.createElement(TAG) as UserPartElement;
        el.applyDefinition(definition);
        return el;
    } as unknown as new () => UserPartElement;
}

/** SVG minimal si l’utilisateur n’en fournit pas. */
export function defaultSvgForKind(
    kind: UserPartDefinition["kind"] | "cosmetic",
    label: string,
): string {
    const safe = escapeXml(label.slice(0, 18));
    if (kind === "led") {
        return `<svg width="40" height="56" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 56">
  <circle data-led-body cx="20" cy="18" r="12" fill="#e53935" stroke="#333" stroke-width="1"/>
  <rect x="18" y="30" width="4" height="20" fill="#9e9e9e"/>
  <text x="20" y="14" text-anchor="middle" font-size="6" fill="#fff">${safe}</text>
</svg>`;
    }
    if (kind === "pushbutton") {
        return `<svg width="48" height="40" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 40">
  <rect x="4" y="8" width="40" height="24" rx="4" fill="#455a64" stroke="#222"/>
  <circle cx="24" cy="20" r="8" fill="#90a4ae"/>
  <text x="24" y="38" text-anchor="middle" font-size="6" fill="#333">${safe}</text>
</svg>`;
    }
    return `<svg width="72" height="48" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 48">
  <rect x="2" y="2" width="68" height="44" rx="4" fill="#eceff1" stroke="#607d8b"/>
  <text x="36" y="28" text-anchor="middle" font-size="8" fill="#37474f">${safe}</text>
</svg>`;
}

function escapeXml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
