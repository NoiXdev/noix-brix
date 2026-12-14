import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { MORPH_SELECT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Combobox } from '../combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';
import type { SelectTriggerProps } from '../select/SelectTrigger';

type Related<T extends string | number> = { type: string; id: T };
type Entry<T extends string | number> = { id: T; label: string };

export type MorphSelectProps<T extends string | number = number> = Omit<
    SelectTriggerProps,
    'children' | 'size' | 'icon' | 'value' | 'defaultValue' | 'className' | 'style'
> & {
    /**
     * The type and the entry chosen, or `null` for none. `null` is a controlled, empty field. `T`
     * is the entry's id type, a number or a string, taken from what `search` answers with.
     */
    value?: Related<T> | null;
    /** The value the field starts on while it keeps its own. */
    defaultValue?: Related<T> | null;
    /**
     * The type and the entry chosen, or `null` when a new type is chosen or the entry is cleared.
     */
    onValueChange?: (value: Related<T> | null) => void;
    /** The types on offer in the first control, each a `value` and a `label`. */
    types: { value: string; label: string }[];
    /**
     * Answers a search for entries of a type: called with the type and the text typed, it resolves
     * to the matching entries.
     */
    search: (type: string, q: string) => Promise<Entry<T>[]>;
    /** Placeholder for the type select. Overrides the label contract's `typePlaceholder`. */
    placeholder?: string;
    /** Placeholder for the entity Combobox, once a type is selected. */
    entityPlaceholder?: string;
    /** Accessible name of the entry combobox, which a `FormField` label cannot also name. */
    entityLabel?: string;
    /**
     * Preloaded label for the current `value`, so the Combobox doesn't render empty until a
     * search runs (e.g. edit-form population).
     */
    initialOption?: Entry<T>;
    /**
     * Offers a quick-create row in the entry for a typed term that matches no entry exactly:
     * `true` for every type, or the type values that offer it.
     */
    creatable?: boolean | readonly string[];
    /** The chosen type and the trimmed term, when the entry's quick-create row is chosen. */
    onCreate?: (value: { type: string; term: string }) => void;
    /** The glyph on the entry's clear button. Defaults to the package's own cross. */
    clearIcon?: ReactNode;
    /** Lands on the outer box. */
    className?: string;
    /** Lands on the outer box. */
    style?: CSSProperties;
};

// The id's type is part of the key, so a parent that moves the id from `1` to `'1'` is followed.
const keyOf = (model: Related<string | number> | null): string | null =>
    model === null ? null : `${model.type}\u0000${typeof model.id}\u0000${model.id}`;

/**
 * Adds `initialOption` to the list when the model points at it and the list does not hold it
 * yet, so the Combobox's label lookup resolves without a search. A real search replaces the list
 * for the active type, and this never overwrites an already-loaded matching entry.
 */
function seeded<T extends string | number>(
    options: Entry<T>[],
    model: Related<T> | null,
    initial: Entry<T> | undefined,
): Entry<T>[] {
    if (model === null || initial === undefined) return options;
    if (initial.id !== model.id || options.some((o) => o.id === initial.id)) return options;
    return [{ id: initial.id, label: initial.label }];
}

/**
 * Two controls that make one value: a type, then an entry of that type. Choosing a type
 * clears the entry and loads the new type's list through `search`.
 *
 * Both halves are keyboard-operable: the type is a `Select` (Tab to it, Enter or ArrowDown to
 * open, arrows and Enter to choose), the entry is a `Combobox` (see its keyboard notes). `id`,
 * `aria-describedby` and every other DOM prop — what a `FormField` hands its control — land on
 * the type trigger, the first control, which is what the field's label should point at.
 * `className` and `style` stay on the outer box. `aria-invalid` is the one that goes to both
 * halves, because one invalid field marks both.
 *
 * `value` is `{ type, id }` or `null`, with `onValueChange` and `defaultValue`. Once a defined
 * value has been given the caller keeps owning it, and `undefined` then reads as `null`. A type
 * change reports `null` once; a value the parent sets moves the type with it, and `null` only
 * empties the entry, never the type, so a parent that echoes the reported `null` back does not
 * wipe the type just picked. `data-testid="morph-type"` is the family's own and is written
 * after the consumer's props.
 *
 * Choosing the type that is already chosen reports nothing and does not search again. A search
 * answer is used only while it is the latest request, so a type changed during an earlier search
 * never shows that search's entries, and an answer arriving after unmount writes nothing.
 *
 * With `creatable`, the entry offers the combobox's quick-create row for a typed term that
 * names no entry: `true` offers it for every type, a list of type values only for those types,
 * and with no type chosen there is no row. Choosing it reports `onCreate` with the type and the
 * trimmed term; the component adds nothing and leaves the value alone, so a caller that creates
 * the entry and chooses it passes `initialOption` for it, as the list does not hold it yet.
 *
 * An entry's id is a number or a string, and the type follows what `search` answers with: a
 * caller whose search answers numbers gets numbers back. Ids compare with `===`.
 */
