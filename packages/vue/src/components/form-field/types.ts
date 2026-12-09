/**
 * `default` is the sentence-case label of a dense screen. `caps` is the small uppercase
 * label of an entry surface.
 */
export type FormFieldLabelVariant = 'default' | 'caps';

/**
 * What a `FormField` hands its control: the default slot's props in Vue, the argument of the
 * `children` function in React.
 */
export interface FormFieldSlotProps {
    /** The id the label points at. */
    id: string;
    /** The ids of the hint, the note and the error, in that order; `undefined` with none. */
    describedBy: string | undefined;
    /** The field's `required`. Bind it as the native `required` only to ask for the browser's own validation. */
    required: boolean;
    /** `true` while an error shows. */
    invalid: boolean;
    /** The field's `disabled`. */
    disabled: boolean;
    /**
     * The attributes a control binds whole (`v-bind="attrs"`, `{...field.attrs}`). Every key but
     * `id` is left out while it does not apply. `aria-labelledby` names the field's label and is
     * there while a label is drawn, so a group (`RadioGroup`, `ChoiceCards`), which no `<label
     * for>` can name, is named by it too. It outranks a control's own `aria-label` in the name,
     * where a `<label for>` does not: a control that names itself more precisely leaves
     * `aria-labelledby` out of what it binds.
     */
    attrs: {
        id: string;
        'aria-labelledby'?: string;
        'aria-describedby'?: string;
        'aria-invalid'?: 'true';
        'aria-required'?: 'true';
        disabled?: true;
    };
}
