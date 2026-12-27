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
    /**
     * Asks the field to draw `text` at the end of its label's line, or nothing with `undefined`.
     * `Slider` puts its value there; a `labelEnd` the caller gives wins over it. It keeps its
     * identity across renders.
     */
    setLabelEnd: (text: string | undefined) => void;
    /**
     * Asks the field to show `text` as its error, or none with `undefined` or `''`: `Slider`'s
     * number field names a text that is not a number this way. The field draws and names it
     * (`describedBy`) as it does its own `error`, which wins over it, but it does not make the
     * field invalid: `invalid` and `aria-invalid` stay the caller's, and the control marks the
     * part it refused itself. It keeps its identity across renders.
     */
    setControlError: (text: string | undefined) => void;
}

/** The surrounding field's wiring and label, or `null` outside a `FormField`. */
export function useFormFieldContext(): FormFieldContextValue | null {
    return useContext(FormFieldContext);
}

/**
 * A consumer's props with the field's own wiring taken out, so that a consumer who spreads the
 * field's `attrs` on a control that reads the field gets the wiring once: `id`, `aria-labelledby`,
 * `aria-invalid`, `aria-required` and `disabled` are dropped where they carry the field's value,
 * and the field's ids are dropped from `aria-describedby`, whose other ids stay. Any other value is
 * the consumer's and is kept. Outside a field the props come back as they were.
 */
export function withoutFieldWiring<T extends object>(
    attrs: T,
    field: FormFieldContextValue | null,
): T {
    if (!field) return attrs;
    const kept: Record<string, unknown> = { ...(attrs as Record<string, unknown>) };
    for (const key of ['id', 'aria-labelledby', 'aria-invalid', 'aria-required'] as const) {
        const own = field.attrs[key];
        if (own !== undefined && kept[key] !== undefined && String(kept[key]) === own) {
            delete kept[key];
        }
    }
    if (field.attrs.disabled && (kept.disabled === true || kept.disabled === '')) {
        delete kept.disabled;
    }
    const given = kept['aria-describedby'];
    if (typeof given === 'string' && field.describedBy) {
        const fields = new Set(field.describedBy.split(' '));
        const rest = given
            .split(/\s+/)
            .filter((token) => token !== '' && !fields.has(token))
            .join(' ');
        if (rest) kept['aria-describedby'] = rest;
        else delete kept['aria-describedby'];
    }
    return kept as T;
}
