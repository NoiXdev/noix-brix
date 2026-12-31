import {
    RECIPIENT_FIELD_LABELS,
    RECIPIENT_SEPARATORS,
    formatLabel,
    isRecipientAddress,
    readRecipient,
    recipientKey,
    replaceRecipientGroup,
    recipientLabel,
    recipientTextIsOpen,
    splitRecipientText,
    type Recipient,
    type RecipientSuggestion,
} from '@noix-dev/brix-core';
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type {
    ChangeEvent,
    ClipboardEvent,
    ComponentPropsWithRef,
    CompositionEvent,
    CSSProperties,
    FocusEvent,
    KeyboardEvent,
    MouseEvent,
    PointerEvent,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { isChord, useChipEntry, type ChipCommit, type ChipJudgement } from '../../lib/useChipEntry';
import { cn } from '../../lib/cn';
import { useClickOutside } from '../../lib/useClickOutside';
import { useControllableState } from '../../lib/useControllableState';
import { useDebouncedCallback } from '../../lib/useDebouncedCallback';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { Button } from '../button';
import { AtSignIcon, ChevronDownIcon, CircleAlertIcon, PlusIcon, UsersIcon, XIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import { RecordAvatar } from '../record-avatar';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import {
    OPTION_CREATE,
    OPTION_CREATE_ACTIVE,
    OPTION_DESCRIPTION,
    OPTION_EMPTY,
    OPTION_GROUP,
    OPTION_HINT,
    OPTION_LIST,
    OPTION_LOADING,
    OPTION_PANEL,
    OPTION_ROW,
    OPTION_ROW_ACTIVE,
    OPTION_ROW_DISABLED,
    OPTION_ROW_PARTS,
} from '../search-select/optionRowClasses';
import {
    RECIPIENT_BOX,
    RECIPIENT_BOX_DISABLED,
    RECIPIENT_BOX_READONLY,
    RECIPIENT_BOX_TARGET,
    RECIPIENT_BUSY,
    RECIPIENT_CHIP,
    RECIPIENT_CHIP_AVATAR,
    RECIPIENT_CHIP_COUNT,
    RECIPIENT_CHIP_EXPAND,
    RECIPIENT_CHIP_EXPAND_ICON,
    RECIPIENT_CHIP_FILLED,
    RECIPIENT_CHIP_DRAGGABLE,
    RECIPIENT_CHIP_GHOST,
    RECIPIENT_CHIP_GROUP_GLYPH,
    RECIPIENT_CHIP_ICON,
    RECIPIENT_CHIP_INVALID,
    RECIPIENT_CHIP_ITEM,
    RECIPIENT_CHIP_LABEL,
    RECIPIENT_CHIP_REMOVE,
    RECIPIENT_CHIP_REMOVE_ICON,
    RECIPIENT_CHIP_UNKNOWN,
    RECIPIENT_CHIPS,
    RECIPIENT_CREATE_GLYPH,
    RECIPIENT_DROP,
    RECIPIENT_DUPLICATE,
    RECIPIENT_FOOT,
    RECIPIENT_INPUT,
    RECIPIENT_LIST_NAME,
    RECIPIENT_LIVE,
    RECIPIENT_MEMBER,
    RECIPIENT_MEMBER_ADDRESS,
    RECIPIENT_MEMBERS,
    RECIPIENT_MEMBERS_FOOT,
    RECIPIENT_REFUSAL,
    RECIPIENT_ROOT,
    RECIPIENT_ROW,
    RECIPIENT_ROW_AVATAR,
    RECIPIENT_ROW_GROUP,
    RECIPIENT_ROW_LABEL,
    RECIPIENT_SR,
    RECIPIENT_STATUS,
} from './recipientFieldClasses';
import { useRecipientFieldGroup } from './recipientFieldGroupContext';

export type RecipientFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    | 'value'
    | 'defaultValue'
    | 'children'
    | 'className'
    | 'type'
    | 'placeholder'
    | 'readOnly'
    | 'autoComplete'
    | 'role'
    | 'max'
> & {
    /** The recipients, in the order they were added. */
    value?: Recipient[];
    /** The recipients the field starts with while it keeps its own value. */
    defaultValue?: Recipient[];
    /** The recipients, in the order they were added. */
    onValueChange?: (value: Recipient[]) => void;
    /**
     * The refusal or the invalid recipient's message, or `null` once there is none. The field
     * draws it itself, so it is for acting on, not for drawing again.
     */
    onRefusalChange?: (message: string | null) => void;
    /**
     * The text typed, debounced by a quarter of a second, while `suggestions` are given; `''` at
     * once when the text empties.
     */
    onSearch?: (term: string) => void;
    /** Recipients to offer while typing; the caller filters them, from `onSearch`. */
    suggestions?: readonly RecipientSuggestion[];
    /** Shows a loading line in place of the rows while the caller fetches. */
    loading?: boolean;
    /** Whether a recipient is among the caller's contacts; a recipient it refuses is drawn unknown. */
    isKnown?: (recipient: Recipient) => boolean;
    /** The caller's contact for an address, whose name and face win over a typed or pasted name. */
    resolve?: (address: string) => Recipient | undefined;
    /** Refuses an address with the message it returns; by default `isRecipientAddress`. */
    validate?: (address: string) => string | undefined;
    /** The characters, besides Enter, that commit the text as they are typed. */
    separators?: string[];
    /**
     * The members of a group recipient, or a promise of them. Given, a group chip draws a button
     * that shows them, with an action that replaces the group by them.
     */
    expandGroup?: (recipient: Recipient) => Recipient[] | Promise<Recipient[]>;
    /** Commits the text when the input loses focus. */
    commitOnBlur?: boolean;
    /** The most recipients the field holds. At the limit the input is read only. */
    max?: number;
    /** What the chips are called in the chip list's name; the label contract's "Recipients". */
    listLabel?: string;
    /** Fades the field and takes every part of it out of use. */
    disabled?: boolean;
    /** Draws the chips without remove buttons; the input takes focus and commits nothing. */
    readonly?: boolean;
    /** The input's placeholder; dropped at `max`. */
    placeholder?: string;
    /** Lands on the root, around the box and the status line. */
    className?: string;
    /**
     * Called with every change the field itself accepts, before it is reported, as the tag
     * input's `commit`: a promise holds the field busy, and a string or a rejection refuses.
     */
    commit?: ChipCommit<Recipient>;
};

const GAP = 4;
const DEFAULT_SEPARATORS = [...RECIPIENT_SEPARATORS];

interface Placed {
    left: number;
    top: number;
    width: number;
}

type Kind = 'known' | 'unknown' | 'invalid' | 'group';

const CHIP_CLASSES: Record<Kind, string> = {
    known: RECIPIENT_CHIP_FILLED,
    group: RECIPIENT_CHIP_FILLED,
    unknown: RECIPIENT_CHIP_UNKNOWN,
    invalid: RECIPIENT_CHIP_INVALID,
};

/** A suggestion as a recipient: everything but its `disabled`. */
function asRecipient(suggestion: RecipientSuggestion): Recipient {
    const recipient: RecipientSuggestion = { ...suggestion };
    delete recipient.disabled;
    return recipient;
}

/**
 * A field for a list of recipients: chips that show a display name and keep an address. It is
 * the tag input's box, with a chip per recipient and a free-text input after the last one; the
 * address is a recipient's identity, compared ignoring case.
 *
 * A chip shows the name, or the address when there is none, and the address is never lost: it
 * ends the chip's accessible name and its remove button's name ("Remove {name}, {address}"), and
 * is the text of a tooltip shown on hover and while the chip's remove button holds keyboard focus.
 * A chip is one of four kinds, each told apart by shape or glyph as well as colour: **invalid**
 * (the address fails `validate`, outlined in `--destructive` with the alert glyph), **group**
 * (`group: { count }`, the group glyph and the member count), **unknown** (`isKnown` is given and
 * says no: a dashed edge and the at glyph) and **known** (the neutral chip, with the recipient's
 * face when it has an `avatar`), in that order of precedence. Without `isKnown` nothing is unknown.
 *
 * Enter, Tab and each of `separators` (a comma and a semicolon by default) commit the typed text,
 * read as `Name <address>`, `"Last, First" <address>` or a bare address; a separator typed inside
 * quotes or angle brackets is part of the text. `resolve(address)` is applied to every typed and
 * pasted recipient before it is judged, and the contact's name and face win. A text that fails
 * `validate` (by default `isRecipientAddress`) is refused: it stays in the input, the box takes the
 * invalid edge, the message is drawn under the box, and `onRefusalChange` carries it. A plain Tab
 * commits and is never cancelled, so focus moves on, with the text and its error left when it was
 * refused. An empty Enter, one with Ctrl or Meta, and any Enter while the field cannot add are the
 * form's.
 *
 * A paste is split on the separators and on line breaks outside quotes and angle brackets: the
 * parts that pass are added in order, every refused part is put back, joined with ", ", a
 * duplicate is dropped and named in the status line, the parts a full field has no room for are
 * not read, and one announcement counts them. A recipient whose address is already there
 * (ignoring case) is not added: its chip is marked for 1.2 s and the status line says so.
 * Inside a `RecipientFieldGroup` the same holds for an address another field of the group holds: no
 * chip is marked, and the line names that field.
 *
 * THE LINE UNDER THE BOX is one element, which the input names in `aria-describedby` while it has
 * words. First the refusal, in `--destructive`: the typed text's while one stands, else the message
 * for the first invalid recipient in the value, at mount too. Under it the duplicate's note, both
 * where a paste holds both. The count at `max` ("Recipients: 3 of 3") only while neither stands; at
 * `max` the input is read only and its placeholder is dropped. A paste's count is announced and not
 * drawn. A typed refusal is announced once per attempt, never as a key is typed or at mount.
 * `onRefusalChange` carries the same message, or `null` once there is none, for a caller that acts on
 * it: disabling its Send, say. Do not draw it again, and do not hand it to `FormField`'s `error`,
 * or the message stands on the page twice and is read twice; the box takes its invalid edge and the
 * input its `aria-invalid` without it.
 *
 * With `suggestions` the input is a `combobox`: typing opens the list and calls `onSearch`,
 * debounced by a quarter of a second, and with `''` at once when the text empties, and the caller
 * hands back the rows, which the field does not
 * filter except to leave out the recipients already there. People and groups sit under their own
 * headings. Nothing is highlighted until an arrow is pressed; the arrows, Home and End move the
 * highlight and clamp at the ends, and Enter or Tab on a row adds that recipient as it is. When no
 * row shows and the text is a new valid address, a quick-create row offers to add it. Escape
 * closes the list and nothing else, and reaches a consumer's `onKeyDown` already cancelled
 * (`lib/useEscapeGuard.ts`).
 *
 * The chips' keyboard, `disabled`, `readonly`, `commit` and the `FormField` wiring are the tag
 * input's: every DOM prop lands on the input, `aria-invalid` on the box too, `className` on the
 * root; ArrowLeft at the start of the input goes to the last remove button, ArrowLeft and
 * ArrowRight move between them, and Backspace in an empty input removes the last chip, once per
 * press.
 *
 * With `expandGroup` a group chip draws an expand button before its remove button, which opens
 * the group's members in a panel, read only, with one action: "Replace with members" puts them in
 * the group's place, drops those already there (inside a `RecipientFieldGroup`, also those another
 * field of the group holds, and counts them), says it, and gives focus to the first member's
 * remove button. Inside a `RecipientFieldGroup` a chip moves to another field of the group by a
 * pointer, and by Alt+ArrowUp and Alt+ArrowDown on its remove button (see the group).
 *
 * While the suggestion list is open, a press anywhere in the control but the input keeps the focus
 * where it is, and focus that leaves the control by any other means (a script, a focus trap,
 * another field) closes the list and stays where it went, after `commitOnBlur` has judged the
 * text. So a group chip's expand button pressed while the list is open closes the list as its
 * members panel takes the focus, one layer at a time; under a portal target of `null` the panel
 * is drawn inside the field and the list stays open beside it. While the list is open, a chip's
 * text cannot be selected by dragging over it.
 */
export function RecipientField({
    value,
    defaultValue,
    onValueChange,
    onRefusalChange,
    onSearch,
    suggestions,
    loading = false,
    isKnown,
    resolve,
    validate,
    expandGroup,
    separators = DEFAULT_SEPARATORS,
    commitOnBlur = false,
    max,
    listLabel,
    disabled = false,
    readonly = false,
    placeholder,
    className,
    commit: commitChange,
    ref,
    onKeyDown,
    onChange,
    onPaste,
    onBlur,
    onCompositionStart,
    onCompositionEnd,
    ...rest
}: RecipientFieldProps) {
    const labels = useFamilyLabels(RECIPIENT_FIELD_LABELS);
    const [recipients, setRecipients] = useControllableState<Recipient[]>({
        value,
        defaultValue: defaultValue ?? [],
        onChange: onValueChange,
    });

    const baseId = useId();
    const listId = `${baseId}-list`;
    const nameId = `${baseId}-name`;
    const statusId = `${baseId}-status`;
    const peopleId = `${baseId}-people`;
    const groupsId = `${baseId}-groups`;

    const rootRef = useRef<HTMLDivElement | null>(null);
    const boxRef = useRef<HTMLDivElement | null>(null);
    const chipsRef = useRef<HTMLUListElement | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const setInput = useCallback(
        (el: HTMLInputElement | null) => {
            inputRef.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
        },
        [ref],
    );
    const panelRef = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    // The list's state as the last close or commit left it, for the check a focus-out's
    // microtask makes once the event is over.
    const listOpen = useRef(false);
    useLayoutEffect(() => {
        listOpen.current = open;
    }, [open]);
    const [activeIndex, setActiveIndex] = useState(-1);

    /** Why an address is refused, or `undefined`. */
    function addressRefusal(address: string): string | undefined {
        if (validate) return validate(address);
        return isRecipientAddress(address)
            ? undefined
            : formatLabel(labels.recipientFieldInvalid, { address });
    }

    /** A typed or pasted text read as a recipient, with the caller's contact laid over it. */
    function readText(text: string): Recipient | undefined {
        const read = readRecipient(text);
        if (read === undefined) return undefined;
        const contact = resolve?.(read.address);
        return contact ? { ...read, ...contact } : read;
    }

    function judgeText(text: string): ChipJudgement<Recipient> {
        const recipient = readText(text);
        if (recipient === undefined) return { kind: 'empty' };
        const message = addressRefusal(recipient.address);
        if (message !== undefined) return { kind: 'refused', message };
        return { kind: 'item', item: recipient };
    }

    function splitParts(text: string): string[] {
        return splitRecipientText(text, separators);
    }
    function holdsSeparator(text: string): boolean {
        return splitParts(text).length > 1;
    }

    const name = (recipient: Recipient): string => recipientLabel(recipient);

    const entry = useChipEntry<Recipient>({
        value: () => recipients,
        key: recipientKey,
        judge: judgeText,
        split: splitParts,
        holdsSeparator,
        separatorKey: (event) => {
            if (!separators.includes(event.key)) return false;
            const input = event.currentTarget;
            // A separator inside quotes or angle brackets is part of the name: it is typed.
            return !recipientTextIsOpen(input.value.slice(0, input.selectionStart ?? undefined));
        },
        keepRefused: (parts) => parts.join(', '),
        keepsDuplicates: false,
        elsewhere: (recipient) => {
            const holder = group?.holderOf(fieldId, recipient);
            if (holder === undefined) return undefined;
            return formatLabel(labels.recipientFieldDuplicateElsewhere, {
                name: name(holder.recipient),
                field: holder.label,
            });
        },
        fullIsUnread: true,
        // A group chip draws an expand button before its remove button.
        removeSelector: '[data-slot="recipient-field-remove"]',
        max: () => max,
        disabled: () => disabled,
        readonly: () => readonly,
        locked: () => false,
        commit: () => commitChange,
        words: () => ({
            added: (r) => formatLabel(labels.recipientFieldAdded, { name: name(r) }),
            removed: (r) => formatLabel(labels.recipientFieldRemoved, { name: name(r) }),
            // The recipient already there names the duplicate, as it is drawn.
            duplicate: (r) =>
                formatLabel(labels.recipientFieldDuplicate, {
                    name: name(
                        recipients.find((had) => recipientKey(had) === recipientKey(r)) ?? r,
                    ),
                }),
            notAdded: (r) => formatLabel(labels.recipientFieldNotAdded, { name: name(r) }),
            notRemoved: (r) => formatLabel(labels.recipientFieldNotRemoved, { name: name(r) }),
            notSaved: () => labels.recipientFieldNotSaved,
            pasted: (added, refused) =>
                formatLabel(labels.recipientFieldPasted, { added, refused }),
            pasteDropped: (count, limit) =>
                formatLabel(labels.tagInputPasteDropped, { count, max: limit }),
            full: (count, limit) =>
                formatLabel(labels.recipientFieldPasteFull, { count, max: limit }),
        }),
        emitValue: setRecipients,
        // The field reports its refusal itself, joined with the invalid recipients' (below).
        emitRefusal: () => {},
        saysRefusals: true,
        closePanel: () => closeMenu(),
        // The wait closed the list and dropped its search: the text left asks for its rows again.
        refusedAfterWait: () => {
            const { onSearch: search, hasSuggestions: offered } = searchLatest.current;
            const text = lastTerm.current;
            if (offered && text.trim() !== '') search?.(text);
        },
    });
    const { term, setTerm, busy, refusal, status, announcement, marked, atMax, removable, shut } =
        entry;
    const taken = entry.taken;
    const hasSuggestions = suggestions !== undefined;

    function kindOf(recipient: Recipient): Kind {
        if (addressRefusal(recipient.address) !== undefined) return 'invalid';
        if (recipient.group) return 'group';
        if (isKnown && !isKnown(recipient)) return 'unknown';
        return 'known';
    }

    /** The message the field stands on: the typed refusal, else the first invalid recipient's. */
    let standing: string | null = refusal;
    if (standing === null) {
        for (const recipient of recipients) {
            const message = addressRefusal(recipient.address);
            if (message !== undefined) {
                standing = message;
                break;
            }
        }
    }
    const reported = useRef<string | null | undefined>(undefined);
    const reportRefusal = useRef(onRefusalChange);
    useLayoutEffect(() => {
        reportRefusal.current = onRefusalChange;
    });
    useEffect(() => {
        if (standing === reported.current) return;
        // At mount only a message is news; a field with none has nothing to clear.
        if (reported.current === undefined && standing === null) {
            reported.current = null;
            return;
        }
        reported.current = standing;
        reportRefusal.current?.(standing);
    }, [standing]);

    /** The visually hidden rest of a chip's name. */
    function restOf(recipient: Recipient, kind: Kind): string {
        const parts: string[] = [];
        // An invalid group is drawn as invalid: neither its glyph nor its members are said.
        if (kind === 'group' && recipient.group) {
            parts.push(
                labels.recipientFieldGroup,
                formatLabel(labels.recipientFieldMembers, { count: recipient.group.count }),
            );
        }
        if (recipient.name?.trim()) parts.push(recipient.address);
        if (kind === 'unknown') parts.push(labels.recipientFieldUnknown);
        if (kind === 'invalid') parts.push(labels.recipientFieldNotValid);
        return parts.map((part) => `, ${part}`).join('');
    }

    function removeName(recipient: Recipient): string {
        const label = name(recipient);
        const said = label === recipient.address ? label : `${label}, ${recipient.address}`;
        return formatLabel(labels.recipientFieldRemove, { recipient: said });
    }

    // The tooltip of the chip whose remove button holds keyboard focus, or the one the pointer
    // opened.
    const [tipFor, setTipFor] = useState<string | null>(null);
    function onTip(key: string, now: boolean): void {
        if (now) setTipFor(key);
        else setTipFor((was) => (was === key ? null : was));
    }
    function onRemoveFocus(key: string, event: FocusEvent<HTMLButtonElement>): void {
        // Only a keyboard's focus opens it; a press that focuses the button does not.
        let visible = false;
        try {
            visible = event.currentTarget.matches(':focus-visible');
        } catch {
            visible = false;
        }
        if (visible) setTipFor(key);
    }
    function onRemoveBlur(key: string): void {
        setTipFor((was) => (was === key ? null : was));
    }
    function onRemoveKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>): void {
        // Alt+ArrowUp and Alt+ArrowDown move the recipient to the field before or after, in a
        // group.
        if (
            group !== null &&
            event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            (event.key === 'ArrowUp' || event.key === 'ArrowDown')
        ) {
            event.preventDefault();
            if (!event.repeat) group.moveBy(fieldId, index, event.key === 'ArrowUp' ? -1 : 1);
            return;
        }
        if (event.key !== 'Delete' && event.key !== 'Backspace') return;
        event.preventDefault();
        removeFromChip(index);
    }

    const listName = formatLabel(labels.multiSelectListName, {
        label: listLabel ?? labels.recipientFieldListLabel,
        count: recipients.length,
    });
    /** The note under the box, after the refusal: the duplicate, else, with no refusal, the count. */
    let noteText = status;
    if (!noteText && standing === null && atMax && !disabled && !readonly) {
        noteText = formatLabel(labels.recipientFieldCount, {
            count: recipients.length,
            max: max!,
        });
    }
    const inputPlaceholder = atMax ? undefined : placeholder;

    /** The rows, people first, then groups: those not already a recipient. */
    const fresh = (suggestions ?? []).filter((s) => !taken.has(recipientKey(s)));
    const people = fresh.filter((s) => !s.group);
    const groups = fresh.filter((s) => s.group);
    const rows = loading ? [] : [...people, ...groups];

    /** The typed text, read as a new valid address the field has room for: the create row's. */
    let creatable: Recipient | undefined;
    if (!loading && rows.length === 0 && !atMax) {
        const recipient = readText(term);
        if (
            recipient !== undefined &&
            addressRefusal(recipient.address) === undefined &&
            !taken.has(recipientKey(recipient))
        ) {
            creatable = recipient;
        }
    }
    const typed = readText(term);
    const termIsAddress = typed !== undefined && addressRefusal(typed.address) === undefined;
    const createIndex = rows.length;
    const rowCount = rows.length + (creatable ? 1 : 0);
    const showEmpty = !loading && rows.length === 0 && term.trim() !== '';
    const panelOpen =
        open &&
        hasSuggestions &&
        busy === null &&
        !shut &&
        (loading || rows.length > 0 || term.trim() !== '');
    const rowId = (index: number): string => `${baseId}-row-${index}`;
    const active = activeIndex < rowCount ? activeIndex : -1;
    const activeDescendant = panelOpen && active >= 0 ? rowId(active) : undefined;

    function closeMenu(): void {
        listOpen.current = false;
        setOpen(false);
        setActiveIndex(-1);
    }
    function clearTerm(): void {
        setTerm('');
        closeMenu();
    }

    // A search still waiting when the list closed, or for text that has changed, is dropped, as
    // the Vue family cancels its debounce on close.
    const emitSearch = useDebouncedCallback((sent: string) => {
        if (open && sent === term) onSearch?.(sent);
    }, 250);

    // Text that empties, by a key, a commit or a paste, asks for the rows of no text at once, so
    // the caller can drop the rows of the text that was there.
    const searchLatest = useRef({ onSearch, hasSuggestions });
    useLayoutEffect(() => {
        searchLatest.current = { onSearch, hasSuggestions };
    });
    const lastTerm = useRef(term);
    useEffect(() => {
        const was = lastTerm.current;
        lastTerm.current = term;
        const { onSearch: search, hasSuggestions: offered } = searchLatest.current;
        if (offered && term.trim() === '' && was.trim() !== '') search?.('');
    }, [term]);

    // The panel is fixed and placed against the box, as the tag input places its panel.
    const placedRef = useRef<Placed>({ left: 0, top: 0, width: 0 });
    const [placed, setPlaced] = useState<Placed>(placedRef.current);
    const panelStyle: CSSProperties = {
        left: `${placed.left}px`,
        top: `${placed.top}px`,
        width: `${placed.width}px`,
    };
    const position = useCallback((): void => {
        const box = boxRef.current;
        if (box === null) return;
        const rect = box.getBoundingClientRect();
        const panel = panelRef.current;
        const height = panel?.offsetHeight ?? 0;
        const below = window.innerHeight - rect.bottom;
        const flipUp = height > 0 && below < height + GAP && rect.top > below;
        const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;
        // Guarded on a real measurement: jsdom reports every box as zero.
        let shiftX = 0;
        let shiftY = 0;
        const landed = panel?.getBoundingClientRect();
        if (landed !== undefined && landed.width > 0) {
            shiftX = placedRef.current.left - landed.left;
            shiftY = placedRef.current.top - landed.top;
        }
        placedRef.current = { left: rect.left + shiftX, top: wantTop + shiftY, width: rect.width };
        setPlaced(placedRef.current);
    }, []);
    useLayoutEffect(() => {
        if (!panelOpen) return;
        position();
        const track = { capture: true, passive: true } as const;
        window.addEventListener('scroll', position, track);
        window.addEventListener('resize', position);
        return () => {
            window.removeEventListener('scroll', position, track);
            window.removeEventListener('resize', position);
        };
    }, [panelOpen, position]);

    function enabled(index: number): boolean {
        return index === createIndex ? creatable !== undefined : !rows[index]?.disabled;
    }
    function nextIndex(from: number, delta: 1 | -1): number {
        let next = from;
        for (;;) {
            next += delta;
            if (next < 0 || next > rowCount - 1) return -1;
            if (enabled(next)) return next;
        }
    }
    function highlight(index: number): void {
        if (index < 0) return;
        setActiveIndex(index);
        setTimeout(() => {
            document.getElementById(rowId(index))?.scrollIntoView?.({ block: 'nearest' });
        }, 0);
    }

    /** Adds a suggestion as it is: the duplicate checks and the full check only. */
    function choose(suggestion: RecipientSuggestion): void {
        if (suggestion.disabled) return;
        entry.commitItem(asRecipient(suggestion), clearTerm);
    }

    /** Commits the highlighted row, or the typed text. Answers what the machine answers. */
    function commitChoice(): 'added' | 'pending' | false {
        const index = panelOpen ? active : -1;
        if (index >= 0 && index < rows.length) {
            const suggestion = rows[index]!;
            if (suggestion.disabled) return false;
            return entry.commitItem(asRecipient(suggestion), clearTerm);
        }
        return entry.commitText(term, clearTerm);
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        onKeyDown?.(event);
        const input = event.currentTarget;
        // An input method owns its keys: while it composes, and in the task of its
        // `compositionend`, where Safari sends the confirming Enter.
        if (entry.composing(event)) return;
        if (entry.takeSeparator(event, clearTerm)) return;
        switch (event.key) {
            case 'Enter': {
                // An empty Enter, one with Ctrl or Meta, and any while nothing can be added are
                // the form's.
                if (isChord(event)) return;
                if (event.repeat) {
                    event.preventDefault();
                    return;
                }
                if (entry.isBusy()) {
                    event.preventDefault();
                    return;
                }
                if (shut) return;
                const picking = panelOpen && active >= 0;
                if (!picking && term.trim() === '') return;
                event.preventDefault();
                commitChoice();
                break;
            }
            case 'ArrowDown':
            case 'ArrowUp': {
                if (!hasSuggestions || shut || entry.isBusy()) return;
                event.preventDefault();
                setOpen(true);
                const down = event.key === 'ArrowDown';
                if (active < 0) highlight(nextIndex(down ? -1 : rowCount, down ? 1 : -1));
                else highlight(nextIndex(active, down ? 1 : -1));
                break;
            }
            case 'Home':
            case 'End': {
                // Only while the list is open; otherwise the keys move the caret.
                if (!panelOpen || rowCount === 0) return;
                event.preventDefault();
                highlight(event.key === 'Home' ? nextIndex(-1, 1) : nextIndex(rowCount, -1));
                break;
            }
            case 'Escape':
                // Consumed only while the list is open, so a dialog around the field hears it.
                if (!panelOpen) return;
                event.preventDefault();
                event.stopPropagation();
                closeMenu();
                break;
            case 'Tab': {
                // A plain Tab commits and moves on; it is never cancelled.
                const plain = !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;
                if (plain && !event.repeat && !shut && !entry.isBusy()) {
                    const picking = panelOpen && active >= 0;
                    if (picking || term.trim() !== '') {
                        commitChoice();
                        entry.markTabJudged();
                    }
                }
                if (open) closeMenu();
                break;
            }
            case 'Backspace':
                entry.onBackspace(event, input);
                break;
            case 'ArrowLeft': {
                if (input.value !== '' || input.selectionStart !== 0) return;
                const button = Array.from(
                    boxRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? [],
                ).at(-1);
                if (button === undefined) return;
                event.preventDefault();
                if (open) closeMenu();
                button.focus();
                break;
            }
        }
    }

    function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
        onChange?.(event);
        // The input is read only while a commit waits; its text is kept.
        if (entry.isBusy()) return;
        entry.clearNotes();
        const next = event.target.value;
        // While an input method composes, the text is the method's: it is kept as it is, and
        // split once the composition ends.
        if (entry.inComposition()) {
            setTerm(next);
            return;
        }
        takeText(next);
    }

    /** Takes the input's text: splits it where a separator arrived without its key. */
    function takeText(next: string): void {
        if (entry.isBusy()) return;
        // A separator that reached the text without its key (a phone keyboard, an IME): split.
        if (holdsSeparator(next)) {
            const parts = splitParts(next);
            const tail = parts.pop() ?? '';
            entry.commitMany(parts.join('\n'), term, (kept) => setTerm(kept === '' ? tail : kept));
            return;
        }
        setTerm(next);
        setActiveIndex(-1);
        setOpen(next.trim() !== '' && hasSuggestions && !shut);
        if (hasSuggestions && next.trim() !== '') emitSearch(next);
    }

    function onInputCompositionStart(event: CompositionEvent<HTMLInputElement>): void {
        onCompositionStart?.(event);
        entry.onCompositionStart();
    }

    function onInputCompositionEnd(event: CompositionEvent<HTMLInputElement>): void {
        onCompositionEnd?.(event);
        entry.onCompositionEnd();
        takeText(event.currentTarget.value);
    }

    function onInputPaste(event: ClipboardEvent<HTMLInputElement>): void {
        onPaste?.(event);
        const text = event.clipboardData?.getData('text') ?? '';
        if (entry.isBusy()) {
            event.preventDefault();
            return;
        }
        if (!holdsSeparator(text) || shut) return;
        event.preventDefault();
        entry.clearNotes();
        entry.commitMany(`${term}${text}`, term, setTerm);
    }

    function onInputBlur(event: FocusEvent<HTMLInputElement>): void {
        onBlur?.(event);
        // The Tab that caused this blur already judged the text; it is not judged twice.
        if (entry.takeTabJudged()) return;
        if (commitOnBlur && !readonly && term.trim() !== '') entry.commitText(term, clearTerm);
    }

    /** Arrow keys between the box's buttons; ArrowRight from the last one goes to the input. */
    function onBoxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        entry.onBoxKeyDown(event, boxRef.current, inputRef.current);
    }

    function removeFromChip(index: number): void {
        entry.removeFromChip(index, chipsRef.current, inputRef.current);
    }

    /** A press on the box outside its buttons puts the caret in the input. */
    function onBoxClick(event: MouseEvent<HTMLDivElement>): void {
        if ((event.target as HTMLElement).closest('button') !== null) return;
        if (disabled) return;
        inputRef.current?.focus();
    }

    useClickOutside(rootRef, () => closeMenu(), open);

    /**
     * While the list is open a press in the control never moves the focus, except into the
     * input, where it places the caret. Left alone, a press on the box around the input or on the
     * panel's edge sends the focus to the nearest focusable ancestor, a dialog say: the focus-out
     * below would close the list, and the box's own click open it again.
     */
    function onRootMouseDown(event: MouseEvent<HTMLDivElement>): void {
        if (panelOpen && event.target !== inputRef.current) event.preventDefault();
    }

    /**
     * Focus that leaves the root closes the list, and stays where it went. With no next target (a
     * script's `blur()`, the window losing focus) the focus is read once the move has settled:
     * the window's own blur leaves it on the input, and the list stays open for its return.
     */
    function onRootBlur(event: FocusEvent<HTMLDivElement>): void {
        if (!open) return;
        const box = rootRef.current;
        if (box === null) return;
        const next = event.relatedTarget;
        if (next instanceof Node) {
            if (!box.contains(next)) closeMenu();
            return;
        }
        queueMicrotask(() => {
            if (!listOpen.current) return;
            const active = (box.getRootNode() as Document | ShadowRoot).activeElement;
            if (active === null || !box.contains(active)) closeMenu();
        });
    }
    // The package's `Dialog` hears Escape before this field's handler does; while the list is
    // open the key is cancelled first, so the dialog leaves it to the list.
    useEscapeGuard(rootRef, panelOpen, closeMenu);

    const consumerInvalid = rest['aria-invalid'];
    const invalid =
        (consumerInvalid !== undefined &&
            consumerInvalid !== false &&
            consumerInvalid !== 'false') ||
        standing !== null
            ? 'true'
            : undefined;
    const described =
        [rest['aria-describedby'], standing !== null || noteText ? statusId : undefined]
            .filter((part) => typeof part === 'string' && part !== '')
            .join(' ') || undefined;

    // ---- A group of fields: the drag and the key move ----

    const group = useRecipientFieldGroup();
    const fieldId = `${baseId}-field`;

    /** The chips' list items, in order, without the drop bar. */
    const chipItems = (): HTMLElement[] =>
        Array.from(
            chipsRef.current?.querySelectorAll<HTMLElement>(
                ':scope > [data-slot="recipient-field-chip-item"]',
            ) ?? [],
        );

    // The remove button to focus once the value that holds it is drawn: a key, or an index to
    // fall back on (the input when there is no chip there).
    const pendingFocus = useRef<{ key?: string; index?: number } | null>(null);
    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (pending === null) return;
        const items = chipItems();
        let item: HTMLElement | undefined;
        if (pending.key !== undefined) {
            const index = recipients.findIndex((each) => recipientKey(each) === pending.key);
            if (index < 0) return;
            item = items[index];
        } else if (pending.index !== undefined) {
            item = items[pending.index] ?? items[pending.index - 1];
        }
        pendingFocus.current = null;
        const button = item?.querySelector<HTMLButtonElement>(
            '[data-slot="recipient-field-remove"]',
        );
        if (button) button.focus();
        else inputRef.current?.focus();
    });

    // What the group reads of this field, always the latest render's.
    const latest = useRef({ recipients, shut, removable, entry, listLabel, labels });
    useLayoutEffect(() => {
        latest.current = { recipients, shut, removable, entry, listLabel, labels };
    });
    /**
     * A recipient moved out while this field's own commit waited: it is removed once that is over,
     * so that it never stays in two fields. While it waits the field counts as busy.
     */
    const waitingGive = useRef<string | null>(null);
    const giveNow = (key: string) => {
        const { recipients: now, entry: machine } = latest.current;
        const index = now.findIndex((each) => recipientKey(each) === key);
        if (index >= 0) machine.removeAt(index, undefined, undefined, null);
    };
    useEffect(() => {
        const key = waitingGive.current;
        if (busy !== null || key === null) return;
        waitingGive.current = null;
        giveNow(key);
    });
    const register = group?.register;
    useEffect(() => {
        if (register === undefined) return undefined;
        return register({
            id: fieldId,
            label: () => latest.current.listLabel ?? latest.current.labels.recipientFieldListLabel,
            value: () => latest.current.recipients,
            box: () => boxRef.current,
            chips: chipItems,
            takes: () => !latest.current.shut && !latest.current.entry.isBusy(),
            gives: () => latest.current.removable && !latest.current.entry.isBusy(),
            busy: () => latest.current.entry.isBusy() || waitingGive.current !== null,
            take: (recipient, at, said, moved) =>
                latest.current.entry.commitItem(recipient, moved, { at, said, movedIn: true }),
            give: (index) => {
                const recipient = latest.current.recipients[index];
                if (recipient === undefined) return;
                if (latest.current.entry.isBusy()) waitingGive.current = recipientKey(recipient);
                else giveNow(recipientKey(recipient));
            },
            focusChip: (key) => {
                pendingFocus.current = { key };
            },
        });
    }, [register, fieldId]);

    const targeted = group?.targeted(fieldId) ?? false;
    const barAt = group?.barIn(fieldId) ?? null;

    function onChipPointerDown(key: string, event: PointerEvent<HTMLElement>): void {
        group?.press(event, fieldId, key);
    }

    // ---- A group recipient's members ----

    /** The group whose members panel is open, by its key, and what the panel shows. */
    const [membersFor, setMembersFor] = useState<string | null>(null);
    const [members, setMembers] = useState<
        { state: 'loading' } | { state: 'ready'; list: Recipient[] } | { state: 'failed' }
    >({ state: 'loading' });
    const asked = useRef(0);

    function onMembersOpen(recipient: Recipient, now: boolean): void {
        const key = recipientKey(recipient);
        if (!now) {
            setMembersFor((was) => (was === key ? null : was));
            return;
        }
        if (expandGroup === undefined) return;
        setMembersFor(key);
        const ask = ++asked.current;
        let given: Recipient[] | Promise<Recipient[]>;
        try {
            given = expandGroup(recipient);
        } catch {
            setMembers({ state: 'failed' });
            return;
        }
        if (Array.isArray(given)) {
            setMembers({ state: 'ready', list: given });
            return;
        }
        setMembers({ state: 'loading' });
        Promise.resolve(given).then(
            (list) => {
                if (ask === asked.current) {
                    setMembers({ state: 'ready', list: Array.isArray(list) ? list : [] });
                }
            },
            () => {
                if (ask === asked.current) setMembers({ state: 'failed' });
            },
        );
    }

    function membersHeading(recipient: Recipient): string {
        const count =
            members.state === 'ready' ? members.list.length : (recipient.group?.count ?? 0);
        return formatLabel(labels.recipientFieldMembersHeading, { name: name(recipient), count });
    }

    /** Puts the members in the group's place, and hands focus to the first member's remove button. */
    function replaceGroup(recipient: Recipient): void {
        if (members.state !== 'ready') return;
        const key = recipientKey(recipient);
        const index = recipients.findIndex((each) => recipientKey(each) === key);
        const replaced = replaceRecipientGroup(
            recipients,
            index,
            members.list,
            max,
            group?.heldElsewhere(fieldId),
        );
        if (replaced === undefined) return;
        let said = formatLabel(labels.recipientFieldReplaced, {
            group: name(recipient),
            count: replaced.added.length,
        });
        if (replaced.elsewhere > 0) {
            said = `${said} ${formatLabel(labels.recipientFieldInOtherField, {
                count: replaced.elsewhere,
            })}`;
        }
        if (replaced.unread > 0 && max !== undefined) {
            said = `${said} ${formatLabel(labels.recipientFieldPasteFull, {
                count: replaced.unread,
                max,
            })}`;
        }
        entry.rewrite(replaced.next, { added: replaced.added, removed: [recipient] }, said, () => {
            setMembersFor(null);
            const first = replaced.added[0];
            pendingFocus.current = first !== undefined ? { key: recipientKey(first) } : { index };
        });
    }

    /** A suggestion's sections, a heading only for one with rows. */
    const sections = [
        { id: peopleId, heading: labels.recipientFieldPeople, rows: people, from: 0 },
        { id: groupsId, heading: labels.recipientFieldGroups, rows: groups, from: people.length },
    ].filter((section) => section.rows.length > 0);

    return (
        <div
            ref={rootRef}
            data-slot="recipient-field"
            className={cn(RECIPIENT_ROOT, className)}
            onMouseDown={onRootMouseDown}
            onBlur={onRootBlur}
        >
            {/* The box is not a control of its own: a press on it only hands the caret on. */}
            <div
                ref={boxRef}
                data-slot="recipient-field-box"
                aria-invalid={invalid}
                aria-busy={busy !== null ? 'true' : undefined}
                className={cn(
                    RECIPIENT_BOX,
                    readonly && RECIPIENT_BOX_READONLY,
                    disabled && RECIPIENT_BOX_DISABLED,
                    targeted && RECIPIENT_BOX_TARGET,
                )}
                onClick={onBoxClick}
                onKeyDown={onBoxKeyDown}
            >
                {recipients.length > 0 || barAt !== null ? (
                    <>
                        {/* An empty field draws its list only for the drop bar: it is not a list to read. */}
                        {recipients.length > 0 ? (
                            <span id={nameId} className={RECIPIENT_LIST_NAME}>
                                {listName}
                            </span>
                        ) : null}
                        <ul
                            ref={chipsRef}
                            data-slot="recipient-field-chips"
                            aria-labelledby={recipients.length > 0 ? nameId : undefined}
                            aria-hidden={recipients.length > 0 ? undefined : 'true'}
                            className={RECIPIENT_CHIPS}
                        >
                            {recipients.map((recipient, index) => {
                                const key = recipientKey(recipient);
                                const kind = kindOf(recipient);
                                const removing = busy?.removing === key;
                                return (
                                    <Fragment key={key}>
                                        {barAt === index ? (
                                            <li
                                                data-slot="recipient-field-drop"
                                                aria-hidden="true"
                                                className={RECIPIENT_DROP}
                                            />
                                        ) : null}
                                        <li
                                            data-slot="recipient-field-chip-item"
                                            className={RECIPIENT_CHIP_ITEM}
                                        >
                                            <Tooltip
                                                open={tipFor === key}
                                                onOpenChange={(now) => onTip(key, now)}
                                                content={recipient.address}
                                                trigger={
                                                    <span
                                                        data-slot="recipient-field-chip"
                                                        data-kind={kind}
                                                        data-removable={removable ? '' : undefined}
                                                        className={cn(
                                                            RECIPIENT_CHIP,
                                                            CHIP_CLASSES[kindOf(recipient)],
                                                            key === marked && RECIPIENT_DUPLICATE,
                                                            (group?.ghostIn(fieldId, key) ??
                                                                false) &&
                                                                RECIPIENT_CHIP_GHOST,
                                                            group !== null &&
                                                                removable &&
                                                                RECIPIENT_CHIP_DRAGGABLE,
                                                        )}
                                                        onPointerDown={(event) =>
                                                            onChipPointerDown(key, event)
                                                        }
                                                    >
                                                        {kind === 'known' && recipient.avatar ? (
                                                            <RecordAvatar
                                                                shape="round"
                                                                aria-hidden="true"
                                                                initials={recipient.avatar.initials}
                                                                src={recipient.avatar.src}
                                                                className={RECIPIENT_CHIP_AVATAR}
                                                            />
                                                        ) : kind === 'group' ? (
                                                            <span
                                                                data-slot="recipient-field-group-glyph"
                                                                className={
                                                                    RECIPIENT_CHIP_GROUP_GLYPH
                                                                }
                                                            >
                                                                <UsersIcon />
                                                            </span>
                                                        ) : kind === 'unknown' ? (
                                                            <span
                                                                data-slot="recipient-field-chip-icon"
                                                                className={RECIPIENT_CHIP_ICON}
                                                            >
                                                                <AtSignIcon />
                                                            </span>
                                                        ) : kind === 'invalid' ? (
                                                            <span
                                                                data-slot="recipient-field-chip-icon"
                                                                className={RECIPIENT_CHIP_ICON}
                                                            >
                                                                <CircleAlertIcon />
                                                            </span>
                                                        ) : null}
                                                        <span
                                                            data-slot="recipient-field-chip-label"
                                                            className={RECIPIENT_CHIP_LABEL}
                                                        >
                                                            {name(recipient)}
                                                            <span className={RECIPIENT_SR}>
                                                                {restOf(recipient, kind)}
                                                            </span>
                                                        </span>
                                                        {kind === 'group' && recipient.group ? (
                                                            <span
                                                                data-slot="recipient-field-chip-count"
                                                                aria-hidden="true"
                                                                className={RECIPIENT_CHIP_COUNT}
                                                            >
                                                                {recipient.group.count}
                                                            </span>
                                                        ) : null}
                                                        {expandGroup &&
                                                        kind === 'group' &&
                                                        !disabled ? (
                                                            <PopoverPanel
                                                                open={membersFor === key}
                                                                onOpenChange={(now) =>
                                                                    onMembersOpen(recipient, now)
                                                                }
                                                                className={RECIPIENT_MEMBERS}
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        data-slot="recipient-field-expand"
                                                                        aria-label={formatLabel(
                                                                            labels.recipientFieldShowMembers,
                                                                            {
                                                                                name: name(
                                                                                    recipient,
                                                                                ),
                                                                            },
                                                                        )}
                                                                        className={
                                                                            RECIPIENT_CHIP_EXPAND
                                                                        }
                                                                    >
                                                                        <ChevronDownIcon
                                                                            className={
                                                                                RECIPIENT_CHIP_EXPAND_ICON
                                                                            }
                                                                            strokeWidth="2.4"
                                                                        />
                                                                    </button>
                                                                }
                                                                panel={
                                                                    <div data-slot="recipient-field-members">
                                                                        <div
                                                                            className={OPTION_GROUP}
                                                                        >
                                                                            {membersHeading(
                                                                                recipient,
                                                                            )}
                                                                        </div>
                                                                        {members.state ===
                                                                        'loading' ? (
                                                                            <p
                                                                                className={
                                                                                    OPTION_LOADING
                                                                                }
                                                                            >
                                                                                {
                                                                                    labels.loadingResults
                                                                                }
                                                                            </p>
                                                                        ) : members.state ===
                                                                          'failed' ? (
                                                                            <p
                                                                                className={
                                                                                    OPTION_EMPTY
                                                                                }
                                                                            >
                                                                                {
                                                                                    labels.recipientFieldMembersFailed
                                                                                }
                                                                            </p>
                                                                        ) : (
                                                                            <ul>
                                                                                {members.list.map(
                                                                                    (member) => (
                                                                                        <li
                                                                                            key={recipientKey(
                                                                                                member,
                                                                                            )}
                                                                                            data-slot="recipient-field-member"
                                                                                            className={
                                                                                                RECIPIENT_MEMBER
                                                                                            }
                                                                                        >
                                                                                            <RecordAvatar
                                                                                                shape="round"
                                                                                                aria-hidden="true"
                                                                                                initials={
                                                                                                    member
                                                                                                        .avatar
                                                                                                        ?.initials ??
                                                                                                    name(
                                                                                                        member,
                                                                                                    )
                                                                                                        .slice(
                                                                                                            0,
                                                                                                            1,
                                                                                                        )
                                                                                                        .toUpperCase()
                                                                                                }
                                                                                                src={
                                                                                                    member
                                                                                                        .avatar
                                                                                                        ?.src
                                                                                                }
                                                                                                className={
                                                                                                    RECIPIENT_ROW_AVATAR
                                                                                                }
                                                                                            />
                                                                                            <span
                                                                                                className={
                                                                                                    RECIPIENT_ROW_LABEL
                                                                                                }
                                                                                            >
                                                                                                {name(
                                                                                                    member,
                                                                                                )}
                                                                                                {name(
                                                                                                    member,
                                                                                                ) !==
                                                                                                member.address ? (
                                                                                                    <span
                                                                                                        className={
                                                                                                            RECIPIENT_MEMBER_ADDRESS
                                                                                                        }
                                                                                                    >
                                                                                                        {
                                                                                                            member.address
                                                                                                        }
                                                                                                    </span>
                                                                                                ) : null}
                                                                                            </span>
                                                                                        </li>
                                                                                    ),
                                                                                )}
                                                                            </ul>
                                                                        )}
                                                                        {removable ? (
                                                                            <div
                                                                                className={
                                                                                    RECIPIENT_MEMBERS_FOOT
                                                                                }
                                                                            >
                                                                                <Button
                                                                                    variant="outline"
                                                                                    size="sm"
                                                                                    disabled={
                                                                                        members.state !==
                                                                                            'ready' ||
                                                                                        members.list
                                                                                            .length ===
                                                                                            0 ||
                                                                                        busy !==
                                                                                            null
                                                                                    }
                                                                                    onClick={() =>
                                                                                        replaceGroup(
                                                                                            recipient,
                                                                                        )
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        labels.recipientFieldReplace
                                                                                    }
                                                                                </Button>
                                                                            </div>
                                                                        ) : null}
                                                                    </div>
                                                                }
                                                            />
                                                        ) : null}
                                                        {removable ? (
                                                            <button
                                                                type="button"
                                                                data-slot="recipient-field-remove"
                                                                aria-label={removeName(recipient)}
                                                                aria-describedby={
                                                                    group?.instructionsId
                                                                }
                                                                aria-disabled={
                                                                    removing || undefined
                                                                }
                                                                className={RECIPIENT_CHIP_REMOVE}
                                                                onClick={() =>
                                                                    removeFromChip(index)
                                                                }
                                                                onKeyDown={(event) =>
                                                                    onRemoveKeyDown(index, event)
                                                                }
                                                                onFocus={(event) =>
                                                                    onRemoveFocus(key, event)
                                                                }
                                                                onBlur={() => onRemoveBlur(key)}
                                                            >
                                                                {removing ? (
                                                                    <Spinner
                                                                        size="sm"
                                                                        className={
                                                                            RECIPIENT_CHIP_REMOVE_ICON
                                                                        }
                                                                    />
                                                                ) : (
                                                                    <XIcon
                                                                        className={
                                                                            RECIPIENT_CHIP_REMOVE_ICON
                                                                        }
                                                                        strokeWidth="2.6"
                                                                    />
                                                                )}
                                                            </button>
                                                        ) : null}
                                                    </span>
                                                }
                                            />
                                        </li>
                                    </Fragment>
                                );
                            })}
                            {barAt !== null && barAt >= recipients.length ? (
                                <li
                                    data-slot="recipient-field-drop"
                                    aria-hidden="true"
                                    className={RECIPIENT_DROP}
                                />
                            ) : null}
                        </ul>
                    </>
                ) : null}
                <input
                    {...rest}
                    ref={setInput}
                    data-slot="recipient-field-input"
                    type="text"
                    autoComplete="off"
                    role={hasSuggestions ? 'combobox' : undefined}
                    aria-autocomplete={hasSuggestions ? 'list' : undefined}
                    aria-expanded={hasSuggestions ? panelOpen : undefined}
                    aria-controls={panelOpen ? listId : undefined}
                    aria-activedescendant={activeDescendant}
                    aria-invalid={invalid}
                    aria-describedby={described}
                    disabled={disabled}
                    readOnly={readonly || atMax || busy !== null}
                    placeholder={inputPlaceholder}
                    value={term}
                    className={RECIPIENT_INPUT}
                    onKeyDown={onInputKeyDown}
                    onChange={onInputChange}
                    onPaste={onInputPaste}
                    onCompositionStart={onInputCompositionStart}
                    onCompositionEnd={onInputCompositionEnd}
                    onBlur={onInputBlur}
                />
                {busy !== null && busy.removing === undefined ? (
                    <span data-slot="recipient-field-busy" className={RECIPIENT_BUSY}>
                        <Spinner size="sm" />
                    </span>
                ) : null}
            </div>
            {standing !== null || noteText ? (
                <span id={statusId} data-slot="recipient-field-status" className={RECIPIENT_STATUS}>
                    {standing !== null ? (
                        <span data-slot="recipient-field-refusal" className={RECIPIENT_REFUSAL}>
                            {standing}
                        </span>
                    ) : null}
                    {standing !== null && noteText ? ' ' : null}
                    {noteText}
                </span>
            ) : null}
            <span role="status" aria-live="polite" className={RECIPIENT_LIVE}>
                {announcement}
            </span>

            {panelOpen ? (
                <div
                    ref={panelRef}
                    data-slot="recipient-field-panel"
                    style={panelStyle}
                    className={OPTION_PANEL}
                >
                    {/* The list never takes focus: mousedown is held so a click cannot move it
                        out of the input, and tabindex -1 keeps a scrolling list from being a tab
                        stop. */}
                    <ul
                        id={listId}
                        role="listbox"
                        tabIndex={-1}
                        aria-labelledby={rest['aria-labelledby']}
                        className={OPTION_LIST}
                        onMouseDown={(event) => event.preventDefault()}
                    >
                        {loading ? (
                            <li className={OPTION_LOADING}>{labels.loadingResults}</li>
                        ) : (
                            <>
                                {sections.map((section) => (
                                    <li key={section.id} role="group" aria-labelledby={section.id}>
                                        <div id={section.id} className={OPTION_GROUP}>
                                            {section.heading}
                                        </div>
                                        <ul role="none">
                                            {section.rows.map((suggestion, offset) => {
                                                const index = section.from + offset;
                                                const label = name(suggestion);
                                                return (
                                                    <li
                                                        key={recipientKey(suggestion)}
                                                        id={rowId(index)}
                                                        data-slot="recipient-field-suggestion"
                                                        data-active={
                                                            index === active ? '' : undefined
                                                        }
                                                        role="option"
                                                        aria-selected="false"
                                                        aria-disabled={
                                                            suggestion.disabled ? true : undefined
                                                        }
                                                        className={cn(
                                                            OPTION_ROW,
                                                            OPTION_ROW_PARTS,
                                                            RECIPIENT_ROW,
                                                            suggestion.disabled &&
                                                                OPTION_ROW_DISABLED,
                                                            index === active && OPTION_ROW_ACTIVE,
                                                        )}
                                                        onClick={() => choose(suggestion)}
                                                        onMouseMove={() => {
                                                            if (!suggestion.disabled) {
                                                                setActiveIndex(index);
                                                            }
                                                        }}
                                                    >
                                                        {suggestion.group ? (
                                                            <span
                                                                data-slot="recipient-field-row-group"
                                                                aria-hidden="true"
                                                                className={RECIPIENT_ROW_GROUP}
                                                            >
                                                                <UsersIcon />
                                                            </span>
                                                        ) : (
                                                            <RecordAvatar
                                                                shape="round"
                                                                aria-hidden="true"
                                                                initials={
                                                                    suggestion.avatar?.initials ??
                                                                    label.slice(0, 1).toUpperCase()
                                                                }
                                                                src={suggestion.avatar?.src}
                                                                className={RECIPIENT_ROW_AVATAR}
                                                            />
                                                        )}
                                                        <span className={RECIPIENT_ROW_LABEL}>
                                                            {label}
                                                            {label !== suggestion.address ? (
                                                                <span
                                                                    className={OPTION_DESCRIPTION}
                                                                >
                                                                    {suggestion.address}
                                                                </span>
                                                            ) : null}
                                                        </span>
                                                        {suggestion.group ? (
                                                            <span className={OPTION_HINT}>
                                                                {formatLabel(
                                                                    labels.recipientFieldGroupHint,
                                                                    {
                                                                        count: suggestion.group
                                                                            .count,
                                                                    },
                                                                )}
                                                            </span>
                                                        ) : null}
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </li>
                                ))}
                                {showEmpty ? (
                                    <li className={OPTION_EMPTY}>{labels.noMatches}</li>
                                ) : null}
                                {creatable ? (
                                    <li
                                        id={rowId(createIndex)}
                                        data-slot="recipient-field-create"
                                        data-active={createIndex === active ? '' : undefined}
                                        role="option"
                                        aria-selected="false"
                                        className={cn(
                                            OPTION_CREATE,
                                            createIndex === active && OPTION_CREATE_ACTIVE,
                                        )}
                                        onClick={() => entry.commitText(term, clearTerm)}
                                        onMouseMove={() => setActiveIndex(createIndex)}
                                    >
                                        <PlusIcon
                                            aria-hidden="true"
                                            className={RECIPIENT_CREATE_GLYPH}
                                        />
                                        <span>
                                            {formatLabel(labels.recipientFieldAdd, {
                                                address: creatable.address,
                                            })}
                                        </span>
                                    </li>
                                ) : null}
                            </>
                        )}
                    </ul>
                    {!loading ? (
                        <div data-slot="recipient-field-foot" className={RECIPIENT_FOOT}>
                            {termIsAddress
                                ? formatLabel(labels.recipientFieldHintAddress, {
                                      term: term.trim(),
                                  })
                                : labels.recipientFieldHintPick}
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
