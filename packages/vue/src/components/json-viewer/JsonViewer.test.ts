import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createUiLabels } from '../../labels';
import JsonViewer from './JsonViewer.vue';

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));

afterEach(() => {
    vi.unstubAllGlobals();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const payload = {
    job: 1042,
    status: 'ready',
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    parts: ['Chain, 11-speed', 'Brake pads, front', 'Bar tape'],
    paid: false,
};

function render(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(JsonViewer, {
        props: { value: payload, label: 'Job payload, JSON', ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const line = (wrapper: VueWrapper, path: string) =>
    wrapper.get(`[data-slot="json-viewer-line"][data-path="${path}"]`);
const fold = (wrapper: VueWrapper, path: string) =>
    line(wrapper, path).get('[data-slot="json-viewer-fold"]');
const names = () => document.body.textContent ?? '';

describe('JsonViewer', () => {
    it('draws exactly the markup it drew before the toolbar, with all three switches off', () => {
        const wrapper = render({
            value: { job: 1042, customer: { name: 'Mara Linden', phone: '0170 555 0142' } },
            maskedPaths: ['customer.phone'],
            initiallyCollapsed: ['customer'],
        });
        expect(wrapper.html({ raw: true })).toMatchInlineSnapshot(
            `"<div data-slot="json-viewer" class="relative min-w-0 rounded-[10px] bg-(--code-surface) font-mono text-[12.5px] leading-5 text-(--code-foreground)" style="--json-gutter: 3ch;"><div data-slot="json-viewer-region" role="region" tabindex="0" aria-label="Job payload, JSON" class="relative overflow-auto rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><div class="w-max min-w-full"><div data-slot="json-viewer-line" data-path="" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">1</span><span><button type="button" data-slot="json-viewer-fold" aria-expanded="true" aria-label="Collapse the document" class="grid size-5 place-items-center rounded-[5px] text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(color:--code-foreground)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-[13px] motion-safe:transition-transform"><path d="m6 9 6 6 6-6"></path></svg></button></span><span>{</span><!--v-if--></div><div data-slot="json-viewer-line" data-path="job" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">2</span><span><!--v-if--></span><span>  <span class="text-(--syntax-keyword)">"job"</span>: <span class="text-(--syntax-number)">1042</span>,</span><span data-slot="json-viewer-actions" class="ms-4 inline-flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100"><button data-slot="copy-button" data-variant="ghost" data-size="icon-xs" class="aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3 text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) focus-visible:ring-inset focus-visible:ring-offset-0" data-state="closed" type="button" data-grace-area-trigger="" aria-labelledby="v-0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg></button><span id="v-0" hidden="" data-slot="tooltip-name">Copy value of job</span><!--v-if--><span role="status" data-slot="copy-status" class="sr-only"></span><button data-slot="copy-button" data-variant="ghost" data-size="icon-xs" class="aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3 text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) focus-visible:ring-inset focus-visible:ring-offset-0" data-state="closed" type="button" data-grace-area-trigger="" aria-labelledby="v-3"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg></button><span id="v-3" hidden="" data-slot="tooltip-name">Copy path job</span><!--v-if--><span role="status" data-slot="copy-status" class="sr-only"></span></span></div><div data-slot="json-viewer-line" data-path="customer" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">3</span><span><button type="button" data-slot="json-viewer-fold" aria-expanded="false" aria-label="Expand customer" class="grid size-5 place-items-center rounded-[5px] text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(color:--code-foreground)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-[13px] motion-safe:transition-transform -rotate-90"><path d="m6 9 6 6 6-6"></path></svg></button></span><span>  <span class="text-(--syntax-keyword)">"customer"</span>: {…} <span data-slot="json-viewer-count" class="text-(--syntax-comment) italic">keys: 2</span></span><span data-slot="json-viewer-actions" class="ms-4 inline-flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100"><!--v-if--><button data-slot="copy-button" data-variant="ghost" data-size="icon-xs" class="aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 aria-expanded:bg-muted aria-expanded:text-foreground size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&amp;_svg:not([class*=size-])]:size-3 text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) focus-visible:ring-inset focus-visible:ring-offset-0" data-state="closed" type="button" data-grace-area-trigger="" aria-labelledby="v-6"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path></svg></button><span id="v-6" hidden="" data-slot="tooltip-name">Copy path customer</span><!--v-if--><span role="status" data-slot="copy-status" class="sr-only"></span></span></div><div data-slot="json-viewer-line" data-path="" class="group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre"><span data-slot="json-viewer-gutter" aria-hidden="true" class="pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none">4</span><span><!--v-if--></span><span>}</span><!--v-if--></div></div></div></div>"`,
        );
    });

    it('draws the document on the code surface', () => {
        const wrapper = render();
        expect(wrapper.classes()).toContain('bg-(--code-surface)');
        const job = line(wrapper, 'job');
        expect(job.get('.text-\\(--syntax-keyword\\)').text()).toBe('"job"');
        expect(job.get('.text-\\(--syntax-number\\)').text()).toBe('1042');
        expect(line(wrapper, 'status').get('.text-\\(--syntax-string\\)').text()).toBe('"ready"');
        expect(line(wrapper, 'paid').get('.text-\\(--syntax-number\\)').text()).toBe('false');
    });

    // The copy buttons' hidden status lines are absolutely positioned. Fails if: the region that clips
    // them is not their containing block, and they widen the page past the viewer's edge.
    it('holds the hidden status lines inside its scrolling region', () => {
        const region = render().get('[data-slot="json-viewer-region"]');
        expect(region.findAll('.sr-only').length).toBeGreaterThan(0);
        expect(region.classes()).toEqual(expect.arrayContaining(['relative', 'overflow-auto']));
    });

    it('is one named region with line numbers', () => {
        const wrapper = render();
        const region = wrapper.get('[data-slot="json-viewer-region"]');
        expect(region.attributes('role')).toBe('region');
        expect(region.attributes('aria-label')).toBe('Job payload, JSON');
        expect(region.attributes('tabindex')).toBe('0');
        const gutters = wrapper.findAll('[data-slot="json-viewer-gutter"]');
        expect(gutters[0]!.text()).toBe('1');
        expect(gutters.every((gutter) => gutter.attributes('aria-hidden') === 'true')).toBe(true);
    });

    it('folds and unfolds', async () => {
        const wrapper = render();
        const toggle = fold(wrapper, 'customer');
        expect(toggle.attributes('aria-label')).toBe('Collapse customer');
        expect(toggle.attributes('aria-expanded')).toBe('true');
        expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(true);
        await toggle.trigger('click');
        expect(fold(wrapper, 'customer').attributes('aria-label')).toBe('Expand customer');
        expect(fold(wrapper, 'customer').attributes('aria-expanded')).toBe('false');
        expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(false);
        await fold(wrapper, 'customer').trigger('click');
        expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(true);
        expect(fold(wrapper, '').attributes('aria-label')).toBe('Collapse the document');
    });

    it('starts folded by path and by depth', () => {
        const byPath = render({ initiallyCollapsed: ['parts'] });
        expect(byPath.find('[data-path="parts.0"]').exists()).toBe(false);
        expect(byPath.find('[data-path="customer.name"]').exists()).toBe(true);
        const byDepth = render({ initiallyCollapsed: 1 });
        expect(byDepth.find('[data-path="parts.0"]').exists()).toBe(false);
        expect(byDepth.find('[data-path="customer.name"]').exists()).toBe(false);
    });

    it('draws the count when folded', () => {
        const wrapper = render({ initiallyCollapsed: ['parts', 'customer'] });
        expect(line(wrapper, 'parts').get('[data-slot="json-viewer-count"]').text()).toBe(
            'items: 3',
        );
        expect(line(wrapper, 'customer').get('[data-slot="json-viewer-count"]').text()).toBe(
            'keys: 2',
        );
        expect(line(wrapper, 'parts').text()).toContain('[…]');
    });

    it('never renders a masked value', () => {
        const wrapper = render({ maskedPaths: ['customer.phone'] });
        expect(document.body.innerHTML).not.toContain('0170');
        for (const el of document.querySelectorAll('[aria-label]')) {
            expect(el.getAttribute('aria-label')).not.toContain('0170');
        }
        const masked = line(wrapper, 'customer.phone').get('[data-slot="json-viewer-masked"]');
        expect(masked.text()).toBe('hidden');
        expect(masked.find('svg').exists()).toBe(true);
        expect(masked.classes()).toContain('text-(--syntax-attribute)');
    });

    it('masks by a predicate and by a wildcard', () => {
        const isMasked = vi.fn((path: (string | number)[]) => path.at(-1) === 'name');
        const wrapper = render({ isMasked, maskedPaths: ['parts.*'] });
        expect(document.body.innerHTML).not.toContain('Mara Linden');
        expect(document.body.innerHTML).not.toContain('Bar tape');
        expect(wrapper.findAll('[data-slot="json-viewer-masked"]')).toHaveLength(4);
    });

    it('offers no copy value above a masked one', () => {
        render({ maskedPaths: ['customer.phone'] });
        expect(names()).not.toMatch(/Copy value of customer(?!\.)/);
        expect(names()).not.toContain('Copy the document');
        expect(names()).toMatch(/Copy path customer(?!\.)/);
        expect(names()).toContain('Copy path customer.phone');
        expect(names()).not.toContain('Copy value of customer.phone');
        expect(names()).toContain('Copy value of customer.name');
    });

    it('copies a value and a path', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const wrapper = render();
        const buttons = line(wrapper, 'customer.name').findAll('[data-slot="copy-button"]');
        expect(buttons).toHaveLength(2);
        await buttons[0]!.trigger('click');
        await flushPromises();
        await buttons[1]!.trigger('click');
        await flushPromises();
        expect(writeText.mock.calls).toEqual([['Mara Linden'], ['customer.name']]);
    });

    it("keeps a leaf line's copy buttons reachable: hidden by paint, never by visibility", () => {
        const wrapper = render();
        const buttons = line(wrapper, 'customer.name').findAll('[data-slot="copy-button"]');
        expect(buttons).toHaveLength(2);
        for (const button of buttons) {
            let node: Element | null = button.element;
            while (node) {
                expect(node.classList.contains('invisible')).toBe(false);
                expect(node.classList.contains('hidden')).toBe(false);
                node = node.parentElement;
            }
        }
        const actions = line(wrapper, 'customer.name').get('[data-slot="json-viewer-actions"]');
        expect(actions.classes()).toEqual(
            expect.arrayContaining([
                'opacity-0',
                'group-hover:opacity-100',
                'group-focus-within:opacity-100',
                'pointer-coarse:opacity-100',
            ]),
        );
    });

    it('applies the mask again at the copy, to a value changed in place', async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const value: { customer: Record<string, string> } = { customer: { name: 'Mara Linden' } };
        const wrapper = render({ value, maskedPaths: ['customer.phone'] });
        value.customer.phone = '0170 555 0142';
        await line(wrapper, 'customer').get('[data-slot="copy-button"]').trigger('click');
        await flushPromises();
        expect(writeText).toHaveBeenCalledTimes(1);
        expect(String(writeText.mock.calls[0])).not.toContain('555');
        expect(String(writeText.mock.calls[0])).toContain('"phone": "hidden"');
    });

    it('masks an all-digit key named with a dot', () => {
        const wrapper = render({
            value: { pins: { '1042': 'SECRET-PIN' } },
            maskedPaths: ['pins.1042'],
        });
        expect(names()).not.toContain('SECRET-PIN');
        const pin = wrapper.get(`[data-slot="json-viewer-line"][data-path='pins["1042"]']`);
        expect(pin.find('[data-slot="json-viewer-masked"]').exists()).toBe(true);
    });

    it.each(['pins. 1042', 'pins.1042 ', 'pins.1042]'])(
        'throws at render on the malformed path %j, so the value it names is never drawn',
        (path) => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            expect(() =>
                mount(JsonViewer, {
                    props: {
                        value: { pins: { '1042': 'SECRET-PIN' } },
                        label: 'Pins',
                        maskedPaths: [path],
                    },
                    attachTo: document.body,
                }),
            ).toThrow(SyntaxError);
            expect(document.body.innerHTML).not.toContain('SECRET-PIN');
        },
    );

    it('draws a deep nesting to a depth and says the rest is too deep', () => {
        const deep = JSON.parse('['.repeat(12_000) + ']'.repeat(12_000)) as unknown;
        const wrapper = render({ value: deep });
        expect(wrapper.findAll('[data-slot="json-viewer-line"]')).toHaveLength(201);
        expect(wrapper.text()).toContain('nested too deep to show');
    });

    it('offers no copy value on an empty string', () => {
        const wrapper = render({ value: { notes: '' } });
        expect(line(wrapper, 'notes').findAll('[data-slot="copy-button"]')).toHaveLength(1);
    });

    it('keeps the inset ring on every inner control', () => {
        const wrapper = render();
        expect(fold(wrapper, 'customer').classes()).toContain('focus-visible:ring-inset');
        const copy = line(wrapper, 'job').get('[data-slot="copy-button"]');
        expect(copy.classes()).toContain('focus-visible:ring-inset');
        expect(copy.classes()).toContain('focus-visible:ring-offset-0');
        expect(copy.classes()).not.toContain('focus-visible:ring-offset-2');
    });

    it('resets folds when the value is replaced', async () => {
        const wrapper = render();
        await fold(wrapper, 'customer').trigger('click');
        await wrapper.setProps({ value: { ...payload } });
        expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(true);
    });

    it('keeps a fold the reader made across a re-render with the same value', async () => {
        const wrapper = render();
        await fold(wrapper, 'customer').trigger('click');
        await wrapper.setProps({ label: 'Job payload' });
        expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(false);
    });

    it('draws no line numbers', () => {
        const wrapper = render({ lineNumbers: false });
        expect(wrapper.find('[data-slot="json-viewer-gutter"]').exists()).toBe(false);
        expect(wrapper.attributes('style')).toContain('--json-gutter: 0px');
    });

    it('draws no copy buttons', () => {
        const wrapper = render({ copyable: false });
        expect(wrapper.find('[data-slot="json-viewer-actions"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="copy-button"]').exists()).toBe(false);
    });

    it('draws a top-level primitive', () => {
        const wrapper = render({ value: 'Ready for pick-up' });
        const lines = wrapper.findAll('[data-slot="json-viewer-line"]');
        expect(lines).toHaveLength(1);
        expect(lines[0]!.text()).toContain('"Ready for pick-up"');
        expect(wrapper.find('[data-slot="json-viewer-fold"]').exists()).toBe(false);
    });

    it('merges a consumer class', () => {
        const wrapper = render({ class: 'max-h-64 rounded-none' });
        expect(wrapper.classes()).toContain('max-h-64');
        expect(wrapper.classes()).toContain('rounded-none');
        expect(wrapper.classes()).not.toContain('rounded-[10px]');
    });
});

const workshop = {
    job: 1042,
    customer: { name: 'Mara Linden', phone: '0170 555 0142' },
    tasks: [
        { title: 'Replace brake pads', part: 'Brake pads, disc', minutes: 25 },
        { title: 'True the wheel', part: null, minutes: 40 },
        { title: 'Wrap the bar tape', part: 'Bar tape', minutes: 15 },
    ],
};

const key = (el: Element, name: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    el.dispatchEvent(event);
    return event;
};
const field = (wrapper: VueWrapper) =>
    wrapper.get<HTMLInputElement>('[data-slot="json-viewer-field"] input');
const hits = (wrapper: VueWrapper) => wrapper.findAll('[data-slot="json-viewer-hit"]');
const current = (wrapper: VueWrapper) =>
    wrapper.find('[data-slot="json-viewer-hit"][data-current]');
const summary = (wrapper: VueWrapper) => wrapper.get('[data-slot="json-viewer-summary"]').text();

describe('JsonViewer toolbar', () => {
    it('draws no toolbar, error line or status with all three switches off', () => {
        const wrapper = render({ value: workshop });
        expect(wrapper.find('[data-slot="json-viewer-toolbar"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="json-viewer-status"]').exists()).toBe(false);
        expect(wrapper.find('input').exists()).toBe(false);
    });

    describe('fold all', () => {
        it('collapses every node below the root and expands them again', async () => {
            const wrapper = render({ value: workshop, foldAll: true });
            const collapse = wrapper.get('[data-slot="json-viewer-collapse-all"]');
            const expand = wrapper.get('[data-slot="json-viewer-expand-all"]');
            expect(collapse.text()).toBe('Collapse all');
            expect(expand.text()).toBe('Expand all');
            await collapse.trigger('click');
            expect(fold(wrapper, '').attributes('aria-expanded')).toBe('true');
            expect(fold(wrapper, 'customer').attributes('aria-expanded')).toBe('false');
            expect(fold(wrapper, 'tasks').attributes('aria-expanded')).toBe('false');
            expect(wrapper.find('[data-path="tasks.0"]').exists()).toBe(false);
            await expand.trigger('click');
            expect(wrapper.find('[data-path="tasks.0.title"]').exists()).toBe(true);
            expect(wrapper.find('[data-slot="json-viewer-field"]').exists()).toBe(false);
        });

        it('expands what started folded', async () => {
            const wrapper = render({ value: workshop, foldAll: true, initiallyCollapsed: 1 });
            await wrapper.get('[data-slot="json-viewer-expand-all"]').trigger('click');
            expect(wrapper.find('[data-path="tasks.2.minutes"]').exists()).toBe(true);
        });

        it('takes its words from the label contract', () => {
            const wrapper = mount(JsonViewer, {
                props: { value: workshop, label: 'Auftrag', foldAll: true },
                global: {
                    plugins: [
                        createUiLabels({
                            jsonViewerExpandAll: 'Alle aufklappen',
                            jsonViewerCollapseAll: 'Alle zuklappen',
                        }),
                    ],
                },
            });
            mounted.push(wrapper);
            expect(wrapper.get('[data-slot="json-viewer-expand-all"]').text()).toBe(
                'Alle aufklappen',
            );
            expect(wrapper.get('[data-slot="json-viewer-collapse-all"]').text()).toBe(
                'Alle zuklappen',
            );
        });
    });

    describe('search', () => {
        it('marks keys and primitive values, and counts them', async () => {
            const wrapper = render({ value: workshop, searchable: true });
            expect(wrapper.find('[data-slot="json-viewer-modes"]').exists()).toBe(false);
            expect(field(wrapper).attributes('aria-label')).toBe('Search the document');
            await field(wrapper).setValue('brake');
            expect(hits(wrapper).map((hit) => hit.text())).toEqual(['brake', 'Brake']);
            expect(summary(wrapper)).toBe('1 of 2');
            await field(wrapper).setValue('TITLE');
            expect(hits(wrapper)).toHaveLength(3);
            expect(
                hits(wrapper)[0]!.element.closest('[data-path]')!.getAttribute('data-path'),
            ).toBe('tasks.0.title');
        });

        it('draws a hit in the log viewer’s hit colours, never in a tone ink', async () => {
            const wrapper = render({ value: workshop, searchable: true });
            await field(wrapper).setValue('wheel');
            const hit = current(wrapper);
            expect(hit.element.tagName).toBe('MARK');
            expect(hit.classes()).toEqual(
                expect.arrayContaining([
                    'bg-(color:--syntax-attribute)/30',
                    'text-(--code-foreground)',
                    'shadow-[inset_0_-2px_0_var(--syntax-attribute)]',
                ]),
            );
        });

        it('walks the hits with Enter, Shift+Enter, the arrows and the buttons', async () => {
            const wrapper = render({ value: workshop, searchable: true });
            await field(wrapper).setValue('t');
            const total = hits(wrapper).length;
            expect(summary(wrapper)).toBe(`1 of ${total}`);
            expect(key(field(wrapper).element, 'Enter').defaultPrevented).toBe(true);
            await nextTick();
            expect(summary(wrapper)).toBe(`2 of ${total}`);
            key(field(wrapper).element, 'ArrowDown');
            await nextTick();
            expect(summary(wrapper)).toBe(`3 of ${total}`);
            key(field(wrapper).element, 'ArrowUp');
            key(field(wrapper).element, 'Enter', { shiftKey: true });
            await nextTick();
            expect(summary(wrapper)).toBe(`1 of ${total}`);
            key(field(wrapper).element, 'Enter', { shiftKey: true });
            await nextTick();
            expect(summary(wrapper)).toBe(`${total} of ${total}`);
            await wrapper.get('[data-slot="json-viewer-next"]').trigger('click');
            expect(summary(wrapper)).toBe(`1 of ${total}`);
            await wrapper.get('[data-slot="json-viewer-previous"]').trigger('click');
            expect(summary(wrapper)).toBe(`${total} of ${total}`);
        });

        it('unfolds the path to the current hit', async () => {
            const wrapper = render({ value: workshop, searchable: true, initiallyCollapsed: 1 });
            expect(wrapper.find('[data-path="tasks.1.title"]').exists()).toBe(false);
            await field(wrapper).setValue('wheel');
            await nextTick();
            expect(current(wrapper).exists()).toBe(true);
            expect(current(wrapper).element.closest('[data-path]')!.getAttribute('data-path')).toBe(
                'tasks.1.title',
            );
            // Only the path: a sibling stays folded.
            expect(fold(wrapper, 'customer').attributes('aria-expanded')).toBe('false');
        });

        it('scrolls the current hit into view inside its own region, not the page', async () => {
            const wrapper = render({ value: workshop, searchable: true });
            const region = wrapper.get<HTMLElement>('[data-slot="json-viewer-region"]').element;
            const pageScroll = vi.fn();
            Element.prototype.scrollIntoView = pageScroll;
            region.getBoundingClientRect = () => new DOMRect(0, 0, 300, 100);
            const original = HTMLElement.prototype.getBoundingClientRect;
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
                this: HTMLElement,
            ) {
                if (this === region) return new DOMRect(0, 0, 300, 100);
                if (this.dataset.slot === 'json-viewer-hit') return new DOMRect(10, 400, 40, 20);
                return original.call(this);
            });
            await field(wrapper).setValue('wheel');
            await flushPromises();
            expect(region.scrollTop).toBe(360);
            expect(pageScroll).not.toHaveBeenCalled();
        });

        it('says when nothing matches, without marking the field invalid', async () => {
            const wrapper = render({ value: workshop, searchable: true });
            await field(wrapper).setValue('saddle');
            expect(summary(wrapper)).toBe('No matches');
            expect(field(wrapper).attributes('aria-invalid')).toBeUndefined();
            expect(wrapper.get('[data-slot="json-viewer-next"]').attributes('disabled')).toBe('');
        });

        it('clears a non-empty field on Escape and keeps the key from a dialog around it', async () => {
            const outer = vi.fn();
            document.addEventListener('keydown', outer);
            const wrapper = render({ value: workshop, searchable: true });
            await field(wrapper).setValue('wheel');
            const first = key(field(wrapper).element, 'Escape');
            await nextTick();
            expect(first.defaultPrevented).toBe(true);
            expect(field(wrapper).element.value).toBe('');
            expect(outer).not.toHaveBeenCalled();
            const second = key(field(wrapper).element, 'Escape');
            expect(second.defaultPrevented).toBe(false);
            expect(outer).toHaveBeenCalledTimes(1);
            document.removeEventListener('keydown', outer);
        });

        it('never searches a masked value, but does search its key', async () => {
            const wrapper = render({
                value: workshop,
                searchable: true,
                maskedPaths: ['customer.phone'],
            });
            await field(wrapper).setValue('0170');
            expect(hits(wrapper)).toHaveLength(0);
            expect(summary(wrapper)).toBe('No matches');
            await field(wrapper).setValue('phone');
            expect(hits(wrapper)).toHaveLength(1);
            expect(document.body.innerHTML).not.toContain('0170');
        });

        it('reports the term and the current hit', async () => {
            const wrapper = render({ value: workshop, searchable: true });
            await field(wrapper).setValue('wheel');
            await nextTick();
            expect(wrapper.emitted('update:search')!.at(-1)).toEqual(['wheel']);
            expect(wrapper.emitted('hit-change')!.at(-1)).toEqual([
                { index: 0, total: 1, path: ['tasks', 1, 'title'], part: 'value' },
            ]);
            await field(wrapper).setValue('');
            await nextTick();
            expect(wrapper.emitted('hit-change')!.at(-1)).toEqual([null]);
        });

        it('reveals the first hit of a term given at the mount', async () => {
            const wrapper = render({
                value: workshop,
                searchable: true,
                search: 'wheel',
                initiallyCollapsed: 1,
            });
            await flushPromises();
            expect(current(wrapper).exists()).toBe(true);
            expect(summary(wrapper)).toBe('1 of 1');
        });

        it('takes the term from the parent', async () => {
            const wrapper = render({ value: workshop, searchable: true, search: 'bar' });
            expect(field(wrapper).element.value).toBe('bar');
            expect(hits(wrapper).length).toBeGreaterThan(0);
            await wrapper.setProps({ search: '' });
            expect(hits(wrapper)).toHaveLength(0);
        });
    });

    describe('filter', () => {
        const typed = async (wrapper: VueWrapper, text: string) => {
            await field(wrapper).setValue(text);
            await nextTick();
        };

        it('draws one result as that value', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            expect(field(wrapper).attributes('aria-label')).toBe('Filter expression');
            await typed(wrapper, '.customer');
            expect(wrapper.find('[data-path="name"]').exists()).toBe(true);
            expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(false);
            expect(summary(wrapper)).toBe('1 result');
        });

        it('leaves a hole in a sparse array out of a filter, as out of the drawing', async () => {
            // eslint-disable-next-line no-sparse-arrays
            const rack = { bikes: ['Roadster', , 'Tourer'] };
            const wrapper = render({ value: rack, filterable: true });
            await typed(wrapper, '.bikes[]');
            expect(summary(wrapper)).toBe('Results: 2');
            await typed(wrapper, '.bikes | length');
            expect(summary(wrapper)).toBe('1 result');
            expect(wrapper.get('[data-slot="json-viewer-region"]').text()).toContain('2');
            expect(wrapper.get('[data-slot="json-viewer-region"]').text()).not.toContain('3');
        });

        it('draws several results as a list', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.tasks[] | select(.minutes > 20) | .title');
            const lines = wrapper.findAll('[data-slot="json-viewer-line"]').map((l) => l.text());
            expect(lines.join('\n')).toContain('"Replace brake pads"');
            expect(lines.join('\n')).toContain('"True the wheel"');
            expect(lines.join('\n')).not.toContain('Wrap the bar tape');
            expect(summary(wrapper)).toBe('Results: 2');
        });

        it('says when a filter gives nothing, and draws no line', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.tasks[] | select(.minutes > 90)');
            expect(summary(wrapper)).toBe('No results');
            expect(wrapper.findAll('[data-slot="json-viewer-line"]')).toHaveLength(0);
        });

        it('keeps the last valid result under an error line while the expression is unfinished', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.customer');
            await typed(wrapper, '.customer | select(');
            const error = wrapper.get('[data-slot="json-viewer-filter-error"]');
            expect(error.text()).toBe('The expression is not finished.');
            expect(error.classes()).toContain('text-(--syntax-invalid)');
            expect(field(wrapper).attributes('aria-invalid')).toBe('true');
            expect(field(wrapper).attributes('aria-describedby')).toBe(error.attributes('id'));
            expect(wrapper.find('[data-path="name"]').exists()).toBe(true);
            await typed(wrapper, '.job, .customer');
            expect(wrapper.get('[data-slot="json-viewer-filter-error"]').text()).toBe(
                'Not supported in this filter, at position 5.',
            );
        });

        it('shows the unfiltered value for an empty expression', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.customer');
            await typed(wrapper, '  ');
            expect(wrapper.find('[data-path="customer.name"]').exists()).toBe(true);
            expect(wrapper.find('[data-slot="json-viewer-filter-error"]').exists()).toBe(false);
            expect(summary(wrapper)).toBe('');
        });

        // The one case that draws a thousand lines. jsdom finds a node's place among its siblings
        // by walking them, and the lines are inserted before the list's end anchor and removed one
        // by one, so drawing and removing a thousand of them is quadratic there: measured, 3.5 s
        // to draw the results and 2.7 s to unmount them unloaded, 11.6 s for the case with the
        // React suite running beside it, and over 30 s with both playgrounds' suites as well. The
        // document starts folded, so the lines it drew first are not removed again (1.4 s more),
        // and the case unmounts its own wrapper, so the teardown falls under the case's timeout and
        // not under the 10 s of a hook, which `--testTimeout` does not lift.
        it('says when it stopped at the result limit', { timeout: 60_000 }, async () => {
            const stock = { parts: Array.from({ length: 1005 }, (_, i) => `P-${i}`) };
            const wrapper = render({ value: stock, filterable: true, initiallyCollapsed: 1 });
            await typed(wrapper, '.parts[]');
            expect(wrapper.get('[data-slot="json-viewer-notice"]').text()).toBe(
                'The results shown are limited to 1000.',
            );
            // The count is capped as the search's is, never a plain figure beside the notice.
            expect(summary(wrapper)).toBe('Results: 1000+');
            mounted.splice(mounted.indexOf(wrapper), 1);
            wrapper.unmount();
        });

        it('counts every match of a select over more items than the result limit', async () => {
            const stock = {
                parts: Array.from({ length: 2000 }, (_, i) => ({
                    name: `P-${i}`,
                    quantity: i % 20,
                })),
            };
            const wrapper = render({ value: stock, filterable: true, initiallyCollapsed: 1 });
            await typed(wrapper, '.parts[] | select(.quantity > 18) | .name');
            expect(summary(wrapper)).toBe('Results: 100');
            expect(wrapper.find('[data-slot="json-viewer-notice"]').exists()).toBe(false);
        });

        it('scrolls the region back to the top when the result changes', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.tasks');
            const region = wrapper.get('[data-slot="json-viewer-region"]').element as HTMLElement;
            Object.defineProperty(region, 'scrollTop', {
                value: 120,
                writable: true,
                configurable: true,
            });
            await typed(wrapper, '.tasks[]');
            await flushPromises();
            expect(region.scrollTop).toBe(0);
        });

        it('reports the expression and whether it reads', async () => {
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.tasks[]');
            expect(wrapper.emitted('update:filter')!.at(-1)).toEqual(['.tasks[]']);
            expect(wrapper.emitted('filter-state')!.at(-1)).toEqual([
                { valid: true, error: null, results: 3, truncated: false },
            ]);
            await typed(wrapper, '.tasks[');
            expect(wrapper.emitted('filter-state')!.at(-1)).toEqual([
                {
                    valid: false,
                    error: { position: 7, reason: 'end' },
                    results: 3,
                    truncated: false,
                },
            ]);
        });

        it('copies a filtered value and its path in the document', async () => {
            const writeText = vi.fn(() => Promise.resolve());
            vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
            const wrapper = render({ value: workshop, filterable: true });
            await typed(wrapper, '.customer');
            const buttons = line(wrapper, 'name').findAll('[data-slot="copy-button"]');
            await buttons[0]!.trigger('click');
            await flushPromises();
            await buttons[1]!.trigger('click');
            await flushPromises();
            expect(writeText.mock.calls).toEqual([['Mara Linden'], ['customer.name']]);
        });

        describe('masking', () => {
            const masked = { value: workshop, filterable: true, maskedPaths: ['customer.phone'] };

            it('draws a masked result masked', async () => {
                const wrapper = render(masked);
                await typed(wrapper, '.customer.phone');
                expect(wrapper.find('[data-slot="json-viewer-masked"]').exists()).toBe(true);
                expect(document.body.innerHTML).not.toContain('0170');
            });

            it('draws a result that holds a masked value masked inside, and copies no value', async () => {
                const wrapper = render(masked);
                await typed(wrapper, '.customer');
                expect(
                    line(wrapper, 'phone').find('[data-slot="json-viewer-masked"]').exists(),
                ).toBe(true);
                expect(document.body.innerHTML).not.toContain('0170');
                expect(names()).not.toContain('Copy the document');
            });

            it('draws masked values masked among several results and in a descent', async () => {
                const wrapper = render(masked);
                await typed(wrapper, '.customer[]');
                expect(wrapper.findAll('[data-slot="json-viewer-masked"]')).toHaveLength(1);
                await typed(wrapper, '..');
                expect(document.body.innerHTML).not.toContain('0170');
            });

            it('never matches a masked value in select, nor reads its length', async () => {
                const wrapper = render(masked);
                await typed(wrapper, 'select(.customer.phone == "0170 555 0142") | .job');
                expect(summary(wrapper)).toBe('No results');
                await typed(wrapper, 'select(.customer.phone != "x") | .job');
                expect(summary(wrapper)).toBe('No results');
                await typed(wrapper, '.customer.phone | length');
                expect(summary(wrapper)).toBe('No results');
            });

            it('masks by the predicate on the path in the document', async () => {
                const isMasked = (path: (string | number)[]) => path.join('.') === 'tasks.1.title';
                const wrapper = render({ value: workshop, filterable: true, isMasked });
                await typed(wrapper, '.tasks[1]');
                expect(
                    line(wrapper, 'title').find('[data-slot="json-viewer-masked"]').exists(),
                ).toBe(true);
                expect(document.body.innerHTML).not.toContain('True the wheel');
            });
        });
    });

    describe('search and filter together', () => {
        it('draws one field and a switch, and searches what the filter shows', async () => {
            const wrapper = render({ value: workshop, searchable: true, filterable: true });
            const modes = wrapper.get('[data-slot="json-viewer-modes"]');
            expect(modes.attributes('role')).toBe('group');
            expect(modes.attributes('aria-label')).toBe('Search or filter');
            const [search, filter] = modes.findAll('button');
            expect(search!.attributes('aria-pressed')).toBe('true');
            expect(wrapper.findAll('[data-slot="json-viewer-field"]')).toHaveLength(1);
            await filter!.trigger('click');
            expect(filter!.attributes('aria-pressed')).toBe('true');
            expect(field(wrapper).attributes('aria-label')).toBe('Filter expression');
            await field(wrapper).setValue('.tasks[0]');
            await search!.trigger('click');
            expect(field(wrapper).element.value).toBe('');
            await field(wrapper).setValue('wheel');
            expect(summary(wrapper)).toBe('No matches');
            await field(wrapper).setValue('brake');
            expect(summary(wrapper)).toBe('1 of 2');
            expect(current(wrapper).element.closest('[data-path]')!.getAttribute('data-path')).toBe(
                'title',
            );
        });
    });

    it('keeps the toolbar’s controls on an outset ring in the code ink', () => {
        const wrapper = render({
            value: workshop,
            searchable: true,
            filterable: true,
            foldAll: true,
        });
        for (const control of wrapper.findAll('[data-slot="json-viewer-toolbar"] button')) {
            expect(control.classes()).toContain('focus-visible:ring-(color:--code-foreground)');
            expect(control.classes()).toContain('focus-visible:ring-offset-(--code-surface)');
        }
        expect(field(wrapper).classes()).toContain('focus-visible:ring-offset-(--code-surface)');
    });
});
