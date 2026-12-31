import type { MergeField } from '@noix-dev/brix-core';

/**
 * What the rich editor's four presets — mentions, tables, uploads and merge fields — share with
 * the editor itself: their public types, the pure helpers and the mention bridge. Private to the
 * family: the door exports the types below and nothing else.
 *
 * **NOTHING HERE REACHES A PRESET'S LIBRARY**, not even for a type, because the editor imports
 * this file statically. The libraries, the list and the table menu are in `presetRuntime.ts`,
 * which the editor reaches only by `import()`, and only when a preset is given.
 */

/** One person (or anything else) a mention can name. */
export interface RichEditorMentionItem {
    /** Written into the text as `data-id`; the application's own key. */
    id: string;
    /** Written as `data-label` and drawn after the trigger; how the mention reads. */
    label: string;
    /** A second, quieter line in the list. */
    secondary?: string;
    /** A picture for the list's avatar; the label's initials without one. */
    avatarUrl?: string;
}

/** What the editor asks for while a mention is typed. */
export interface RichEditorMentions {
    /**
     * Called with the text typed after the trigger, again on every change. A newer query aborts
     * the older one's `signal`; what an aborted call resolves to is never drawn.
     *
     * Read live, as the merge fields are: a query asks the function given at that moment. When
     * another one is given while an answer is awaited, that answer is dropped and the new function
     * is asked for the same query. Rows already drawn stay until the next character. So give one
     * that keeps its identity while its source does: a function written anew on every render has
     * each query asked again after the edit that typed it. A query is asked three times at the
     * most; the third answer is drawn whatever was given since.
     */
    items: (
        query: string,
        context: { signal: AbortSignal },
    ) => Promise<readonly RichEditorMentionItem[]>;
    /** The character that opens the list. `'@'` when not given. */
    trigger?: string;
}

/** The merge-field preset: chips for the caller's fields, a toolbar menu and a typed trigger. */
export interface RichEditorMergeFields {
    /** The fields. Read live: a renamed label redraws every chip, an added token stops being unknown. */
    fields: readonly MergeField[];
    /** The characters that open the list under the caret. `'{{'` when not given; `false` (or `''`) for none. */
    trigger?: string | false;
    /** The toolbar's "Field" menu. True when not given. */
    menu?: boolean;
}

/**
 * What an upload answers: where the file is (`src`), or a node of the editor's schema to put where
 * the file went, such as one of the caller's own (`extensions`) that names the file by its id. An
 * inline node gets a paragraph of its own. An answer that carries a `src` is always the first.
 */
export type RichEditorUploadAnswer =
    | { src: string; alt?: string }
    | { src?: undefined; type: string; attrs?: Record<string, unknown> };

/**
 * Puts one pasted, dropped or inserted file somewhere and says where. `progress` takes a fraction
 * from 0 to 1; `signal` aborts when the reader cancels. A rejection fails the block and its
 * `message` is the reason drawn; so does, without a reason, an answer the editor cannot insert (a
 * `src` a link could not carry, or a node its schema does not have or cannot make from `attrs`).
 */
export type RichEditorUpload = (
    file: File,
    context: { progress: (fraction: number) => void; signal: AbortSignal },
) => Promise<RichEditorUploadAnswer>;

/** The most columns or rows one table cell may span; a pasted cell asking for more gets this. */
export const MAX_SPAN = 20;

/**
 * The schemes a picture's `src` may carry: the link's own, through the link library's check, so a
 * picture can never name a target a link could not. Relative addresses pass, as they do for a link;
 * an empty value does not.
 */
export function isAllowedSource(src: unknown, check: (uri: string) => unknown): src is string {
    return typeof src === 'string' && src.trim() !== '' && Boolean(check(src));
}

/** A span read from pasted HTML: a whole number from 1 to `MAX_SPAN`, and 1 for anything else. */
export function clampSpan(value: string | null): number {
    const parsed = Number.parseInt(value ?? '', 10);
    if (!Number.isFinite(parsed) || parsed < 1) return 1;
    return Math.min(parsed, MAX_SPAN);
}

/** Up to two letters for an avatar with no picture: the first of the first and the last word. */
export function initialsOf(label: string): string {
    const words = label.trim().split(/\s+/).filter(Boolean);
    const first = words[0]?.[0] ?? '';
    const last = words.length > 1 ? (words.at(-1)?.[0] ?? '') : '';
    return (first + last).toUpperCase();
}

/** What the mention list draws, read by the component that draws it. */
export interface MentionListState {
    /** Whether the list is on screen: a query is typed and its items have arrived, at least one. */
    open: boolean;
    items: readonly RichEditorMentionItem[];
    /** The highlighted row. */
    active: number;
    /**
     * A newer query is being answered: the rows drawn are the older query's, and neither a key
     * nor a press inserts one of them until the answer arrives.
     */
    busy: boolean;
}

/**
 * The bridge between the suggestion plugin, which owns the typing, and the component that draws
 * the list. Framework-free: the component subscribes, and hands over the list's element so the
 * plugin's own positioning (Floating UI, at the caret's rectangle) can hold it there.
 */
export interface MentionBridge {
    /** The list's `id`, and the prefix of every option's. */
    readonly listId: string;
    state(): MentionListState;
    subscribe(listener: () => void): () => void;
    /** Highlights a row, as the pointer does. */
    highlight(index: number): void;
    /** Inserts a row's mention, as Enter does. */
    choose(index: number): void;
    /** The list's element while it is drawn, `null` once it is gone. */
    setListElement(element: HTMLElement | null): void;
    /** Closes the list and leaves the query as typed text, as Escape does. */
    dismiss(): void;
}

