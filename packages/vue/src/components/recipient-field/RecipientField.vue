<script setup lang="ts">
import type { FieldPassThrough } from '../../lib/passThrough';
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
import { onClickOutside, useDebounceFn } from '@vueuse/core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
} from 'vue';
import type { CSSProperties, HTMLAttributes, Ref } from 'vue';
import { isChord, useChipEntry, type ChipCommit, type ChipJudgement } from '../../lib/chipEntry';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { takeListEscape } from '../../lib/escapeHold';
import { useTextFieldModel } from '../../lib/textFieldModel';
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
    RECIPIENT_ROOT,
    RECIPIENT_ROW,
    RECIPIENT_ROW_AVATAR,
    RECIPIENT_ROW_GROUP,
    RECIPIENT_ROW_LABEL,
    RECIPIENT_SR,
    RECIPIENT_STATUS,
} from './recipientFieldClasses';
import { useRecipientFieldGroup } from './recipientFieldGroup';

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
 * invalid edge, and `refusal-change` carries the message. A plain Tab commits and is never
 * cancelled, so focus moves on, with the text and its error left when it was refused. An empty
 * Enter, one with Ctrl or Meta, and any Enter while the field cannot add are the form's.
 *
 * A paste is split on the separators and on line breaks outside quotes and angle brackets: the
 * parts that pass are added in order, every refused part is put back, joined with ", ", a
 * duplicate is dropped and named in the status line, the parts a full field has no room for are
 * not read, and one announcement counts them. A recipient whose address is already there
 * (ignoring case) is not added: its chip is marked for 1.2 s and the status line says so.
 *
 * `refusal-change` carries the typed refusal while one stands, else the message for the first
 * invalid recipient in the value, else `null`, at mount too. At `max` the input is read only, its
 * placeholder is dropped and the status line counts the recipients.
 *
 * With `suggestions` the input is a `combobox`: typing opens the list and emits `search`, debounced
 * by a quarter of a second, and `''` at once when the text empties, and the caller hands back the
 * rows, which the field does not filter
 * except to leave out the recipients already there. People and groups sit under their own
 * headings. Nothing is highlighted until an arrow is pressed; the arrows, Home and End move the
 * highlight and clamp at the ends, and Enter or Tab on a row adds that recipient as it is. When no
 * row shows and the text is a new valid address, a quick-create row offers to add it. Escape
 * closes the list and nothing else.
 *
 * The chips' keyboard, `disabled`, `readonly`, `commit` and the `FormField` wiring are the tag
 * input's: every attribute lands on the input, `aria-invalid` on the box too, `class` on the root;
 * ArrowLeft at the start of the input goes to the last remove button, ArrowLeft and ArrowRight
 * move between them, and Backspace in an empty input removes the last chip, once per press.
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
const props = withDefaults(
    defineProps<
        {
            /** The recipients, in the order they were added. */
            modelValue: Recipient[];
            /** The input's id, so a `<label for>` can name it. */
            id?: string;
            /** Recipients to offer while typing; the caller filters them, from `search`. */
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
             * The members of a group recipient, or a promise of them. Given, a group chip draws a
             * button that shows them, with an action that replaces the group by them.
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
            class?: HTMLAttributes['class'];
            /**
             * Called with every change the field itself accepts, before it is reported, as the tag
             * input's `commit`: a promise holds the field busy, and a string or a rejection refuses.
             */
            commit?: ChipCommit<Recipient>;
        } & /* @vue-ignore */ Omit<
            FieldPassThrough,
            | 'id'
            | 'max'
            | 'disabled'
            | 'readonly'
            | 'placeholder'
            | 'type'
            | 'role'
            | 'autocomplete'
        >
    >(),
    {
        id: undefined,
        suggestions: undefined,
        loading: false,
        isKnown: undefined,
        resolve: undefined,
        validate: undefined,
        expandGroup: undefined,
        separators: () => [...RECIPIENT_SEPARATORS],
        commitOnBlur: false,
        max: undefined,
        listLabel: undefined,
        disabled: false,
        readonly: false,
        placeholder: undefined,
        commit: undefined,
    },
);

const emit = defineEmits<{
    /** The recipients, in the order they were added. */
    (e: 'update:modelValue', value: Recipient[]): void;
    /** The refusal or the invalid recipient's message, or `null` once there is none. */
    (e: 'refusal-change', message: string | null): void;
    /**
     * The text typed, debounced by a quarter of a second, while `suggestions` are given; `''` at
     * once when the text empties.
     */
    (e: 'search', term: string): void;
}>();

defineOptions({ inheritAttrs: false });

const attrs = useAttrs();
const labels = useFamilyLabels(RECIPIENT_FIELD_LABELS);

const baseId = useId();
const listId = `${baseId}-list`;
const nameId = `${baseId}-name`;
const statusId = `${baseId}-status`;
const peopleId = `${baseId}-people`;
const groupsId = `${baseId}-groups`;

const root = ref<HTMLElement | null>(null);
const boxEl = ref<HTMLElement | null>(null);
const chipsEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const open = ref(false);
const activeIndex = ref(-1);

/** Why an address is refused, or `undefined`. */
function addressRefusal(address: string): string | undefined {
    if (props.validate) return props.validate(address);
    return isRecipientAddress(address)
        ? undefined
        : formatLabel(labels.value.recipientFieldInvalid, { address });
}

/** A typed or pasted text read as a recipient, with the caller's contact laid over it. */
function readText(text: string): Recipient | undefined {
    const read = readRecipient(text);
    if (read === undefined) return undefined;
    const contact = props.resolve?.(read.address);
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
    return splitRecipientText(text, props.separators);
}

