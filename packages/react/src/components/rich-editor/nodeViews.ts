import type { NodeViewRenderer } from '@tiptap/core';
import type { ComponentType } from 'react';

/**
 * A consumer's own node drawn with a component of theirs, behind the editor's door: the helper
 * their extension takes and the list the editor draws from. The two packages hold this file
 * twice; only the imports and the component's type differ.
 *
 * **THE COMPONENT IS THE EDITOR'S CHILD.** The library's node view owns one element in the text
 * and puts it on this list; `RichEditor` draws the component into that element from its own tree
 * (a portal), so it reads the application's context like any other child. Nothing of it is drawn
 * before the editor is built, so a server draws none.
 *
 * **LEAVES ONLY.** A node with content would need the library's text inside the component's
 * markup, in an element that has to exist before the component is drawn; that is refused with an
 * error as the editor is built rather than half done.
 */

/** A node as its component reads it, handed over whole and new each time something changes. */
export interface RichEditorNode<A = Record<string, unknown>> {
    /** The node's attributes, as the document holds them. */
    attrs: A;
    /** Whether this node alone is selected. The editor draws no look for it. */
    selected: boolean;
    /** Whether the text can be edited now: false while the editor is `readonly` or held. */
    editable: boolean;
    /**
     * Changes the attributes named, as one step to undo, and reports the document. Does nothing
     * while the text cannot be edited, or once the node has left it.
     */
    updateAttributes: (attrs: Partial<A>) => void;
    /**
     * Takes the node out of the text, as one step to undo; from a control inside it, the focus
     * goes back to the text. Does nothing while the text cannot be edited.
     */
    deleteNode: () => void;
}

/** The component a node is drawn with: it gets the node as its one prop. */
export type RichEditorNodeComponent<A = Record<string, unknown>> = ComponentType<{
    node: RichEditorNode<A>;
}>;

/** One node on the page: the element the library placed, and what is drawn into it. */
export interface NodeViewEntry {
    /** Unique for the element's life, so a node drawn anew mounts its component anew. */
    key: number;
    dom: HTMLElement;
    component: ComponentType<{ node: RichEditorNode }>;
    node: Omit<RichEditorNode, 'editable'>;
}

/** The nodes one editor draws with a component. */
export interface NodeViewList {
    /** The entries now; the same array until one changes. */
    entries: () => readonly NodeViewEntry[];
    subscribe: (listener: () => void) => () => void;
}

interface NodeViewStore extends NodeViewList {
    set: (entry: NodeViewEntry) => void;
    remove: (key: number) => void;
}

// By the editor, because the library makes its node views while the editor is still being built.
const stores = new WeakMap<object, NodeViewStore>();
let keys = 0;

function storeOf(editor: object): NodeViewStore {
    const known = stores.get(editor);
    if (known !== undefined) return known;
    let entries: readonly NodeViewEntry[] = [];
    const listeners = new Set<() => void>();
    const say = (next: readonly NodeViewEntry[]) => {
        entries = next;
        listeners.forEach((listener) => listener());
    };
    const made: NodeViewStore = {
        entries: () => entries,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        set(entry) {
            say(
                entries.some(({ key }) => key === entry.key)
                    ? entries.map((old) => (old.key === entry.key ? entry : old))
                    : [...entries, entry],
            );
        },
        remove(key) {
            say(entries.filter((entry) => entry.key !== key));
        },
    };
    stores.set(editor, made);
    return made;
}

/** The nodes `editor` draws with a component, for the family alone. */
export function nodeViewsOf(editor: object): NodeViewList {
    return storeOf(editor);
}

/** What inside a node answers its own events: a press or a key there is not the text's. */
const CONTROLS =
    'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';

/**
 * Draws a node of your own with a component: give the result to the node's `addNodeView`. The
 * component gets one prop, `node` (`RichEditorNode`), and reads your application's context as any
 * child of `RichEditor` does. Read once, with `extensions`.
 *
 * For a leaf, a node without `content`; a node with `content` throws as the editor is built. It
 * draws in `RichEditor` only: another editor of the same library shows an empty element. What is
 * saved and copied is still the node's own `renderHTML`, and read back through its `parseHTML`.
 *
 * A press, a key or a paste in a control inside the component (a link, a button, a field, or
 * anything with `tabindex`) is the component's; everything else is the text's, so a press beside
 * them selects the node. A component can be mounted anew when its node moves, so keep what has to
 * last in `attrs`.
 */
export function richEditorNodeView<A extends object = Record<string, unknown>>(
    component: RichEditorNodeComponent<A>,
): (this: { name: string; type: { isLeaf: boolean } }) => NodeViewRenderer {
    return function addNodeView() {
        if (!this.type.isLeaf) {
            throw new Error(
                `\`richEditorNodeView\` draws leaves only, and the node \`${this.name}\` has ` +
                    '`content`. Leave its `content` out and keep the data in its attributes, or ' +
                    'write a node view of the library for it.',
            );
        }
        return ({ editor, node: first, getPos }) => {
            const store = storeOf(editor);
            let node = first;
            let selected = false;
            keys += 1;
            const key = keys;
            const dom = document.createElement(node.isInline ? 'span' : 'div');
            dom.dataset.slot = 'rich-editor-node';
            dom.setAttribute('contenteditable', 'false');

            /** Where the node is, or nothing while it is not in the text. */
            const place = (): number | undefined => {
                if (editor.isDestroyed || !editor.isEditable || !dom.isConnected) return undefined;
                return getPos();
            };
            const updateAttributes = (attrs: object) => {
                const pos = place();
                if (pos === undefined) return;
                editor.commands.command(({ tr }) => {
                    // One attribute at a time, which keeps the node selected where it was.
                    for (const [name, value] of Object.entries(attrs)) {
                        if (name in node.attrs) tr.setNodeAttribute(pos, name, value);
                    }
                    return true;
                });
            };
            const deleteNode = () => {
                const pos = place();
                if (pos === undefined) return;
                const focused = dom.contains(dom.ownerDocument.activeElement);
                const chain = editor.chain().deleteRange({ from: pos, to: pos + node.nodeSize });
                (focused ? chain.focus() : chain).run();
            };
            const draw = () =>
                store.set({
                    key,
                    dom,
                    component: component as NodeViewEntry['component'],
                    node: { attrs: { ...node.attrs }, selected, updateAttributes, deleteNode },
                });
            const select = (next: boolean) => {
                selected = next;
                dom.classList.toggle('ProseMirror-selectednode', next);
                draw();
            };

            draw();
            return {
                dom,
                update(next) {
                    if (next.type !== node.type) return false;
                    // Called for a decoration beside it as well, which changes nothing here.
                    if (next !== node) {
                        node = next;
                        draw();
                    }
                    return true;
                },
                selectNode: () => select(true),
                deselectNode: () => select(false),
                stopEvent: (event) =>
                    !/^(drag|drop)/.test(event.type) &&
                    event.target instanceof Element &&
                    event.target !== dom &&
                    dom.contains(event.target.closest(CONTROLS)),
                // What the component draws is not an edit; the selection is the library's to read.
                ignoreMutation: (mutation) => mutation.type !== 'selection',
                destroy: () => store.remove(key),
            };
        };
    };
}
