import { isAllowedUri } from '@tiptap/extension-link';
import type { AnyExtension, Editor } from '@tiptap/vue-3';
import {
    type MergeFieldInputs,
    type MergeFieldLibrary,
    mergeFieldNode,
    mergeFieldTrigger,
    type SuggestionFactory,
} from './mergeFieldRuntime';
import {
    clampSpan,
    createMentionBridge,
    isAllowedSource,
    type RichEditorMentionItem,
    type RichEditorMentions,
} from './presets';
import type { PmModules } from './richEditorUpload';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * The rich editor's four presets at run time, private to the family: the one place their
 * libraries are reached, with the upload block, the mention list, the table menu and the merge
 * fields (`mergeFieldRuntime.ts`, whose node and rules need no library of their own).
 *
 * **THE EDITOR REACHES THIS FILE ONLY BY `import()`, AND ONLY WHEN A PRESET IS GIVEN.** So an
 * editor given none of them loads none of what is here, and its entry chunk carries none of it,
 * the list, the table menu and the menu family it draws included. The `import()` lines are in the
 * graph all the same: Vite stands an absent library in, while a bundler that resolves every
 * specifier needs the libraries installed or external (ADR 0014). Inside, each library is loaded by `import()` for its own
 * prop: `@tiptap/extension-mention` and `@tiptap/suggestion` for `mentions`,
 * `@tiptap/extension-table` for `tables`, `@tiptap/extension-image` and `@tiptap/pm` for `upload`
 * (and `@tiptap/pm` for `mentions`, whose combobox state is a plugin).
 *
 * **NO TYPE IS READ FROM THOSE LIBRARIES.** A consumer's type check reads this file whether or not
 * a preset is given, and it resolves every `import()` it sees; a library the consumer did not
 * install would be a type error in their own check. So each of those `import()` lines carries a
 * `@ts-ignore` (an expectation would fail where the library IS installed, as it is here), and what
 * it returns is read through the shapes below.
 *
 * **THE ALLOWLIST HOLDS FOR EVERY NODE ADDED HERE, WITH OR WITHOUT `features`.** A mention keeps
 * its `id` and `label`; a picture its `src` and `alt`, the `src` held to the link's schemes; a
 * table cell its `colspan` and `rowspan`, each clamped to `1`-`MAX_SPAN`; a table and a row keep
 * nothing, and a table is written as `<table><tbody>` with no `style` and no `colgroup`. These
 * nodes are new, so no stored document relies on an attribute the library would have kept. A node
 * named `image` among the caller's `extensions` takes the picture's place and is the caller's.
 *
 * **A TABLE SCROLLS SIDEWAYS IN ITS OWN BOX**, drawn in the editing view only (a node view), so a
 * wide table does not run under the editor's clipped edge and a saved text carries no wrapper.
 * The box is `p-1 -m-1`, the 4px a focus ring and its gap need inside anything that scrolls.
 *
 * **TAB WALKS THE CELLS AND LEAVES AT THE END.** Tab and Shift+Tab move to the next and previous
 * cell; in the last cell (or the first, going back) they do nothing here, so the browser moves
 * the focus out of the editor. The library adds a row instead, which traps a keyboard user in a
 * table that grows with every press.
 */

export { createUploadController } from './richEditorUpload';
export { prepareMergeFields } from './mergeFieldRuntime';
export { default as RichEditorMentionList } from './RichEditorMentionList.vue';
export { default as RichEditorTableMenu } from './RichEditorTableMenu.vue';
export { default as RichEditorFieldMenu } from './RichEditorFieldMenu.vue';

/** What `loadPresets` builds from. */
export interface PresetInputs {
    /** The mentions: `items` answers the caller's function as it is now; the trigger is fixed. */
    mentions?: { items: () => RichEditorMentions['items']; trigger?: string };
    mentionBridge?: ReturnType<typeof createMentionBridge>;
    tables: boolean;
    upload?: {
        /** The upload plugin, given the loaded `@tiptap/pm` modules and the source check. */
        plugin: (pm: PmModules, allowed: (src: unknown) => boolean) => unknown;
        /** Whether the caller's extensions bring a node named `image`: the preset's is left out. */
        ownPicture?: boolean;
    };
    /** The merge fields: the list and the words, read live, and what a typed chip says. */
    mergeFields?: MergeFieldInputs;
}

