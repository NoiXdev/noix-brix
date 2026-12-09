import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';

/**
 * A value the parent may own, held as the React package's `useControllableState` holds it with
 * `latch`. While the parent has never given a defined value the component keeps its own, which a
 * change writes. Once the parent has given one, the parent owns the value from then on: a change
 * writes nothing here, and a later `undefined` is shown as a value of its own (nothing chosen,
 * not pressed) rather than handing back whatever the component last held. Private to the package.
 */
export function latchedModel<T>(
    given: () => T | undefined,
    start: T | undefined = undefined,
): { current: ComputedRef<T | undefined>; set: (next: T) => void } {
    const own = ref(start) as Ref<T | undefined>;
    const latched = ref(given() !== undefined);
    watch(
        given,
        (next) => {
            if (next !== undefined) latched.value = true;
        },
        { flush: 'sync' },
    );
    const controlled = computed(() => latched.value || given() !== undefined);
    const current = computed(() => (controlled.value ? given() : own.value));
    function set(next: T): void {
        if (!controlled.value) own.value = next;
    }
    return { current, set };
}