export function MorphSelect<T extends string | number = number>({
    value,
    defaultValue,
    onValueChange,
    types,
    search,
    placeholder,
    entityPlaceholder,
    entityLabel,
    initialOption,
    creatable = false,
    onCreate,
    clearIcon,
    className,
    style,
    ...rest
}: MorphSelectProps<T>) {
    const labels = useFamilyLabels(MORPH_SELECT_LABELS);
    const [model, setModel] = useControllableState<Related<T> | null | undefined>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange as ((next: Related<T> | null | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` clears the choice.
        latch: true,
    });
    const current = model ?? null;

    const [type, setType] = useState<string>(current?.type ?? '');
    const [entityId, setEntityId] = useState<T | null>(current?.id ?? null);
    const [options, setOptions] = useState<Entry<T>[]>(() => seeded([], current, initialOption));
    const [loading, setLoading] = useState(false);

    // Keep in sync if the parent resets the value (e.g. form load). A null value only clears the
    // entry, never the type: a type change reports null by design, and a parent that binds the
    // value round-trips that null straight back here, where resetting the type would wipe what
    // the user just picked before they get to choose an entry for it. Adjusted while rendering,
    // from the value last seen, so no frame draws the old entry beside the new type.
    const key = keyOf(current);
    const [seenKey, setSeenKey] = useState(key);
    if (seenKey !== key) {
        setSeenKey(key);
        if (current !== null) {
            setType(current.type);
            setEntityId(current.id);
        } else {
            setEntityId(null);
        }
        setOptions(seeded(options, current, initialOption));
    }

    // The number of the latest search: an answer is used only while it is still the latest, and
    // the cleanup makes every answer in flight stale once the component is gone.
    const latestSearch = useRef(0);
    useEffect(
        () => () => {
            latestSearch.current += 1;
        },
        [],
    );

    async function fetchOptions(q: string): Promise<void> {
        const mine = ++latestSearch.current;
        if (!type) {
            setOptions([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const answer = await search(type, q);
            if (mine === latestSearch.current) setOptions(answer);
        } finally {
            if (mine === latestSearch.current) setLoading(false);
        }
    }

    async function changeType(next: string): Promise<void> {
        setType(next);
        setEntityId(null);
        setModel(null);
        const mine = ++latestSearch.current;
        if (!next) {
            setOptions([]);
            setLoading(false);
            return;
        }
        // The list is the new type's, so it is fetched for `next`, which the closure above has
        // not seen yet.
        setLoading(true);
        try {
            const answer = await search(next, '');
            if (mine === latestSearch.current) setOptions(answer);
        } finally {
            if (mine === latestSearch.current) setLoading(false);
        }
    }

    // The row is the entry's, so it needs a type: with none chosen there is nothing to create.
    const entryCreatable =
        type !== '' &&
        (creatable === true || (Array.isArray(creatable) && creatable.includes(type)));

    function changeEntity(id: T | null): void {
        setEntityId(id);
        setModel(id === null ? null : { type, id });
    }

    return (
        <div style={style} className={cn('flex gap-2', className)}>
            <Select value={type} onValueChange={(next) => void changeType(next)}>
                <SelectTrigger {...rest} className="w-44" data-testid="morph-type">
                    <SelectValue placeholder={placeholder ?? labels.typePlaceholder} />
                </SelectTrigger>
                <SelectContent>
                    {types.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                            {t.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <div className="flex-1">
                <Combobox
                    value={entityId}
                    options={options}
                    loading={loading}
                    placeholder={entityPlaceholder ?? labels.entryPlaceholder}
                    aria-label={entityLabel ?? labels.entryLabel}
                    aria-invalid={rest['aria-invalid']}
                    clearIcon={clearIcon}
                    creatable={entryCreatable}
                    onCreate={(term) => onCreate?.({ type, term })}
                    onValueChange={changeEntity}
                    onSearch={(q) => void fetchOptions(q)}
                />
            </div>
        </div>
    );
}
