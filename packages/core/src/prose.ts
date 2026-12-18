/**
 * What a container of stored text does to the content in it, after it is drawn and after every
 * change to it, for `Prose` and its `ProseTable` in both packages. It reads and writes the DOM, so
 * it runs in the browser only, after mount: nothing here is called on a server.
 *
 * - **A table gets a scroll box only in content that arrived as an HTML string** (`wrapTables`,
 *   a value or a getter asked on every pass). There each `table` whose parent is not already a scroll box is put in a `div` with the scroll
 *   box's `data-slot`, so a wide table scrolls inside its own box rather than widening the page.
 *   That is the one change to the content's structure, and it is made only where no framework
 *   placed the nodes: content a framework rendered is tracked node by node, and a moved node is
 *   one its next update cannot find. Without `wrapTables` no node is moved, and a box in the
 *   content is left to the part that drew it (`enhanceProseTable`).
 * - **A heading offset** writes `aria-level` and `data-level` on every heading (its level plus the
 *   offset, capped at 6; the offset is clamped to 0..5 and read as 0 when it is not a number), so
 *   a document's `h1` can be announced and drawn as a level 2 under a page that has its own. The
 *   heading is not replaced. With no offset nothing is written, and what an earlier offset wrote
 *   is taken back; attributes the content brought itself are left alone.
 * - **A block that scrolls is a stop.** A scroll box, or a `pre`, whose content is wider than the
 *   block is given `tabindex="0"`, `role="region"` and a name (the table's `caption`, else
 *   `tableLabel`; `codeLabel` for a `pre`), so a keyboard can reach it and scroll it with the
 *   arrows; when it fits again they are taken off. Each block, and each element directly in it,
 *   is watched with a `ResizeObserver`, because a table can grow with no change to its box (a
 *   picture in a cell loads); where there is none, nothing is made a stop.
 *
 * - **Merge fields** (`mergeFields`, only where `wrapTables` says the content is an HTML string)
 *   turn every `{{token}}` in the text, outside code, into a chip (`createMergeFieldElement`): a
 *   list draws each field's label and marks a token it does not hold, `true` draws the token. A
 *   chip made here is drawn again whenever the list or the words change, and turned back into its
 *   `{{token}}` text when the option is taken away; a chip the content brought itself is left alone.
 *
 * Changes to the content are read with a `MutationObserver` on the container's subtree. It
 * observes no attribute, so an attribute written here does not wake it again; a box made here is a
 * change of the tree and wakes it once more, and that pass finds nothing left to wrap.
 */

import {
    createMergeFieldElement,
    formatMergeField,
    type MergeField,
    type MergeFieldWords,
    wrapMergeFields,
} from './mergeFields';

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
    /**
     * Puts each table in a scroll box, and makes a box that overflows a stop. Only for content
     * that arrived as an HTML string, whose nodes no framework tracks; default `false`, which
     * moves no node. A getter is asked on every pass, at the moment the pass is about to touch
     * the content, so a door that changes with the content is read as it stands then, never as
     * it stood when the value was handed over.
     */
    wrapTables?: boolean | (() => boolean);
    /**
     * Draws `{{token}}` as a chip in stored HTML: a list draws labels and marks unknown tokens,
     * `true` draws the token. Only where `wrapTables` says the content is an HTML string.
     */
    mergeFields?: boolean | readonly MergeField[];
    /** The chip's words; required when `mergeFields` is given. */
    mergeFieldWords?: MergeFieldWords;
}

/** The running enhancement of one container. */
export interface ProseEnhancement {
    /** Applies new options to the content as it stands. */
    update(options: ProseOptions): void;
    /** Stops reading the content. What was written stays. */
    destroy(): void;
}

/** What a scroll box a framework drew is told. */
export interface ProseTableOptions {
    /** The name of the box while it scrolls, when its table has no caption. */
    tableLabel: string;
}

/** The running stop of one scroll box. */
export interface ProseTableEnhancement {
    /** Applies a new label, and measures the box again. */
    update(options: ProseTableOptions): void;
    /** Stops reading the box. What was written stays. */
    destroy(): void;
}

const HEADINGS = 'h1, h2, h3, h4, h5, h6';
/**
 * The mark on a chip this module made: a hook for a selector, never trusted on its own. Stored HTML
 * can carry the attribute on any element, so only an element in `MADE_CHIPS` is drawn again or
 * taken back.
 */
const MADE = 'data-prose-made';
/** Every chip this module made, so that a stored element carrying `MADE` is never taken for one. */
const MADE_CHIPS = new WeakSet<Element>();
/** The words a chip falls back to when none are given. */
const NO_WORDS: MergeFieldWords = { name: '{label}', unknown: '{token}' };
const STOP_ATTRIBUTES = ['tabindex', 'role', 'aria-label'] as const;

/** The offset as the container applies it: a whole number from 0 to 5. */
function clampOffset(offset: number | undefined): number {
    if (typeof offset !== 'number' || !Number.isFinite(offset)) return 0;
    return Math.min(5, Math.max(0, Math.trunc(offset)));
}

/** A table's own name: its caption's text, when it has one. */
function captionOf(block: Element): string | undefined {
    const caption = block.querySelector('caption')?.textContent?.trim();
    return caption ? caption : undefined;
}

/**
 * The stops of a set of blocks: each block and each element directly in it is watched for its
 * size, and a block that overflows carries the stop's three attributes while it does.
 */