const name = (recipient: Recipient): string => recipientLabel(recipient);

const entry = useChipEntry<Recipient>({
    value: () => props.modelValue,
    key: recipientKey,
    judge: judgeText,
    split: splitParts,
    holdsSeparator: (text) => splitParts(text).length > 1,
    separatorKey: (event) => {
        if (!props.separators.includes(event.key)) return false;
        const input = event.target as HTMLInputElement;
        // A separator inside quotes or angle brackets is part of the name: it is typed.
        return !recipientTextIsOpen(input.value.slice(0, input.selectionStart ?? undefined));
    },
    keepRefused: (parts) => parts.join(', '),
    keepsDuplicates: false,
    fullIsUnread: true,
    // A group chip draws an expand button before its remove button.
    removeSelector: '[data-slot="recipient-field-remove"]',
    max: () => props.max,
    disabled: () => props.disabled,
    readonly: () => props.readonly,
    locked: () => false,
    commit: () => props.commit,
    words: () => ({
        added: (r) => formatLabel(labels.value.recipientFieldAdded, { name: name(r) }),
        removed: (r) => formatLabel(labels.value.recipientFieldRemoved, { name: name(r) }),
        // The recipient already there names the duplicate, as it is drawn.
        duplicate: (r) =>
            formatLabel(labels.value.recipientFieldDuplicate, {
                name: name(
                    props.modelValue.find((had) => recipientKey(had) === recipientKey(r)) ?? r,
                ),
            }),
        notAdded: (r) => formatLabel(labels.value.recipientFieldNotAdded, { name: name(r) }),
        notRemoved: (r) => formatLabel(labels.value.recipientFieldNotRemoved, { name: name(r) }),
        notSaved: () => labels.value.recipientFieldNotSaved,
        pasted: (added, refused) =>
            formatLabel(labels.value.recipientFieldPasted, { added, refused }),
        pasteDropped: (count, max) =>
            formatLabel(labels.value.tagInputPasteDropped, { count, max }),
        full: (count, max) => formatLabel(labels.value.recipientFieldPasteFull, { count, max }),
    }),
    emitValue: (next) => emit('update:modelValue', next),
    // The field reports its refusal itself, joined with the invalid recipients' (below).
    emitRefusal: () => {},
    closePanel: () => closeMenu(),
    // The wait closed the list and dropped its search: the text left asks for its rows again.
    refusedAfterWait: () => {
        if (hasSuggestions.value && term.value.trim() !== '') emit('search', term.value);
    },
});
const { term, busy, refusal, status, announcement, marked, atMax, removable, shut, taken } = entry;

type Kind = 'known' | 'unknown' | 'invalid' | 'group';
function kindOf(recipient: Recipient): Kind {
    if (addressRefusal(recipient.address) !== undefined) return 'invalid';
    if (recipient.group) return 'group';
    if (props.isKnown && !props.isKnown(recipient)) return 'unknown';
    return 'known';
}

/** The message the field stands on: the typed refusal, else the first invalid recipient's. */
const standing = computed<string | null>(() => {
    if (refusal.value !== null) return refusal.value;
    for (const recipient of props.modelValue) {
        const message = addressRefusal(recipient.address);
        if (message !== undefined) return message;
    }
    return null;
});
let reported: string | null = null;
watch(
    standing,
    (message) => {
        if (message === reported) return;
        reported = message;
        emit('refusal-change', message);
    },
    { immediate: true },
);

/** The visually hidden rest of a chip's name. */
function restOf(recipient: Recipient, kind: Kind): string {
    const parts: string[] = [];
    // An invalid group is drawn as invalid: neither its glyph nor its members are said.
    if (kind === 'group' && recipient.group) {
        parts.push(
            labels.value.recipientFieldGroup,
            formatLabel(labels.value.recipientFieldMembers, { count: recipient.group.count }),
        );
    }
    if (recipient.name?.trim()) parts.push(recipient.address);
    if (kind === 'unknown') parts.push(labels.value.recipientFieldUnknown);
    if (kind === 'invalid') parts.push(labels.value.recipientFieldNotValid);
    return parts.map((part) => `, ${part}`).join('');
}

function removeName(recipient: Recipient): string {
    const label = name(recipient);
    const said = label === recipient.address ? label : `${label}, ${recipient.address}`;
    return formatLabel(labels.value.recipientFieldRemove, { recipient: said });
}

const chipClasses: Record<Kind, string> = {
    known: RECIPIENT_CHIP_FILLED,
    group: RECIPIENT_CHIP_FILLED,
    unknown: RECIPIENT_CHIP_UNKNOWN,
    invalid: RECIPIENT_CHIP_INVALID,
};

