import { useEffect, useRef } from 'react';
import type {
    ChangeEvent,
    ComponentPropsWithRef,
    CompositionEvent,
    KeyboardEvent,
    ReactNode,
    Ref,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { buttonVariants } from '../button';
import { SearchIcon, XIcon } from '../icon';
import {
    SEARCH_FIELD_BOX,
    SEARCH_FIELD_BOX_DISABLED,
    SEARCH_FIELD_BOX_FOCUS_EDGE,
    SEARCH_FIELD_CLEAR,
    SEARCH_FIELD_CLEAR_ICON,
    SEARCH_FIELD_ICON,
    SEARCH_FIELD_INPUT,
} from './searchFieldClasses';

export type SearchFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type' | 'size' | 'children'
> & {
    /** The field's text. Give it and the caller owns it; leave it out and the field keeps its own. */
    value?: string;
    /** The text the field starts with while it keeps its own. */
    defaultValue?: string;
    /** Called with the field's text after every change, `''` when it is cleared. */
    onValueChange?: (value: string) => void;
    /** The query to run: after the debounce, on Enter, or `''` when the text is cleared. */
    onSearch?: (query: string) => void;
    /** Milliseconds of no typing before `onSearch` is called. */
    debounce?: number;
    /** The input's accessible name, when no `FormField` label names it. */
    label?: string;
    /** The leading glyph in place of the magnifier, drawn at 15px and hidden. */
    icon?: ReactNode;
};

function setRef<T>(ref: Ref<T> | undefined, value: T | null): void {
    if (typeof ref === 'function') ref(value);
    else if (ref) (ref as { current: T | null }).current = value;
}

/**
 * A search input in a field box, with a clear button and a debounced search.
 *
 * The box is the `Input` recipe: the resting `--muted-foreground` edge, the dark fill, the focus
 * ring and its gap drawn behind `focus-within:` (as `Combobox` draws it), the invalid edge at full
 * strength and `opacity-50` while disabled. A leading glyph (`icon`, the magnifier by default)
 * and, only while there is text, a 24px clear button named "Clear search".
 *
 * `onSearch` gets the query to run: `debounce` ms (250) after the last key, at once on Enter, and
 * at once with `''` when the text is cleared, by the clear button (which then focuses the field)
 * or by Escape. Escape with text clears it and stops the event; Escape on an empty field is left
 * to whatever holds the field (a dialog, a bar). A key held down, and a key pressed while an input
 * method composes, does nothing; text composed by an input method is searched once it is done.
 *
 * `className` and `style` land on the box; every other prop lands on the input, so a
 * `FormField`'s `attrs` (`id`, `aria-describedby`, `aria-invalid`, `disabled`) reach the control
 * they describe, and the `ref` is the input's. `aria-invalid` is also put on the box, which draws
 * the edge. `label` is the input's name when no `FormField` names it. A consumer's `onChange`,
 * `onKeyDown` and `onCompositionEnd` run before the field's own.
 */
export function SearchField({
    value,
    defaultValue,
    onValueChange,
    onSearch,
    debounce = 250,
    label,
    icon,
    disabled = false,
    className,
    style,
    onChange,
    onKeyDown,
    onCompositionStart,
    onCompositionEnd,
    ref,
    ...rest
}: SearchFieldProps) {
    const labels = useUiLabels();
    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange,
    });
    const inputRef = useRef<HTMLInputElement | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const composing = useRef(false);
    // Read when the timer fires, so a search waiting for the debounce reaches the latest handler.
    const latestSearch = useRef(onSearch);
    useEffect(() => {
        latestSearch.current = onSearch;
    });
    useEffect(() => () => clearTimeout(timer.current), []);

    const invalid = rest['aria-invalid'];
    const isInvalid = invalid !== undefined && String(invalid) !== 'false';
    const hasText = current !== '';

    const cancel = () => {
        clearTimeout(timer.current);
        timer.current = undefined;
    };
    const searchNow = (query: string) => {
        cancel();
        latestSearch.current?.(query);
    };
    const schedule = (query: string) => {
        cancel();
        timer.current = setTimeout(() => {
            timer.current = undefined;
            latestSearch.current?.(query);
        }, debounce);
    };
    const clear = () => {
        setCurrent('');
        searchNow('');
    };

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        setCurrent(event.target.value);
        // An input method's text is searched when it is done, not on every step of it.
        if (!composing.current) schedule(event.target.value);
    };
    const handleCompositionStart = (event: CompositionEvent<HTMLInputElement>) => {
        onCompositionStart?.(event);
        composing.current = true;
    };
    const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
        onCompositionEnd?.(event);
        composing.current = false;
        schedule(event.currentTarget.value);
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        const native = event.nativeEvent;
        if (native.isComposing || native.keyCode === 229 || event.repeat) return;
        if (event.key === 'Enter') {
            searchNow(event.currentTarget.value);
        } else if (event.key === 'Escape' && event.currentTarget.value !== '') {
            event.preventDefault();
            event.stopPropagation();
            clear();
        }
    };
    const handleClear = () => {
        clear();
        inputRef.current?.focus();
    };

    return (
        <div
            data-slot="search-field"
            aria-invalid={invalid}
            data-disabled={disabled ? '' : undefined}
            style={style}
            className={cn(
                SEARCH_FIELD_BOX,
                !isInvalid && SEARCH_FIELD_BOX_FOCUS_EDGE,
                disabled && SEARCH_FIELD_BOX_DISABLED,
                className,
            )}
        >
            <span data-slot="search-field-icon" aria-hidden="true" className={SEARCH_FIELD_ICON}>
                {icon ?? <SearchIcon />}
            </span>
            <input
                aria-label={label}
                {...rest}
                ref={(node) => {
                    inputRef.current = node;
                    setRef(ref, node);
                }}
                data-slot="search-field-input"
                type="search"
                value={current}
                disabled={disabled}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
                className={SEARCH_FIELD_INPUT}
            />
            {hasText && !disabled ? (
                <button
                    data-slot="search-field-clear"
                    data-variant="ghost"
                    data-size="icon-xs"
                    type="button"
                    aria-label={labels.searchFieldClear}
                    className={cn(
                        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
                        SEARCH_FIELD_CLEAR,
                    )}
                    onClick={handleClear}
                >
                    <XIcon className={SEARCH_FIELD_CLEAR_ICON} />
                </button>
            ) : null}
        </div>
    );
}