/** The id of one option of the list. */
export const optionId = (listId: string, index: number) => `${listId}-option-${index}`;

/** Where the suggestion plugin's positioning puts the list. */
interface Position {
    x: number;
    y: number;
    strategy: string;
}

/** The suggestion plugin's props, as far as the bridge reads them. */
interface SuggestionProps {
    /** The editor, as far as closing the list reads it. */
    editor: {
        view: {
            state: { tr: { setMeta(key: unknown, value: unknown): unknown } };
            dispatch(transaction: unknown): void;
        };
    };
    items: readonly RichEditorMentionItem[];
    command: (item: { id: string; label: string }) => void;
    mount: (
        element: HTMLElement,
        options?: { onPosition?: (position: Position) => void },
    ) => () => void;
}

const CLOSED: MentionListState = { open: false, items: [], active: 0, busy: false };

let bridges = 0;

/** A bridge with nothing typed yet. `refresh` re-reads the editable's attributes. */
export function createMentionBridge(refresh: () => void): MentionBridge & {
    /** The suggestion plugin's renderer. */
    renderer: () => {
        onStart: (props: SuggestionProps) => void;
        onUpdate: (props: SuggestionProps) => void;
        onExit: () => void;
        onKeyDown: (props: { event: KeyboardEvent }) => boolean;
    };
    /** The editable's attributes for the combobox pattern. */
    attributes: () => Record<string, string>;
    /** The suggestion plugin's key, which `dismiss` closes the list through. */
    setPluginKey: (key: unknown) => void;
} {
    bridges += 1;
    const listId = `brix-mention-list-${bridges}`;
    let current: MentionListState = CLOSED;
    let props: SuggestionProps | undefined;
    let element: HTMLElement | null = null;
    let unmount: (() => void) | undefined;
    let pluginKey: unknown;
    const listeners = new Set<() => void>();

    const place = () => {
        if (current.open && element !== null && props !== undefined && unmount === undefined) {
            const panel = element;
            // The position only: left to itself the plugin also writes `width: max-content` and
            // hides the panel until it is placed, over the panel's own 256px.
            unmount = props.mount(panel, {
                onPosition: ({ x, y, strategy }) =>
                    Object.assign(panel.style, {
                        position: strategy,
                        left: `${x}px`,
                        top: `${y}px`,
                    }),
            });
        }
        if ((!current.open || element === null) && unmount !== undefined) {
            unmount();
            unmount = undefined;
        }
    };
    const set = (next: MentionListState) => {
        const changed =
            next.open !== current.open ||
            next.active !== current.active ||
            next.items !== current.items ||
            next.busy !== current.busy;
        current = next;
        if (!changed) return;
        place();
        listeners.forEach((listener) => listener());
        refresh();
    };
    const choose = (index: number) => {
        const item = current.items[index];
        if (props === undefined || item === undefined || current.busy) return;
        props.command({ id: item.id, label: item.label });
    };
    return {
        listId,
        state: () => current,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        highlight(index) {
            if (index < 0 || index >= current.items.length) return;
            set({ ...current, active: index });
        },
        choose,
        setListElement(next) {
            element = next;
            place();
        },
        dismiss() {
            // The plugin's own way out, which Escape takes too: the query stays as text.
            if (!current.open || props === undefined || pluginKey === undefined) return;
            const { view } = props.editor;
            view.dispatch(view.state.tr.setMeta(pluginKey, { exit: true }));
        },
        setPluginKey(key) {
            pluginKey = key;
        },
        renderer: () => ({
            onStart(next) {
                props = next;
            },
            onUpdate(next) {
                props = next;
                // While a query is fetched the plugin reports no items: the list keeps what it
                // drew until the answer arrives, so it does not flicker shut on every keystroke,
                // and is busy, so the older answer's rows insert nothing over the newer query.
                // The plugin drops an answer that arrives after a newer query was asked.
                if ((next as { loading?: boolean }).loading === true) {
                    if (current.open) set({ ...current, busy: true });
                    return;
                }
                const items = next.items;
                set({ open: items.length > 0, items, active: 0, busy: false });
            },
            onExit() {
                props = undefined;
                set(CLOSED);
            },
            onKeyDown({ event }) {
                if (!current.open) return false;
                const last = current.items.length - 1;
                switch (event.key) {
                    case 'ArrowDown':
                        set({ ...current, active: Math.min(current.active + 1, last) });
                        return true;
                    case 'ArrowUp':
                        set({ ...current, active: Math.max(current.active - 1, 0) });
                        return true;
                    case 'Enter':
                    case 'Tab':
                        // Taken while busy as well, so it neither inserts an older row nor
                        // breaks the line under the query.
                        choose(current.active);
                        return true;
                    default:
                        // Escape is the plugin's: it closes the list and leaves the query as text.
                        return false;
                }
            },
        }),
        attributes: (): Record<string, string> =>
            current.open
                ? {
                      'aria-autocomplete': 'list',
                      'aria-controls': listId,
                      'aria-expanded': 'true',
                      'aria-activedescendant': optionId(listId, current.active),
                  }
                : { 'aria-autocomplete': 'list', 'aria-expanded': 'false' },
    };
}