// The tooltip of the chip whose remove button holds keyboard focus, or the one the pointer opened.
const tipFor = ref<string | null>(null);
function onTip(key: string, now: boolean): void {
    if (now) tipFor.value = key;
    else if (tipFor.value === key) tipFor.value = null;
}
function onRemoveFocusin(key: string, event: FocusEvent): void {
    // Only a keyboard's focus opens it; a press that focuses the button does not.
    let visible = false;
    try {
        visible = (event.target as HTMLElement).matches(':focus-visible');
    } catch {
        visible = false;
    }
    if (visible) tipFor.value = key;
}
function onRemoveFocusout(key: string): void {
    if (tipFor.value === key) tipFor.value = null;
}
function onRemoveKeydown(index: number, event: KeyboardEvent): void {
    // Alt+ArrowUp and Alt+ArrowDown move the recipient to the field before or after, in a group.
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

const hasSuggestions = computed(() => props.suggestions !== undefined);

const listName = computed(() =>
    formatLabel(labels.value.multiSelectListName, {
        label: props.listLabel ?? labels.value.recipientFieldListLabel,
        count: props.modelValue.length,
    }),
);
const statusText = computed(() => {
    if (status.value) return status.value;
    if (atMax.value && !props.disabled && !props.readonly) {
        return formatLabel(labels.value.recipientFieldCount, {
            count: props.modelValue.length,
            max: props.max!,
        });
    }
    return '';
});
const inputPlaceholder = computed(() => (atMax.value ? undefined : props.placeholder));

/** The rows, people first, then groups: those not already a recipient. */
const fresh = computed(() =>
    (props.suggestions ?? []).filter((s) => !taken.value.has(recipientKey(s))),
);
const people = computed(() => fresh.value.filter((s) => !s.group));
const groups = computed(() => fresh.value.filter((s) => s.group));
const rows = computed(() => (props.loading ? [] : [...people.value, ...groups.value]));

/** The typed text, read as a new valid address the field has room for: the create row's. */
const creatable = computed<Recipient | undefined>(() => {
    if (props.loading || rows.value.length > 0 || atMax.value) return undefined;
    const recipient = readText(term.value);
    if (recipient === undefined || addressRefusal(recipient.address) !== undefined)
        return undefined;
    return taken.value.has(recipientKey(recipient)) ? undefined : recipient;
});
const termIsAddress = computed(() => {
    const recipient = readText(term.value);
    return recipient !== undefined && addressRefusal(recipient.address) === undefined;
});
const createIndex = computed(() => rows.value.length);
const rowCount = computed(() => rows.value.length + (creatable.value ? 1 : 0));
const showEmpty = computed(
    () => !props.loading && rows.value.length === 0 && term.value.trim() !== '',
);
const panelOpen = computed(
    () =>
        open.value &&
        hasSuggestions.value &&
        busy.value === null &&
        !shut.value &&
        (props.loading || rows.value.length > 0 || term.value.trim() !== ''),
);

function rowId(index: number): string {
    return `${baseId}-row-${index}`;
}
const activeDescendant = computed(() =>
    panelOpen.value && activeIndex.value >= 0 && activeIndex.value < rowCount.value
        ? rowId(activeIndex.value)
        : undefined,
);

function clearTerm(): void {
    term.value = '';
    closeMenu();
}

const emitSearch = useDebounceFn((value: string) => emit('search', value), 250);

// The panel is fixed and placed against the box, as the tag input places its panel.
const placed = ref({ left: 0, top: 0, width: 0 });
const panelStyle = computed<CSSProperties>(() => ({
    left: `${placed.value.left}px`,
    top: `${placed.value.top}px`,
    width: `${placed.value.width}px`,
}));
const GAP = 4;

function position(): void {
    const box = boxEl.value;
    if (box === null) return;
    const rect = box.getBoundingClientRect();
    const panel = panelEl.value;
    const height = panel?.offsetHeight ?? 0;
    const below = window.innerHeight - rect.bottom;
    const flipUp = height > 0 && below < height + GAP && rect.top > below;
    const wantTop = flipUp ? rect.top - height - GAP : rect.bottom + GAP;
    // Guarded on a real measurement: jsdom reports every box as zero.
    let shiftX = 0;
    let shiftY = 0;
    const landed = panel?.getBoundingClientRect();
    if (landed !== undefined && landed.width > 0) {
        shiftX = placed.value.left - landed.left;
        shiftY = placed.value.top - landed.top;
    }
    placed.value = { left: rect.left + shiftX, top: wantTop + shiftY, width: rect.width };
}

const TRACK = { capture: true, passive: true } as const;
function track(): void {
    window.addEventListener('scroll', position, TRACK);
    window.addEventListener('resize', position);
}
function untrack(): void {
    window.removeEventListener('scroll', position, TRACK);
    window.removeEventListener('resize', position);
}
onBeforeUnmount(untrack);

function openMenu(): void {
    if (!hasSuggestions.value || shut.value || busy.value !== null || open.value) return;
    open.value = true;
    activeIndex.value = -1;
    position();
    track();
    void nextTick(position);
}

function closeMenu(): void {
    emitSearch.cancel();
    open.value = false;
    activeIndex.value = -1;
    untrack();
}

function enabled(index: number): boolean {
    return index === createIndex.value
        ? creatable.value !== undefined
        : !rows.value[index]?.disabled;
}
function nextIndex(from: number, delta: 1 | -1): number {
    let next = from;
    for (;;) {
        next += delta;
        if (next < 0 || next > rowCount.value - 1) return -1;
        if (enabled(next)) return next;
    }
}
function highlight(index: number): void {
    if (index < 0) return;
    activeIndex.value = index;
    void nextTick(() => {
        document.getElementById(rowId(index))?.scrollIntoView?.({ block: 'nearest' });
    });
}

/** Adds a suggestion as it is: the duplicate and the full check only. */
function choose(suggestion: RecipientSuggestion): void {
    if (suggestion.disabled) return;
    const recipient: Recipient = { ...suggestion };
    delete (recipient as RecipientSuggestion).disabled;
    entry.commitItem(recipient, clearTerm);
}

/** Commits the highlighted row, or the typed text. Answers what the machine answers. */
function commitChoice(): 'added' | 'pending' | false {
    const index = panelOpen.value ? activeIndex.value : -1;
    if (index >= 0 && index < rows.value.length) {
        const suggestion = rows.value[index]!;
        if (suggestion.disabled) return false;
        const recipient: Recipient = { ...suggestion };
        delete (recipient as RecipientSuggestion).disabled;
        return entry.commitItem(recipient, clearTerm);
    }
    return entry.commitText(term.value, clearTerm);
}

function onInputKeydown(event: Event): void {
    const key = event as KeyboardEvent;
    const input = key.target as HTMLInputElement;
    // An input method owns its keys: while it composes, and in the task of its `compositionend`.
    if (entry.composing(key)) {
        if (key.key === 'Escape' && panelOpen.value) takeListEscape(key, true);
        return;
    }
    if (entry.takeSeparator(key, clearTerm)) return;
    switch (key.key) {
        case 'Enter': {
            // An empty Enter, one with Ctrl or Meta, and any while nothing can be added are the form's.
            if (isChord(key)) return;
            if (key.repeat) {
                key.preventDefault();
                return;
            }
            if (busy.value !== null) {
                key.preventDefault();
                return;
            }
            if (shut.value) return;
            const picking = panelOpen.value && activeIndex.value >= 0;
            if (!picking && term.value.trim() === '') return;
            key.preventDefault();
            commitChoice();
            break;
        }
        case 'ArrowDown':
        case 'ArrowUp': {
            if (!hasSuggestions.value || shut.value || busy.value !== null) return;
            key.preventDefault();
            openMenu();
            const down = key.key === 'ArrowDown';
            if (activeIndex.value < 0)
                highlight(nextIndex(down ? -1 : rowCount.value, down ? 1 : -1));
            else highlight(nextIndex(activeIndex.value, down ? 1 : -1));
            break;
        }
        case 'Home':
        case 'End': {
            // Only while the list is open; otherwise the keys move the caret.
            if (!panelOpen.value || rowCount.value === 0) return;
            key.preventDefault();
            highlight(key.key === 'Home' ? nextIndex(-1, 1) : nextIndex(rowCount.value, -1));
            break;
        }
        case 'Escape':
            // Consumed only while the list is open, so a dialog around the field still hears it.
            if (!panelOpen.value) return;
            if (takeListEscape(key)) closeMenu();
            break;
        case 'Tab': {
            // A plain Tab commits and moves on; it is never cancelled.
            const plain = !key.shiftKey && !key.ctrlKey && !key.metaKey && !key.altKey;
            if (plain && !key.repeat && !shut.value && busy.value === null) {
                const picking = panelOpen.value && activeIndex.value >= 0;
                if (picking || term.value.trim() !== '') {
                    commitChoice();
                    entry.markTabJudged();
                }
            }
            if (open.value) closeMenu();
            break;
        }
        case 'Backspace':
            entry.onBackspace(key, input);
            break;
        case 'ArrowLeft': {
            if (input.value !== '' || input.selectionStart !== 0) return;
            const button = Array.from(
                boxEl.value?.querySelectorAll<HTMLButtonElement>('button') ?? [],
            ).at(-1);
            if (button === undefined) return;
            key.preventDefault();
            if (open.value) closeMenu();
            button.focus();
            break;
        }
    }
}

function onInput(): void {
    // The input is read only while a commit waits; its text is kept.
    if (busy.value !== null) {
        term.value = entry.previous();
        return;
    }
    entry.clearNotes();
    // A separator that reached the text without its key (a phone keyboard, an IME): split there.
    const parts = splitParts(term.value);
    if (parts.length > 1) {
        const rest = parts.pop() ?? '';
        entry.commitMany(parts.join('\n'), entry.previous(), (kept) => {
            term.value = kept === '' ? rest : kept;
        });
        return;
    }
    activeIndex.value = -1;
    if (term.value.trim() !== '') openMenu();
    else closeMenu();
    if (hasSuggestions.value && term.value.trim() !== '') void emitSearch(term.value);
}

// Text that empties, by a key, a commit or a paste, asks for the rows of no text at once, so the
// caller can drop the rows of the text that was there.
watch(term, (now, was) => {
    if (!hasSuggestions.value || now.trim() !== '' || was.trim() === '') return;
    emitSearch.cancel();
    emit('search', '');
});

function onPaste(event: Event): void {
    const paste = event as ClipboardEvent;
    const text = paste.clipboardData?.getData('text') ?? '';
    if (busy.value !== null) {
        paste.preventDefault();
        return;
    }
    if (splitParts(text).length < 2 || shut.value) return;
    paste.preventDefault();
    entry.clearNotes();
    entry.commitMany(`${term.value}${text}`, term.value, (kept) => {
        term.value = kept;
    });
}

function onBlur(): void {
    // The Tab that caused this blur already judged the text; it is not judged twice.
    if (entry.takeTabJudged()) return;
    if (props.commitOnBlur && !props.readonly && term.value.trim() !== '') {
        entry.commitText(term.value, clearTerm);
    }
}

function onBoxKeydown(event: KeyboardEvent): void {
    entry.onBoxKeydown(event, boxEl.value, inputEl.value, panelOpen.value);
}

function removeFromChip(index: number): void {
    entry.removeFromChip(index, chipsEl.value, inputEl.value);
}

/** A press on the box outside its buttons puts the caret in the input. */
function onBoxClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('button') !== null) return;
    if (props.disabled) return;
    inputEl.value?.focus();
}

