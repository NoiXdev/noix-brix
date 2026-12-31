import { useEffect, useRef, useState } from 'react';
import { SELECT_LABELS, optionSections } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Select } from './Select';
import { SelectContent } from './SelectContent';
import { SelectGroup } from './SelectGroup';
import { SelectItem } from './SelectItem';
import { SelectLabel } from './SelectLabel';
import { SelectTrigger, type SelectTriggerProps } from './SelectTrigger';
import { SelectValue } from './SelectValue';
import type { SelectFieldModel, SelectFieldOption } from './types';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type SelectFieldProps<
    T extends string = string,
    E extends string | undefined = undefined,
> = Omit<
    SelectTriggerProps,
    'children' | 'value' | 'defaultValue' | 'onChange' | 'disabled' | 'name'
> & {
    /**
     * The chosen option's value. Give it and the caller owns it; leave it out and the field keeps
     * its own. `null` (with `emptyLabel`) is the empty entry.
     */
    value?: SelectFieldModel<T, E>;
    /** The value the field starts on while it keeps its own. */
    defaultValue?: SelectFieldModel<T, E>;
    /** Called with the value of the option a person chose, or `null` for the `emptyLabel` entry. */
    onValueChange?: (value: SelectFieldModel<T, E>) => void;
    /** The options, drawn in this order, or by group where one has a `group`. */
    options: readonly SelectFieldOption[];
    /** The trigger's text while nothing is chosen. Defaults to the label contract's. */
    placeholder?: string;
    /**
     * The label of a leading entry that stands for no value ("All", "None"). Choosing it calls
     * `onValueChange` with `null`, and the trigger shows it while the value is empty. Left out or
     * blank, there is no such entry. Whether there is one is fixed when the field mounts.
     */
    emptyLabel?: E;
    /** Shuts the whole field. */
    disabled?: boolean;
    /** The form field name of the hidden native select. */
    name?: string;
    /** Marks the hidden native select required. */
    required?: boolean;
};

/**
 * The item value that stands for the `emptyLabel` entry inside the engine, which refuses `''`.
 * It is mapped back to `null` on a choice, and with `name` the field draws its own native select,
 * so the form never submits it.
 */
const EMPTY_ENTRY = '__brix-select-empty-entry__';

const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === '';
const hasEmptyLabel = (label: string | undefined): boolean =>
    label !== undefined && label.trim() !== '';

/** An unheaded run beside groups: the group's inset, so that every row starts on one line. */
const RUN_CLASS = 'p-1';

