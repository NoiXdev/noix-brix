import { computed, inject, onBeforeUnmount, onMounted, provide, shallowRef } from 'vue';
import type { InjectionKey } from 'vue';

/** Called by a label as it mounts; what it returns is called as the label goes. */
type AddLabel = () => () => void;

const GROUP_LABEL: InjectionKey<AddLabel> = Symbol('brix-menu-group-label');

/**
 * What a group writes over the engine's own attributes. The engine points every group's
 * `aria-labelledby` at a label, also where there is none, and an id nothing carries takes the
 * place of an `aria-label` the caller gave. So the reference is taken off until a `MenuLabel`
 * inside the group has mounted.
 */
export function useGroupName() {
    const labels = shallowRef(0);
    provide(GROUP_LABEL, () => {
        labels.value += 1;
        return () => {
            labels.value -= 1;
        };
    });
    return computed(() => (labels.value > 0 ? {} : { 'aria-labelledby': undefined }));
}

/** Tells the group around a label, where there is one, that it has a name. */
export function useNamesGroup(): void {
    const add = inject(GROUP_LABEL, null);
    let remove: (() => void) | undefined;
    onMounted(() => {
        remove = add?.();
    });
    onBeforeUnmount(() => remove?.());
}