watch(shut, (now) => {
    if (now && open.value) closeMenu();
});
watch(rowCount, (count) => {
    if (activeIndex.value >= count) activeIndex.value = -1;
});

onClickOutside(root, () => {
    if (open.value) closeMenu();
});

/**
 * While the list is open a press in the control never moves the focus, except into the input,
 * where it places the caret. Left alone, a press on the box around the input or on the panel's
 * edge sends the focus to the nearest focusable ancestor, a dialog say: the focus-out below would
 * close the list, and the box's own click open it again.
 */
function onRootMousedown(event: MouseEvent): void {
    if (panelOpen.value && event.target !== inputEl.value) event.preventDefault();
}

/**
 * Focus that leaves the root closes the list, and stays where it went. With no next target (a
 * script's `blur()`, the window losing focus) the focus is read once the move has settled: the
 * window's own blur leaves it on the input, and the list stays open for its return.
 */
function onRootFocusout(event: FocusEvent): void {
    if (!open.value) return;
    const box = root.value;
    if (box === null) return;
    const next = event.relatedTarget;
    if (next instanceof Node) {
        if (!box.contains(next)) closeMenu();
        return;
    }
    queueMicrotask(() => {
        if (!open.value) return;
        const active = (box.getRootNode() as Document | ShadowRoot).activeElement;
        if (active === null || !box.contains(active)) closeMenu();
    });
}

