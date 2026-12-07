/**
 * @license AGPL-3.0-or-later
 * Copyright (c) 2024-2026 Sébastien Canet / A-S-T-U-C-E
 * https://github.com/A-S-T-U-C-E/HackCable
 *
 * @file Émetteur d’événements typé par une table `{ nom: charge utile }`.
 */

type Listener<T> = (payload: T) => void;

export class TypedEmitter<M extends object> {
    private readonly listeners = new Map<keyof M, Set<Listener<never>>>();

    /** @returns Fonction de désabonnement. */
    on<K extends keyof M>(type: K, listener: Listener<M[K]>): () => void {
        let set = this.listeners.get(type);
        if (!set) {
            set = new Set();
            this.listeners.set(type, set);
        }
        set.add(listener as Listener<never>);
        return () => this.off(type, listener);
    }

    once<K extends keyof M>(type: K, listener: Listener<M[K]>): () => void {
        const off = this.on(type, (payload) => {
            off();
            listener(payload);
        });
        return off;
    }

    off<K extends keyof M>(type: K, listener: Listener<M[K]>): void {
        this.listeners.get(type)?.delete(listener as Listener<never>);
    }

    /**
     * Un écouteur qui lève n’empêche pas les suivants d’être appelés.
     * Itère sur une copie : un écouteur ajouté pendant l’émission attend la suivante.
     */
    emit<K extends keyof M>(type: K, payload: M[K]): void {
        for (const listener of Array.from(this.listeners.get(type) ?? [])) {
            try {
                (listener as Listener<M[K]>)(payload);
            } catch (error) {
                console.error(`[HackCable] écouteur « ${String(type)} » :`, error);
            }
        }
    }

    listenerCount(type: keyof M): number {
        return this.listeners.get(type)?.size ?? 0;
    }
}
