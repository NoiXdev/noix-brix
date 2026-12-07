import { getToasts, subscribeToasts, type ToastItem } from '@noix-dev/brix-core';
import { readonly, shallowRef, type Ref } from 'vue';

/**
 * Module-level on purpose, like the store it mirrors: one ref per app bundle. It is fed by a
 * single subscription taken the first time anything asks for the toasts, so a bundle that never
 * renders a host never subscribes.
 */
const items = shallowRef<readonly ToastItem[]>([]);
let subscribed = false;

/**
 * The queued toasts, newest first, as a read-only ref that follows the shared toast queue, for an
 * application that draws or counts them itself.
 *
 * A push trims the queue to three entries, keeping every running task, so running tasks can hold
 * it above three.
 */
export function useToasts(): Readonly<Ref<readonly ToastItem[]>> {
    if (!subscribed) {
        subscribed = true;
        items.value = getToasts();
        subscribeToasts(() => {
            items.value = getToasts();
        });
    }

    return readonly(items);
}
