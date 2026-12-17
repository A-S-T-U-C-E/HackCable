/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Périphériques I²C : LCD (PCF8574), SSD1306, PCA9685, DS1307, MPU6050, EEPROM 24Cxx.
 */
import {
    Ds1307Device,
    type Eeprom24cChip,
    I2cAddressAlias,
    Lcd1602I2cDevice,
    lcdI2cAliasAddress,
    Mpu6050Device,
    Pca9685Device,
    Ssd1306Device,
    type I2cDevice,
    type WorkerDeviceState,
} from "librecircuit";
import type { Pca9685Element } from "../../../panels/pca9685-element";
import { BaseBinding, type BridgeServices, type DeviceBinding } from "../binding";
import type { McuDrive } from "../mcu-drive";
import { clamp, wheelControl } from "../wheel-control";

/** Esclave I²C branché sur le bus de la carte pendant la liaison. */
abstract class I2cBinding<D extends I2cDevice> extends BaseBinding implements DeviceBinding {
    constructor(
        services: BridgeServices,
        mcu: McuDrive,
        figureId: string,
        readonly device: D,
        private readonly aliases: readonly I2cDevice[] = [],
    ) {
        super(services, mcu, figureId);
    }

    attach(): void {
        this.mcu.attachI2c(this.device);
        for (const alias of this.aliases) this.mcu.attachI2c(alias);
    }

    detach(): void {
        this.mcu.detachI2c(this.device.address);
        for (const alias of this.aliases) this.mcu.detachI2c(alias.address);
    }
}

/** EEPROM 24Cxx : un esclave par bloc (0x50…0x57), mémoire conservée entre les reconstructions. */
export class Eeprom24cBinding extends I2cBinding<I2cDevice> {
    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, chip: Eeprom24cChip, baseAddress: number) {
        const [first, ...blocks] = chip.devices(baseAddress);
        super(services, mcu, figureId, first!, blocks);
    }
}

type LcdOverlay = { text?: string; backlight?: boolean };

/** LCD 16×2 / 20×4 en I²C (alias 0x27 ↔ 0x3F sur le même cœur). */
export class LcdI2cBinding extends I2cBinding<Lcd1602I2cDevice> {
    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, address: number, private readonly cols: number, private readonly rows: number) {
        const device = new Lcd1602I2cDevice(address, cols, rows);
        const aliasAddress = lcdI2cAliasAddress(address);
        super(services, mcu, figureId, device, aliasAddress !== undefined ? [new I2cAddressAlias(aliasAddress, device)] : []);
    }

    poll(): void {
        this.show(this.device.lines, this.device.backlight);
    }

    applyWorkerState(state: WorkerDeviceState): void {
        if (state.kind !== "lcd1602" || state.boardId !== this.mcu.figureId || state.address !== this.device.address) return;
        this.show(state.lines, state.backlight);
    }

    reset(): void {
        const el = this.overlay<LcdOverlay>();
        if (!el) return;
        el.text = " ".repeat(this.cols * this.rows);
        el.backlight = true;
    }

    private show(lines: readonly string[], backlight: boolean): void {
        const el = this.overlay<LcdOverlay>();
        if (!el) return;
        el.text = lines.join("");
        el.backlight = backlight;
    }
}

type OledOverlay = { imageData?: ImageData; redraw?: () => void };
type Ssd1306Frame = Pick<Ssd1306Device, "width" | "height" | "framebuffer" | "isDisplayOn">;

export class OledBinding extends I2cBinding<Ssd1306Device> {
    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, address: number) {
        super(services, mcu, figureId, new Ssd1306Device(address));
    }

    poll(): void {
        if (!this.device.isDirty) return;
        if (this.paint(this.device)) this.device.clearDirty();
    }

    applyWorkerState(state: WorkerDeviceState): void {
        if (state.kind !== "ssd1306" || state.boardId !== this.mcu.figureId || state.address !== this.device.address) return;
        this.paint({ width: state.width, height: state.height, framebuffer: state.framebuffer, isDisplayOn: state.displayOn });
    }

    reset(): void {
        const el = this.overlay<OledOverlay>();
        if (!(el?.imageData instanceof ImageData)) return;
        el.imageData.data.fill(0);
        el.redraw?.();
    }

    private paint(frame: Ssd1306Frame): boolean {
        const el = this.overlay<OledOverlay>();
        if (!el?.imageData) return false;
        paintSsd1306Frame(frame, el.imageData);
        el.redraw?.();
        return true;
    }
}