/** The editor library's parts the presets build from, handed in by the editor. */
export type PresetLibrary = MergeFieldLibrary & {
    Extension: { create: (config: Record<string, unknown>) => AnyExtension };
};

/** What `loadPresets` hands the editor. */
export interface LoadedPresetExtensions {
    extensions: AnyExtension[];
    /** Draws every merge field chip again from the current list and words; with `mergeFields`. */
    refreshFields?: () => void;
    /**
     * Why the merge fields' typed trigger could not be loaded: the editor is built with the rest of
     * the presets, the chips, their rules and the menu included, and without the trigger.
     */
    triggerError?: unknown;
}

/** The utilities a dotted query wears while the list is open, on the plugin's own decoration. */
export const mentionQueryClass =
    'decoration-muted-foreground underline decoration-dotted underline-offset-3';

/** The box a table scrolls in: the 4px a focus ring needs, given back by the negative margin. */
export const tableScrollClass = '-m-1 overflow-x-auto p-1';

/** The gap the mention list keeps from the viewport's side edges once it has been shifted. */
const VIEWPORT_GAP = 8;

/**
 * The positioning's last step for the mention list, after the suggestion plugin's `flip`: the
 * panel is moved back along the line so it ends inside the viewport rather than past its side
 * edge, `VIEWPORT_GAP` in from it. Floating UI's own `shift`, written here because that library
 * is the suggestion plugin's and not a dependency of this package. A panel wider than the
 * viewport keeps its start edge in view.
 */
export function keepInViewport() {
    return {
        name: 'brixKeepInViewport',
        fn({
            x,
            y,
            strategy,
            rects,
        }: {
            x: number;
            y: number;
            strategy: string;
            rects: { floating: { width: number } };
        }): { x: number; y: number } {
            // An absolute panel in the body is placed in page coordinates, a fixed one in the
            // viewport's own.
            const scrolled = strategy === 'fixed' ? 0 : window.scrollX;
            const start = scrolled + VIEWPORT_GAP;
            const end =
                scrolled +
                document.documentElement.clientWidth -
                rects.floating.width -
                VIEWPORT_GAP;
            return { x: Math.max(start, Math.min(x, end)), y };
        },
    };
}

/** A library node, as far as this file reads it: extended, and the result configured. */
interface Extendable {
    extend(config: object): Extended;
}
type Extended = AnyExtension & { configure(options: object): AnyExtension };

/** A node as a view draws it. */
interface ViewNode {
    type: unknown;
}

type Parent = { parent: (() => object) | null | undefined };

/** Only the named attributes of a node's parent's, so a library release adds none. */
function keep(all: object, names: readonly string[]): Record<string, object> {
    return Object.fromEntries(
        Object.entries(all).filter(([name]) => names.includes(name)),
    ) as Record<string, object>;
}

/** The table's view: the table in a box of its own that scrolls sideways. */
function tableView({ node }: { node: ViewNode }) {
    const dom = document.createElement('div');
    dom.dataset.slot = 'rich-editor-table-scroll';
    dom.className = tableScrollClass;
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    table.append(body);
    dom.append(table);
    return {
        dom,
        contentDOM: body,
        update: (next: ViewNode) => next.type === node.type,
    };
}

/** How often one query is asked while the caller's function keeps changing. */
const MOST_ASKS = 3;
/** Why a query ends without rows when every answer came from a function no longer given. */
const OUTDATED = new Error('The mentions changed while every answer was awaited.');

/**
 * The answer to one query from the function the caller gives now. When another function was given
 * while the answer was awaited, a rejection included, the answer is dropped and the new one is
 * asked. Bounded, because a function written anew on every render that also sets the parent's state
 * changes each time it is asked. Rejects with `OUTDATED` when the last answer is not from the
 * function given by then: who it names may be no one the current source would offer.
 */
