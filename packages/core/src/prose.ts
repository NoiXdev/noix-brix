/**
 * What a container of stored text does to the content in it, after it is drawn and after every
 * change to it, for `Prose` in both packages. It reads and writes the DOM, so it runs in the
 * browser only, after mount: nothing here is called on a server.
 *
 * - **A table gets a scroll box.** Each `table` whose parent is not already a scroll box is put
 *   in a `div` with the scroll box's `data-slot`, so a wide table scrolls inside its own box
 *   rather than widening the page. That is the one change to the content's structure: the table
 *   itself, and every other element, stays the element it was, in its place.
 * - **A heading offset** writes `aria-level` and `data-level` on every heading (its level plus the
 *   offset, capped at 6; the offset is clamped to 0..5 and read as 0 when it is not a number), so
 *   a document's `h1` can be announced and drawn as a level 2 under a page that has its own. The
 *   heading is not replaced. With no offset nothing is written, and what an earlier offset wrote
 *   is taken back; attributes the content brought itself are left alone.
 * - **A block that scrolls is a stop.** A scroll box, or a `pre`, whose content is wider than the
 *   block is given `tabindex="0"`, `role="region"` and a name (the table's `caption`, else
 *   `tableLabel`; `codeLabel` for a `pre`), so a keyboard can reach it and scroll it with the
 *   arrows; when it fits again they are taken off. Each block is watched with a
 *   `ResizeObserver`; where there is none, nothing is made a stop.
 *
 * Changes to the content are read with a `MutationObserver` on the container's subtree. The
 * module observes no attribute, so what it writes does not wake it again.
 */

/** The scroll box's `data-slot`, written here and nowhere else in the package. */
const SCROLL_BOX = 'prose-table';

/** What the container is told, and told again on every change of it. */
export interface ProseOptions {
    /** Added to every heading's level for its `aria-level` and `data-level`. Default 0. */
    headingOffset?: number;
    /** The name of a scrolling table that has no caption. */
    tableLabel: string;
    /** The name of a scrolling code block. */
    codeLabel: string;
}

/** The running enhancement of one container. */
export interface ProseEnhancement {
    /** Applies new options to the content as it stands. */
    update(options: ProseOptions): void;
    /** Stops reading the content. What was written stays. */
    destroy(): void;
}

const HEADINGS = 'h1, h2, h3, h4, h5, h6';
const STOP_ATTRIBUTES = ['tabindex', 'role', 'aria-label'] as const;

/** The offset as the container applies it: a whole number from 0 to 5. */
function clampOffset(offset: number | undefined): number {
    if (typeof offset !== 'number' || !Number.isFinite(offset)) return 0;
    return Math.min(5, Math.max(0, Math.trunc(offset)));
}

/**
 * Puts each table in `root` in a scroll box, writes a heading offset's `aria-level` and
 * `data-level`, and makes a scroll box or code block that overflows a named focus stop: now, and
 * after every change of the content until `destroy`. Call it in the browser, once the container
 * is in the document; `Prose` calls it for you.
 */
export function enhanceProse(root: HTMLElement, options: ProseOptions): ProseEnhancement {
    let current = options;
    /** The headings this module gave a level, so that only those lose it again. */
    const levelled = new Set<Element>();
    /** The blocks this module made a stop. */
    const stops = new Set<Element>();
    /** The blocks being watched for their width. */
    const watched = new Set<Element>();

    const resizes =
        typeof ResizeObserver === 'function'
            ? new ResizeObserver((entries) => {
                  for (const entry of entries) measure(entry.target);
              })
            : undefined;

    function nameOf(block: Element): string {
        if (block.tagName === 'PRE') return current.codeLabel;
        const caption = block.querySelector('caption')?.textContent?.trim();
        return caption ? caption : current.tableLabel;
    }

    function measure(block: Element): void {
        if (!root.contains(block)) return;
        if (block.scrollWidth > block.clientWidth) {
            block.setAttribute('tabindex', '0');
            block.setAttribute('role', 'region');
            block.setAttribute('aria-label', nameOf(block));
            stops.add(block);
        } else if (stops.has(block)) {
            for (const name of STOP_ATTRIBUTES) block.removeAttribute(name);
            stops.delete(block);
        }
    }

    function wrapTables(): void {
        for (const table of root.querySelectorAll('table')) {
            const parent = table.parentElement;
            if (parent === null || parent.getAttribute('data-slot') === SCROLL_BOX) continue;
            const box = table.ownerDocument.createElement('div');
            box.setAttribute('data-slot', SCROLL_BOX);
            parent.insertBefore(box, table);
            box.append(table);
        }
    }

    function levelHeadings(): void {
        const offset = clampOffset(current.headingOffset);
        for (const heading of root.querySelectorAll(HEADINGS)) {
            if (offset > 0) {
                const level = String(Math.min(6, Number(heading.tagName.slice(1)) + offset));
                heading.setAttribute('aria-level', level);
                heading.setAttribute('data-level', level);
                levelled.add(heading);
            } else if (levelled.has(heading)) {
                heading.removeAttribute('aria-level');
                heading.removeAttribute('data-level');
                levelled.delete(heading);
            }
        }
        for (const heading of levelled) if (!root.contains(heading)) levelled.delete(heading);
    }

    function watchBlocks(): void {
        if (resizes === undefined) return;
        const blocks = [...root.querySelectorAll(`pre, [data-slot="${SCROLL_BOX}"]`)];
        for (const block of watched) {
            if (blocks.includes(block)) continue;
            resizes.unobserve(block);
            watched.delete(block);
            stops.delete(block);
        }
        for (const block of blocks) {
            if (!watched.has(block)) {
                resizes.observe(block);
                watched.add(block);
            }
            measure(block);
        }
    }

    function apply(): void {
        wrapTables();
        levelHeadings();
        watchBlocks();
    }

    const mutations =
        typeof MutationObserver === 'function' ? new MutationObserver(() => apply()) : undefined;
    apply();
    mutations?.observe(root, { childList: true, subtree: true, characterData: true });

    return {
        update(next) {
            current = next;
            apply();
        },
        destroy() {
            mutations?.disconnect();
            resizes?.disconnect();
            watched.clear();
        },
    };
}
