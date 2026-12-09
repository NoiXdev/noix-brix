import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Select } from './Select';
import { SelectContent } from './SelectContent';
import { SelectItem } from './SelectItem';
import { SelectTrigger, type SelectTriggerProps } from './SelectTrigger';
import { SelectValue } from './SelectValue';
import type { SelectFieldOption } from './types';

export type SelectFieldProps = Omit<
    SelectTriggerProps,
    'children' | 'value' | 'defaultValue' | 'onChange' | 'disabled' | 'name'
> & {
    /** The chosen option's value. Give it and the caller owns it; leave it out and the field keeps its own. */
    value?: string;
    /** The value the field starts on while it keeps its own. */
    defaultValue?: string;
    /** Called with the value of the option a person chose. */
    onValueChange?: (value: string) => void;
    /** The options, drawn in this order. */
    options: readonly SelectFieldOption[];
    /** The trigger's text while nothing is chosen. Defaults to the label contract's. */
    placeholder?: string;
    /** Shuts the whole field. */
    disabled?: boolean;
    /** The form field name of the hidden native select. */
    name?: string;
    /** Marks the hidden native select required. */
    required?: boolean;
};

/**
 * A select from an `options` array, in one tag: it composes `Select`, `SelectTrigger`,
 * `SelectValue`, `SelectContent` and one `SelectItem` per option. Its trigger is full width,
 * which is the only thing it draws differently from that composition.
 *
 * Every other prop, `className` included, lands on the trigger, so a `FormField`'s `id` names it,
 * its `describedBy` describes it, and `aria-invalid` draws its invalid edge. `name` and
 * `required` go to the root, which draws a hidden native `<select>` for a form.
 *
 * An option whose value is `''` is not drawn: the engine reserves the empty value for "nothing
 * chosen", and `''` or no value both show the placeholder. A value the options do not hold is
 * kept and never rewritten; the trigger shows nothing for it, where the Vue field shows the
 * placeholder.
 *
 * To pick an option in a test: find the trigger by its role and name
 * (`getByRole('combobox', { name })`), open it with a pointer press or with focus and Enter,
 * then press the option found by `getByRole('option', { name })`. `selectOption()` does not
 * apply, because there is no native `<select>` to drive.
 */
export function SelectField({
    value,
    defaultValue,
    onValueChange,
    options,
    placeholder,
    disabled = false,
    name,
    required,
    size = 'default',
    className,
    ...rest
}: SelectFieldProps) {
    const labels = useUiLabels();
    const drawn = options.filter((option) => option.value !== '');

    return (
        <Select
            value={value}
            defaultValue={defaultValue}
            onValueChange={onValueChange}
            disabled={disabled}
            name={name}
            required={required}
        >
            <SelectTrigger {...rest} size={size} className={cn('w-full', className)}>
                <SelectValue placeholder={placeholder ?? labels.selectPlaceholder} />
            </SelectTrigger>
            <SelectContent>
                {drawn.map((option) => (
                    <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}
