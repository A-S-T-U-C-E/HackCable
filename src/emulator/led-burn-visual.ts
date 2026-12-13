/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Compat : réexporte le feedback LED via {@link component-fault-visual}.
 */
export {
    setLedBurnedVisual,
    setComponentFaultVisual,
    SIM_FAULT_CLASS,
    type SimFaultKind,
    type SimFaultVisual,
} from "./component-fault-visual";
