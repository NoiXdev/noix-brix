import { getToasts, subscribeToasts, type ToastItem } from '@noix-dev/brix-core';
import { useSyncExternalStore } from 'react';

/** The live toasts, newest first, at most `TOAST_MAX`. Re-renders when the core store changes. */
export function useToasts(): readonly ToastItem[] {
    return useSyncExternalStore(subscribeToasts, getToasts, getToasts);
}