const { bound, vFieldValue } = useTextFieldModel(term as Ref<string | number | undefined>, attrs);

const invalid = computed(() => {
    const value = attrs['aria-invalid'];
    const given = value !== undefined && value !== false && value !== 'false';
    return given || standing.value !== null ? 'true' : undefined;
});

/** The consumer's attributes for the input, the description joined, the own listeners behind. */
function inputAttrs(): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...bound() };
    delete rest.class;
    delete rest.id;
    const described = [rest['aria-describedby'], statusText.value ? statusId : undefined]
        .filter((value) => typeof value === 'string' && value !== '')
        .join(' ');
    rest['aria-describedby'] = described === '' ? undefined : described;
    return consumerFirst(rest, {
        onKeydown: onInputKeydown,
        onInput: onInput as Listener,
        onPaste: onPaste as Listener,
        onCompositionend: entry.onCompositionend as Listener,
        onBlur: onBlur as Listener,
    });
}

/** The panel's list is named as the input is, by the field's label. */
const listLabelledBy = computed(() => {
    const value = attrs['aria-labelledby'];
    return typeof value === 'string' ? value : undefined;
});

// ---- A group of fields: the drag and the key move ----

const group = useRecipientFieldGroup();
const fieldId = `${baseId}-field`;

/** The chips' list items, in order, without the drop bar. */
function chipItems(): HTMLElement[] {
    return Array.from(
        chipsEl.value?.querySelectorAll<HTMLElement>(
            ':scope > [data-slot="recipient-field-chip-item"]',
        ) ?? [],
    );
}

/** Focuses the remove button of the chip with `key`, once the value that holds it is drawn. */
function focusChip(key: string): void {
    void nextTick(() => {
        const index = props.modelValue.findIndex((each) => recipientKey(each) === key);
        const item = chipItems()[index];
        item?.querySelector<HTMLButtonElement>('[data-slot="recipient-field-remove"]')?.focus();
    });
}

if (group !== null) {
    /**
     * A recipient moved out while this field's own commit waited: it is removed once that is over,
     * so that it never stays in two fields. While it waits the field counts as busy.
     */
    const waitingGive = shallowRef<string | null>(null);
    const giveNow = (key: string) => {
        const index = props.modelValue.findIndex((each) => recipientKey(each) === key);
        if (index >= 0) entry.removeAt(index, undefined, undefined, null);
    };
    watch(busy, (now) => {
        const key = waitingGive.value;
        if (now !== null || key === null) return;
        waitingGive.value = null;
        giveNow(key);
    });
    let leave: (() => void) | null = null;
    onMounted(() => {
        leave = group.register({
            id: fieldId,
            label: () => props.listLabel ?? labels.value.recipientFieldListLabel,
            value: () => props.modelValue,
            box: () => boxEl.value,
            chips: chipItems,
            takes: () => !shut.value && busy.value === null,
            gives: () => removable.value && busy.value === null,
            busy: () => busy.value !== null || waitingGive.value !== null,
            take: (recipient, at, said, moved) => entry.commitItem(recipient, moved, { at, said }),
            give: (index) => {
                const recipient = props.modelValue[index];
                if (recipient === undefined) return;
                if (busy.value !== null) waitingGive.value = recipientKey(recipient);
                else giveNow(recipientKey(recipient));
            },
            focusChip,
        });
    });
    onBeforeUnmount(() => leave?.());
}

const ghostKey = (recipient: Recipient) =>
    group?.ghostIn(fieldId, recipientKey(recipient)) ?? false;
const targeted = computed(() => group?.targeted(fieldId) ?? false);
const barAt = computed(() => group?.barIn(fieldId) ?? null);

function onChipPointerdown(recipient: Recipient, event: PointerEvent): void {
    group?.press(event, fieldId, recipientKey(recipient));
}

// ---- A group recipient's members ----

/** The group whose members panel is open, by its key, and what the panel shows. */
const membersFor = ref<string | null>(null);
const members = shallowRef<
    { state: 'loading' } | { state: 'ready'; list: Recipient[] } | { state: 'failed' }
>({ state: 'loading' });
let asked = 0;

function onMembersOpen(recipient: Recipient, now: boolean): void {
    const key = recipientKey(recipient);
    if (!now) {
        if (membersFor.value === key) membersFor.value = null;
        return;
    }
    const expand = props.expandGroup;
    if (expand === undefined) return;
    membersFor.value = key;
    const ask = ++asked;
    let given: Recipient[] | Promise<Recipient[]>;
    try {
        given = expand(recipient);
    } catch {
        members.value = { state: 'failed' };
        return;
    }
    if (Array.isArray(given)) {
        members.value = { state: 'ready', list: given };
        return;
    }
    members.value = { state: 'loading' };
    Promise.resolve(given).then(
        (list) => {
            if (ask === asked)
                members.value = { state: 'ready', list: Array.isArray(list) ? list : [] };
        },
        () => {
            if (ask === asked) members.value = { state: 'failed' };
        },
    );
}