export class Pca9685Binding extends I2cBinding<Pca9685Device> {
    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, address: number) {
        super(services, mcu, figureId, new Pca9685Device(address));
    }

    poll(): void {
        const pca = this.overlay<Pca9685Element>();
        if (!pca) return;
        if (!pca.angles || pca.angles.length !== 16) pca.angles = Array.from({ length: 16 }, () => 0);
        for (let ch = 0; ch < 16; ch++) pca.angles[ch] = this.device.channelServoAngleDeg(ch);
        pca.refresh();
    }
}

/**
 * Horloge temps réel : avance à l’horloge murale, propre à chaque module.
 * Le `device` reçu est persistant (l’heure survit au recâblage).
 */
export class Ds1307Binding extends I2cBinding<Ds1307Device> {
    private lastWallMs: number | undefined;

    poll(): void {
        const now = performance.now();
        this.lastWallMs ??= now;
        const elapsed = now - this.lastWallMs;
        if (elapsed >= 1000) {
            const ticks = Math.min(5, Math.floor(elapsed / 1000));
            this.device.tickSeconds(ticks);
            this.lastWallMs += ticks * 1000;
        }
        const el = this.overlay<{ timeLabel?: string; title?: string }>();
        if (!el) return;
        el.timeLabel = this.device.timeLabel;
        if (el.title !== undefined) el.title = `DS1307 ${this.device.timeLabel}`;
    }
}

type TiltOverlay = { value?: number; min?: number; max?: number; led1?: boolean; title?: string };

/** Accéléromètre : inclinaison réglée à la molette (axe X). */
export class Mpu6050Binding extends I2cBinding<Mpu6050Device> {
    readonly hitTarget = true;
    private unwheel: (() => void) | undefined;

    constructor(services: BridgeServices, mcu: McuDrive, figureId: string, address: number, private readonly element: HTMLElement) {
        super(services, mcu, figureId, new Mpu6050Device(address));
        const el = element as TiltOverlay;
        if (el.value === undefined) el.value = 0;
        el.min = -90;
        el.max = 90;
    }

    attach(): void {
        super.attach();
        this.unwheel = wheelControl(this.element, "Molette : inclinaison MPU6050 (°)", (direction) => {
            const el = this.element as TiltOverlay;
            el.value = clamp(Number(el.value ?? 0) + direction * 2, Number(el.min ?? -90), Number(el.max ?? 90));
        });
    }

    detach(): void {
        super.detach();
        this.unwheel?.();
        this.unwheel = undefined;
    }

    poll(): void {
        const el = this.element as TiltOverlay;
        const tiltDeg = Number(el.value ?? 0);
        const ax = Math.round((tiltDeg / 90) * 16384);
        const az = Math.round(Math.sqrt(Math.max(0, 16384 ** 2 - ax ** 2)));
        this.device.setMotion({ x: ax, y: 0, z: az });
        el.led1 = true;
        el.title = `MPU6050 tilt ${Math.round(tiltDeg)}°`;
    }
}

/** Convertit le framebuffer page-mode SSD1306 → ImageData RGBA Wokwi. */
function paintSsd1306Frame(frame: Ssd1306Frame, imageData: ImageData): void {
    const { width: w, height: h, framebuffer, isDisplayOn: on } = frame;
    const data = imageData.data;
    for (let page = 0; page < Math.ceil(h / 8); page++) {
        for (let x = 0; x < w; x++) {
            const byte = framebuffer[page * w + x] ?? 0;
            for (let bit = 0; bit < 8; bit++) {
                const y = page * 8 + bit;
                if (y >= h) continue;
                const i = (y * w + x) * 4;
                const lit = on && ((byte >> bit) & 1) !== 0;
                data[i] = lit ? 160 : 0;
                data[i + 1] = lit ? 220 : 0;
                data[i + 2] = lit ? 255 : 0;
                data[i + 3] = 255;
            }
        }
    }
}
