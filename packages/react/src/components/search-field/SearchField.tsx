import { useEffect, useLayoutEffect, useRef } from 'react';
import type {
    ChangeEvent,
    ComponentPropsWithRef,
    CompositionEvent,
    KeyboardEvent,
    ReactNode,
    Ref,
} from 'react';
import { SEARCH_FIELD_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { buttonVariants } from '../button';
import { SearchIcon, XIcon } from '../icon';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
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
    /** The text shown while the field is empty. */
    placeholder?: string;
    /** Fades the field and takes it out of use; a search waiting for the debounce is dropped. */
    disabled?: boolean;
    /**
     * The text can be read and searched on Enter but not changed: no clear button, and Escape is
     * left to whatever holds the field. A search waiting for the debounce is dropped.
     */
    readOnly?: boolean;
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
 * or by Escape. A parent that answers the field's typing with a text of its own (the same text,
 * or one it rewrote) gets the search with that text; one that refuses the change and keeps its
 * text gets none. A search waiting for the debounce is dropped when the text is changed from
 * outside (a page's "Reset filters"), when the field is disabled or made read-only, and when it
 * unmounts, so it never runs a query the field no longer shows.
 *
 * One Escape does one thing. With text, in the input or on the clear button, it clears the field
 * and a layer around it (a `Dialog`, a `PopoverPanel`) stays open; on an empty or read-only field
 * it is left to whatever holds the field. A held Escape is one press. The field takes that Escape
 * on `window` before the package's layers hear it (`lib/useEscapeGuard.ts`), so a consumer's
 * `onKeyDown` sees it already cancelled. A key held down, and a key pressed while an input method
 * composes, does nothing; text composed by an input method is searched once it is done.
 *
 * The field keeps its text as state even where the caller gives no `value`, unlike `Input`: the
 * clear button, the debounce and the refusal above all read it. So a form library that writes the
 * text through the `ref` is not seen; give it `value` and `onValueChange`.
 *
 * `className` and `style` land on the box; every other prop lands on the input, so a
 * `FormField`'s `attrs` (`id`, `aria-describedby`, `aria-invalid`, `disabled`) reach the control
 * they describe, and the `ref` is the input's. `aria-invalid` is also put on the box, which draws
 * the edge; under focus an invalid box keeps its destructive edge and draws the focus ring over
 * the halo. `label` is the input's name when no `FormField` names it. A consumer's `onChange`,
 * `onKeyDown` (but for the Escape that clears) and `onCompositionEnd` run before the field's own.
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
    readOnly = false,
    className,
    style,
    onChange,
    onKeyDown,
    onCompositionStart,
    onCompositionEnd,
    ref,
    ...rest
}: SearchFieldProps) {
    const labels = useFamilyLabels(SEARCH_FIELD_LABELS);
    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange,
    });
    const inputRef = useRef<HTMLInputElement | null>(null);
    const boxRef = useRef<HTMLDivElement | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    // The field's own change, until the render that answers it: the text before the key, and
    // whether a parent owns the text (only then can it refuse).
    const answering = useRef<{ before: string; owned: boolean } | null>(null);
    // The text the last commit showed, so a commit can tell that the text moved.
    const shown = useRef<string | undefined>(undefined);
    // The Escape the guard took to clear the field, so the box stops it there.
    const took = useRef<Event | null>(null);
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
    const canClear = hasText && !disabled && !readOnly;

    const cancel = () => {
        clearTimeout(timer.current);
        timer.current = undefined;
    };
    const schedule = (query: string) => {
        cancel();
        timer.current = setTimeout(() => {
            timer.current = undefined;
            latestSearch.current?.(query);
        }, debounce);
    };
    // Each commit: the render that answers the field's own change schedules the search with the
    // text the parent settled on (an echo, a rewrite) and none for a refusal, which kept the text
    // as it was. A text that moved otherwise (the page reset it) drops a waiting search, and so
    // does the field going out of use.
    useLayoutEffect(() => {
        const answer = answering.current;
        answering.current = null;
        const moved = shown.current !== undefined && shown.current !== current;
        shown.current = current;
        if (disabled || readOnly) {
            cancel();
            return;
        }
        if (answer) {
            if (answer.owned && current === answer.before) return;
            schedule(current);
            return;
        }
        if (moved) cancel();
    });
    const searchNow = (query: string) => {
        cancel();
        latestSearch.current?.(query);
    };
    const clear = () => {
        setCurrent('');
        searchNow('');
    };

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        // An input method's text is searched when it is done, not on every step of it.
        if (!composing.current) {
            const answer = { before: current, owned: value !== undefined };
            answering.current = answer;
            // A refusal the parent answers with no render leaves nothing to commit: the mark is
            // let go after the event, so a later change from outside is not taken for an answer.
            setTimeout(() => {
                if (answering.current === answer) answering.current = null;
            }, 0);
        }
        setCurrent(event.target.value);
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
        if (event.key === 'Enter') searchNow(event.currentTarget.value);
    };
    // Escape is taken on `window`, ahead of the layers, wherever it lands in the box.
    useEscapeGuard(boxRef, canClear, (event) => {
        took.current = event;
        clear();
        if (event.target !== inputRef.current) inputRef.current?.focus();
    });
    const handleBoxKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const native = event.nativeEvent;
        if (
            native === took.current ||
            (event.key === 'Escape' && event.repeat && native.defaultPrevented)
        ) {
            event.stopPropagation();
        }
    };
    const handleClear = () => {
        clear();
        inputRef.current?.focus();
    };

    return (
        <div
            ref={boxRef}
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
            onKeyDown={handleBoxKeyDown}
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
                readOnly={readOnly}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
                className={SEARCH_FIELD_INPUT}
            />
            {canClear ? (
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
