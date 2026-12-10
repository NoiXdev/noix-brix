import { inject, provide, type ComputedRef, type InjectionKey } from 'vue';
import type { FormFieldSlotProps } from './types';

/**
 * What a `FormField` provides to the controls inside it: the slot props, live. It is private to
 * the package (no barrel exports it) and read only by the controls that draw a label of their
 * own (`TimePicker`, `ColourPicker`, `IconPicker`, `PinField`), so that inside a field they can
 * take the field's wiring instead of drawing a second label. A control that reads it calls
 * `provideNoFormField()` for its own descendants, so the wiring reaches one control and no
 * deeper.
 *
 * A module-level `Symbol`, not `Symbol.for`: provider and reader are in this one package, so
 * two copies of the package would each have their field and their controls together.
 */
/**
 * The slot props and the label's text: a control that names a trigger after its field
 * (`TimePicker`'s "Choose a time, Pick-up time") needs the words, not only the label's id.
 */
export interface FormFieldContextValue extends FormFieldSlotProps {
    label: string | undefined;
}

export const FORM_FIELD_CONTEXT: InjectionKey<ComputedRef<FormFieldContextValue> | null> =
    Symbol('brix.form-field');

/** The surrounding field's slot props and label, or `null` outside a `FormField`. */
export function injectFormField(): ComputedRef<FormFieldContextValue> | null {
    return inject(FORM_FIELD_CONTEXT, null);
}

/** Hides the surrounding field from everything below the calling component. */
export function provideNoFormField(): void {
    provide(FORM_FIELD_CONTEXT, null);
}
