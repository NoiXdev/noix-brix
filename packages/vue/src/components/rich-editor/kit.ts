import type { RichEditorKitOptions } from '@noix-dev/brix-core';
import Link from '@tiptap/extension-link';
import StarterKit, { type StarterKitOptions } from '@tiptap/starter-kit';
import type { AnyExtension, Editor } from '@tiptap/vue-3';
import { storedHref, withoutRefusedLinks } from './links';

/**
 * The attributes a restricted editor keeps, per node and mark; every other node and mark keeps
 * none. An allowlist over attributes, as the feature list is one over nodes and marks: an
 * attribute a later kit release adds is not kept either.
 */
const KEPT_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
    heading: ['level'],
    link: ['href'],
};

/**
 * What a restricted editor keeps besides, with `format="json"`: the number a numbered list starts
 * at and a code block's language. A stored JSON document holds both as plain attributes, and an
 * editor that dropped them would renumber a list and forget a language on its first edit, in a
 * document whose format promises to keep what its schema holds. HTML does not keep them, because
 * there the attributes are the contract a server's allowlist is written from.
 */
const KEPT_IN_JSON: Readonly<Record<string, readonly string[]>> = {
    orderedList: ['start'],
    codeBlock: ['language'],
};

/** The fixed attributes every link carries; the editor writes them, the content never does. */
const LINK_ATTRIBUTES = { rel: 'noreferrer noopener', target: '_blank' };

/** The extension with only its kept attributes in the schema. A plain extension is untouched. */
function keepOnly(extension: AnyExtension, json: boolean): AnyExtension {
    if (extension.type !== 'node' && extension.type !== 'mark') return extension;
    const kept = [
        ...(KEPT_ATTRIBUTES[extension.name] ?? []),
        ...(json ? (KEPT_IN_JSON[extension.name] ?? []) : []),
    ];
    const config = {
        addAttributes(this: { parent: (() => Record<string, unknown>) | null }) {
            const all = this.parent?.() ?? {};
            return Object.fromEntries(Object.entries(all).filter(([name]) => kept.includes(name)));
        },
    };
    // The config types differ between a node and a mark; the field is the same in both.
    return extension.extend(config as Parameters<typeof extension.extend>[0]);
}

/** What a preserve list keeps for reading only (core's `richEditorKitOptions`). */
type Preserved = NonNullable<RichEditorKitOptions['preserved']>;

/** Nothing that authors a node or a mark: its parse rules, and so its schema, stay. */
const NO_AUTHORING = {
    addKeyboardShortcuts: () => ({}),
    addInputRules: () => [],
    addPasteRules: () => [],
};

/** The config shape `extend` takes, for a node and a mark alike. */
type ExtendConfig = Parameters<AnyExtension['extend']>[0];

/**
 * The extension as a preserve list keeps it: a kit extension it alone brought in authors
 * nothing, and a heading keeps the shortcuts and typed rules of the feature list's levels only.
 * The list item and its keymap are not tokens and are untouched, so Enter and Tab still work
 * inside a stored list.
 */
function forReading(extension: AnyExtension, preserved: Preserved): AnyExtension {
    if (preserved.kit.includes(extension.name)) {
        return extension.extend(NO_AUTHORING as ExtendConfig);
    }
    if (extension.name !== 'heading' || preserved.headingLevels.length === 0) return extension;
    const dropped = new Set(preserved.headingLevels);
    const config = {
        addKeyboardShortcuts(this: { parent: (() => Record<string, unknown>) | null }) {
            const all = this.parent?.() ?? {};
            return Object.fromEntries(
                Object.entries(all).filter(([key]) => !dropped.has(Number(key.slice(-1)))),
            );
        },
        // One rule per level, in the order of the levels.
        addInputRules(this: {
            parent: (() => unknown[]) | null;
            options: { levels: readonly number[] };
        }) {
            const all = this.parent?.() ?? [];
            return all.filter((_, index) => !dropped.has(this.options.levels[index] ?? 0));
        },
    };
    return extension.extend(config as ExtendConfig);
}

/**
 * The kit and the link the editor is built from. Not restricted (no `features`): today's kit and
 * today's link, untouched. Restricted: the same, with every node and mark held to the attributes
 * above, so a pasted or seeded link keeps only its `href` (its `rel` and `target` are the fixed
 * ones, its `class` and `title` are dropped), a numbered list keeps no `start` or `type` and a
 * code block no language class; with `json` the `start` and the language stay (`KEPT_IN_JSON`).
 * What `preserved` names alone is kept for reading only (`forReading`), and a link it alone keeps
 * is neither made from a typed nor a pasted URL.
 *
 * `trailingParagraph` false leaves out the kit's extension that appends an empty paragraph to a
 * document whose last block is not one, on the first transaction after the seed.
 *
 * `allowed` is asked where a link is made from typed or pasted text and for each link of pasted
 * HTML. It is not the library's `isAllowedUri`, which the schema reads and writes a stored
 * document by: there a refused target would lose its `href` from the value.
 */
export function editorKit(
    options: RichEditorKitOptions,
    {
        restricted,
        json,
        trailingParagraph,
        allowed,
    }: {
        restricted: boolean;
        json: boolean;
        trailingParagraph: boolean;
        /** The caller's rule for the target of a link a person adds. */
        allowed: (href: string) => boolean;
    },
): AnyExtension[] {
    const preserved = restricted ? options.preserved : undefined;
    const readOnlyLink = preserved?.link === true;
    const configured = Link.configure({
        // The editor is for writing, so a click inside it places the caret rather than leaving
        // the page.
        openOnClick: false,
        HTMLAttributes: LINK_ATTRIBUTES,
        // The library's own test of what looks like an address, and the caller's of its target.
        shouldAutoLink: (url) => Link.options.shouldAutoLink(url) && allowed(storedHref(url)),
        ...(readOnlyLink ? { autolink: false, linkOnPaste: false } : {}),
    });
    const ruled = configured.extend({
        transformPastedHTML: (html: string) => withoutRefusedLinks(html, allowed),
    } as ExtendConfig);
    const link = readOnlyLink ? ruled.extend(NO_AUTHORING as ExtendConfig) : ruled;
    const kit = restricted
        ? StarterKit.extend({
              addExtensions() {
                  const kept = (this.parent?.() ?? []).map((extension) =>
                      keepOnly(extension, json),
                  );
                  return preserved === undefined
                      ? kept
                      : kept.map((extension) => forReading(extension, preserved));
              },
          })
        : StarterKit;
    return [
        // The kit bundles a link of its own; this one carries the attributes above.
        kit.configure({
            ...options.kit,
            ...(trailingParagraph ? {} : { trailingNode: false }),
        } as Partial<StarterKitOptions>),
        ...(options.link ? [restricted ? keepOnly(link, json) : link] : []),
    ];
}

/**
 * Whether `html` loses nothing in `editor`'s schema: the editor's own HTML of it equals the value,
 * both read through the same HTML parser so a difference of spelling (quotes, `<br/>`) is not a
 * loss. A value that holds an element or an attribute the schema lacks reads differently and is
 * not. An empty value, or one that holds only whitespace, is the empty document.
 */
export function roundTrips(html: string, editor: Editor): boolean {
    if (html.trim() === '') return editor.isEmpty;
    const template = document.createElement('template');
    template.innerHTML = html;
    const given = template.innerHTML;
    template.innerHTML = editor.getHTML();
    return template.innerHTML === given;
}