function showMembersName(recipient: Recipient): string {
    return formatLabel(labels.value.recipientFieldShowMembers, { name: name(recipient) });
}

function membersHeading(recipient: Recipient): string {
    const shown = members.value;
    const count = shown.state === 'ready' ? shown.list.length : (recipient.group?.count ?? 0);
    return formatLabel(labels.value.recipientFieldMembersHeading, { name: name(recipient), count });
}

/** Puts the members in the group's place, and hands focus to the first member's remove button. */
function replaceGroup(recipient: Recipient): void {
    const shown = members.value;
    if (shown.state !== 'ready') return;
    const key = recipientKey(recipient);
    const index = props.modelValue.findIndex((each) => recipientKey(each) === key);
    const replaced = replaceRecipientGroup(
        props.modelValue,
        index,
        shown.list,
        props.max,
        group?.heldElsewhere(fieldId),
    );
    if (replaced === undefined) return;
    let said = formatLabel(labels.value.recipientFieldReplaced, {
        group: name(recipient),
        count: replaced.added.length,
    });
    if (replaced.elsewhere > 0) {
        said = `${said} ${formatLabel(labels.value.recipientFieldInOtherField, {
            count: replaced.elsewhere,
        })}`;
    }
    if (replaced.unread > 0 && props.max !== undefined) {
        said = `${said} ${formatLabel(labels.value.recipientFieldPasteFull, {
            count: replaced.unread,
            max: props.max,
        })}`;
    }
    entry.rewrite(replaced.next, { added: replaced.added, removed: [recipient] }, said, () => {
        membersFor.value = null;
        const first = replaced.added[0];
        // After the panel has handed focus back to its trigger, which is gone.
        setTimeout(() => {
            if (first !== undefined) {
                focusChip(recipientKey(first));
                return;
            }
            const items = chipItems();
            const button = (items[index] ?? items[index - 1])?.querySelector<HTMLButtonElement>(
                '[data-slot="recipient-field-remove"]',
            );
            if (button) button.focus();
            else inputEl.value?.focus();
        }, 0);
    });
}

/** A suggestion's sections, a heading only for one with rows. */
const sections = computed(() =>
    [
        { id: peopleId, heading: labels.value.recipientFieldPeople, rows: people.value, from: 0 },
        {
            id: groupsId,
            heading: labels.value.recipientFieldGroups,
            rows: groups.value,
            from: people.value.length,
        },
    ].filter((section) => section.rows.length > 0),
);
</script>

