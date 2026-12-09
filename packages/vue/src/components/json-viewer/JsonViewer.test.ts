import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    it('draws the document on the code surface', () => {
        const wrapper = render();
        expect(wrapper.classes()).toContain('bg-(--code-surface)');
        const job = line(wrapper, 'job');
        expect(job.get('.text-\\(--syntax-keyword\\)').text()).toBe('"job"');
        expect(job.get('.text-\\(--syntax-number\\)').text()).toBe('1042');
        expect(line(wrapper, 'status').get('.text-\\(--syntax-string\\)').text()).toBe('"ready"');
        expect(line(wrapper, 'paid').get('.text-\\(--syntax-number\\)').text()).toBe('false');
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
            '3 items',
        );
        expect(line(wrapper, 'customer').get('[data-slot="json-viewer-count"]').text()).toBe(
            '2 keys',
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
