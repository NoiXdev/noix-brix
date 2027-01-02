import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { claimDrop, claimedDrop, trackDragPresence, type DragPresence } from '@noix-dev/brix-core';
import { consumerFirst, type OwnListener } from '../../lib/consumerFirst';

/** Calls a listener as Vue binds one: a function, or an array of them. */
function hand(listener: OwnListener | undefined, event: Event): void {
    if (typeof listener === 'function') listener(event);
    else for (const each of listener ?? []) hand(each, event);
}

/**
 * A navigation row as a drop target: `bind` adds its listeners to the row's attributes, each after
 * the consumer's own, and `marked` says whether it is marked. Without a `canDrop` the attributes
 * stay as they are.
 */
export function useRowDrop(
    canDrop: () => ((event: DragEvent) => boolean) | undefined,
    name: () => string,
): { marked: Ref<boolean>; bind: (attrs: Record<string, unknown>) => Record<string, unknown> } {
    const marked = ref(false);
    let presence: DragPresence | null = null;

    function end(): void {
        presence?.reset();
        marked.value = false;
    }
    watch(
        marked,
        (on) => {
            if (on) document.addEventListener('dragend', end, true);
            else document.removeEventListener('dragend', end, true);
        },
        { flush: 'sync' },
    );
    watch(
        () => canDrop() === undefined,
        (off) => {
            if (off) end();
        },
    );
    onBeforeUnmount(end);

    function hover(given: Event, entering: boolean): void {
        const event = given as DragEvent;
        presence ??= trackDragPresence(() => {
            marked.value = false;
        });
        if (entering) presence.enter();
        else presence.over();
        // Something inside the row, or the consumer's own handler, has answered this drag.
        if (claimedDrop(event) !== null || event.defaultPrevented) {
            marked.value = false;
            return;
        }
        if (canDrop()?.(event) === true) {
            event.preventDefault();
            claimDrop(event, name());
            marked.value = true;
            return;
        }
        marked.value = false;
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    }

    function bind(attrs: Record<string, unknown>): Record<string, unknown> {
        if (canDrop() === undefined) return attrs;
        const own = attrs.onDrop as OwnListener | undefined;
        return {
            ...consumerFirst(attrs, {
                onDragenter: (event) => hover(event, true),
                onDragover: (event) => hover(event, false),
                onDragleave: () => presence?.leave(),
            }),
            // The consumer hears a drop the row took and no other, so the row answers first.
            onDrop: (given: Event) => {
                const event = given as DragEvent;
                const took = marked.value && claimedDrop(event) === null && !event.defaultPrevented;
                end();
                if (!took) return;
                event.preventDefault();
                claimDrop(event, name());
                hand(own, event);
            },
        };
    }
    return { marked, bind };
}
