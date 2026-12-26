// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { FormFieldLabelVariant } from './types';

export interface FormFieldProps {
    /** The label's text; it names the control. Without it no label is drawn. */
    label?: string;
    /** The id handed to the control; generated when not given. It is not put on anything itself. */
    id?: string;
    /** A validation message under the control, announced with it as an alert, below the hint. */
    error?: string;
    /** A line under the control, announced with it; it stays while an error shows. */
    hint?: string;
    /** Draws an asterisk after the label and hands `required` to the control. */
    required?: boolean;
    /**
     * Draws "(optional)" after the label, as part of the control's name. Exclusive with
     * `required`, which wins.
     */
    optional?: boolean;
    /** Keeps the label for assistive technology only. */
    labelHidden?: boolean;
    /** Hands `disabled` to the control and fades the label; the hint and the error stay. */
    disabled?: boolean;
    /**
     * `caps` is `uppercase` through CSS only, so the DOM text and the accessible name stay as
     * written.
     */
    labelVariant?: FormFieldLabelVariant;
}
