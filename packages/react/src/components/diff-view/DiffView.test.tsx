import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { installDomShims } from '../../test/dom';
import { DiffView } from './DiffView';

// A counting stand-in that still diffs: it says how often the family runs the search.
const search = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@noix-dev/brix-core', async (original) => {
    const core = await original<typeof import('@noix-dev/brix-core')>();
    return {
        ...core,
        diffLines: (...args: Parameters<typeof core.diffLines>) => {
            search.calls++;
            return core.diffLines(...args);
        },
    };
});

installDomShims();

/** The width every observer reports on `observe`, in place of a layout engine. */
let reportedWidth = 1200;
class Observer {
    constructor(public callback: ResizeObserverCallback) {}
    observe(target: Element): void {
        this.callback(
            [{ target, contentRect: { width: reportedWidth } } as unknown as ResizeObserverEntry],
            this as unknown as ResizeObserver,
        );
    }
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    reportedWidth = 1200;
    vi.stubGlobal('ResizeObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const steps = Array.from({ length: 20 }, (_, i) => `Step ${i + 1} of the service`);
const before = [
    'Check the tyre pressure, front and rear',
    'Clean and oil the chain',
    ...steps,
    'Wipe the frame',
    'Hang the bike on the pick-up rail',
].join('\n');
const after = [
    'Check the tyre pressure, front and rear',
    'Clean the chain; measure wear with the gauge',
    'Oil the chain after the test ride, not before',
    ...steps,
    'Wipe the frame and the rims',
    'Hang the bike on the pick-up rail',
].join('\n');

const prepared = [
    '--- a/checklist.txt',
    '+++ b/checklist.txt',
    '@@ -1,3 +1,3 @@ Service checklist',
    ' Check the tyre pressure',
    '-Clean and oil the chain',
    '+Clean the chain',
    ' Check both brakes',
    '@@ -19,2 +19,2 @@ Before pick-up',
    '-Wipe the frame',
    '+Wipe the frame and the rims',
    ' Hang the bike on the rail',
].join('\n');

function draw(props: Partial<ComponentProps<typeof DiffView>> = {}) {
    const result = render(
        <DiffView
            before={before}
            after={after}
            label="Changes to the service checklist"
            {...props}
        />,
    );
    return result.container.firstElementChild as HTMLElement;
}

const rows = (root: Element, kind?: string) => [
    ...root.querySelectorAll(
        kind ? `[data-slot="diff-view-line"][data-kind="${kind}"]` : '[data-slot="diff-view-line"]',
    ),
];
const drawnRows = (root: Element) =>
    root.querySelectorAll('[data-slot="diff-view-line"], [data-slot="diff-view-hunk"]').length;

describe('DiffView', () => {
    it('draws removed and added lines on their washes', () => {
        const root = draw();
        expect(rows(root, 'removed')).toHaveLength(2);
        expect(rows(root, 'added')).toHaveLength(3);
        expect(rows(root, 'removed')[0]!.className).toContain('bg-(color:--destructive)/10');
        expect(rows(root, 'added')[0]!.className).toContain('bg-(color:--success)/10');
        expect(rows(root, 'kept')[0]!.className).not.toContain('bg-(color:--success)/10');
        expect(root.querySelector('[data-slot="diff-view-counts"]')!.textContent).toBe(
            '2 removed, 3 added',
        );
    });

    it('puts the marker in the text with a hidden word', () => {
        const removed = rows(draw(), 'removed')[0]!;
        const marker = removed.querySelector('[data-slot="diff-view-marker"]')!;
        expect(marker.textContent!.startsWith('−')).toBe(true);
        expect(marker.querySelector('.sr-only')!.textContent).toBe('removed');
        expect(removed.textContent).toContain('Clean and oil the chain');
        const gutters = removed.querySelectorAll('[data-slot="diff-view-gutter"]');
        expect(gutters).toHaveLength(2);
        for (const gutter of gutters) expect(gutter.getAttribute('aria-hidden')).toBe('true');
        expect(gutters[0]!.textContent).toBe('2');
        expect(gutters[1]!.textContent).toBe('');
    });

    // The words after the markers are absolutely positioned. Fails if: the region that clips them is
    // not their containing block, and the split layout's far side widens the page.
    it('holds the hidden words inside its scrolling region', () => {
        const root = draw();
        const region = root.querySelector('[data-slot="diff-view-surface"] [role="region"]')!;
        expect(region.querySelectorAll('.sr-only').length).toBeGreaterThan(0);
        expect([...region.classList]).toEqual(
            expect.arrayContaining(['relative', 'overflow-auto']),
        );
    });

    it('is one named region', () => {
        const region = draw().querySelector('[data-slot="diff-view-surface"] [role="region"]')!;
        expect(region.getAttribute('aria-label')).toBe('Changes to the service checklist');
        expect(region.getAttribute('tabindex')).toBe('0');
        expect(region.className).toContain('focus-visible:ring-offset-2');
    });

    it('folds a long unchanged run and opens it', () => {
        const root = draw();
        const fold = root.querySelector('[data-slot="diff-view-fold"]')!;
        expect(fold.textContent).toBe('Show unchanged lines: 14');
        expect(fold.getAttribute('aria-expanded')).toBe('false');
        const count = rows(root).length;
        act(() => fireEvent.click(fold));
        expect(rows(root).length).toBe(count + 14);
        expect(root.querySelector('[data-slot="diff-view-fold"]')).toBeNull();
        expect(document.activeElement).toBe(root.querySelector('[role="region"]'));
        const status = root.querySelector('[data-slot="diff-view-status"]')!;
        expect(status.textContent).toBe('Lines shown: 14');
        expect(status.getAttribute('role')).toBe('status');
    });

    it('takes a prepared diff', () => {
        const root = draw({ before: undefined, after: undefined, diff: prepared });
        expect(
            [...root.querySelectorAll('[data-slot="diff-view-hunk"]')].map(
                (hunk) => hunk.textContent,
            ),
        ).toEqual(['@@ -1,3 +1,3 @@ Service checklist', '@@ -19,2 +19,2 @@ Before pick-up']);
        expect(root.querySelector('[data-slot="diff-view-fold"]')).toBeNull();
    });

    it('prefers the prepared diff over two texts', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const root = draw({ diff: prepared });
        expect(rows(root, 'removed')).toHaveLength(2);
        expect(root.textContent).not.toContain('Step 1');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('`diff`'));
    });

    it('says there are no changes', () => {
        for (const props of [
            { before: 'a\nb', after: 'a\nb' },
            { before: undefined, after: undefined },
        ]) {
            const root = draw(props);
            expect(root.querySelector('[data-slot="diff-view-surface"]')!.textContent).toBe(
                'No changes',
            );
            expect(rows(root)).toHaveLength(0);
            cleanup();
        }
    });

    it('stops at the visible-line limit', () => {
        const long = Array.from({ length: 127 }, (_, i) => `Part ${i + 1}`).join('\n');
        const root = draw({ before: '', after: long, visibleLines: 40 });
        expect(drawnRows(root)).toBe(40);
        const limit = root.querySelector('[data-slot="diff-view-limit"]')!;
        expect(limit.textContent).toContain('Lines shown: 40 of 128.');
        const showAll = limit.querySelector('button')!;
        expect(showAll.textContent).toBe('Show all');
        act(() => fireEvent.click(showAll));
        expect(drawnRows(root)).toBe(128);
        expect(root.querySelector('[data-slot="diff-view-limit"]')).toBeNull();
        expect(document.activeElement).toBe(root.querySelector('[role="region"]'));
        expect(root.querySelector('[data-slot="diff-view-status"]')!.textContent).toBe(
            'Lines shown: 88',
        );
    });

    it('offers more past the cap with the defaults, and says what is true', () => {
        const file = Array.from({ length: 20_001 }, (_, i) => `Part ${i + 1}`).join('\n');
        const root = draw({ before: '', after: file });
        expect(drawnRows(root)).toBe(400);
        const callout = root.querySelector('[data-slot="diff-view-callout"]')!;
        expect(callout.textContent).toContain('This diff is too large to show');
        expect(callout.textContent).toContain('Changed lines: 20001, more than 20000.');
        const limit = root.querySelector('[data-slot="diff-view-limit"]')!;
        expect(limit.textContent).toContain('Lines shown: 400 of 20002.');
        expect(limit.querySelector('button')!.textContent).toBe('Show 19600 more');
    });

    it('never ends on held-back rows when the rows, not the changes, pass the cap', () => {
        const context = Array.from({ length: 30 }, (_, i) => ` Part ${i + 1}`);
        const long = ['@@ -1,31 +1,31 @@', '-Old part', '+New part', ...context].join('\n');
        const root = draw({
            before: undefined,
            after: undefined,
            diff: long,
            visibleLines: 10,
            maxLines: 20,
        });
        expect(root.querySelector('[data-slot="diff-view-callout"]')).toBeNull();
        expect(drawnRows(root)).toBe(10);
        const button = () => root.querySelector('[data-slot="diff-view-limit"] button');
        expect(button()!.textContent).toBe('Show 10 more');
        act(() => fireEvent.click(button()!));
        expect(drawnRows(root)).toBe(20);
        expect(document.activeElement).toBe(root.querySelector('[role="region"]'));
        expect(root.querySelector('[data-slot="diff-view-status"]')!.textContent).toBe(
            'Lines shown: 10',
        );
        expect(button()!.textContent).toBe('Show all');
        act(() => fireEvent.click(button()!));
        expect(drawnRows(root)).toBe(33);
        expect(root.querySelector('[data-slot="diff-view-limit"]')).toBeNull();
    });

    it('says when the comparison was simplified', () => {
        // Every line has a counterpart, so the search runs and passes the distance bound.
        const lines = Array.from({ length: 60 }, (_, i) => `Part ${i}`);
        const old = lines.join('\n');
        const next = [...lines].reverse().join('\n');
        const callout = draw({ before: old, after: next, maxLines: 50 }).querySelector(
            '[data-slot="diff-view-callout"]',
        )!;
        expect(callout.textContent).toContain('Changed lines: 120, more than 50.');
        expect(callout.textContent).toContain(
            'Past the common start and end, the changed lines are shown as one removed block',
        );
    });

    it.each([3_200, 50_000])(
        'never calls a new, deleted or replaced file of %i lines simplified',
        (size) => {
            const file = Array.from({ length: size }, (_, i) => `Part ${i + 1}`).join('\n');
            const other = Array.from({ length: size }, (_, i) => `Spare ${i + 1}`).join('\n');
            for (const [old, next] of [
                ['', file],
                [file, ''],
                [file, other],
            ]) {
                const root = draw({ before: old, after: next });
                const callout = root.querySelector('[data-slot="diff-view-callout"]');
                expect(callout !== null).toBe(size * (next === other ? 2 : 1) > 20_000);
                expect(root.textContent).not.toContain('The comparison was simplified');
                expect(root.textContent).not.toContain('Past the common start and end');
                cleanup();
            }
        },
    );

    it('runs the line diff once, not on every unfold', () => {
        const result = render(<DiffView before={before} after={after} label="Checklist" />);
        const runs = search.calls;
        act(() => {
            fireEvent.click(result.container.querySelector('[data-slot="diff-view-fold"]')!);
        });
        expect(search.calls).toBe(runs);
        result.rerender(
            <DiffView before={before} after={`${after}\nOne more`} label="Checklist" />,
        );
        expect(search.calls).toBe(runs + 1);
    });

    it('says what an unfold drew when the limit cuts the run', () => {
        const root = draw({ visibleLines: 11 });
        // Rows: a header and seven lines, then the fold at index 8, so 3 of its 14 fit.
        act(() => fireEvent.click(root.querySelector('[data-slot="diff-view-fold"]')!));
        expect(root.querySelector('[data-slot="diff-view-status"]')!.textContent).toBe(
            'Lines shown: 3',
        );
    });

    it('reads an unchanged split line once and names each side', () => {
        const root = draw({ layout: 'split' });
        const splitRows = root.querySelectorAll('[data-slot="diff-view-row"]');
        const [oldHalf, newHalf] = splitRows[0]!.querySelectorAll('[data-slot="diff-view-line"]');
        expect(oldHalf!.getAttribute('data-kind')).toBe('kept');
        expect(oldHalf!.getAttribute('aria-hidden')).toBeNull();
        expect(oldHalf!.querySelector('.sr-only')!.textContent).toBe('old and new');
        expect(newHalf!.getAttribute('aria-hidden')).toBe('true');
        const [removed, added] = splitRows[1]!.querySelectorAll('[data-slot="diff-view-line"]');
        expect(removed!.querySelector('.sr-only')!.textContent).toBe('old removed');
        expect(added!.querySelector('.sr-only')!.textContent).toBe('new added');
        expect(added!.getAttribute('aria-hidden')).toBeNull();
    });

    it('draws a note on the split grid and keeps the pair across it', () => {
        const note = ['@@ -1,1 +1,1 @@', '-b', '\\ No newline at end of file', '+b'].join('\n');
        const root = draw({ before: undefined, after: undefined, diff: note, layout: 'split' });
        const pair = root.querySelector('[data-slot="diff-view-row"]')!;
        expect(pair.querySelector('[data-kind="removed"]')).not.toBeNull();
        expect(pair.querySelector('[data-kind="added"]')).not.toBeNull();
        const meta = root.querySelector('[data-kind="meta"]')!;
        expect(meta.className).toContain('grid-cols-[4.4ch_2.2ch_minmax(0,1fr)]');
        expect(meta.querySelectorAll('[data-slot="diff-view-gutter"]')).toHaveLength(1);
    });

    it('draws split with filler rows', () => {
        const root = draw({ layout: 'split' });
        expect(root.getAttribute('data-layout')).toBe('split');
        const row = root.querySelector('[data-slot="diff-view-row"]')!;
        expect(row.querySelectorAll('[data-slot="diff-view-line"]')).toHaveLength(2);
        const fillers = root.querySelectorAll('[data-slot="diff-view-filler"]');
        expect(fillers).toHaveLength(1);
        const fillerRow = fillers[0]!.closest('[data-slot="diff-view-row"]')!;
        expect(fillerRow.querySelector('[data-kind="added"]')?.textContent).toContain(
            'Oil the chain after the test ride',
        );
        expect(fillers[0]!.className).toContain('bg-(color:--code-foreground)/4');
    });

    it('falls back to unified when narrow', () => {
        reportedWidth = 600;
        const root = draw({ layout: 'split' });
        expect(root.getAttribute('data-layout')).toBe('unified');
        expect(root.querySelector('[data-slot="diff-view-row"]')).toBeNull();
        expect(root.querySelector('[role="radio"][aria-checked="true"]')!.textContent).toBe(
            'Split',
        );
    });

    it('switches the layout, controlled and uncontrolled', () => {
        const free = draw();
        act(() =>
            fireEvent.click(free.querySelector('[role="radio"]:not([aria-checked="true"])')!),
        );
        expect(free.getAttribute('data-layout')).toBe('split');
        cleanup();

        const onLayoutChange = vi.fn();
        const { container, rerender } = render(
            <DiffView
                before={before}
                after={after}
                label="Checklist"
                layout="unified"
                onLayoutChange={onLayoutChange}
            />,
        );
        const root = container.firstElementChild!;
        act(() =>
            fireEvent.click(root.querySelector('[role="radio"]:not([aria-checked="true"])')!),
        );
        expect(onLayoutChange).toHaveBeenCalledWith('split');
        expect(root.getAttribute('data-layout')).toBe('unified');
        rerender(
            <DiffView
                before={before}
                after={after}
                label="Checklist"
                layout="split"
                onLayoutChange={onLayoutChange}
            />,
        );
        expect(root.getAttribute('data-layout')).toBe('split');
    });

    it('starts on the default layout', () => {
        expect(draw({ defaultLayout: 'split' }).getAttribute('data-layout')).toBe('split');
    });

    it("runs the consumer's onLayoutChange", () => {
        const onLayoutChange = vi.fn();
        const root = draw({ onLayoutChange });
        act(() =>
            fireEvent.click(root.querySelector('[role="radio"]:not([aria-checked="true"])')!),
        );
        expect(onLayoutChange).toHaveBeenCalledTimes(1);
        expect(onLayoutChange).toHaveBeenCalledWith('split');
        expect(root.getAttribute('data-layout')).toBe('split');
    });

    it('hides the toolbar', () => {
        const root = draw({ toolbar: false });
        expect(root.querySelector('[data-slot="diff-view-toolbar"]')).toBeNull();
        expect(root.querySelector('[data-slot="diff-view-counts"]')).toBeNull();
    });

    it('draws no line numbers', () => {
        const root = draw({ lineNumbers: false });
        expect(root.querySelector('[data-slot="diff-view-gutter"]')).toBeNull();
        expect(rows(root)[0]!.className).toContain('grid-cols-[2.2ch_minmax(0,1fr)]');
    });

    it('keeps the focus ring inset on a fold row', () => {
        const fold = draw().querySelector('[data-slot="diff-view-fold"]')!;
        expect(fold.className).toContain('focus-visible:ring-inset');
        expect(fold.className).toContain('focus-visible:ring-(color:--code-foreground)');
        expect(fold.className).not.toContain('ring-offset');
    });

    it('merges a consumer class', () => {
        const root = draw({ className: 'mt-4 min-w-full' });
        expect(root.className).toContain('mt-4');
        expect(root.className).toContain('min-w-full');
        expect(root.className).not.toContain('min-w-0');
    });
});