<template>
    <div
        ref="root"
        data-slot="recipient-field"
        :class="cn(RECIPIENT_ROOT, props.class)"
        @mousedown="onRootMousedown"
        @focusout="onRootFocusout"
    >
        <!-- The box is not a control of its own: a press on it only hands the caret on. -->
        <div
            ref="boxEl"
            data-slot="recipient-field-box"
            :aria-invalid="invalid"
            :aria-busy="busy !== null ? 'true' : undefined"
            :class="
                cn(
                    RECIPIENT_BOX,
                    props.readonly && RECIPIENT_BOX_READONLY,
                    props.disabled && RECIPIENT_BOX_DISABLED,
                    targeted && RECIPIENT_BOX_TARGET,
                )
            "
            @click="onBoxClick"
            @keydown="onBoxKeydown"
        >
            <template v-if="props.modelValue.length > 0 || barAt !== null">
                <!-- An empty field draws its list only for the drop bar: it is not a list to read. -->
                <span
                    v-if="props.modelValue.length > 0"
                    :id="nameId"
                    :class="RECIPIENT_LIST_NAME"
                    >{{ listName }}</span
                >
                <ul
                    ref="chipsEl"
                    data-slot="recipient-field-chips"
                    :aria-labelledby="props.modelValue.length > 0 ? nameId : undefined"
                    :aria-hidden="props.modelValue.length > 0 ? undefined : 'true'"
                    :class="RECIPIENT_CHIPS"
                >
                    <template
                        v-for="(recipient, index) in props.modelValue"
                        :key="recipientKey(recipient)"
                    >
                        <li
                            v-if="barAt === index"
                            data-slot="recipient-field-drop"
                            aria-hidden="true"
                            :class="RECIPIENT_DROP"
                        />
                        <li data-slot="recipient-field-chip-item" :class="RECIPIENT_CHIP_ITEM">
                            <Tooltip
                                :open="tipFor === recipientKey(recipient)"
                                @update:open="(now: boolean) => onTip(recipientKey(recipient), now)"
                            >
                                <template #trigger>
                                    <span
                                        data-slot="recipient-field-chip"
                                        :data-kind="kindOf(recipient)"
                                        :data-removable="removable ? '' : undefined"
                                        :class="
                                            cn(
                                                RECIPIENT_CHIP,
                                                chipClasses[kindOf(recipient)],
                                                recipientKey(recipient) === marked &&
                                                    RECIPIENT_DUPLICATE,
                                                ghostKey(recipient) && RECIPIENT_CHIP_GHOST,
                                                group && removable && RECIPIENT_CHIP_DRAGGABLE,
                                            )
                                        "
                                        @pointerdown="onChipPointerdown(recipient, $event)"
                                        ><RecordAvatar
                                            v-if="kindOf(recipient) === 'known' && recipient.avatar"
                                            shape="round"
                                            aria-hidden="true"
                                            :initials="recipient.avatar.initials"
                                            :src="recipient.avatar.src"
                                            :class="RECIPIENT_CHIP_AVATAR" /><span
                                            v-else-if="kindOf(recipient) === 'group'"
                                            data-slot="recipient-field-group-glyph"
                                            :class="RECIPIENT_CHIP_GROUP_GLYPH"
                                            ><UsersIcon /></span
                                        ><span
                                            v-else-if="kindOf(recipient) === 'unknown'"
                                            data-slot="recipient-field-chip-icon"
                                            :class="RECIPIENT_CHIP_ICON"
                                            ><AtSignIcon /></span
                                        ><span
                                            v-else-if="kindOf(recipient) === 'invalid'"
                                            data-slot="recipient-field-chip-icon"
                                            :class="RECIPIENT_CHIP_ICON"
                                            ><CircleAlertIcon /></span
                                        ><span
                                            data-slot="recipient-field-chip-label"
                                            :class="RECIPIENT_CHIP_LABEL"
                                            >{{ name(recipient)
                                            }}<span :class="RECIPIENT_SR">{{
                                                restOf(recipient, kindOf(recipient))
                                            }}</span></span
                                        ><span
                                            v-if="kindOf(recipient) === 'group' && recipient.group"
                                            data-slot="recipient-field-chip-count"
                                            aria-hidden="true"
                                            :class="RECIPIENT_CHIP_COUNT"
                                            >{{ recipient.group.count }}</span
                                        ><PopoverPanel
                                            v-if="
                                                props.expandGroup &&
                                                kindOf(recipient) === 'group' &&
                                                !props.disabled
                                            "
                                            :open="membersFor === recipientKey(recipient)"
                                            :class="RECIPIENT_MEMBERS"
                                            @update:open="
                                                (now: boolean) => onMembersOpen(recipient, now)
                                            "
                                        >
                                            <template #trigger>
                                                <button
                                                    type="button"
                                                    data-slot="recipient-field-expand"
                                                    :aria-label="showMembersName(recipient)"
                                                    :class="RECIPIENT_CHIP_EXPAND"
                                                >
                                                    <ChevronDownIcon
                                                        :class="RECIPIENT_CHIP_EXPAND_ICON"
                                                        stroke-width="2.4"
                                                    />
                                                </button>
                                            </template>
                                            <template #panel>
                                                <div data-slot="recipient-field-members">
                                                    <div :class="OPTION_GROUP">
                                                        {{ membersHeading(recipient) }}
                                                    </div>
                                                    <p
                                                        v-if="members.state === 'loading'"
                                                        :class="OPTION_LOADING"
                                                    >
                                                        {{ labels.loadingResults }}
                                                    </p>
                                                    <p
                                                        v-else-if="members.state === 'failed'"
                                                        :class="OPTION_EMPTY"
                                                    >
                                                        {{ labels.recipientFieldMembersFailed }}
                                                    </p>
                                                    <ul v-else>
                                                        <li
                                                            v-for="member in members.list"
                                                            :key="recipientKey(member)"
                                                            data-slot="recipient-field-member"
                                                            :class="RECIPIENT_MEMBER"
                                                        >
                                                            <RecordAvatar
                                                                shape="round"
                                                                aria-hidden="true"
                                                                :initials="
                                                                    member.avatar?.initials ??
                                                                    name(member)
                                                                        .slice(0, 1)
                                                                        .toUpperCase()
                                                                "
                                                                :src="member.avatar?.src"
                                                                :class="RECIPIENT_ROW_AVATAR"
                                                            />
                                                            <span :class="RECIPIENT_ROW_LABEL"
                                                                >{{ name(member)
                                                                }}<span
                                                                    v-if="
                                                                        name(member) !==
                                                                        member.address
                                                                    "
                                                                    :class="
                                                                        RECIPIENT_MEMBER_ADDRESS
                                                                    "
                                                                    >{{ member.address }}</span
                                                                ></span
                                                            >
                                                        </li>
                                                    </ul>
                                                    <div
                                                        v-if="removable"
                                                        :class="RECIPIENT_MEMBERS_FOOT"
                                                    >
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            :disabled="
                                                                members.state !== 'ready' ||
                                                                members.list.length === 0 ||
                                                                busy !== null
                                                            "
                                                            @click="replaceGroup(recipient)"
                                                            >{{
                                                                labels.recipientFieldReplace
                                                            }}</Button
                                                        >
                                                    </div>
                                                </div>
                                            </template> </PopoverPanel
                                        ><button
                                            v-if="removable"
                                            type="button"
                                            data-slot="recipient-field-remove"
                                            :aria-label="removeName(recipient)"
                                            :aria-describedby="group?.instructionsId"
                                            :aria-disabled="
                                                busy?.removing === recipientKey(recipient)
                                                    ? true
                                                    : undefined
                                            "
                                            :class="RECIPIENT_CHIP_REMOVE"
                                            @click="removeFromChip(index)"
                                            @keydown="onRemoveKeydown(index, $event)"
                                            @focusin="
                                                onRemoveFocusin(recipientKey(recipient), $event)
                                            "
                                            @focusout="onRemoveFocusout(recipientKey(recipient))"
                                        >
                                            <Spinner
                                                v-if="busy?.removing === recipientKey(recipient)"
                                                size="sm"
                                                :class="RECIPIENT_CHIP_REMOVE_ICON"
                                            />
                                            <XIcon
                                                v-else
                                                :class="RECIPIENT_CHIP_REMOVE_ICON"
                                                stroke-width="2.6"
                                            /></button
                                    ></span>
                                </template>
                                <template #content>{{ recipient.address }}</template>
                            </Tooltip>
                        </li>
                    </template>
                    <li
                        v-if="barAt !== null && barAt >= props.modelValue.length"
                        data-slot="recipient-field-drop"
                        aria-hidden="true"
                        :class="RECIPIENT_DROP"
                    />
                </ul>
            </template>
            <input
                :id="props.id"
                ref="inputEl"
                v-field-value="term"
                v-bind="inputAttrs()"
                data-slot="recipient-field-input"
                type="text"
                autocomplete="off"
                :role="hasSuggestions ? 'combobox' : undefined"
                :aria-autocomplete="hasSuggestions ? 'list' : undefined"
                :aria-expanded="hasSuggestions ? panelOpen : undefined"
                :aria-controls="panelOpen ? listId : undefined"
                :aria-activedescendant="activeDescendant"
                :aria-invalid="invalid"
                :disabled="props.disabled"
                :readonly="props.readonly || atMax || busy !== null"
                :placeholder="inputPlaceholder"
                :class="RECIPIENT_INPUT"
            />
            <span
                v-if="busy !== null && busy.removing === undefined"
                data-slot="recipient-field-busy"
                :class="RECIPIENT_BUSY"
                ><Spinner size="sm"
            /></span>
        </div>
        <span
            v-if="statusText"
            :id="statusId"
            data-slot="recipient-field-status"
            :class="RECIPIENT_STATUS"
            >{{ statusText }}</span
        >
        <span role="status" aria-live="polite" :class="RECIPIENT_LIVE">{{ announcement }}</span>

        <div
            v-if="panelOpen"
            ref="panelEl"
            data-slot="recipient-field-panel"
            :style="panelStyle"
            :class="OPTION_PANEL"
        >
            <!-- The list never takes focus: mousedown is held so a click cannot move it out of
                 the input, and tabindex -1 keeps a scrolling list from being a tab stop. -->
            <ul
                :id="listId"
                role="listbox"
                tabindex="-1"
                :aria-labelledby="listLabelledBy"
                :class="OPTION_LIST"
                @mousedown.prevent
            >
                <li v-if="props.loading" :class="OPTION_LOADING">{{ labels.loadingResults }}</li>
                <template v-else>
                    <li
                        v-for="section in sections"
                        :key="section.id"
                        role="group"
                        :aria-labelledby="section.id"
                    >
                        <div :id="section.id" :class="OPTION_GROUP">{{ section.heading }}</div>
                        <ul role="none">
                            <li
                                v-for="(suggestion, offset) in section.rows"
                                :id="rowId(section.from + offset)"
                                :key="recipientKey(suggestion)"
                                data-slot="recipient-field-suggestion"
                                :data-active="
                                    section.from + offset === activeIndex ? '' : undefined
                                "
                                role="option"
                                aria-selected="false"
                                :aria-disabled="suggestion.disabled ? true : undefined"
                                :class="
                                    cn(
                                        OPTION_ROW,
                                        OPTION_ROW_PARTS,
                                        RECIPIENT_ROW,
                                        suggestion.disabled && OPTION_ROW_DISABLED,
                                        section.from + offset === activeIndex && OPTION_ROW_ACTIVE,
                                    )
                                "
                                @click="choose(suggestion)"
                                @mousemove="
                                    !suggestion.disabled && (activeIndex = section.from + offset)
                                "
                            >
                                <span
                                    v-if="suggestion.group"
                                    data-slot="recipient-field-row-group"
                                    aria-hidden="true"
                                    :class="RECIPIENT_ROW_GROUP"
                                    ><UsersIcon
                                /></span>
                                <RecordAvatar
                                    v-else
                                    shape="round"
                                    aria-hidden="true"
                                    :initials="
                                        suggestion.avatar?.initials ??
                                        name(suggestion).slice(0, 1).toUpperCase()
                                    "
                                    :src="suggestion.avatar?.src"
                                    :class="RECIPIENT_ROW_AVATAR"
                                />
                                <span :class="RECIPIENT_ROW_LABEL"
                                    >{{ name(suggestion)
                                    }}<span
                                        v-if="name(suggestion) !== suggestion.address"
                                        :class="OPTION_DESCRIPTION"
                                        >{{ suggestion.address }}</span
                                    ></span
                                >
                                <span v-if="suggestion.group" :class="OPTION_HINT">{{
                                    formatLabel(labels.recipientFieldGroupHint, {
                                        count: suggestion.group.count,
                                    })
                                }}</span>
                            </li>
                        </ul>
                    </li>
                    <li v-if="showEmpty" :class="OPTION_EMPTY">{{ labels.noMatches }}</li>
                    <li
                        v-if="creatable"
                        :id="rowId(createIndex)"
                        data-slot="recipient-field-create"
                        :data-active="createIndex === activeIndex ? '' : undefined"
                        role="option"
                        aria-selected="false"
                        :class="
                            cn(OPTION_CREATE, createIndex === activeIndex && OPTION_CREATE_ACTIVE)
                        "
                        @click="entry.commitText(term, clearTerm)"
                        @mousemove="activeIndex = createIndex"
                    >
                        <PlusIcon aria-hidden="true" :class="RECIPIENT_CREATE_GLYPH" />
                        <span>{{
                            formatLabel(labels.recipientFieldAdd, { address: creatable.address })
                        }}</span>
                    </li>
                </template>
            </ul>
            <div v-if="!props.loading" data-slot="recipient-field-foot" :class="RECIPIENT_FOOT">
                {{
                    termIsAddress
                        ? formatLabel(labels.recipientFieldHintAddress, { term: term.trim() })
                        : labels.recipientFieldHintPick
                }}
            </div>
        </div>
    </div>
</template>
