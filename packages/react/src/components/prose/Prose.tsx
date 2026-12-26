import {
    enhanceProse,
    type MergeField,
    PROSE_LABELS,
    type ProseEnhancement,
} from '@noix-dev/brix-core';
import {
    type ComponentProps,
    type Ref,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { PROSE_ADDITIONS, PROSE_ROOT, PROSE_SHARED_RULES, PROSE_STOP } from './proseClasses';

export type ProseProps = ComponentProps<'div'> & {
    /** Added to every heading's level, for what it is announced and drawn as. 0 to 5. */
    headingOffset?: number;
    /**
     * Draws `{{token}}` in stored HTML as a merge field's chip: `true` draws the token, a list
     * draws each field's label and marks a token the list does not hold. Opt-in; only HTML through
     * `dangerouslySetInnerHTML` is touched, as with tables. Live.
     */
    mergeFields?: boolean | readonly MergeField[];
};

function assignRef<E>(ref: Ref<E> | undefined, node: E | null): void {
    if (typeof ref === 'function') ref(node);
    else if (ref !== null && ref !== undefined) ref.current = node;
}

/**
 * A container that draws content the application did not write as components (rendered
 * Markdown, a changelog, a description stored as HTML) the way the rich editor draws it.
 * **It does not sanitise.** Stored HTML goes in through `dangerouslySetInnerHTML` on `Prose`
 * itself, never on an element inside it, and is drawn as given: HTML from anywhere a person can
 * write to must be cleaned by the application before it reaches `dangerouslySetInnerHTML`. A
 * table written as a child goes in a `ProseTable`, which is its scroll box; a bare child table is
 * drawn as a plain table.
 *
 * The content is `children`, or stored HTML through `dangerouslySetInnerHTML`, which lands on the
 * container like every other prop of a `div`; one or the other, as React requires. The container
 * adds no role and no landmark: headings, lists and tables are read as the content says.
 *
 * The rules are the rich editor's own (`contentRules.ts`: headings 1 to 3, paragraphs, lists, the
 * quote, inline code, links in `--primary`, the rule, a mention chip, a picture), with the three
 * that name a side written logically, so a right-to-left document needs nothing. Added for what
 * the editor cannot write: a fourth heading level, a code block on the code surface and a table
 * with a `--muted` head row. Both scroll inline inside their own box, so a wide table or a long
 * line never widens the page, and a long word wraps.
 *
 * After mount and after every change of the content (core's `enhanceProse`):
 *
 * - **No node React placed is moved.** Only stored HTML, which React does not track node by node,
 *   has each table put in a scroll box, a `div` of its own: the one change to its structure. The
 *   door is read from what was passed (`dangerouslySetInnerHTML` on `Prose`), never guessed from
 *   the DOM. A child table's box is a `ProseTable`, written by the consumer; a bare child table is
 *   left as it is.
 * - **`headingOffset`** (default 0, clamped to 0..5) writes `aria-level` and `data-level` on
 *   every heading, its level plus the offset, capped at 6, and the heading is drawn at that
 *   level: a README's `h1` under a page with its own is announced and drawn as a level 2. The
 *   elements are not replaced.
 * - **A box or a code block that overflows is a focus stop**, named by the table's caption or the
 *   label contract (`proseTable` "Table", `proseCode` "Code"), with the focus recipe's ring, so
 *   a keyboard can scroll it with the arrows. One that fits is no stop. A `ProseTable` makes its
 *   own box a stop.
 * - **`mergeFields`** (opt-in) draws each `{{token}}` of stored HTML, outside code, as the rich
 *   editor's merge field chip: a list draws the field's label and marks a token it does not hold,
 *   `true` draws the token itself. Only HTML through `dangerouslySetInnerHTML` is touched, as with
 *   tables; children keep their text. Live: a renamed label or a newly listed token is drawn again.
 *
 * Links keep the browser's behaviour; routing them is the application's. Under a page shape the
 * rhythm follows page density (`density.css`). Nothing is done on a server: the content is
 * rendered as given and read once the container is mounted.
 */
export function Prose({
    headingOffset = 0,
    mergeFields,
    className,
    ref,
    children,
    ...rest
}: ProseProps) {
    const labels = useFamilyLabels(PROSE_LABELS);
    const root = useRef<HTMLDivElement | null>(null);
    const enhancement = useRef<ProseEnhancement | undefined>(undefined);
    const setRoot = useCallback(
        (node: HTMLDivElement | null) => {
            root.current = node;
            assignRef(ref, node);
        },
        [ref],
    );

    // The HTML door is `dangerouslySetInnerHTML`: only then is the content a string that React
    // does not track node by node, and only then may a table be put in a box. Read from what the
    // consumer passed, never guessed from the DOM, and asked by core through a getter at the
    // moment it is about to touch the content. What the getter reads is written in a layout
    // effect: that runs in the commit that changed the DOM, before the mutation observer's
    // microtask, where a passive effect may run after it (an update from a timer, a transition)
    // and a value written in render may belong to a render that is never committed.
    const html = rest.dangerouslySetInnerHTML !== undefined;
    const door = useRef(html);
    useLayoutEffect(() => {
        door.current = html;
    });

    // Built on the first run once the container is in the document, told again on every change
    // of what it reads; StrictMode's second mount builds it anew after the cleanup below.
    // The list is read through its serialised form, so a literal rebuilt on every render does not
    // run the effect again.
    const fieldsKey = JSON.stringify(mergeFields ?? null);
    useEffect(() => {
        const fields = JSON.parse(fieldsKey) as boolean | readonly MergeField[] | null;
        const options = {
            headingOffset,
            tableLabel: labels.proseTable,
            codeLabel: labels.proseCode,
            wrapTables: () => door.current,
            mergeFields: fields ?? undefined,
            mergeFieldWords: { name: labels.mergeFieldName, unknown: labels.mergeFieldUnknown },
        };
        if (enhancement.current !== undefined) enhancement.current.update(options);
        else if (root.current !== null) enhancement.current = enhanceProse(root.current, options);
    }, [
        headingOffset,
        labels.proseTable,
        labels.proseCode,
        fieldsKey,
        labels.mergeFieldName,
        labels.mergeFieldUnknown,
    ]);

    useEffect(
        () => () => {
            enhancement.current?.destroy();
            enhancement.current = undefined;
        },
        [],
    );

    return (
        <div
            {...rest}
            ref={setRoot}
            data-slot="prose"
            className={cn(PROSE_SHARED_RULES, PROSE_ROOT, PROSE_ADDITIONS, PROSE_STOP, className)}
        >
            {children}
        </div>
    );
}
