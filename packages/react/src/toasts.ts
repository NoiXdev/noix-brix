import { getToasts, subscribeToasts, type ToastItem } from '@noix-dev/brix-core';
import { useSyncExternalStore } from 'react';

/**
 * The queued toasts, newest first, read from the shared toast queue so that the calling component
 * re-renders when it changes, for an application that draws or counts them itself.
 *
 * A push trims the queue to three entries, keeping every running task, so running tasks can hold
 * it above three.
 */
export function useToasts(): readonly ToastItem[] {
    return useSyncExternalStore(subscribeToasts, getToasts, getToasts);
}
