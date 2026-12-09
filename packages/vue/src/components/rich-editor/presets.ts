import type { AnyExtension } from '@tiptap/vue-3';

/**
 * The three presets of the rich editor — mentions, tables and uploads — and the one place their
 * libraries are reached. Private to the family: the door exports the types below and nothing else.
 *
 * **EVERY LIBRARY HERE IS LOADED BY `import()`, AND ONLY FOR ITS PROP.** `@tiptap/extension-mention`
 * and `@tiptap/suggestion` for `mentions`, `@tiptap/extension-table` for `tables`,
 * `@tiptap/extension-image` and `@tiptap/pm` for `upload`. A consumer who gives none of the three
 * reaches none of them, and need not install them: the editor is built synchronously, as it was
 * before the presets existed. A consumer's type check of this file still reads the five modules'
 * types, because it reads the `import()` calls (`docs/residuals.md`).
 *
 * **THE ALLOWLIST HOLDS FOR EVERY NODE ADDED HERE, WITH OR WITHOUT `features`.** A mention keeps
 * its `id` and `label`; a picture its `src` and `alt`, the `src` held to the link's schemes; a
 * table cell its `colspan` and `rowspan`, each clamped to `1`-`MAX_SPAN`; a table and a row keep
 * nothing, and a table is written as `<table><tbody>` with no `style` and no `colgroup`. These
 * nodes are new, so no stored document relies on an attribute the library would have kept.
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
     */
    items: (
        query: string,
        context: { signal: AbortSignal },
    ) => Promise<readonly RichEditorMentionItem[]>;
    /** The character that opens the list. `'@'` when not given. */
    trigger?: string;
}

/**
 * Puts one pasted, dropped or inserted file somewhere and says where. `progress` takes a fraction
 * from 0 to 1; `signal` aborts when the reader cancels. A rejection fails the block and its
 * `message` is the reason drawn.
 */
export type RichEditorUpload = (
    file: File,
    context: { progress: (fraction: number) => void; signal: AbortSignal },
) => Promise<{ src: string; alt?: string }>;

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
}

/** The id of one option of the list. */
export const optionId = (listId: string, index: number) => `${listId}-option-${index}`;