async function askLive(
    items: () => RichEditorMentions['items'],
    query: string,
    signal: AbortSignal,
): Promise<RichEditorMentionItem[]> {
    for (let asked = 1; ; asked += 1) {
        const ask = items();
        const settled = () => signal.aborted || items() === ask;
        try {
            const answer = await ask(query, { signal });
            if (settled()) return [...answer];
        } catch (error) {
            if (settled()) throw error;
        }
        if (asked >= MOST_ASKS) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(
                    `\`RichEditor\` dropped ${MOST_ASKS} answers to one mention: \`mentions.items\` ` +
                        'was another function each time. Give one that keeps its identity.',
                );
            }
            throw OUTDATED;
        }
    }
}

/** The `@tiptap/pm` modules, loaded once per build that needs them. */
async function loadPm(): Promise<PmModules> {
    const [state, view] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the file's docblock
        // @ts-ignore: an optional peer, which a consumer's type check may not resolve
        import('@tiptap/pm/state'),
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the file's docblock
        // @ts-ignore: an optional peer, which a consumer's type check may not resolve
        import('@tiptap/pm/view'),
    ]);
    return { state, view } as unknown as PmModules;
}

/**
 * The extensions the four presets add, in a fixed order, each library loaded only for its prop.
 * `library` is the editor library's own parts, handed in so this file reaches them through the
 * family's import rather than a second one. Rejects when a library cannot be loaded.
 */
