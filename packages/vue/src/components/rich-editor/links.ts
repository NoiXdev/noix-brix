import type { Editor } from '@tiptap/vue-3';

/** The link a caret or a selection sits in: its whole run of text, and its target. */
export interface CurrentLink {
    from: number;
    to: number;
    href: string;
}

/**
 * The link the selection lies wholly inside, or nothing: for a caret, the link its next character
 * would join, which is what the toolbar button shows as active; for a selection, the one link
 * that holds all of it. A selection that reaches past a link, or over two, is not inside one. The
 * run is every neighbouring piece of the same target, bold or not.
 */
export function currentLink(editor: Editor): CurrentLink | undefined {
    const { selection, storedMarks } = editor.state;
    const { $from, from, to, empty } = selection;
    const { parent } = $from;
    if (!parent.inlineContent || !$from.sameParent(selection.$to)) return undefined;
    const start = from - $from.parentOffset;
    const runs: CurrentLink[] = [];
    parent.forEach((node, offset) => {
        const href: unknown = node.marks.find((mark) => mark.type.name === 'link')?.attrs.href;
        if (typeof href !== 'string') return;
        const last = runs[runs.length - 1];
        if (last !== undefined && last.to === start + offset && last.href === href) {
            last.to += node.nodeSize;
        } else runs.push({ from: start + offset, to: start + offset + node.nodeSize, href });
    });
    if (!empty) return runs.find((run) => run.from <= from && to <= run.to);
    if (!(storedMarks ?? $from.marks()).some((mark) => mark.type.name === 'link')) return undefined;
    // Between two links the caret belongs to the one before it, as a typed character would.
    return (
        runs.find((run) => run.from < from && from <= run.to) ??
        runs.find((run) => run.from === from)
    );
}

/**
 * Gives the whole link `href`, or with `null` takes the link away and keeps its text: one
 * transaction, which moves neither the caret nor the selection and which the automatic link stays
 * out of. The mark's other attributes stay.
 */
export function changeLink(editor: Editor, link: CurrentLink, href: string | null): boolean {
    return editor.commands.command(({ tr, state }) => {
        const type = state.schema.marks.link;
        if (type === undefined) return false;
        const { from, to } = link;
        if (href === null) tr.removeMark(from, to, type);
        else {
            state.doc.nodesBetween(from, to, (node, position) => {
                const mark = type.isInSet(node.marks);
                if (mark === undefined) return;
                tr.addMark(
                    Math.max(from, position),
                    Math.min(to, position + node.nodeSize),
                    type.create({ ...mark.attrs, href }),
                );
            });
        }
        tr.setMeta('preventAutolink', true);
        return true;
    });
}

/**
 * The target the link library stores for an address as it is typed or pasted: `example.com` with
 * the library's scheme before it, a mail address as a `mailto:`, and one with a scheme as it is.
 * The caller's rule is asked about what would be stored, never about the bare words.
 */
export function storedHref(typed: string): string {
    if (/^(?!localhost:)[a-z][a-z0-9+-]*:/i.test(typed)) return typed;
    return /^[^\s/?#@]+@[^\s/?#@]+$/.test(typed) ? `mailto:${typed}` : `http://${typed}`;
}

/**
 * Pasted or dropped HTML without the targets `allowed` refuses: such a link loses its `href`, so
 * its text is pasted and no link is. HTML with nothing to refuse is returned untouched.
 */
export function withoutRefusedLinks(html: string, allowed: (href: string) => boolean): string {
    if (!/<a\s/i.test(html)) return html;
    // A template's content is inert: nothing in it loads or runs.
    const template = document.createElement('template');
    template.innerHTML = html;
    const refused = [...template.content.querySelectorAll('a[href]')].filter(
        (link) => !allowed(link.getAttribute('href') ?? ''),
    );
    if (refused.length === 0) return html;
    refused.forEach((link) => link.removeAttribute('href'));
    return template.innerHTML;
}
