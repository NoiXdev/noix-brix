import { mergeFamilyLabels, type UiLabels } from '@noix-dev/brix-core';
import { computed, type ComputedRef } from 'vue';
import { useLabelOverrides } from './labelOverrides';

/**
 * One family's labels: its defaults with the overrides in force laid over them, exactly the
 * family's keys. Reactive: a provider whose source changes updates every reader below it.
 */
export function useFamilyLabels<T extends Partial<UiLabels>>(
    defaults: Readonly<T>,
): ComputedRef<T> {
    const overrides = useLabelOverrides();

    return computed(() => mergeFamilyLabels(defaults, overrides.value));
}
