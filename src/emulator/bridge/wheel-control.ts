/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Réglage d’une grandeur simulée à la molette sur l’overlay d’une pièce.
 */

export type WheelStep = (direction: 1 | -1, event: WheelEvent) => void;

/**
 * Branche la molette sur un overlay (molette vers le haut = +1).
 * @param overlay - Élément Wokwi de la pièce.
 * @param title - Infobulle posée si l’overlay n’en a pas.
 * @param onStep - Applique un cran.
 * @returns Fonction de retrait de l’écouteur.
 */
export function wheelControl(overlay: HTMLElement, title: string, onStep: WheelStep): () => void {
    const onWheel = (event: WheelEvent) => {
        event.preventDefault();
        event.stopPropagation();
        onStep(event.deltaY < 0 ? 1 : -1, event);
    };
    overlay.addEventListener("wheel", onWheel, { passive: false });
    overlay.title = overlay.title || title;
    return () => overlay.removeEventListener("wheel", onWheel);
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

type RangedOverlay = { value?: number; min?: number; max?: number };

/**
 * Molette sur la propriété `value` bornée par `min` / `max` de l’overlay.
 * @param steps - Nombre de crans pour parcourir toute la plage.
 * @param onChange - Valeur appliquée (pour le simulateur).
 */
export function wheelValueControl(
    overlay: HTMLElement,
    title: string,
    defaults: { min: number; max: number; value: number },
    steps: number,
    onChange?: (value: number) => void,
): () => void {
    return wheelControl(overlay, title, (direction) => {
        const el = overlay as unknown as RangedOverlay;
        const min = Number(el.min ?? defaults.min);
        const max = Number(el.max ?? defaults.max);
        const step = (max - min) / steps || 1;
        const next = clamp(Number(el.value ?? defaults.value) + direction * step, min, max);
        el.value = next;
        onChange?.(next);
    });
}
