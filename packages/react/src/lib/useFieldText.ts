import { useState } from 'react';
import { useControllableState } from './useControllableState';

interface FieldTextOptions {
    value: string | number | undefined;
    defaultValue: string | number | undefined;
    onValueChange: ((value: string) => void) | undefined;
}

/** The text props of a native field: exactly one of the two. */
type FieldTextProps = { value: string | number } | { defaultValue: string | number };

/**
 * What a native text field takes for its text, and the setter that reports an edit.
 *
 * Until the parent has given a `value` the field is natively uncontrolled: the text lives in the
 * DOM, so a form library that writes it through the `ref` is not written over by the next render,
 * and a form's reset puts the starting text back. That starting text is the first `defaultValue`,
 * `''` where there is none (which keeps the `value=""` in the markup); a later one is ignored.
 *
 * Once a `value` has been given the field is a controlled one for good: a parent that stops giving
 * it gets the field's own text, without React's warning about a field that changes sides.
 */
export function useFieldText({
    value,
    defaultValue,
    onValueChange,
}: FieldTextOptions): [FieldTextProps, (next: string) => void] {
    const [start] = useState(defaultValue ?? '');
    const [current, setCurrent] = useControllableState<string | number>({
        value,
        defaultValue: start,
        onChange: (next) => onValueChange?.(String(next)),
    });
    // Set during render, as `useControllableState` sets its own.
    const [given, setGiven] = useState(value !== undefined);
    if (value !== undefined && !given) setGiven(true);
    const controlled = given || value !== undefined;
    return [controlled ? { value: current } : { defaultValue: start }, setCurrent];
}