function createStops(nameOf: (block: Element) => string) {
    /** Each watched block, with the elements in it that are watched on its behalf. */
    const watched = new Map<Element, Element[]>();
    /** Whose block a watched element is measured for. */
    const blockOf = new Map<Element, Element>();
    /** The blocks this module made a stop. */
    const stops = new Set<Element>();

    const resizes =
        typeof ResizeObserver === 'function'
            ? new ResizeObserver((entries) => {
                  for (const entry of entries) {
                      const block = blockOf.get(entry.target);
                      if (block !== undefined) measure(block);
                  }
              })
            : undefined;

    function measure(block: Element): void {
        if (!watched.has(block)) return;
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

    function observe(element: Element, block: Element): void {
        resizes?.observe(element);
        blockOf.set(element, block);
    }

    function unobserve(element: Element): void {
        resizes?.unobserve(element);
        blockOf.delete(element);
    }

    /** Watches exactly `blocks` from now on, and measures each. */
    function sync(blocks: readonly Element[]): void {
        if (resizes === undefined) return;
        for (const [block, inside] of watched) {
            if (blocks.includes(block)) continue;
            for (const element of inside) unobserve(element);
            unobserve(block);
            watched.delete(block);
            stops.delete(block);
        }
        for (const block of blocks) {
            const before = watched.get(block);
            if (before === undefined) observe(block, block);
            const inside = [...block.children];
            for (const element of before ?? []) if (!inside.includes(element)) unobserve(element);
            for (const element of inside) if (!before?.includes(element)) observe(element, block);
            watched.set(block, inside);
            measure(block);
        }
    }

    return {
        sync,
        destroy() {
            resizes?.disconnect();
            watched.clear();
            blockOf.clear();
        },
    };
}

/**
 * Writes a heading offset's `aria-level` and `data-level`, makes a code block that overflows a
 * named focus stop and, with `wrapTables`, puts each table in `root` in a scroll box and makes an
 * overflowing box a stop too: now, and after every change of the content until `destroy`. Call it
 * in the browser, once the container is in the document; `Prose` calls it for you, with
 * `wrapTables` only for stored HTML.
 */
export function enhanceProse(root: HTMLElement, options: ProseOptions): ProseEnhancement {
    let current = options;
    /** The headings this module gave a level, so that only those lose it again. */
    const levelled = new Set<Element>();
    const stops = createStops((block) =>
        block.tagName === 'PRE' ? current.codeLabel : (captionOf(block) ?? current.tableLabel),
    );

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

    /** A chip for `token` as the current options draw it, marked as made here. */
    function chip(token: string, fields: readonly MergeField[] | true): HTMLSpanElement {
        const made = createMergeFieldElement(
            root.ownerDocument,
            token,
            fields,
            current.mergeFieldWords ?? NO_WORDS,
        );
        made.setAttribute(MADE, '');
        MADE_CHIPS.add(made);
        return made;
    }

    /** The chips in the box that this module made. */
    function madeChips(): Element[] {
        return [...root.querySelectorAll(`[${MADE}]`)].filter((element) => MADE_CHIPS.has(element));
    }

    /**
     * Draws the chips: each one made here is replaced only when it would be drawn differently, so a
     * pass over chips already right changes nothing and wakes no other pass; then the new tokens.
     */
    function drawFields(fields: readonly MergeField[] | true): void {
        for (const element of madeChips()) {
            const next = chip(element.getAttribute('data-token') ?? '', fields);
            if (!next.isEqualNode(element)) element.replaceWith(next);
        }
        wrapMergeFields(root, (token) => chip(token, fields));
    }

    /** Turns every chip made here back into the text it was read from. */
    function undrawFields(): void {
        for (const element of madeChips()) {
            const token = element.getAttribute('data-token') ?? '';
            element.replaceWith(root.ownerDocument.createTextNode(formatMergeField(token)));
        }
    }

    function apply(): void {
        const door = current.wrapTables;
        const html = typeof door === 'function' ? door() === true : door === true;
        if (html) wrapTables();
        const fields = current.mergeFields;
        if (html && fields !== undefined && fields !== false) drawFields(fields);
        else undrawFields();
        levelHeadings();
        stops.sync([...root.querySelectorAll(html ? `pre, [data-slot="${SCROLL_BOX}"]` : 'pre')]);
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
            stops.destroy();
        },
    };
}

/**
 * Makes `box`, a scroll box around a table that a framework drew, a named focus stop while its
 * table overflows it (named by the table's caption, else `tableLabel`), and takes the stop off
 * when it fits: now, and after every change of its content until `destroy`. It moves nothing and
 * writes nothing but the stop's three attributes on `box`. `ProseTable` calls it for you.
 */
export function enhanceProseTable(
    box: HTMLElement,
    options: ProseTableOptions,
): ProseTableEnhancement {
    let current = options;
    const stops = createStops((block) => captionOf(block) ?? current.tableLabel);
    const apply = () => stops.sync([box]);

    const mutations =
        typeof MutationObserver === 'function' ? new MutationObserver(() => apply()) : undefined;
    apply();
    mutations?.observe(box, { childList: true, subtree: true, characterData: true });

    return {
        update(next) {
            current = next;
            apply();
        },
        destroy() {
            mutations?.disconnect();
            stops.destroy();
        },
    };
}
