export type ToastKind = 'success' | 'error';

export interface ToastLink {
    /** A `RouteLocationRaw`; typed loosely because this package does not depend on vue-router. */
    to: unknown;
    label?: string;
}

export interface ToastItem {
    id: number;
    kind: ToastKind;
    title: string;
    /**
     * `null` for a success, and for an error that was given no words of its own. The host
     * words that fallback from the label contract (`writeError`), so it follows the
     * application's language and this module stays free of copy.
     */
    message: string | null;
    link: ToastLink | null;
}

/**
 * How long a success stays up. Errors stay until closed, and so does a success that carries a
 * `link`: the host's viewport is teleported to `body`, which puts the link among the last tab
 * stops on the page, and a clock this short expires before a keyboard user can reach it. The
 * host's `arm` holds the reasoning.
 */
export const TOAST_SUCCESS_MS = 6_000;
export const TOAST_MAX = 3;

/**
 * Module-level on purpose: one queue per app bundle, shared by every caller and the one host.
 * The array is replaced, never mutated, so a reader can compare snapshots by identity.
 */
let items: readonly ToastItem[] = [];
const listeners = new Set<() => void>();

function publish(next: readonly ToastItem[]): void {
    items = next;
    for (const listener of [...listeners]) {
        listener();
    }
}
// Never reset, not even by `clear`: an id is what a host's timer is keyed on, and an id handed out
// twice would let a timer armed for one entry dismiss another.
let nextId = 1;

function push(item: Omit<ToastItem, 'id'>): void {
    // Newest first; whatever falls beyond the limit is the oldest.
    publish([{ id: nextId++, ...item }, ...items].slice(0, TOAST_MAX));
}

export const toast = {
    success(title: string, link: ToastLink | null = null): void {
        push({ kind: 'success', title, message: null, link });
    },
    error(title: string, message: string | null = null): void {
        push({ kind: 'error', title, message, link: null });
    },
    dismiss(id: number): void {
        // An id that is already gone changes nothing, and must not hand watchers a new array.
        if (items.some((item) => item.id === id)) {
            publish(items.filter((item) => item.id !== id));
        }
    },
    clear(): void {
        // An empty queue changes nothing, and must not wake a subscriber.
        if (items.length > 0) {
            publish([]);
        }
    },
};

/** The live toasts, newest first, at most {@link TOAST_MAX}; the same array until the queue changes. */
export function getToasts(): readonly ToastItem[] {
    return items;
}

/** Calls `listener` after every change to the queue. Returns the function that stops it. */
export function subscribeToasts(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

/** The message of an error body when it carries one, else `null` (the host words the fallback). */
export function apiErrorMessage(error: unknown): string | null {
    if (typeof error === 'object' && error !== null && 'message' in error) {
        const message = (error as { message: unknown }).message;
        if (typeof message === 'string' && message !== '') {
            return message;
        }
    }

    return null;
}
