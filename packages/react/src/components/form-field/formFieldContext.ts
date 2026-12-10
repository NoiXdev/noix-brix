import { createContext, useContext } from 'react';
import type { FormFieldSlotProps } from './FormField';

/**
 * What a `FormField` provides to the controls inside it: the argument its `children` function
 * receives. It is private to the package (no barrel exports it) and read only by the controls
 * that draw a label of their own (`TimePicker`, `ColourPicker`, `IconPicker`, `PinField`), so
 * that inside a field they can take the field's wiring instead of drawing a second label. A
 * control that reads it renders its own descendants inside `<FormFieldContext value={null}>`, so
 * the wiring reaches one control and no deeper.
 */
export const FormFieldContext = createContext<FormFieldContextValue | null>(null);

/**
 * The field's argument and the label's text: a control that names a trigger after its field
 * (`TimePicker`'s "Choose a time, Pick-up time") needs the words, not only the label's id.
 */
export interface FormFieldContextValue extends FormFieldSlotProps {
    label: string | undefined;
}

/** The surrounding field's wiring and label, or `null` outside a `FormField`. */
export function useFormFieldContext(): FormFieldContextValue | null {
    return useContext(FormFieldContext);
}
