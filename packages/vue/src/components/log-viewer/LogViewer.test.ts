import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import type { LogLine } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick, ref } from 'vue';
import LogViewer from './LogViewer.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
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

/** Gives the scroller a geometry: `height` tall content in a `client` high box. */
function geometry(el: HTMLElement, height: () => number, client = 100) {
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: height });
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => client });
}

function render(props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
    const wrapper = mount(LogViewer, {
        props: {
            lines: importLines,
            label: 'Stock count import',
            timeZone: 'UTC',
            locale: 'en-GB',
            ...props,
        },
        attachTo: document.body,
        ...extra,
    });
    mounted.push(wrapper);
    return wrapper;
}

const log = (wrapper: VueWrapper) => wrapper.get('[data-slot="log-viewer-log"]');
const press = (el: Element, key: string, init: KeyboardEventInit = {}) =>
    el.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    );

describe('LogViewer', () => {
    it('is a named log, not live by default', () => {
        const scroller = log(render());
        expect(scroller.attributes('role')).toBe('log');
        expect(scroller.attributes('aria-label')).toBe('Stock count import');
        expect(scroller.attributes('aria-live')).toBe('off');
        expect(scroller.attributes('tabindex')).toBe('0');
    });

    it('caps the scrolling box at maxHeight, and writes no style without one', () => {
        expect(log(render()).attributes('style')).toBeUndefined();
        expect((log(render({ maxHeight: '60vh' })).element as HTMLElement).style.maxHeight).toBe(
            '60vh',
        );
    });

    it('turns politeness on', () => {
        expect(log(render({ live: 'polite' })).attributes('aria-live')).toBe('polite');
    });

    it('draws tones in the syntax roles', () => {
        const wrapper = render();
        const warning = wrapper.get('[data-slot="log-viewer-line"][data-tone="warning"]');
        expect(warning.find('.text-\\(--syntax-attribute\\)').exists()).toBe(true);
        expect(
            wrapper.get('[data-tone="danger"]').find('.text-\\(--syntax-invalid\\)').exists(),
        ).toBe(true);
        expect(
            wrapper.get('[data-tone="success"]').find('.text-\\(--syntax-string\\)').exists(),
        ).toBe(true);
        expect(
            wrapper.get('[data-tone="muted"]').find('.text-\\(--syntax-comment\\)').exists(),
        ).toBe(true);
    });

    it('draws an info line in the tag role, and leaves its search hit in the code ink', async () => {
        const wrapper = render({
            lines: [{ text: 'changed: brake cable stock 12 to 9', tone: 'info' }, 'ok: shelf B4'],
        });
        const line = wrapper.get('[data-slot="log-viewer-line"][data-tone="info"]');
        expect(line.find('.text-\\(--syntax-tag\\)').exists()).toBe(true);
        await wrapper.get('input').setValue('stock');
        const hit = line.get('[data-slot="log-viewer-hit"]');
        expect(hit.classes()).toContain('text-(--code-foreground)');
        expect(hit.classes()).not.toContain('text-(--syntax-tag)');
    });

    it('draws headings on the band', () => {
        const heading = render().get('[data-slot="log-viewer-heading"]');
        expect(heading.classes()).toContain('bg-(color:--code-foreground)/8');
        expect(heading.classes()).toContain('font-bold');
        expect(heading.text()).toContain('Stock count import');
        expect(heading.get('[data-slot="log-viewer-time"]').text()).toBe('· 08:00:00');
    });

    it('draws numbers and times, and hides them', () => {
        const wrapper = render();
        const first = wrapper.findAll('[data-slot="log-viewer-line"]')[0]!;
        expect(first.get('[data-slot="log-viewer-number"]').text()).toBe('2');
        expect(first.get('[data-slot="log-viewer-time"]').text()).toBe('08:00:01');
        const bare = render({ lineNumbers: false, timestamps: false });
        expect(bare.find('[data-slot="log-viewer-number"]').exists()).toBe(false);
        expect(bare.find('[data-slot="log-viewer-time"]').exists()).toBe(false);
        // No line carries a time: no column.
        expect(
            render({ lines: ['a', 'b'] })
                .find('[data-slot="log-viewer-time"]')
                .exists(),
        ).toBe(false);
    });

    it('decodes ANSI only when asked', () => {
        const lines = ['\u001b[1;31mfail\u001b[0m ok'];
        const plain = render({ lines });
        expect(plain.get('[data-slot="log-viewer-line"]').text()).toContain('[1;31mfail');
        const decoded = render({ lines, ansi: true });
        const line = decoded.get('[data-slot="log-viewer-line"]');
        expect(line.text()).toContain('fail ok');
        const fail = line.get('.text-\\(--syntax-invalid\\)');
        expect(fail.text()).toBe('fail');
        expect(fail.classes()).toContain('font-bold');
    });

    it('appends without re-rendering earlier lines', async () => {
        const lines = ref<LogLine[]>(['one', 'two']);
        const spy = vi.fn(({ line }: { line: LogLine }) => h('span', String(line)));
        const wrapper = mount(
            {
                setup: () => () =>
                    h(LogViewer, { lines: lines.value, label: 'Log' }, { line: spy }),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect(spy).toHaveBeenCalledTimes(2);
        lines.value.push('three');
        await nextTick();
        lines.value.push('four');
        await nextTick();
        expect(spy).toHaveBeenCalledTimes(4);
        expect(wrapper.findAll('[data-slot="log-viewer-line"]')).toHaveLength(4);
    });

    it('resets on a replaced array', async () => {
        const wrapper = render({ lines: ['a', 'b', 'c'], follow: false });
        const scroller = log(wrapper).element as HTMLElement;
        geometry(scroller, () => 400);
        scroller.scrollTop = 120;
        await wrapper.setProps({ lines: ['x'] });
        await flushPromises();
        expect(scroller.scrollTop).toBe(0);
        expect(wrapper.findAll('[data-slot="log-viewer-line"]')).toHaveLength(1);
    });

    it('follows the tail', async () => {
        const lines = ref<LogLine[]>(['a', 'b']);
        const wrapper = render({ lines: lines.value });
        const scroller = log(wrapper).element as HTMLElement;
        let height = 300;
        geometry(scroller, () => height);
        lines.value.push('c');
        height = 320;
        await wrapper.setProps({ lines: [...lines.value] });
        await flushPromises();
        expect(scroller.scrollTop).toBe(320 - 100);
    });

    it('pauses following when the reader scrolls up', async () => {
        const wrapper = render();
        const scroller = log(wrapper).element as HTMLElement;
        geometry(scroller, () => 400);
        scroller.scrollTop = 300;
        scroller.dispatchEvent(new Event('scroll'));
        scroller.scrollTop = 100;
        scroller.dispatchEvent(new Event('scroll'));
        expect(wrapper.emitted('update:follow')).toEqual([[false]]);
    });

    describe('following, read from the position', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it("pauses on a reader's scroll that comes right after the family's own", async () => {
            vi.useFakeTimers();
            const wrapper = render();
            const scroller = log(wrapper).element as HTMLElement;
            let height = 400;
            geometry(scroller, () => height);
            height = 420;
            await wrapper.setProps({ lines: [...importLines, 'More'] });
            await nextTick();
            expect(scroller.scrollTop).toBe(320);
            // No timer has run: the family's own scroll event is not in yet.
            scroller.scrollTop = 100;
            scroller.dispatchEvent(new Event('scroll'));
            expect(wrapper.emitted('update:follow')).toEqual([[false]]);
        });

        it('pauses at an append when the reader moved and its scroll event is not in', async () => {
            vi.useFakeTimers();
            const wrapper = render();
            const scroller = log(wrapper).element as HTMLElement;
            geometry(scroller, () => 400);
            scroller.dispatchEvent(new Event('scroll'));
            scroller.scrollTop = 100;
            await wrapper.setProps({ lines: [...importLines, 'More'] });
            await nextTick();
            expect(wrapper.emitted('update:follow')).toEqual([[false]]);
            expect(scroller.scrollTop).toBe(100);
        });

        it("keeps following through the family's own scroll event after growth", async () => {
            vi.useFakeTimers();
            const wrapper = render();
            const scroller = log(wrapper).element as HTMLElement;
            let height = 400;
            geometry(scroller, () => height);
            height = 420;
            await wrapper.setProps({ lines: [...importLines, 'More'] });
            await nextTick();
            vi.advanceTimersByTime(50);
            scroller.dispatchEvent(new Event('scroll'));
            expect(wrapper.emitted('update:follow')).toBeUndefined();
        });

        it('follows once a log mounted without layout gets one, then a scroll pauses it', async () => {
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
            const wrapper = render();
            const scroller = log(wrapper).element as HTMLElement;
            let client = 0;
            Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 400 });
            Object.defineProperty(scroller, 'clientHeight', {
                configurable: true,
                get: () => client,
            });
            client = 100;
            resized();
            expect(scroller.scrollTop).toBe(300);
            scroller.scrollTop = 120;
            scroller.dispatchEvent(new Event('scroll'));
            expect(wrapper.emitted('update:follow')).toEqual([[false]]);
        });

        /**
         * A box that lays out like a browser: 20px a drawn line, a viewport that can change, and a
         * position clamped to the content. Its height is the DOM's, so it grows when the DOM does.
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

        it('snaps a reader 2 to 4px off the tail back at an append', async () => {
            for (const off of [2, 3, 4]) {
                const wrapper = render({ lines: numbered(20) });
                const scroller = log(wrapper).element as HTMLElement;
                laidOut(scroller);
                await wrapper.setProps({ lines: numbered(21) });
                await nextTick();
                expect(scroller.scrollTop).toBe(320);
                scroller.scrollTop = 320 - off;
                scroller.dispatchEvent(new Event('scroll'));
                await wrapper.setProps({ lines: numbered(22) });
                await nextTick();
                expect(wrapper.emitted('update:follow')).toBeUndefined();
                expect(scroller.scrollTop).toBe(340);
                wrapper.unmount();
                mounted.splice(mounted.indexOf(wrapper), 1);
            }
        });

        it('keeps following at an append after the viewport grew', async () => {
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
            const wrapper = render({ lines: numbered(20) });
            const scroller = log(wrapper).element as HTMLElement;
            const box = laidOut(scroller);
            await wrapper.setProps({ lines: numbered(21) });
            await nextTick();
            expect(scroller.scrollTop).toBe(320);
            // A taller window: the browser clamps the position and fires a scroll event.
            box.resize(150);
            resized();
            scroller.dispatchEvent(new Event('scroll'));
            expect(scroller.scrollTop).toBe(270);
            await wrapper.setProps({ lines: numbered(22) });
            await nextTick();
            expect(wrapper.emitted('update:follow')).toBeUndefined();
            expect(scroller.scrollTop).toBe(290);
            await wrapper.setProps({ lines: numbered(23) });
            await nextTick();
            expect(wrapper.emitted('update:follow')).toBeUndefined();
            expect(scroller.scrollTop).toBe(310);
        });

        it('stays at the tail while maxHeight grows and shrinks, and holds a paused view', async () => {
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
            const wrapper = render({ lines: numbered(40), maxHeight: '100px' });
            const scroller = log(wrapper).element as HTMLElement;
            const box = laidOut(scroller);
            await wrapper.setProps({ lines: numbered(41) });
            await nextTick();
            for (const size of [300, 60]) {
                await wrapper.setProps({ maxHeight: `${size}px` });
                box.resize(size);
                resized();
                scroller.dispatchEvent(new Event('scroll'));
                expect(scroller.style.maxHeight).toBe(`${size}px`);
                expect(scroller.scrollTop).toBe(820 - size);
            }
            expect(wrapper.emitted('update:follow')).toBeUndefined();
            scroller.scrollTop = 200;
            scroller.dispatchEvent(new Event('scroll'));
            expect(wrapper.emitted('update:follow')).toEqual([[false]]);
            await wrapper.setProps({ maxHeight: '200px' });
            box.resize(200);
            resized();
            expect(scroller.scrollTop).toBe(200);
            await wrapper.get('[data-slot="log-viewer-jump"]').trigger('click');
            await nextTick();
            expect(scroller.scrollTop).toBe(620);
        });

        it('counts the new lines from the ones it was mounted with, when paused', async () => {
            const wrapper = render({ follow: false });
            const scroller = log(wrapper).element as HTMLElement;
            geometry(scroller, () => 400);
            scroller.scrollTop = 50;
            scroller.dispatchEvent(new Event('scroll'));
            await wrapper.setProps({ lines: [...importLines, 'a', 'b'] });
            await flushPromises();
            expect(wrapper.get('[data-slot="log-viewer-jump"]').text()).toContain('2 new');
        });
    });

    it('draws a line feed inside a line as a mark and drops stray controls', () => {
        const line = render({ lines: ['one\ntwo\u0007'] }).get('[data-slot="log-viewer-line"]');
        expect(line.text()).toContain('one\u21b5two');
        expect(line.text()).not.toContain('\u0007');
    });

    it('keeps a current hit when a new array starts the view over', async () => {
        const wrapper = render({ lines: ['chain a'] });
        await wrapper.get('[data-slot="log-viewer-search"] input').setValue('chain');
        await wrapper.setProps({ lines: ['chain b', 'chain c'] });
        await flushPromises();
        expect(wrapper.find('[data-slot="log-viewer-hit"][data-current]').exists()).toBe(true);
    });

    it('ticks, re-announces a repeated copy and clears its word', async () => {
        vi.useFakeTimers();
        try {
            vi.stubGlobal('navigator', {
                ...navigator,
                clipboard: { writeText: () => Promise.resolve() },
            });
            const wrapper = render();
            const button = wrapper.get('[data-slot="log-viewer-copy"]');
            const status = () => wrapper.get('[data-slot="log-viewer-status"]').element.textContent;
            const glyph = button.element.innerHTML;
            await button.trigger('click');
            await vi.advanceTimersByTimeAsync(0);
            expect(status()).toBe('Copied');
            expect(button.element.innerHTML).not.toBe(glyph);
            await button.trigger('click');
            await vi.advanceTimersByTimeAsync(0);
            expect(status()).not.toBe('Copied');
            expect(status()!.replace('\u200B', '')).toBe('Copied');
            await vi.advanceTimersByTimeAsync(2000);
            expect(status()).toBe('');
            expect(button.element.innerHTML).toBe(glyph);
        } finally {
            vi.useRealTimers();
        }
    });

    it('does not move a paused view on append', async () => {
        const wrapper = render({ follow: false });
        const scroller = log(wrapper).element as HTMLElement;
        geometry(scroller, () => 400);
        scroller.scrollTop = 50;
        await wrapper.setProps({ lines: [...importLines, 'More'] });
        await flushPromises();
        expect(scroller.scrollTop).toBe(50);
    });

    it('shows the pill with the new count and resumes', async () => {
        const wrapper = render({ follow: true });
        const scroller = log(wrapper).element as HTMLElement;
        geometry(scroller, () => 400);
        await wrapper.setProps({ follow: false });
        scroller.scrollTop = 50;
        scroller.dispatchEvent(new Event('scroll'));
        await wrapper.setProps({ lines: [...importLines, 'a', 'b', 'c'] });
        await flushPromises();
        const pill = wrapper.get('[data-slot="log-viewer-jump"]');
        expect(pill.text()).toContain('Jump to latest');
        expect(pill.text()).toContain('3 new');
        await pill.trigger('click');
        expect(wrapper.emitted('update:follow')).toEqual([[true]]);
    });

    it('resumes on End and pauses on Home', async () => {
        const wrapper = render();
        const scroller = log(wrapper).element;
        press(scroller, 'Home');
        expect(wrapper.emitted('update:follow')).toEqual([[false]]);
        await wrapper.setProps({ follow: false });
        press(scroller, 'End');
        expect(wrapper.emitted('update:follow')).toEqual([[false], [true]]);
    });

    it('searches the data and walks the hits', async () => {
        const lines = ['chain a', 'chain b', 'Chain c', 'brake', 'chain d chain e'];
        const wrapper = render({ lines });
        const field = wrapper.get('[data-slot="log-viewer-search"] input');
        await field.setValue('chain');
        expect(wrapper.get('[data-slot="log-viewer-count"]').text()).toBe('1 of 5');
        press(field.element, 'Enter');
        await nextTick();
        expect(wrapper.get('[data-slot="log-viewer-count"]').text()).toBe('2 of 5');
        expect(wrapper.findAll('[data-slot="log-viewer-hit"]')).toHaveLength(5);
        const marked = wrapper.get('[data-slot="log-viewer-hit"][data-current]');
        expect(marked.element.closest('[data-slot="log-viewer-line"]')!.textContent).toContain(
            'chain b',
        );
        press(field.element, 'Enter', { shiftKey: true });
        await nextTick();
        expect(wrapper.get('[data-slot="log-viewer-count"]').text()).toBe('1 of 5');
        expect(wrapper.emitted('update:follow')).toEqual([[false]]);
        expect(wrapper.get('[data-slot="log-viewer-status"]').text()).toBe('1 of 5');
        press(field.element, 'Escape');
        await nextTick();
        expect((field.element as HTMLInputElement).value).toBe('');
    });

    it('says there are no matches', async () => {
        const wrapper = render();
        await wrapper.get('[data-slot="log-viewer-search"] input').setValue('saddle');
        expect(wrapper.get('[data-slot="log-viewer-count"]').text()).toBe('No matches');
    });

    it('copies the whole log', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
        const wrapper = render({ lines: ['\u001b[31mfail\u001b[0m', 'ok'], ansi: true });
        await wrapper.get('[data-slot="log-viewer-copy"]').trigger('click');
        await flushPromises();
        expect(writeText).toHaveBeenCalledWith('fail\nok');
        expect(wrapper.get('[data-slot="log-viewer-status"]').text()).toBe('Copied');
    });

    it('reports a refused copy', async () => {
        vi.stubGlobal('navigator', {
            ...navigator,
            clipboard: { writeText: () => Promise.reject(new Error('denied')) },
        });
        const wrapper = render();
        await wrapper.get('[data-slot="log-viewer-copy"]').trigger('click');
        await flushPromises();
        expect(wrapper.get('[data-slot="log-viewer-status"]').text()).toBe('Copying did not work.');
    });

    it('downloads under the given name', async () => {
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
        const wrapper = render({ downloadName: 'stock-count.txt' });
        await wrapper.get('[data-slot="log-viewer-download"]').trigger('click');
        expect(names).toEqual(['stock-count.txt']);
        expect(created).toHaveBeenCalledTimes(1);
    });

    it('hides the actions it is told to', () => {
        const wrapper = render({ actions: [], search: false });
        expect(wrapper.find('[data-slot="log-viewer-copy"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="log-viewer-download"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="log-viewer-search"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="log-viewer-follow"]').exists()).toBe(true);
        expect(
            render({ actions: ['download'] })
                .find('[data-slot="log-viewer-copy"]')
                .exists(),
        ).toBe(false);
    });

    it('windows a long log', async () => {
        const lines = Array.from({ length: 3000 }, (_, i) => `Row ${i + 1} of the stock count`);
        lines[2899] = 'Row 2900 has the saddle';
        const wrapper = render({ lines, follow: false });
        expect(wrapper.findAll('[data-slot="log-viewer-line"]').length).toBeLessThan(200);
        await wrapper.get('[data-slot="log-viewer-search"] input').setValue('saddle');
        await flushPromises();
        const hit = wrapper.get('[data-slot="log-viewer-hit"][data-current]');
        expect(hit.element.closest('[data-slot="log-viewer-line"]')!.textContent).toContain('2900');
        expect(wrapper.findAll('[data-slot="log-viewer-line"]').length).toBeLessThan(200);
    });

    it('keeps a paused windowed view and its rows on append', async () => {
        const lines = Array.from({ length: 3000 }, (_, i) => `Row ${i + 1} of the stock count`);
        const wrapper = render({ lines, follow: false });
        const scroller = log(wrapper).element as HTMLElement;
        geometry(scroller, () => 3000 * 20 + 16, 400);
        scroller.scrollTop = 20_000;
        scroller.dispatchEvent(new Event('scroll'));
        await nextTick();
        const before = wrapper.findAll('[data-slot="log-viewer-line"]').map((row) => row.text());
        await wrapper.setProps({ lines: [...lines, 'Row 3001', 'Row 3002'] });
        await flushPromises();
        expect(scroller.scrollTop).toBe(20_000);
        expect(wrapper.findAll('[data-slot="log-viewer-line"]').map((row) => row.text())).toEqual(
            before,
        );
        expect(wrapper.get('[data-slot="log-viewer-jump"]').text()).toContain('2 new');
    });

    it('walks from the last hit to the first', async () => {
        const wrapper = render({ lines: ['chain a', 'chain b'] });
        const input = wrapper.get('[data-slot="log-viewer-search"] input');
        await input.setValue('chain');
        press(input.element, 'Enter');
        press(input.element, 'Enter');
        await nextTick();
        expect(wrapper.get('[data-slot="log-viewer-count"]').text()).toBe('1 of 2');
    });

    it('says a search cut at its limit is cut', async () => {
        const lines = Array.from({ length: 2600 }, () => 'a a a a');
        const wrapper = render({ lines, follow: false });
        await wrapper.get('[data-slot="log-viewer-search"] input').setValue('a');
        expect(wrapper.get('[data-slot="log-viewer-count"]').text()).toBe('1 of 10000+');
    });

    it('keeps the toolbar in the tab order before the log', () => {
        const wrapper = render();
        const order = [
            ...(wrapper.element as HTMLElement).querySelectorAll<HTMLElement>(
                'input, button, [tabindex="0"]',
            ),
        ]
            .filter((el) => !(el as HTMLButtonElement).disabled)
            .map(
                (el) => el.getAttribute('data-slot') ?? el.getAttribute('aria-label') ?? el.tagName,
            );
        expect(order).toEqual([
            'input',
            'chip',
            'log-viewer-copy',
            'log-viewer-download',
            'log-viewer-log',
        ]);
    });
});
