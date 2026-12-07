/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Moniteur série (USART0) branché sur LibreCircuit.
 *
 * Responsabilités :
 * - Afficher la sortie `Serial.print` / TX MCU
 * - Envoyer une ligne vers le MCU (`writeSerial`)
 */
import type { HackCable } from "../src/main";
import { hcI18n } from "../src/ui/i18n/instance";
import { FloatingPanel } from "../src/ui/components";

const MAX_CHARS = 50_000;

/**
 * Crée et branche la modale moniteur série.
 */
export function setupSimSerialPanel(
    hackCable: HackCable,
    signal: AbortSignal,
): {
    refreshI18n: () => void;
    setVisible: (v: boolean) => void;
    isVisible: () => boolean;
    clear: () => void;
} {
    const t = (k: string, vars?: Record<string, unknown>) => hcI18n.t(k, { ns: "common", ...vars });

    const panel = new FloatingPanel({
        id: "sim-serial-dialog",
        classPrefix: "hackCable-sim-serial",
        initialPosition: { x: 24, y: 320 },
        signal,
        onClose: () => {
            panel.element.dispatchEvent(new CustomEvent("hackcable:sim-serial-closed", { bubbles: true }));
        },
    });

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "hackCable-sim-serial-tool";
    panel.addHeaderTool(clearBtn);

    const outputEl = document.createElement("pre");
    outputEl.className = "hackCable-sim-serial-output";
    outputEl.setAttribute("aria-live", "polite");

    const form = document.createElement("form");
    form.className = "hackCable-sim-serial-form";
    const inputEl = document.createElement("input");
    inputEl.type = "text";
    inputEl.autocomplete = "off";
    inputEl.spellcheck = false;
    const sendBtn = document.createElement("button");
    sendBtn.type = "submit";
    form.append(inputEl, sendBtn);
    panel.append(outputEl, form);

    let serialUnsub: (() => void) | undefined;
    let buffer = "";

    const paintOutput = () => {
        if (buffer.length > MAX_CHARS) buffer = buffer.slice(buffer.length - MAX_CHARS);
        outputEl.textContent = buffer;
        outputEl.scrollTop = outputEl.scrollHeight;
    };

    const appendChunk = (chunk: string) => {
        buffer += chunk;
        if (panel.visible) paintOutput();
    };

    const clear = () => {
        buffer = "";
        paintOutput();
    };

    const refreshI18n = () => {
        panel.setTitle(t("web.simSerialTitle"));
        panel.setCloseLabel(t("web.simSerialClose"));
        sendBtn.textContent = t("web.simSerialSend");
        clearBtn.textContent = t("web.simSerialClear");
        inputEl.placeholder = t("web.simSerialPlaceholder");
    };

    const setVisible = (v: boolean) => {
        if (!v) {
            panel.hide();
            return;
        }
        serialUnsub ??= hackCable.simulation.onSerial(appendChunk);
        panel.show();
        paintOutput();
        refreshI18n();
        inputEl.focus();
    };

    form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const text = inputEl.value;
        if (!text) return;
        const line = text.endsWith("\n") ? text : `${text}\n`;
        hackCable.simulation.writeSerial(line);
        appendChunk(`› ${line}`);
        inputEl.value = "";
    }, { signal });
    clearBtn.addEventListener("click", clear, { signal });

    signal.addEventListener("abort", () => {
        serialUnsub?.();
        serialUnsub = undefined;
    });

    // Toujours écouter dès le montage pour ne pas perdre la TX avant ouverture
    serialUnsub = hackCable.simulation.onSerial(appendChunk);
    refreshI18n();

    return { refreshI18n, setVisible, isVisible: () => panel.visible, clear };
}
