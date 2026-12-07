/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Fichier image (SVG ou raster) → markup `<svg>` d’une pièce Perso.
 */

export const MAX_USER_PART_IMAGE_BYTES = 2 * 1024 * 1024;

export type SvgFileErrorCode = "tooLarge" | "invalidSvg" | "unsupported" | "readFailed";

/** Échec de conversion ; `code` permet à l’UI de traduire le message. */
export class SvgFileError extends Error {
    constructor(readonly code: SvgFileErrorCode) {
        super(`SVG file error: ${code}`);
        this.name = "SvgFileError";
    }
}

function isSvgFile(file: File): boolean {
    return file.type === "image/svg+xml"
        || file.type === "text/xml"
        || file.type === "application/xml"
        || file.name.toLowerCase().endsWith(".svg");
}

function isRasterFile(file: File): boolean {
    return file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
}

/**
 * Lit un SVG (markup conservé dès `<svg`) ou embarque une image raster en data URL.
 * @throws {SvgFileError}
 */
export async function fileToSvgMarkup(file: File): Promise<string> {
    if (file.size > MAX_USER_PART_IMAGE_BYTES) throw new SvgFileError("tooLarge");
    if (isSvgFile(file)) {
        const text = (await file.text()).trim();
        const start = text.search(/<svg\b/i);
        if (start < 0) throw new SvgFileError("invalidSvg");
        return text.slice(start);
    }
    if (!isRasterFile(file)) throw new SvgFileError("unsupported");

    const dataUrl = await readFileAsDataUrl(file);
    const { width, height } = await measureImage(dataUrl);
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${dataUrl}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/></svg>`;
}

function readFileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener("load", () => resolve(String(reader.result ?? "")));
        reader.addEventListener("error", () => reject(new SvgFileError("readFailed")));
        reader.readAsDataURL(file);
    });
}

function measureImage(dataUrl: string): Promise<{ width: number; height: number }> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.addEventListener("load", () => resolve({ width: img.naturalWidth || 64, height: img.naturalHeight || 64 }));
        img.addEventListener("error", () => reject(new SvgFileError("readFailed")));
        img.src = dataUrl;
    });
}
