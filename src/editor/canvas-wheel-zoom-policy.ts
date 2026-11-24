/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Zoom molette façon Blockly (sans Shift).
 *
 * Responsabilités :
 * - Étendre `WheelZoomPolicy` draw2d (zoom centré curseur)
 * - Zoomer à la molette seule ; Alt+molette reste le scroll horizontal
 */
import draw2d from "draw2d";
import { isAltWheelModifier } from "./canvas-viewport";

/**
 * Molette = zoom (comme Blockly `zoom.wheel`), sans exiger Shift.
 * Alt+molette : laisser l’écouteur viewport gérer le scroll horizontal.
 */
export const hackCableWheelZoomPolicy = draw2d.policy.canvas.WheelZoomPolicy.extend({
    NAME: "HackCableWheelZoomPolicy",

    onMouseWheel(
        wheelDelta: number,
        x: number,
        y: number,
        _shiftKey: boolean,
        ctrlKey: boolean,
    ) {
        if (isAltWheelModifier()) {
            return true;
        }
        // draw2d n’active le zoom que si shiftKey === true ; on force ce mode.
        return draw2d.policy.canvas.WheelZoomPolicy.prototype.onMouseWheel.call(
            this,
            wheelDelta,
            x,
            y,
            true,
            ctrlKey,
        );
    },
});
