/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Mini-oscillo : plotter tension × temps sur les sondes LibreCircuit.
 */
import type { HackCable } from "../src/main";
import { hcI18n } from "../src/ui/i18n/instance";
import { FloatingPanel } from "../src/ui/components";

const REFRESH_MS = 50;
const COLORS = ["#5ec8ff", "#ffc14d", "#c59bff", "#6ddea8", "#ff8a7a", "#e0e0e0"];

type WindowMs = 2000 | 5000 | 10000;

/**
 * Modale canvas type oscilloscope pour les sondes (`attachProbe`).
 */
export function setupSimProbePanel(
    hackCable: HackCable,
    signal: AbortSignal,
): {
    refreshI18n: () => void;
    setVisible: (v: boolean) => void;
    isVisible: () => boolean;
    /** Attache / retire une sonde depuis le panneau broches. */
    toggleProbe: (boardId: string, pinKey: string) => boolean;
} {
    let visible = false;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let probeUnsub: (() => void) | undefined;
    let windowMs: WindowMs = 5000;
    let autoAttachD13 = true;

    const t = (k: string) => hcI18n.t(k, { ns: "common" });

    const panel = new FloatingPanel({
        id: "sim-probe-dialog",
        classPrefix: "hackCable-sim-probe",
        initialPosition: { x: 40, y: 100 },
        signal,
        onClose: () => {
            setVisible(false);
            panel.element.dispatchEvent(new CustomEvent("hackcable:sim-probe-closed", { bubbles: true }));
        },
    });
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "hackCable-sim-probe-tool";
    panel.addHeaderTool(clearBtn);

    const content = document.createElement("template");
    content.innerHTML = `
            <div class="hackCable-sim-probe-toolbar">
                <label class="hackCable-sim-probe-win">
                    <span id="sim-probe-win-label"></span>
                    <select id="sim-probe-window">
                        <option value="2000">2 s</option>
                        <option value="5000" selected>5 s</option>
                        <option value="10000">10 s</option>
                    </select>
                </label>
                <label class="hackCable-sim-probe-auto">
                    <input type="checkbox" id="sim-probe-auto-d13" checked />
                    <span id="sim-probe-auto-label"></span>
                </label>
            </div>
            <p id="sim-probe-dialog-hint" class="hackCable-sim-probe-hint"></p>
            <canvas id="sim-probe-canvas" width="480" height="200"></canvas>
            <ul id="sim-probe-legend" class="hackCable-sim-probe-legend"></ul>
        `;
    panel.append(content.content);

    const root = panel.element;
    const hintEl = root.querySelector("#sim-probe-dialog-hint");
    const winLabel = root.querySelector("#sim-probe-win-label");
    const autoLabel = root.querySelector("#sim-probe-auto-label");
    const winSelect = root.querySelector("#sim-probe-window");
    const autoD13 = root.querySelector("#sim-probe-auto-d13");
    const canvas = root.querySelector("#sim-probe-canvas");
    const legend = root.querySelector("#sim-probe-legend");

    const refreshI18n = () => {
        panel.setTitle(t("web.simProbeTitle"));
        panel.setCloseLabel(t("web.simProbeClose"));
        if (hintEl) hintEl.textContent = t("web.simProbeHint");
        if (winLabel) winLabel.textContent = t("web.simProbeWindow");
        if (autoLabel) autoLabel.textContent = t("web.simProbeAutoD13");
        clearBtn.textContent = t("web.simProbeClear");
    };

    const toggleProbe = (boardId: string, pinKey: string): boolean => {
        const attached = hackCable.simulation.toggleProbe(boardId, pinKey);
        paint();
        return attached;
    };

    const ensureDefaultProbes = () => {
        if (!autoAttachD13) return;
        for (const figureId of hackCable.simulation.activeBoardIds()) {
            const id = `${figureId}:D13`;
            if (!hackCable.simulation.probes.get(id)) {
                hackCable.simulation.attachProbe(figureId, "D13", "D13");
            }
        }
    };

    const paintLegend = () => {
        if (!(legend instanceof HTMLElement)) return;
        legend.replaceChildren();
        const probes = hackCable.simulation.probes.list();
        probes.forEach((probe, i) => {
            const li = document.createElement("li");
            li.className = "hackCable-sim-probe-legend-item";
            const swatch = document.createElement("span");
            swatch.className = "hackCable-sim-probe-swatch";
            swatch.style.background = COLORS[i % COLORS.length] ?? COLORS[0];
            const name = document.createElement("span");
            name.textContent = probe.label || probe.id;
            const samples = probe.samples();
            const last = samples[samples.length - 1];
            const val = document.createElement("span");
            val.className = "hackCable-sim-probe-val";
            val.textContent = last ? `${last.volts.toFixed(2)} V` : "—";
            const rm = document.createElement("button");
            rm.type = "button";
            rm.className = "hackCable-sim-probe-detach";
            rm.textContent = "×";
            rm.title = t("web.simProbeDetach");
            rm.addEventListener("click", () => {
                hackCable.simulation.probes.detach(probe.id);
                paint();
            });
            li.append(swatch, name, val, rm);
            legend.appendChild(li);
        });
    };

    const paint = () => {
        if (!(canvas instanceof HTMLCanvasElement)) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        const cssW = canvas.clientWidth || 480;
        const cssH = 200;
        if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
            canvas.width = Math.floor(cssW * dpr);
            canvas.height = Math.floor(cssH * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const w = cssW;
        const h = cssH;

        ctx.fillStyle = "#0d1117";
        ctx.fillRect(0, 0, w, h);

        const padL = 36;
        const padR = 8;
        const padT = 8;
        const padB = 22;
        const plotW = w - padL - padR;
        const plotH = h - padT - padB;

        // Grille
        ctx.strokeStyle = "#21262d";
        ctx.lineWidth = 1;
        for (let v = 0; v <= 5; v++) {
            const y = padT + plotH - (v / 5) * plotH;
            ctx.beginPath();
            ctx.moveTo(padL, y);
            ctx.lineTo(padL + plotW, y);
            ctx.stroke();
            ctx.fillStyle = "#8b949e";
            ctx.font = "11px ui-monospace, monospace";
            ctx.fillText(`${v}V`, 4, y + 3);
        }
        for (let i = 0; i <= 4; i++) {
            const x = padL + (i / 4) * plotW;
            ctx.beginPath();
            ctx.moveTo(x, padT);
            ctx.lineTo(x, padT + plotH);
            ctx.stroke();
        }

        ctx.strokeStyle = "#30363d";
        ctx.strokeRect(padL, padT, plotW, plotH);

        ensureDefaultProbes();
        const probes = hackCable.simulation.probes.list();
        if (probes.length === 0) {
            ctx.fillStyle = "#8b949e";
            ctx.fillText(t("web.simProbeEmpty"), padL + 12, padT + plotH / 2);
            paintLegend();
            return;
        }

        const now = performance.now();
        const tMin = now - windowMs;

        probes.forEach((probe, pi) => {
            const samples = probe.samples().filter((s) => s.tMs >= tMin);
            if (samples.length < 2) return;
            ctx.strokeStyle = COLORS[pi % COLORS.length] ?? COLORS[0];
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            samples.forEach((s, i) => {
                const x = padL + ((s.tMs - tMin) / windowMs) * plotW;
                const y = padT + plotH - (Math.min(5, Math.max(0, s.volts)) / 5) * plotH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.stroke();
        });

        ctx.fillStyle = "#8b949e";
        ctx.font = "10px ui-monospace, monospace";
        ctx.fillText(`−${windowMs / 1000}s`, padL, h - 6);
        ctx.fillText("0", padL + plotW - 8, h - 6);

        paintLegend();
    };

    const stopPoll = () => {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = undefined;
        }
        probeUnsub?.();
        probeUnsub = undefined;
    };

    const startPoll = () => {
        stopPoll();
        probeUnsub = hackCable.simulation.onProbeSample(() => {
            if (visible) paint();
        });
        pollTimer = setInterval(paint, REFRESH_MS);
        paint();
    };

    const setVisible = (v: boolean) => {
        visible = v;
        if (v) {
            panel.show();
            ensureDefaultProbes();
            refreshI18n();
            startPoll();
        } else {
            panel.hide();
            stopPoll();
        }
    };

    clearBtn.addEventListener(
        "click",
        () => {
            hackCable.simulation.probes.clearAll();
            paint();
        },
        { signal },
    );

    winSelect?.addEventListener(
        "change",
        () => {
            if (!(winSelect instanceof HTMLSelectElement)) return;
            const n = Number(winSelect.value);
            if (n === 2000 || n === 5000 || n === 10000) windowMs = n;
            paint();
        },
        { signal },
    );

    autoD13?.addEventListener(
        "change",
        () => {
            autoAttachD13 = autoD13 instanceof HTMLInputElement && autoD13.checked;
            if (autoAttachD13) ensureDefaultProbes();
            paint();
        },
        { signal },
    );

    const onPinProbe = (ev: Event) => {
        const detail = (ev as CustomEvent<{ boardId?: string; pinKey?: string }>).detail;
        if (!detail?.boardId || !detail?.pinKey) return;
        toggleProbe(detail.boardId, detail.pinKey);
        if (!visible) setVisible(true);
    };
    document.addEventListener("hackcable:toggle-probe", onPinProbe);

    signal.addEventListener("abort", () => {
        stopPoll();
        document.removeEventListener("hackcable:toggle-probe", onPinProbe);
    });

    refreshI18n();

    return {
        refreshI18n,
        setVisible,
        isVisible: () => visible,
        toggleProbe,
    };
}
