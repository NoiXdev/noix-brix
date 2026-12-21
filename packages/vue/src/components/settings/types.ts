import type { FormFieldSlotProps } from '../form-field/types';

/**
 * What a `SettingsRow` hands its control: the default slot's props in Vue, the argument of the
 * `children` function in React.
 */
export interface SettingsRowSlotProps {
    /** The control's id, which the label points at unless the row is a `group` or `namesItself`. */
    id: string;
    /**
     * The label's own id, for a control no `<label for>` names (a switch, a group); not for a
     * control that names itself, which `aria-labelledby` would rename.
     */
    labelId: string;
    /** The ids of the hint and the error, in that order; `undefined` with neither. */
    describedBy: string | undefined;
    /** `true` while an error shows. */
    invalid: boolean;
    /**
     * The attributes a control binds whole (`v-bind="attrs"`, `{...field.attrs}`), in the shape a
     * `FormField` hands its control: `id`, `aria-labelledby` naming the label (left out with
     * `namesItself`, so the control keeps its own name), and `aria-describedby` and
     * `aria-invalid` only while they apply.
     */
    attrs: FormFieldSlotProps['attrs'];
}
