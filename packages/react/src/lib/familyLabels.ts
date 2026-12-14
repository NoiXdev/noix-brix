import { mergeFamilyLabels, type UiLabels } from '@noix-dev/brix-core';
import { useMemo } from 'react';
import { useLabelOverrides } from './labelOverrides';

/**
 * One family's labels: its defaults with the overrides in force laid over them, exactly the
 * family's keys. Memoised on the overrides object and the defaults, so a re-render that changes
 * neither returns the same object, and a provider re-rendered with other labels gives a new one.
 *
 * Pass a module-level constant (a family's `…_LABELS`), never an inline object literal: a new
 * `defaults` object on every render defeats the memo and merges again on every render.
 */
export function useFamilyLabels<T extends Partial<UiLabels>>(defaults: Readonly<T>): T {
    const overrides = useLabelOverrides();

    return useMemo(() => mergeFamilyLabels(defaults, overrides), [defaults, overrides]);
}
