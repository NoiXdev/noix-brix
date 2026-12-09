import type { RichEditorKitOptions } from '@noix-dev/brix-core';
import Link from '@tiptap/extension-link';
import StarterKit, { type StarterKitOptions } from '@tiptap/starter-kit';
import type { AnyExtension } from '@tiptap/vue-3';

/**
 * The attributes a restricted editor keeps, per node and mark; every other node and mark keeps
 * none. An allowlist over attributes, as the feature list is one over nodes and marks: an
 * attribute a later kit release adds is not kept either.
 */
const KEPT_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
    heading: ['level'],
    link: ['href'],
};

/** The fixed attributes every link carries; the editor writes them, the content never does. */
const LINK_ATTRIBUTES = { rel: 'noreferrer noopener', target: '_blank' };

/** The extension with only its kept attributes in the schema. A plain extension is untouched. */
function keepOnly(extension: AnyExtension): AnyExtension {
    if (extension.type !== 'node' && extension.type !== 'mark') return extension;
    const kept = KEPT_ATTRIBUTES[extension.name] ?? [];
    const config = {
        addAttributes(this: { parent: (() => Record<string, unknown>) | null }) {
            const all = this.parent?.() ?? {};
            return Object.fromEntries(Object.entries(all).filter(([name]) => kept.includes(name)));
        },
    };
    // The config types differ between a node and a mark; the field is the same in both.
    return extension.extend(config as Parameters<typeof extension.extend>[0]);
}

/**
 * The kit and the link the editor is built from. Not restricted (no `features`): today's kit and
 * today's link, untouched. Restricted: the same, with every node and mark held to the attributes
 * above, so a pasted or seeded link keeps only its `href` (its `rel` and `target` are the fixed
 * ones, its `class` and `title` are dropped), a numbered list keeps no `start` or `type` and a
 * code block no language class.
 */
export function editorKit(options: RichEditorKitOptions, restricted: boolean): AnyExtension[] {
    const link = Link.configure({
        // The editor is for writing, so a click inside it places the caret rather than leaving
        // the page.
        openOnClick: false,
        HTMLAttributes: LINK_ATTRIBUTES,
    });
    const kit = restricted
        ? StarterKit.extend({
              addExtensions() {
                  return (this.parent?.() ?? []).map(keepOnly);
              },
          })
        : StarterKit;
    return [
        // The kit bundles a link of its own; this one carries the attributes above.
        kit.configure(options.kit as Partial<StarterKitOptions>),
        ...(options.link ? [restricted ? keepOnly(link) : link] : []),
    ];
}
