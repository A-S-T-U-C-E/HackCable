/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Modale déplaçable d’état GPIO/ADC (esprit ElectroBlocks).
 *
 * Responsabilités :
 * - Afficher D0–D13 / A0–A5 par carte MCU active
 * - Fenêtre flottante non bloquante, déplaçable par la barre de titre
 * - Rafraîchir sur GPIO, step, et intervalle pendant le run
 */
import type { HackCable } from "../src/main";
import type { SimBoardPinSnapshot, SimPinLevel } from "librecircuit";
import { hcI18n } from "../src/ui/i18n/instance";
import { FloatingPanel } from "../src/ui/components";

const REFRESH_MS = 100;

/**
 * Crée et branche la modale d’état des broches.
 * @param hackCable - Instance HackCable.
 * @param signal - Annulation (démontage démo).
 * @returns API locale (refresh i18n + paint + visibilité).
 */
export function setupSimPinPanel(
    hackCable: HackCable,
    signal: AbortSignal,
): {
    refreshI18n: () => void;
    paint: () => void;
    setVisible: (v: boolean) => void;
    isVisible: () => boolean;
} {
    // Retirer l’ancien panneau docké s’il reste dans le DOM.
    document.getElementById("sim-pin-panel")?.remove();

    const t = (k: string, vars?: Record<string, unknown>) => hcI18n.t(k, { ns: "common", ...vars });

    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let gpioUnsub: (() => void) | undefined;

    const stopPoll = () => {
        if (pollTimer !== undefined) {
            clearInterval(pollTimer);
            pollTimer = undefined;
        }
        gpioUnsub?.();
        gpioUnsub = undefined;
    };

    const panel = new FloatingPanel({
        id: "sim-pin-dialog",
        classPrefix: "hackCable-sim-pin",
        initialPosition: "bottom-right",
        signal,
        onClose: () => {
            stopPoll();
            panel.element.dispatchEvent(new CustomEvent("hackcable:sim-pins-closed", { bubbles: true }));
        },
    });
    const emptyEl = document.createElement("p");
    emptyEl.className = "hackCable-sim-pin-dialog-empty";
    const body = document.createElement("div");
    body.className = "hackCable-sim-pin-dialog-body";
    panel.append(emptyEl, body);

    const boardName = (figureId: string): string => {
        try {
            return hackCable.simulation.listBoards().find((b) => b.figureId === figureId)?.boardName ?? figureId;
        } catch {
            return figureId;
        }
    };

    const paint = () => {
        const snaps = hackCable.simulation.pinSnapshots();
        body.replaceChildren();
        emptyEl.hidden = snaps.length > 0;
        emptyEl.textContent = t("web.simPinsEmpty");
        for (const snap of snaps) {
            body.appendChild(renderBoard(snap, boardName(snap.figureId), t, snap.figureId));
        }
    };

    const refreshI18n = () => {
        panel.setTitle(t("web.simPinsTitle"));
        panel.setCloseLabel(t("web.simPinsClose"));
        paint();
    };

    const setVisible = (v: boolean) => {
        stopPoll();
        if (!v) {
            panel.hide();
            return;
        }
        panel.show();
        gpioUnsub = hackCable.simulation.onGpio(() => paint());
        pollTimer = setInterval(paint, REFRESH_MS);
        paint();
    };

    signal.addEventListener("abort", stopPoll);
    refreshI18n();

    return { refreshI18n, paint, setVisible, isVisible: () => panel.visible };
}

function renderBoard(
    snap: SimBoardPinSnapshot,
    name: string,
    t: (k: string, vars?: Record<string, unknown>) => string,
    figureId: string,
): HTMLElement {
    const section = document.createElement("section");
    section.className = "hackCable-sim-pin-board";

    const heading = document.createElement("h3");
    heading.className = "hackCable-sim-pin-board-title";
    const pauseLabel = snap.paused ? t("web.simPinsPaused") : t("web.simPinsLive");
    heading.textContent = `${name} — PC ${snap.pc} · ${snap.cycles} cy · ${pauseLabel}`;
    section.appendChild(heading);

    const digRow = document.createElement("div");
    digRow.className = "hackCable-sim-pin-row";
    digRow.setAttribute("role", "list");
    for (const pin of snap.digital) {
        digRow.appendChild(pinChip(pin.label, pin.state, levelClass(pin.state), figureId, pin.label, t));
    }
    section.appendChild(digRow);

    const adcRow = document.createElement("div");
    adcRow.className = "hackCable-sim-pin-row hackCable-sim-pin-row--adc";
    adcRow.setAttribute("role", "list");
    for (const ch of snap.adc) {
        const label = `${ch.label} ${ch.volts.toFixed(2)}V`;
        const level: SimPinLevel = ch.volts >= 2.5 ? "High" : "Low";
        adcRow.appendChild(pinChip(label, level, levelClass(level), figureId, ch.label, t));
    }
    section.appendChild(adcRow);

    return section;
}

function pinChip(
    label: string,
    state: SimPinLevel,
    cls: string,
    figureId: string,
    pinKey: string,
    t: (k: string, vars?: Record<string, unknown>) => string,
): HTMLElement {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `hackCable-sim-pin-chip ${cls}`;
    el.setAttribute("role", "listitem");
    el.title = `${label}: ${state} — ${t("web.simProbeAttachHint")}`;
    el.textContent = label;
    el.dataset.state = state;
    el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        document.dispatchEvent(
            new CustomEvent("hackcable:toggle-probe", {
                bubbles: true,
                detail: { boardId: figureId, pinKey },
            }),
        );
    });
    return el;
}

function levelClass(state: SimPinLevel): string {
    if (state === "High") return "is-high";
    if (state === "Low") return "is-low";
    if (state === "InputPullUp") return "is-pullup";
    return "is-input";
}