export async function loadPresets(
    inputs: PresetInputs,
    library: PresetLibrary,
): Promise<LoadedPresetExtensions> {
    const { Extension } = library;
    const added: AnyExtension[] = [];
    let refreshFields: (() => void) | undefined;
    const pm =
        inputs.upload !== undefined || inputs.mentions !== undefined ? await loadPm() : undefined;

    if (inputs.mentions !== undefined && inputs.mentionBridge !== undefined && pm !== undefined) {
        const bridge = inputs.mentionBridge;
        const { items } = inputs.mentions;
        const trigger = inputs.mentions.trigger ?? '@';
        // A key of the family's own, so the bridge can close the list as Escape does.
        const pluginKey = bridge.pluginKey(() => new pm.state.PluginKey('brixMention'));
        const { Mention } = (await import(
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the file's docblock
            // @ts-ignore: an optional peer, which a consumer's type check may not resolve
            '@tiptap/extension-mention'
        )) as unknown as { Mention: Extendable };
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
                    pluginKey,
                    decorationClass: mentionQueryClass,
                    items: ({ query, signal }: { query: string; signal: AbortSignal }) =>
                        askLive(items, query, signal).catch((error: unknown) => {
                            if (!signal.aborted) bridge.failed();
                            throw error;
                        }),
                    render: bridge.renderer,
                    // `flip` is the plugin's default; the shift keeps the panel off the side edges.
                    floatingUi: { middleware: [keepInViewport()] },
                    // The list is drawn by the family and placed by `mount`; a press outside the
                    // text and the list closes it, as the plugin does by default.
                },
            }),
        );
    }

    if (inputs.tables) {
        const tableModule = (await import(
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the file's docblock
            // @ts-ignore: an optional peer, which a consumer's type check may not resolve
            '@tiptap/extension-table'
        )) as unknown as Record<'Table' | 'TableRow' | 'TableHeader' | 'TableCell', Extendable>;
        const cell = (base: Extendable) =>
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
                addNodeView() {
                    return tableView;
                },
                addKeyboardShortcuts(this: {
                    parent?: () => Record<string, () => boolean>;
                    editor: Editor;
                }) {
                    // Read when the key is pressed: the commands are bound to the state of the
                    // moment they are read.
                    const commands = () =>
                        this.editor.commands as unknown as Record<
                            'goToNextCell' | 'goToPreviousCell',
                            () => boolean
                        >;
                    return {
                        ...this.parent?.(),
                        Tab: () => commands().goToNextCell(),
                        'Shift-Tab': () => commands().goToPreviousCell(),
                    };
                },
            }).configure({ resizable: false }),
            tableModule.TableRow.extend({
                addAttributes() {
                    return {};
                },
            }),
            cell(tableModule.TableHeader),
            cell(tableModule.TableCell),
        );
    }

    if (inputs.upload !== undefined && pm !== undefined) {
        const allowed = (src: unknown) => isAllowedSource(src, (uri) => isAllowedUri(uri));
        const plugin = inputs.upload.plugin(pm, allowed);
        if (inputs.upload.ownPicture !== true) {
            const { Image } = (await import(
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the file's docblock
                // @ts-ignore: an optional peer, which a consumer's type check may not resolve
                '@tiptap/extension-image'
            )) as unknown as { Image: Extendable };
            added.push(
                Image.extend({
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
            );
        }
        added.push(
            Extension.create({
                name: 'brixUpload',
                addProseMirrorPlugins() {
                    return [plugin];
                },
            }),
        );
    }

    let triggerError: unknown;
    let listPm = pm;
    let fieldBridge: ReturnType<typeof createMentionBridge> | undefined;
    if (inputs.mergeFields !== undefined) {
        const fieldInputs = inputs.mergeFields;
        const node = mergeFieldNode(library, fieldInputs);
        added.push(node.extension);
        refreshFields = node.refresh;
        const { trigger, bridge } = fieldInputs;
        if (trigger !== undefined && trigger !== '' && bridge !== undefined) {
            // Its own load: a trigger that cannot be loaded leaves the chips, the rules and the
            // menu working (the approved page's decision 6).
            try {
                const triggerPm = pm ?? (await loadPm());
                const { Suggestion } = (await import(
                    // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the file's docblock
                    // @ts-ignore: an optional peer, which a consumer's type check may not resolve
                    '@tiptap/suggestion'
                )) as unknown as { Suggestion: SuggestionFactory };
                const pluginKey = bridge.pluginKey(
                    () => new triggerPm.state.PluginKey('brixMergeField'),
                );
                added.push(
                    mergeFieldTrigger(
                        library,
                        Suggestion,
                        pluginKey,
                        { ...fieldInputs, trigger, bridge },
                        { decorationClass: mentionQueryClass, middleware: [keepInViewport()] },
                    ),
                );
                listPm = triggerPm;
                fieldBridge = bridge;
            } catch (error) {
                triggerError = error;
            }
        }
    }

    // One combobox attribute plugin for both lists: the library keeps the first value two plugins
    // give an attribute, so a closed list's `aria-expanded="false"` would hide the other's open
    // one. The open list's attributes win; typing one trigger closes the other list.
    const lists = [
        ...(inputs.mentions !== undefined && pm !== undefined && inputs.mentionBridge !== undefined
            ? [inputs.mentionBridge]
            : []),
        ...(fieldBridge === undefined ? [] : [fieldBridge]),
    ];
    if (lists.length > 0 && listPm !== undefined) {
        const statePm = listPm.state;
        // Held for one editor: taken when it is created and given back when it is destroyed, so a
        // destroyed or rebuilt editor leaves no listener behind to dismiss the other list.
        let releases: (() => void)[] = [];
        const release = () => {
            for (const stop of releases) stop();
            releases = [];
        };
        added.push(
            Extension.create({
                name: 'brixListAria',
                onCreate() {
                    release();
                    releases = lists.map((list) =>
                        list.subscribe(() => {
                            if (!list.state().open) return;
                            for (const other of lists) if (other !== list) other.dismiss();
                        }),
                    );
                },
                onDestroy() {
                    release();
                },
                addProseMirrorPlugins() {
                    return [
                        new statePm.Plugin({
                            props: {
                                attributes: () =>
                                    (
                                        lists.find((list) => list.state().open) ?? lists[0]!
                                    ).attributes(),
                            },
                        }),
                    ];
                },
            }),
        );
    }

    return { extensions: added, refreshFields, triggerError };
}