/** Stops what the engine's own hidden select announces from leaving the field. */
const stop = (event: Event): void => event.stopPropagation();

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
 * chosen", and `''`, `null` or no value all show the placeholder. To offer that empty choice, as
 * in "Category: All", give `emptyLabel`: the list then starts with a row of that label which
 * stands for no value. Choosing it calls `onValueChange` with `null`, and the value's type takes
 * `null` only then; while the value is `null`, `undefined` or `''` the trigger shows that label
 * (not the placeholder) and the row is the checked one. A blank `emptyLabel` counts as none.
 * Whether the row is drawn is fixed when the field mounts (a later change is warned about once in
 * development); its words follow the prop.
 *
 * With `emptyLabel` and `name`, the field draws its own hidden native select for the form, which
 * submits `''` for the row and fires one bubbling `change` per choice; with `required` the row is
 * an invalid submit, as a native select's empty first option is. A form reset puts that select
 * back on the field's value, which a reset does not change. With `emptyLabel`, a `value` given at
 * mount makes the field follow it, `undefined` included; left out at mount, the field keeps its own
 * value and still takes a later one the parent passes, as a wrapper forwarding an optional `value`
 * does. `SelectFieldModel<T, E>` is the value's type. A caller that names `T` names `E` too, and
 * `<T, string>` is what lets it pass `emptyLabel` (`E` defaults to `undefined`).
 *
 * An option's `group` draws it in a `SelectGroup` under one `SelectLabel`, as `SearchSelect` groups
 * its rows (core's `optionSections`): the list then follows the groups rather than the array, and
 * the arrows and the type-ahead follow the list. The `emptyLabel` entry stays first. Without a
 * group nothing changes.
 *
 * A value the options do not hold is
 * kept and never rewritten, and the trigger shows the placeholder's words for it, as the Vue
 * field does (without marking itself `data-placeholder`, because a value is held). So does a
 * chosen option whose `label` is empty.
 *
 * To pick an option in a test: find the trigger by its role and name
 * (`getByRole('combobox', { name })`), open it with a pointer press or with focus and Enter,
 * then press the option found by `getByRole('option', { name })`. `selectOption()` does not
 * apply, because there is no native `<select>` to drive.
 */
export function SelectField<T extends string = string, E extends string | undefined = undefined>(
    props: SelectFieldProps<T, E>,
) {
    const {
        value,
        defaultValue,
        onValueChange,
        options,
        placeholder,
        emptyLabel,
        disabled = false,
        name,
        required,
        size = 'default',
        className,
        ...rest
    } = props;
    const labels = useFamilyLabels(SELECT_LABELS);
    const drawn = options.filter((option) => option.value !== '');
    const placeholderText = placeholder ?? labels.selectPlaceholder;
    // Whether the row is drawn is decided once, when the field mounts.
    const [withEmpty] = useState(() => hasEmptyLabel(emptyLabel));
    const emptyWarned = useRef(false);
    const emptyNow = hasEmptyLabel(emptyLabel);
    useEffect(() => {
        // `process` is read only once there is something to say, so a plain field never reads it.
        if (emptyNow === withEmpty || emptyWarned.current) return;
        if (process.env.NODE_ENV === 'production') return;
        emptyWarned.current = true;
        console.warn(
            '[brix] SelectField: whether emptyLabel is given is fixed when the field mounts; the change is ignored.',
        );
    }, [emptyNow, withEmpty]);

    // The value the engine holds, mirrored only to ask whether an option holds it: the engine
    // shows nothing for a value no option holds, where the Vue engine shows the placeholder. With
    // `emptyLabel` the mirror is also the value itself while uncontrolled, because the engine is
    // then always handed a value (the sentinel while empty) and so never keeps its own. Whether
    // the field follows `value` is decided at mount, as the Vue field decides it: given then, it
    // is followed, `undefined` included; left out then, the field keeps its own and takes a later
    // `value` the parent passes, as a wrapper that forwards an optional one does.
    const [controlled] = useState(() => value !== undefined);
    const [kept, setKept] = useState(defaultValue);
    const [seenValue, setSeenValue] = useState(value);
    if (withEmpty && !controlled && value !== seenValue) {
        setSeenValue(value);
        setKept(value);
    }
    const held = withEmpty ? (controlled ? value : kept) : value !== undefined ? value : kept;
    const unheld = !isEmpty(held) && !drawn.some((o) => o.value === held);
    // An option whose label is empty draws no words, so the trigger shows the placeholder's for
    // it, as the Vue field does.
    const blank = !isEmpty(held) && drawn.find((o) => o.value === held)?.label === '';
    const nativeValue = isEmpty(held) ? '' : (held as string);
    const nativeRef = useRef<HTMLSelectElement>(null);
    const engineRef = useRef<HTMLSpanElement>(null);
    const nativeValueRef = useRef(nativeValue);
    useEffect(() => {
        nativeValueRef.current = nativeValue;
    });
    // The native value a person's choice started from, while that choice is being drawn; a render
    // is forced on every choice so that it is always cleared, even when nothing else moves.
    const choiceFrom = useRef<string | null>(null);
    const [, drawChoice] = useState(0);

    const change = (next: string, fromNative = false): void => {
        const reported = (next === EMPTY_ENTRY ? null : next) as SelectFieldModel<T, E>;
        // A change the native select fired itself has reached the form already.
        if (!fromNative) choiceFrom.current = nativeValueRef.current;
        drawChoice((n) => n + 1);
        setKept(reported);
        onValueChange?.(reported);
    };

    // The field's own native select is the form's control, so a choice is announced from it,
    // once, and only when its value moved: a refused or repeated choice says nothing.
    useEffect(() => {
        const from = choiceFrom.current;
        choiceFrom.current = null;
        const select = nativeRef.current;
        if (from === null || !select || nativeValue === from) return;
        select.value = nativeValue;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    });

    // The engine draws a hidden select of its own in any form, named or not, holding the sentinel
    // as its value; what it announces is stopped at the wrapper around it.
    useEffect(() => {
        const wrapper = engineRef.current;
        if (!wrapper) return;
        wrapper.addEventListener('change', stop);
        wrapper.addEventListener('input', stop);
        return () => {
            wrapper.removeEventListener('change', stop);
            wrapper.removeEventListener('input', stop);
        };
    }, []);

    // A form reset puts a select back on its default option; the field's value does not move, so
    // the select is put back on it once the reset is done. A timer and not a microtask: the reset
    // event of a person's press on a reset button runs its microtasks before the browser resets
    // the controls.
    const nativeShown = withEmpty && name !== undefined;
    useEffect(() => {
        const form = nativeRef.current?.form;
        if (!form) return;
        const onReset = (): void => {
            setTimeout(() => {
                if (nativeRef.current) nativeRef.current.value = nativeValueRef.current;
            }, 0);
        };
        form.addEventListener('reset', onReset);
        return () => form.removeEventListener('reset', onReset);
    }, [nativeShown]);

    const triggerNode = (
        <SelectTrigger {...rest} size={size} className={cn('w-full', className)}>
            <SelectValue placeholder={placeholderText}>
                {unheld || blank ? placeholderText : undefined}
            </SelectValue>
        </SelectTrigger>
    );
    const optionNodes = (list: readonly SelectFieldOption[]) =>
        list.map((option) => (
            <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
            </SelectItem>
        ));
    const emptyNode = withEmpty ? <SelectItem value={EMPTY_ENTRY}>{emptyLabel}</SelectItem> : null;
    const sections = optionSections(drawn);
    // The empty row leads the first run when that one has no heading, and is a run of its own
    // otherwise.
    const runs =
        withEmpty && sections[0]?.heading !== undefined
            ? [{ key: 'empty', heading: undefined, options: [] }, ...sections]
            : sections;
    const listNodes = sections.some((section) => section.heading !== undefined) ? (
        <>
            {runs.map((run, index) =>
                run.heading !== undefined ? (
                    <SelectGroup key={run.key}>
                        <SelectLabel>{run.heading}</SelectLabel>
                        {optionNodes(run.options)}
                    </SelectGroup>
                ) : (
                    <div key={run.key} className={RUN_CLASS}>
                        {index === 0 ? emptyNode : null}
                        {optionNodes(run.options)}
                    </div>
                ),
            )}
        </>
    ) : (
        <>
            {emptyNode}
            {optionNodes(drawn)}
        </>
    );

    if (!withEmpty) {
        // Without `emptyLabel` the engine is handed what it was before; a `null` it cannot take
        // is its own empty value, `''`.
        return (
            <Select
                value={value === null ? '' : (value as string | undefined)}
                defaultValue={(defaultValue ?? undefined) as string | undefined}
                onValueChange={change}
                disabled={disabled}
                name={name}
                required={required}
            >
                {triggerNode}
                <SelectContent>{listNodes}</SelectContent>
            </Select>
        );
    }

    return (
        <>
            <span ref={engineRef} style={{ display: 'contents' }}>
                <Select
                    value={isEmpty(held) ? EMPTY_ENTRY : (held as string)}
                    onValueChange={change}
                    disabled={disabled}
                    required={required}
                >
                    {triggerNode}
                    <SelectContent>{listNodes}</SelectContent>
                </Select>
            </span>
            {/* With `emptyLabel` the engine holds a sentinel while empty, so the form is given
                this select instead of the engine's: it submits `''` for the empty entry. */}
            {nativeShown ? (
                <select
                    ref={nativeRef}
                    data-slot="select-native"
                    className="sr-only"
                    aria-hidden="true"
                    tabIndex={-1}
                    name={name}
                    required={required}
                    disabled={disabled}
                    value={nativeValue}
                    onChange={(event) => {
                        const next = event.target.value;
                        // The field's own announcement, or no move: nothing to report.
                        if (next === nativeValueRef.current) return;
                        change(next === '' ? EMPTY_ENTRY : next, true);
                    }}
                >
                    <option value="">{emptyLabel}</option>
                    {drawn.map((option) => (
                        <option key={option.value} value={option.value} disabled={option.disabled}>
                            {option.label}
                        </option>
                    ))}
                </select>
            ) : null}
        </>
    );
}
