import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { LogLine } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { installDomShims } from '../../test/dom';
import { LogViewer } from './LogViewer';

installDomShims();

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const importLines: LogLine[] = [
    { kind: 'heading', text: 'Stock count import', timestamp: Date.UTC(2026, 3, 2, 8, 0, 0) },
    { text: 'Read 412 rows from the shelf scan', timestamp: Date.UTC(2026, 3, 2, 8, 0, 1) },
    {
        text: 'warn: chain 11-speed counted twice',
        tone: 'warning',
        timestamp: Date.UTC(2026, 3, 2, 8, 0, 2),
    },
    { text: 'error: shelf B4 is locked', tone: 'danger' },
    { text: 'Matched 410 parts', tone: 'success' },
    { text: 'Skipped 2 empty rows', tone: 'muted' },
];

type Props = Partial<ComponentProps<typeof LogViewer>>;

function view(props: Props = {}) {
    const all = {
        lines: importLines,
        label: 'Stock count import',
        timeZone: 'UTC',
        locale: 'en-GB',
        ...props,
    };
    const result = render(<LogViewer {...all} />);
    const rerender = (next: Props) => result.rerender(<LogViewer {...all} {...next} />);
    return { ...result, rerender };
}

function geometry(el: HTMLElement, height: () => number, client = 100) {
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: height });
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => client });
}

const q = (root: ParentNode, selector: string) => root.querySelector<HTMLElement>(selector)!;
const log = (root: ParentNode) => q(root, '[data-slot="log-viewer-log"]');
const field = (root: ParentNode) =>
    q(root, '[data-slot="log-viewer-search"] input') as HTMLInputElement;
const count = (root: ParentNode) => q(root, '[data-slot="log-viewer-count"]').textContent;
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

