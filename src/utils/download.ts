/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Téléchargements côté navigateur (JSON, blob, data URL).
 */

/**
 * Crée un lien temporaire et déclenche le téléchargement.
 * @param filename - Nom de fichier proposé au navigateur.
 * @param href - URL (`blob:` ou `data:`).
 */
function triggerDownload(filename: string, href: string): void {
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
}

/**
 * Télécharge un blob via une URL objet révoquée aussitôt.
 * @param filename - Nom de fichier de destination.
 * @param blob - Contenu à télécharger.
 */
export function downloadBlob(filename: string, blob: Blob): void {
    const url = URL.createObjectURL(blob);
    try {
        triggerDownload(filename, url);
    } finally {
        URL.revokeObjectURL(url);
    }
}

/**
 * Télécharge du texte brut ou déjà sérialisé.
 * @param filename - Nom de fichier de destination.
 * @param text - Contenu texte.
 * @param mimeType - Type MIME (défaut JSON UTF-8).
 */
export function downloadText(filename: string, text: string, mimeType = "application/json;charset=utf-8"): void {
    downloadBlob(filename, new Blob([text], { type: mimeType }));
}

/**
 * Télécharge un objet sérialisé en JSON indenté.
 * @param filename - Nom de fichier de destination.
 * @param data - Données sérialisables.
 */
export function downloadJsonFile(filename: string, data: unknown): void {
    downloadText(filename, JSON.stringify(data, null, 2));
}

/**
 * Télécharge une data URL (ex. PNG en base64).
 * @param filename - Nom de fichier de destination.
 * @param dataUrl - URL de données.
 */
export function downloadDataUrl(filename: string, dataUrl: string): void {
    triggerDownload(filename, dataUrl);
}
