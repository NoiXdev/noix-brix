import { ref, watch, type Ref } from 'vue';
import { DATE_PICKER_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { registerDateField } from './dateFieldGuard';

/**
 * The state every date picker keeps around its `DateField`: whether the calendar is open, and
 * the component's own error, mirrored into the input's native validity.
 *
 * The validity is set synchronously from here rather than inside `DateField`: a prop reaches
 * the field only on its next render, and an Enter that commits invalid text must block the
 * browser's implicit submit, which follows the keydown at once.
 *
 * The validity message is `message()` when the picker gives one (the error worded for its typed
 * format), else the `dateInvalid` label.
 *
 * The field also registers with a host's date field guard, if one is provided (see
 * `dateFieldGuard.ts`): `reseed` re-shows the model and drops the error when the host resets.
 */
export function useDateField(
    input: () => HTMLInputElement | null | undefined,
    reseed: () => void,
    message?: () => string,
): {
    open: Ref<boolean>;
    error: Ref<boolean>;
} {
    const labels = useFamilyLabels(DATE_PICKER_LABELS);
    const open = ref(false);
    /** Only the component's own parse or min/max error; a parent's aria-invalid is separate. */
    const error = ref(false);

    watch(
        [error, () => message?.() ?? labels.value.dateInvalid],
        ([invalid, message]) => input()?.setCustomValidity(invalid ? message : ''),
        { flush: 'sync' },
    );

    registerDateField({ error, input, reseed });

    return { open, error };
}