describe('LogViewer', () => {
    it('is a named log, not live by default', () => {
        const scroller = log(view().container);
        expect(scroller.getAttribute('role')).toBe('log');
        expect(scroller.getAttribute('aria-label')).toBe('Stock count import');
        expect(scroller.getAttribute('aria-live')).toBe('off');
        expect(scroller.getAttribute('tabindex')).toBe('0');
    });

    it('caps the scrolling box at maxHeight, and writes no style without one', () => {
        expect(log(view().container).hasAttribute('style')).toBe(false);
        cleanup();
        expect(log(view({ maxHeight: '60vh' }).container).style.maxHeight).toBe('60vh');
    });

    it('turns politeness on', () => {
        expect(log(view({ live: 'polite' }).container).getAttribute('aria-live')).toBe('polite');
    });

    it('draws tones in the syntax roles', () => {
        const { container } = view();
        const tone = (name: string, role: string) =>
            q(container, `[data-tone="${name}"]`).querySelector(`.text-\\(--syntax-${role}\\)`);
        expect(tone('warning', 'attribute')).not.toBeNull();
        expect(tone('danger', 'invalid')).not.toBeNull();
        expect(tone('success', 'string')).not.toBeNull();
        expect(tone('muted', 'comment')).not.toBeNull();
    });

    it('draws an info line in the tag role, and leaves its search hit in the code ink', () => {
        const { container } = view({
            lines: [{ text: 'changed: brake cable stock 12 to 9', tone: 'info' }, 'ok: shelf B4'],
        });
        const line = q(container, '[data-slot="log-viewer-line"][data-tone="info"]');
        expect(line.querySelector('.text-\\(--syntax-tag\\)')).not.toBeNull();
        fireEvent.change(q(container, 'input'), { target: { value: 'stock' } });
        const hit = q(line as HTMLElement, '[data-slot="log-viewer-hit"]');
        expect(hit.classList.contains('text-(--code-foreground)')).toBe(true);
        expect(hit.classList.contains('text-(--syntax-tag)')).toBe(false);
    });

    it('draws headings on the band', () => {
        const heading = q(view().container, '[data-slot="log-viewer-heading"]');
        expect(heading.className).toContain('bg-(color:--code-foreground)/8');
        expect(heading.className).toContain('font-bold');
        expect(heading.textContent).toContain('Stock count import');
        expect(q(heading, '[data-slot="log-viewer-time"]').textContent).toBe('· 08:00:00');
    });

    it('draws numbers and times, and hides them', () => {
        const first = q(view().container, '[data-slot="log-viewer-line"]');
        expect(q(first, '[data-slot="log-viewer-number"]').textContent).toBe('2');
        expect(q(first, '[data-slot="log-viewer-time"]').textContent).toBe('08:00:01');
        cleanup();
        const bare = view({ lineNumbers: false, timestamps: false }).container;
        expect(bare.querySelector('[data-slot="log-viewer-number"]')).toBeNull();
        expect(bare.querySelector('[data-slot="log-viewer-time"]')).toBeNull();
        cleanup();
        expect(
            view({ lines: ['a', 'b'] }).container.querySelector('[data-slot="log-viewer-time"]'),
        ).toBeNull();
    });

    it('decodes ANSI only when asked', () => {
        const lines = ['\u001b[1;31mfail\u001b[0m ok'];
        expect(q(view({ lines }).container, '[data-slot="log-viewer-line"]').textContent).toContain(
            '[1;31mfail',
        );
        cleanup();
        const line = q(view({ lines, ansi: true }).container, '[data-slot="log-viewer-line"]');
        expect(line.textContent).toContain('fail ok');
        const fail = q(line, '.text-\\(--syntax-invalid\\)');
        expect(fail.textContent).toBe('fail');
        expect(fail.className).toContain('font-bold');
    });

    it('appends without re-rendering earlier lines', () => {
        const lines: LogLine[] = ['one', 'two'];
        const spy = vi.fn(({ line }: { line: LogLine }) => <span>{String(line)}</span>);
        const { rerender, container } = view({ lines, line: spy });
        expect(spy).toHaveBeenCalledTimes(2);
        lines.push('three');
        rerender({ lines });
        lines.push('four');
        rerender({ lines });
        expect(spy).toHaveBeenCalledTimes(4);
        expect(container.querySelectorAll('[data-slot="log-viewer-line"]')).toHaveLength(4);
    });

    it('resets on a replaced array', async () => {
        const { container, rerender } = view({ lines: ['a', 'b', 'c'], follow: false });
        const scroller = log(container);
        geometry(scroller, () => 400);
        scroller.scrollTop = 120;
        rerender({ lines: ['x'] });
        await flush();
        expect(scroller.scrollTop).toBe(0);
        expect(container.querySelectorAll('[data-slot="log-viewer-line"]')).toHaveLength(1);
    });

    it('follows the tail', () => {
        const { container, rerender } = view({ lines: ['a', 'b'] });
        const scroller = log(container);
        let height = 300;
        geometry(scroller, () => height);
        height = 320;
        rerender({ lines: ['a', 'b', 'c'] });
        expect(scroller.scrollTop).toBe(320 - 100);
    });

    it('pauses following when the reader scrolls up', async () => {
        const onFollowChange = vi.fn();
        const { container } = view({ onFollowChange });
        const scroller = log(container);
        geometry(scroller, () => 400);
        await flush();
        scroller.scrollTop = 300;
        fireEvent.scroll(scroller);
        scroller.scrollTop = 100;
        fireEvent.scroll(scroller);
        expect(onFollowChange.mock.calls).toEqual([[false]]);
    });

    describe('following, read from the position', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it("pauses on a reader's scroll that comes right after the family's own", () => {
            vi.useFakeTimers();
            const onFollowChange = vi.fn();
            const { container, rerender } = view({ onFollowChange });
            const scroller = log(container);
            let height = 400;
            geometry(scroller, () => height);
            height = 420;
            rerender({ lines: [...importLines, 'More'] });
            expect(scroller.scrollTop).toBe(320);
            // No timer has run: the family's own scroll event is not in yet.
            scroller.scrollTop = 100;
            fireEvent.scroll(scroller);
            expect(onFollowChange.mock.calls).toEqual([[false]]);
        });

        it('pauses at an append when the reader moved and its scroll event is not in', () => {
            vi.useFakeTimers();
            const onFollowChange = vi.fn();
            const { container, rerender } = view({ onFollowChange });
            const scroller = log(container);
            geometry(scroller, () => 400);
            fireEvent.scroll(scroller);
            scroller.scrollTop = 100;
            rerender({ lines: [...importLines, 'More'] });
            expect(onFollowChange.mock.calls).toEqual([[false]]);
            expect(scroller.scrollTop).toBe(100);
        });

        it("keeps following through the family's own scroll event after growth", () => {
            vi.useFakeTimers();
            const onFollowChange = vi.fn();
            const { container, rerender } = view({ onFollowChange });
            const scroller = log(container);
            let height = 400;
            geometry(scroller, () => height);
            height = 420;
            rerender({ lines: [...importLines, 'More'] });
            act(() => {
                vi.advanceTimersByTime(50);
            });
            fireEvent.scroll(scroller);
            expect(onFollowChange).not.toHaveBeenCalled();
        });

        it('follows once a log mounted without layout gets one, then a scroll pauses it', () => {
            let resized: () => void = () => {};
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    constructor(callback: () => void) {
                        resized = callback;
                    }
                    observe() {}
                    disconnect() {}
                },
            );
            const onFollowChange = vi.fn();
            const { container } = view({ onFollowChange });
            const scroller = log(container);
            let client = 0;
            Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 400 });
            Object.defineProperty(scroller, 'clientHeight', {
                configurable: true,
                get: () => client,
            });
            client = 100;
            act(() => resized());
            expect(scroller.scrollTop).toBe(300);
            scroller.scrollTop = 120;
            fireEvent.scroll(scroller);
            expect(onFollowChange.mock.calls).toEqual([[false]]);
        });

        /**
         * A box that lays out like a browser: 20px a drawn line, a viewport that can change, and a
         * position clamped to the content. Its height is the DOM's, so it grows at the commit.
         */
        function laidOut(el: HTMLElement) {
            let top = 0;
            let client = 100;
            const height = () => 20 * el.querySelectorAll('[data-slot="log-viewer-line"]').length;
            const clamp = (value: number) => Math.max(0, Math.min(value, height() - client));
            Object.defineProperty(el, 'scrollHeight', { configurable: true, get: height });
            Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => client });
            Object.defineProperty(el, 'scrollTop', {
                configurable: true,
                get: () => top,
                set: (value: number) => (top = clamp(value)),
            });
            return {
                resize(next: number) {
                    client = next;
                    top = clamp(top);
                },
            };
        }
        const numbered = (n: number) => Array.from({ length: n }, (_, i) => `Shelf row ${i + 1}`);

        it('snaps a reader 2 to 4px off the tail back at an append, as Vue does', () => {
            for (const off of [2, 3, 4]) {
                const onFollowChange = vi.fn();
                const { container, rerender } = view({ lines: numbered(20), onFollowChange });
                const scroller = log(container);
                laidOut(scroller);
                rerender({ lines: numbered(21) });
                expect(scroller.scrollTop).toBe(320);
                scroller.scrollTop = 320 - off;
                fireEvent.scroll(scroller);
                rerender({ lines: numbered(22) });
                expect(onFollowChange).not.toHaveBeenCalled();
                expect(scroller.scrollTop).toBe(340);
                cleanup();
            }
        });

        it('keeps following at an append after the viewport grew', () => {
            let resized: () => void = () => {};
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    constructor(callback: () => void) {
                        resized = callback;
                    }
                    observe() {}
                    disconnect() {}
                },
            );
            const onFollowChange = vi.fn();
            const { container, rerender } = view({ lines: numbered(20), onFollowChange });
            const scroller = log(container);
            const box = laidOut(scroller);
            rerender({ lines: numbered(21) });
            expect(scroller.scrollTop).toBe(320);
            // A taller window: the browser clamps the position and fires a scroll event.
            box.resize(150);
            act(() => resized());
            fireEvent.scroll(scroller);
            expect(scroller.scrollTop).toBe(270);
            rerender({ lines: numbered(22) });
            expect(onFollowChange).not.toHaveBeenCalled();
            expect(scroller.scrollTop).toBe(290);
            rerender({ lines: numbered(23) });
            expect(onFollowChange).not.toHaveBeenCalled();
            expect(scroller.scrollTop).toBe(310);
        });

        it('stays at the tail while maxHeight grows and shrinks, and holds a paused view', () => {
            let resized: () => void = () => {};
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    constructor(callback: () => void) {
                        resized = callback;
                    }
                    observe() {}
                    disconnect() {}
                },
            );
            const onFollowChange = vi.fn();
            const { container, rerender } = view({
                lines: numbered(40),
                maxHeight: '100px',
                onFollowChange,
            });
            const scroller = log(container);
            const box = laidOut(scroller);
            const lines = numbered(41);
            rerender({ lines });
            for (const size of [300, 60]) {
                rerender({ lines, maxHeight: `${size}px` });
                box.resize(size);
                act(() => resized());
                fireEvent.scroll(scroller);
                expect(scroller.style.maxHeight).toBe(`${size}px`);
                expect(scroller.scrollTop).toBe(820 - size);
            }
            expect(onFollowChange).not.toHaveBeenCalled();
            scroller.scrollTop = 200;
            fireEvent.scroll(scroller);
            expect(onFollowChange.mock.calls).toEqual([[false]]);
            rerender({ lines, maxHeight: '200px' });
            box.resize(200);
            act(() => resized());
            expect(scroller.scrollTop).toBe(200);
            fireEvent.click(q(container, '[data-slot="log-viewer-jump"]'));
            expect(scroller.scrollTop).toBe(620);
        });

        it('counts the new lines from the ones it was mounted with, when paused', () => {
            const { container, rerender } = view({ follow: false });
            const scroller = log(container);
            geometry(scroller, () => 400);
            scroller.scrollTop = 50;
            fireEvent.scroll(scroller);
            rerender({ follow: false, lines: [...importLines, 'a', 'b'] });
            expect(q(container, '[data-slot="log-viewer-jump"]').textContent).toContain('2 new');
        });
    });

    it('draws a line feed inside a line as a mark and drops stray controls', () => {
        const line = q(
            view({ lines: ['one\ntwo\u0007'] }).container,
            '[data-slot="log-viewer-line"]',
        );
        expect(line.textContent).toContain('one\u21b5two');
        expect(line.textContent).not.toContain('\u0007');
    });

    it('keeps a current hit when a new array starts the view over', () => {
        const { container, rerender } = view({ lines: ['chain a'] });
        fireEvent.change(field(container), { target: { value: 'chain' } });
        rerender({ lines: ['chain b', 'chain c'] });
        expect(
            container.querySelector('[data-slot="log-viewer-hit"][data-current]'),
        ).not.toBeNull();
    });

    it('ticks, re-announces a repeated copy and clears its word', async () => {
        vi.useFakeTimers();
        try {
            vi.stubGlobal('navigator', {
                ...navigator,
                clipboard: { writeText: () => Promise.resolve() },
            });
            const { container } = view();
            const button = q(container, '[data-slot="log-viewer-copy"]');
            const status = () => q(container, '[data-slot="log-viewer-status"]').textContent;
            const glyph = button.innerHTML;
            fireEvent.click(button);
            await act(() => vi.advanceTimersByTimeAsync(0));
            expect(status()).toBe('Copied');
            expect(button.innerHTML).not.toBe(glyph);
            fireEvent.click(button);
            await act(() => vi.advanceTimersByTimeAsync(0));
            expect(status()).not.toBe('Copied');
            expect(status()!.replace('\u200B', '')).toBe('Copied');
            await act(() => vi.advanceTimersByTimeAsync(2000));
            expect(status()).toBe('');
            expect(button.innerHTML).toBe(glyph);
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not move a paused view on append', async () => {
        const { container, rerender } = view({ follow: false });
        const scroller = log(container);
        geometry(scroller, () => 400);
        scroller.scrollTop = 50;
        rerender({ lines: [...importLines, 'More'] });
        await flush();
        expect(scroller.scrollTop).toBe(50);
    });

    it('shows the pill with the new count and resumes', async () => {
        const onFollowChange = vi.fn();
        const { container, rerender } = view({ follow: true, onFollowChange });
        const scroller = log(container);
        geometry(scroller, () => 400);
        rerender({ follow: false });
        await flush();
        scroller.scrollTop = 50;
        fireEvent.scroll(scroller);
        rerender({ follow: false, lines: [...importLines, 'a', 'b', 'c'] });
        const pill = q(container, '[data-slot="log-viewer-jump"]');
        expect(pill.textContent).toContain('Jump to latest');
        expect(pill.textContent).toContain('3 new');
        fireEvent.click(pill);
        expect(onFollowChange.mock.calls).toEqual([[true]]);
    });

    it('resumes on End and pauses on Home', () => {
        const onFollowChange = vi.fn();
        const { container, rerender } = view({ onFollowChange });
        fireEvent.keyDown(log(container), { key: 'Home' });
        expect(onFollowChange.mock.calls).toEqual([[false]]);
        rerender({ follow: false, onFollowChange });
        fireEvent.keyDown(log(container), { key: 'End' });
        expect(onFollowChange.mock.calls).toEqual([[false], [true]]);
    });

    it("runs the consumer's onFollowChange", () => {
        const onFollowChange = vi.fn();
        const { container } = view({ defaultFollow: false, onFollowChange });
        fireEvent.click(q(container, '[data-slot="log-viewer-follow"] button'));
        expect(onFollowChange).toHaveBeenCalledWith(true);
        expect(
            q(container, '[data-slot="log-viewer-follow"] button').getAttribute('aria-pressed'),
        ).toBe('true');
    });

    it('searches the data and walks the hits', () => {
        const onFollowChange = vi.fn();
        const lines = ['chain a', 'chain b', 'Chain c', 'brake', 'chain d chain e'];
        const { container } = view({ lines, onFollowChange });
        fireEvent.change(field(container), { target: { value: 'chain' } });
        expect(count(container)).toBe('1 of 5');
        fireEvent.keyDown(field(container), { key: 'Enter' });
        expect(count(container)).toBe('2 of 5');
        expect(container.querySelectorAll('[data-slot="log-viewer-hit"]')).toHaveLength(5);
        const marked = q(container, '[data-slot="log-viewer-hit"][data-current]');
        expect(marked.closest('[data-slot="log-viewer-line"]')!.textContent).toContain('chain b');
        fireEvent.keyDown(field(container), { key: 'Enter', shiftKey: true });
        expect(count(container)).toBe('1 of 5');
        expect(onFollowChange.mock.calls).toEqual([[false]]);
        expect(q(container, '[data-slot="log-viewer-status"]').textContent).toBe('1 of 5');
        fireEvent.keyDown(field(container), { key: 'Escape' });
        expect(field(container).value).toBe('');
    });

    it('says there are no matches', () => {
        const { container } = view();
        fireEvent.change(field(container), { target: { value: 'saddle' } });
        expect(count(container)).toBe('No matches');
    });

    it('copies the whole log', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
        const { container } = view({ lines: ['\u001b[31mfail\u001b[0m', 'ok'], ansi: true });
        fireEvent.click(q(container, '[data-slot="log-viewer-copy"]'));
        await flush();
        expect(writeText).toHaveBeenCalledWith('fail\nok');
        expect(q(container, '[data-slot="log-viewer-status"]').textContent).toBe('Copied');
    });

    it('reports a refused copy', async () => {
        vi.stubGlobal('navigator', {
            ...navigator,
            clipboard: { writeText: () => Promise.reject(new Error('denied')) },
        });
        const { container } = view();
        fireEvent.click(q(container, '[data-slot="log-viewer-copy"]'));
        await flush();
        expect(q(container, '[data-slot="log-viewer-status"]').textContent).toBe(
            'Copying did not work.',
        );
    });

    it('downloads under the given name', () => {
        const created = vi.fn(() => 'blob:log');
        vi.stubGlobal(
            'URL',
            Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() }),
        );
        const names: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
            this: HTMLAnchorElement,
        ) {
            names.push(this.download);
        });
        const { container } = view({ downloadName: 'stock-count.txt' });
        fireEvent.click(q(container, '[data-slot="log-viewer-download"]'));
        expect(names).toEqual(['stock-count.txt']);
        expect(created).toHaveBeenCalledTimes(1);
    });

    it('hides the actions it is told to', () => {
        const { container } = view({ actions: [], search: false });
        expect(container.querySelector('[data-slot="log-viewer-copy"]')).toBeNull();
        expect(container.querySelector('[data-slot="log-viewer-download"]')).toBeNull();
        expect(container.querySelector('[data-slot="log-viewer-search"]')).toBeNull();
        expect(container.querySelector('[data-slot="log-viewer-follow"]')).not.toBeNull();
        cleanup();
        expect(
            view({ actions: ['download'] }).container.querySelector(
                '[data-slot="log-viewer-copy"]',
            ),
        ).toBeNull();
    });

    it('windows a long log', () => {
        const lines = Array.from({ length: 3000 }, (_, i) => `Row ${i + 1} of the stock count`);
        lines[2899] = 'Row 2900 has the saddle';
        const { container } = view({ lines, follow: false });
        expect(container.querySelectorAll('[data-slot="log-viewer-line"]').length).toBeLessThan(
            200,
        );
        fireEvent.change(field(container), { target: { value: 'saddle' } });
        const hit = q(container, '[data-slot="log-viewer-hit"][data-current]');
        expect(hit.closest('[data-slot="log-viewer-line"]')!.textContent).toContain('2900');
        expect(container.querySelectorAll('[data-slot="log-viewer-line"]').length).toBeLessThan(
            200,
        );
    });

    it('keeps a paused windowed view and its rows on append', () => {
        const lines = Array.from({ length: 3000 }, (_, i) => `Row ${i + 1} of the stock count`);
        const { container, rerender } = view({ lines, follow: false });
        const scroller = log(container);
        geometry(scroller, () => 3000 * 20 + 16, 400);
        scroller.scrollTop = 20_000;
        fireEvent.scroll(scroller);
        const rows = () =>
            [...container.querySelectorAll('[data-slot="log-viewer-line"]')].map(
                (row) => row.textContent,
            );
        const before = rows();
        rerender({ follow: false, lines: [...lines, 'Row 3001', 'Row 3002'] });
        expect(scroller.scrollTop).toBe(20_000);
        expect(rows()).toEqual(before);
        expect(q(container, '[data-slot="log-viewer-jump"]').textContent).toContain('2 new');
    });

    it('walks from the last hit to the first, and Escape clears the field', () => {
        const { container } = view({ lines: ['chain a', 'chain b'] });
        fireEvent.change(field(container), { target: { value: 'chain' } });
        fireEvent.keyDown(field(container), { key: 'Enter' });
        fireEvent.keyDown(field(container), { key: 'Enter' });
        expect(count(container)).toBe('1 of 2');
        fireEvent.keyDown(field(container), { key: 'Escape' });
        expect(field(container).value).toBe('');
    });

    it('says a search cut at its limit is cut', () => {
        const lines = Array.from({ length: 2600 }, () => 'a a a a');
        const { container } = view({ lines, follow: false });
        fireEvent.change(field(container), { target: { value: 'a' } });
        expect(count(container)).toBe('1 of 10000+');
    });

    it('keeps the toolbar in the tab order before the log', () => {
        const { container } = view();
        const order = [...container.querySelectorAll<HTMLElement>('input, button, [tabindex="0"]')]
            .filter((el) => !(el as HTMLButtonElement).disabled)
            .map((el) => el.getAttribute('data-slot') ?? el.tagName);
        expect(order).toEqual([
            'input',
            'chip',
            'log-viewer-copy',
            'log-viewer-download',
            'log-viewer-log',
        ]);
    });
});