/** The suggestion plugin's props, as far as the bridge reads them. */
interface SuggestionProps {
    items: readonly RichEditorMentionItem[];
    command: (item: { id: string; label: string }) => void;
    mount: (element: HTMLElement) => () => void;
}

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
} {
    bridges += 1;
    const listId = `brix-mention-list-${bridges}`;
    let current: MentionListState = { open: false, items: [], active: 0 };
    let props: SuggestionProps | undefined;
    let element: HTMLElement | null = null;
    let unmount: (() => void) | undefined;
    const listeners = new Set<() => void>();

    const place = () => {
        if (current.open && element !== null && props !== undefined && unmount === undefined) {
            unmount = props.mount(element);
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
            next.items !== current.items;
        current = next;
        if (!changed) return;
        place();
        listeners.forEach((listener) => listener());
        refresh();
    };
    const choose = (index: number) => {
        const item = current.items[index];
        if (props === undefined || item === undefined) return;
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
        renderer: () => ({
            onStart(next) {
                props = next;
            },
            onUpdate(next) {
                props = next;
                // While a query is fetched the plugin reports no items: the list keeps what it
                // drew until the answer arrives, so it does not flicker shut on every keystroke.
                if ((next as { loading?: boolean }).loading === true) return;
                const items = next.items;
                set({ open: items.length > 0, items, active: 0 });
            },
            onExit() {
                props = undefined;
                set({ open: false, items: [], active: 0 });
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

/** What `loadPresets` builds from. */
export interface PresetInputs {
    mentions?: RichEditorMentions;
    mentionBridge?: ReturnType<typeof createMentionBridge>;
    tables: boolean;
    upload?: {
        /** The upload plugin, given the loaded `@tiptap/pm` modules and the source check. */
        plugin: (pm: PmModules, allowed: (src: unknown) => boolean) => unknown;
    };
}

/** The two `@tiptap/pm` modules the upload block is built from. */
export interface PmModules {
    state: typeof import('@tiptap/pm/state');
    view: typeof import('@tiptap/pm/view');
}

/** The utilities a dotted query wears while the list is open, on the plugin's own decoration. */
export const mentionQueryClass =
    'decoration-muted-foreground underline decoration-dotted underline-offset-3';

/** Only the named attributes of a node's parent's, so a library release adds none. */
function keep(all: object, names: readonly string[]): Record<string, object> {
    return Object.fromEntries(
        Object.entries(all).filter(([name]) => names.includes(name)),
    ) as Record<string, object>;
}

type Parent = { parent: (() => object) | null | undefined };

/**
 * The extensions the three presets add, in a fixed order, each library loaded only for its prop.
 * `Extension` is the editor library's own, handed in so this file reaches it through the family's
 * import rather than a second one.
 */
export async function loadPresets(
    inputs: PresetInputs,
    Extension: { create: (config: Record<string, unknown>) => AnyExtension },
): Promise<AnyExtension[]> {
    const added: AnyExtension[] = [];
    const [{ isAllowedUri }] = await Promise.all([import('@tiptap/extension-link')]);
    const pm: PmModules | undefined =
        inputs.upload !== undefined || inputs.mentions !== undefined
            ? {
                  state: await import('@tiptap/pm/state'),
                  view: await import('@tiptap/pm/view'),
              }
            : undefined;

    if (inputs.mentions !== undefined && inputs.mentionBridge !== undefined && pm !== undefined) {
        const bridge = inputs.mentionBridge;
        const { items } = inputs.mentions;
        const trigger = inputs.mentions.trigger ?? '@';
        const mentionModule = await import('@tiptap/extension-mention');
        const Mention = mentionModule.Mention;
        added.push(
            Mention.extend({
                addAttributes(this: Parent) {
                    return keep(this.parent?.() ?? {}, ['id', 'label']);
                },
                renderHTML({ node }: { node: { attrs: Record<string, unknown> } }) {
                    const label = String(node.attrs.label ?? node.attrs.id ?? '');
                    return [
                        'span',
                        {
                            'data-type': 'mention',
                            ...(node.attrs.id ? { 'data-id': String(node.attrs.id) } : {}),
                            ...(node.attrs.label ? { 'data-label': label } : {}),
                        },
                        `${trigger}${label}`,
                    ];
                },
                renderText({ node }: { node: { attrs: Record<string, unknown> } }) {
                    return `${trigger}${String(node.attrs.label ?? node.attrs.id ?? '')}`;
                },
            }).configure({
                deleteTriggerWithBackspace: true,
                suggestion: {
                    char: trigger,
                    decorationClass: mentionQueryClass,
                    items: async ({ query, signal }: { query: string; signal: AbortSignal }) => [
                        ...(await items(query, { signal })),
                    ],
                    render: bridge.renderer,
                    // The list is drawn by the family and placed by `mount`; a press outside the
                    // text and the list closes it, as the plugin does by default.
                },
            }),
            Extension.create({
                name: 'brixMentionAria',
                addProseMirrorPlugins() {
                    return [
                        new pm.state.Plugin({
                            props: { attributes: () => bridge.attributes() },
                        }),
                    ];
                },
            }),
        );
    }

    if (inputs.tables) {
        const tableModule = await import('@tiptap/extension-table');
        const cell = (base: typeof tableModule.TableCell) =>
            base.extend({
                addAttributes(this: Parent) {
                    const parent = keep(this.parent?.() ?? {}, ['colspan', 'rowspan']);
                    return {
                        ...parent,
                        colspan: {
                            ...parent.colspan,
                            parseHTML: (element: HTMLElement) =>
                                clampSpan(element.getAttribute('colspan')),
                        },
                        rowspan: {
                            ...parent.rowspan,
                            parseHTML: (element: HTMLElement) =>
                                clampSpan(element.getAttribute('rowspan')),
                        },
                    };
                },
            });
        added.push(
            tableModule.Table.extend({
                addAttributes() {
                    return {};
                },
                // No `colgroup` and no `style`: no column has a width to write.
                renderHTML() {
                    return ['table', {}, ['tbody', 0]];
                },
            }).configure({ resizable: false }),
            tableModule.TableRow.extend({
                addAttributes() {
                    return {};
                },
            }),
            cell(tableModule.TableHeader as typeof tableModule.TableCell),
            cell(tableModule.TableCell),
        );
    }

    if (inputs.upload !== undefined && pm !== undefined) {
        const imageModule = await import('@tiptap/extension-image');
        const allowed = (src: unknown) => isAllowedSource(src, (uri) => isAllowedUri(uri));
        const plugin = inputs.upload.plugin(pm, allowed);
        added.push(
            imageModule.Image.extend({
                addAttributes(this: Parent) {
                    const parent = keep(this.parent?.() ?? {}, ['src', 'alt']);
                    return {
                        ...parent,
                        src: {
                            ...parent.src,
                            parseHTML: (element: HTMLElement) => {
                                const src = element.getAttribute('src');
                                return allowed(src) ? src : null;
                            },
                            renderHTML: (attributes: Record<string, unknown>) =>
                                allowed(attributes.src) ? { src: attributes.src } : {},
                        },
                    };
                },
                // A picture without an allowed source is not a picture: the rule refuses it.
                parseHTML() {
                    return [
                        {
                            tag: 'img[src]',
                            getAttrs: (element: HTMLElement) =>
                                allowed(element.getAttribute('src')) ? null : false,
                        },
                    ];
                },
                // The library turns `![alt](src)` typed in the text into a picture; this editor
                // takes pictures from its upload only.
                addInputRules() {
                    return [];
                },
            }).configure({ inline: false, allowBase64: false, resize: false }),
            Extension.create({
                name: 'brixUpload',
                addProseMirrorPlugins() {
                    return [plugin];
                },
            }),
        );
    }

    return added;
}
