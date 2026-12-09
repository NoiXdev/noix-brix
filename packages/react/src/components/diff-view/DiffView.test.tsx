import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { installDomShims } from '../../test/dom';
import { DiffView } from './DiffView';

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

    it('is one named region', () => {
        const region = draw().querySelector('[data-slot="diff-view-surface"] [role="region"]')!;
        expect(region.getAttribute('aria-label')).toBe('Changes to the service checklist');
        expect(region.getAttribute('tabindex')).toBe('0');
        expect(region.className).toContain('focus-visible:ring-offset-2');
    });

    it('folds a long unchanged run and opens it', () => {
        const root = draw();
        const fold = root.querySelector('[data-slot="diff-view-fold"]')!;
        expect(fold.textContent).toBe('Show 14 unchanged lines');
        expect(fold.getAttribute('aria-expanded')).toBe('false');
        const count = rows(root).length;
        act(() => fireEvent.click(fold));
        expect(rows(root).length).toBe(count + 14);
        expect(root.querySelector('[data-slot="diff-view-fold"]')).toBeNull();
        expect(document.activeElement).toBe(root.querySelector('[role="region"]'));
        const status = root.querySelector('[data-slot="diff-view-status"]')!;
        expect(status.textContent).toBe('14 lines shown');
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
        const long = Array.from({ length: 1279 }, (_, i) => `Part ${i + 1}`).join('\n');
        const root = draw({ before: '', after: long });
        expect(drawnRows(root)).toBe(400);
        const limit = root.querySelector('[data-slot="diff-view-limit"]')!;
        expect(limit.textContent).toContain('Showing 400 of 1280 lines.');
        const showAll = limit.querySelector('button')!;
        expect(showAll.textContent).toBe('Show all');
        act(() => fireEvent.click(showAll));
        expect(drawnRows(root)).toBe(1280);
        expect(root.querySelector('[data-slot="diff-view-limit"]')).toBeNull();
    });

    it('caps a very large diff', () => {
        const old = Array.from({ length: 60 }, (_, i) => `old ${i}`).join('\n');
        const next = Array.from({ length: 60 }, (_, i) => `new ${i}`).join('\n');
        const root = draw({ before: old, after: next, maxLines: 50 });
        const callout = root.querySelector('[data-slot="diff-view-callout"]')!;
        expect(callout.textContent).toContain('This diff is too large to show');
        expect(callout.textContent).toContain('120 changed lines; the first 50 are shown.');
        expect(drawnRows(root)).toBe(50);
        expect(root.querySelector('[data-slot="diff-view-limit"] button')).toBeNull();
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
