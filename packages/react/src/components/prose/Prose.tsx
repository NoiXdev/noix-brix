import { enhanceProse, type ProseEnhancement } from '@noix-dev/brix-core';
import { type ComponentProps, type Ref, useCallback, useEffect, useRef } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { PROSE_ADDITIONS, PROSE_ROOT, PROSE_SHARED_RULES, PROSE_STOP } from './proseClasses';

export type ProseProps = ComponentProps<'div'> & {
    /** Added to every heading's level, for what it is announced and drawn as. 0 to 5. */
    headingOffset?: number;
};

function assignRef<E>(ref: Ref<E> | undefined, node: E | null): void {
    if (typeof ref === 'function') ref(node);
    else if (ref !== null && ref !== undefined) ref.current = node;
}

/**
 * A container that draws content the application did not write as components (rendered
 * Markdown, a changelog, a description stored as HTML) the way the rich editor draws it.
 * **It does not sanitise.** The content is drawn as given: HTML from anywhere a person can write
 * to must be cleaned by the application before it reaches `dangerouslySetInnerHTML`.
 *
 * The content is `children`, or stored HTML through `dangerouslySetInnerHTML`, which lands on the
 * container like every other prop of a `div`. The container adds no role and no landmark:
 * headings, lists and tables are read as the content says.
 *
 * The rules are the rich editor's own (`../rich-editor/contentRules.ts`: headings 1 to 3,
 * paragraphs, lists, the quote, inline code, links in `--primary`, the rule, a mention chip, a
 * picture), with the three that name a side written logically, so a right-to-left document needs
 * nothing. Added for what the editor cannot write: a fourth heading level, a code block on the
 * code surface and a table with a `--muted` head row. Both scroll inline inside their own box,
 * so a wide table or a long line never widens the page, and a long word wraps.
 *
 * After mount and after every change of the content (core's `enhanceProse`):
 *
 * - **Each table is put in a scroll box**, a `div` of its own: THE ONE CHANGE TO THE CONTENT'S
 *   STRUCTURE. The table and every other element stay where they are. A table given as a child
 *   is a node React placed, and React does not expect it to move: give such a table its own box
 *   (a parent with the box's `data-slot`, which the docs page names) and it is left alone.
 * - **`headingOffset`** (default 0, clamped to 0..5) writes `aria-level` and `data-level` on
 *   every heading, its level plus the offset, capped at 6, and the heading is drawn at that
 *   level: a README's `h1` under a page with its own is announced and drawn as a level 2. The
 *   elements are not replaced.
 * - **A box or a code block that overflows is a focus stop**, named by the table's caption or the
 *   label contract (`proseTable` "Table", `proseCode` "Code"), with the focus recipe's ring, so
 *   a keyboard can scroll it with the arrows. One that fits is no stop.
 *
 * Links keep the browser's behaviour; routing them is the application's. Under a page shape the
 * rhythm follows page density (`density.css`). Nothing is done on a server: the content is
 * rendered as given and read once the container is mounted.
 */
export function Prose({ headingOffset = 0, className, ref, children, ...rest }: ProseProps) {
    const labels = useUiLabels();
    const root = useRef<HTMLDivElement | null>(null);
    const enhancement = useRef<ProseEnhancement | undefined>(undefined);
    const setRoot = useCallback(
        (node: HTMLDivElement | null) => {
            root.current = node;
            assignRef(ref, node);
        },
        [ref],
    );

    // Built on the first run once the container is in the document, told again on every change
    // of what it reads; StrictMode's second mount builds it anew after the cleanup below.
    useEffect(() => {
        const options = {
            headingOffset,
            tableLabel: labels.proseTable,
            codeLabel: labels.proseCode,
        };
        if (enhancement.current !== undefined) enhancement.current.update(options);
        else if (root.current !== null) enhancement.current = enhanceProse(root.current, options);
    }, [headingOffset, labels.proseTable, labels.proseCode]);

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
