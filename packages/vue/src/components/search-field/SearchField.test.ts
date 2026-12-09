import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import FormField from '../form-field/FormField.vue';
import SearchField from './SearchField.vue';

enableAutoUnmount(afterEach);

/** Types into the field the way a browser does: the text, then an `input` event. */
async function type(input: HTMLInputElement, text: string): Promise<void> {
    input.value = text;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    await nextTick();
}

function key(input: HTMLInputElement, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    input.dispatchEvent(event);
    return event;
}

/** A field under a parent that owns the text, with every search it emits recorded. */
function harness(props: Record<string, unknown> = {}, start = '') {
    const searches: string[] = [];
    const text = ref(start);
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(SearchField, {
                    modelValue: text.value,
                    'onUpdate:modelValue': (next: string) => (text.value = next),
                    onSearch: (query: string) => searches.push(query),
                    label: 'Search parts',
                    ...props,
                }),
        }),
        { attachTo: document.body },
    );
    const input = wrapper.get('input').element as HTMLInputElement;
    return { wrapper, input, searches, text };
}

describe('SearchField', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('draws a search input in the field box, named by its label', () => {
        const { wrapper, input } = harness({ placeholder: 'Search parts' });
        const box = wrapper.get('[data-slot="search-field"]');
        expect(box.element).toBe(wrapper.element);
        expect(input.type).toBe('search');
        expect(input.getAttribute('data-slot')).toBe('search-field-input');
        expect(input.getAttribute('aria-label')).toBe('Search parts');
        expect(input.placeholder).toBe('Search parts');
        expect(box.classes()).toEqual(
            expect.arrayContaining([
                'border-muted-foreground',
                'dark:bg-input/30',
                'focus-within:ring-2',
                'focus-within:ring-ring',
                'focus-within:ring-offset-2',
                'focus-within:ring-offset-background',
                'aria-invalid:border-destructive',
                'h-8',
                'ps-[9px]',
                'pe-1',
                'text-[13px]',
            ]),
        );
        // The magnifier is drawn by default and hidden.
        const icon = wrapper.get('[data-slot="search-field-icon"]');
        expect(icon.attributes('aria-hidden')).toBe('true');
        expect(icon.find('svg').exists()).toBe(true);
    });

    it('emits after the debounce', async () => {
        const { input, searches, text } = harness();
        await type(input, 'chain');
        expect(text.value).toBe('chain');
        vi.advanceTimersByTime(249);
        expect(searches).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(searches).toEqual(['chain']);
    });

    it('waits for the last key, and takes its own debounce', async () => {
        const { input, searches } = harness({ debounce: 400 });
        await type(input, 'ch');
        vi.advanceTimersByTime(300);
        await type(input, 'chain');
        vi.advanceTimersByTime(399);
        expect(searches).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(searches).toEqual(['chain']);
    });

    it('emits at once on Enter', async () => {
        const { input, searches } = harness();
        await type(input, 'chain 11');
        key(input, { key: 'Enter' });
        expect(searches).toEqual(['chain 11']);
        // The pending search is cancelled, not sent a second time.
        vi.advanceTimersByTime(500);
        expect(searches).toEqual(['chain 11']);
    });

    it('clears on the first Escape and leaves the second', async () => {
        const { input, searches, text } = harness();
        const parent = vi.fn();
        document.body.addEventListener('keydown', parent);
        try {
            await type(input, 'chain');
            const first = key(input, { key: 'Escape' });
            await nextTick();
            expect(first.defaultPrevented).toBe(true);
            expect(parent).not.toHaveBeenCalled();
            expect(text.value).toBe('');
            expect(searches).toEqual(['']);
            vi.advanceTimersByTime(500);
            expect(searches).toEqual(['']);

            const second = key(input, { key: 'Escape' });
            expect(second.defaultPrevented).toBe(false);
            expect(parent).toHaveBeenCalledTimes(1);
            expect(searches).toEqual(['']);
        } finally {
            document.body.removeEventListener('keydown', parent);
        }
    });

    it('does nothing while an input method composes', async () => {
        const { input, searches, text } = harness({}, 'chain');
        await nextTick();
        key(input, { key: 'Enter', isComposing: true });
        key(input, { key: 'Escape', keyCode: 229 });
        expect(searches).toEqual([]);
        expect(text.value).toBe('chain');
    });

    it('ignores a held key', async () => {
        const { input, searches, text } = harness({}, 'chain');
        await nextTick();
        key(input, { key: 'Escape', repeat: true });
        key(input, { key: 'Enter', repeat: true });
        expect(searches).toEqual([]);
        expect(text.value).toBe('chain');
    });

    it('draws the clear button only with a value', async () => {
        const { wrapper, input } = harness();
        expect(wrapper.find('[data-slot="search-field-clear"]').exists()).toBe(false);
        await type(input, 'b');
        expect(wrapper.find('[data-slot="search-field-clear"]').exists()).toBe(true);
    });

    it('names the clear button, and clears, searches and focuses on a press', async () => {
        const { wrapper, input, searches, text } = harness({}, 'chain');
        await nextTick();
        const clear = wrapper.get('[data-slot="search-field-clear"]');
        expect(clear.attributes('aria-label')).toBe('Clear search');
        expect(clear.attributes('type')).toBe('button');
        await clear.trigger('click');
        expect(text.value).toBe('');
        expect(searches).toEqual(['']);
        expect(document.activeElement).toBe(input);
        expect(wrapper.find('[data-slot="search-field-clear"]').exists()).toBe(false);
    });

    it('keeps its own text without a v-model', async () => {
        const searches: string[] = [];
        const wrapper = mount(SearchField, {
            props: { label: 'Search parts', onSearch: (q: string) => searches.push(q) },
            attachTo: document.body,
        });
        const input = wrapper.get('input').element as HTMLInputElement;
        await type(input, 'tube');
        expect(wrapper.emitted('update:modelValue')).toEqual([['tube']]);
        expect(wrapper.find('[data-slot="search-field-clear"]').exists()).toBe(true);
        key(input, { key: 'Escape' });
        await nextTick();
        expect(input.value).toBe('');
        expect(searches).toEqual(['']);
    });

    it("takes FormField's attrs", () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FormField,
                        { label: 'Find a customer', error: 'Type a name.' },
                        {
                            default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                                h(SearchField, attrs),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        const input = wrapper.get('input');
        const box = wrapper.get('[data-slot="search-field"]');
        expect(input.attributes('id')).toBeTruthy();
        expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
        expect(input.attributes('aria-describedby')).toContain('-error');
        expect(input.attributes('aria-invalid')).toBe('true');
        // The edge is drawn on the box, so the box carries the state as well.
        expect(box.attributes('aria-invalid')).toBe('true');
        expect(box.attributes('id')).toBeUndefined();
    });

    it('keeps the invalid edge under focus', () => {
        const invalid = mount(SearchField, { attrs: { 'aria-invalid': 'true' } });
        const box = invalid.get('[data-slot="search-field"]');
        expect(box.classes()).toContain('aria-invalid:border-destructive');
        expect(box.classes()).not.toContain('focus-within:border-ring');
        const valid = mount(SearchField);
        expect(valid.get('[data-slot="search-field"]').classes()).toContain(
            'focus-within:border-ring',
        );
    });

    it('fades and stops while disabled', async () => {
        const { wrapper, input } = harness({ disabled: true }, 'chain');
        await nextTick();
        const box = wrapper.get('[data-slot="search-field"]');
        expect(box.classes()).toContain('opacity-50');
        expect(box.attributes('data-disabled')).toBe('');
        expect(input.disabled).toBe(true);
        expect(wrapper.find('[data-slot="search-field-clear"]').exists()).toBe(false);
    });

    it('puts class and style on the box and every other attribute on the input', () => {
        const wrapper = mount(SearchField, {
            attrs: { class: 'w-64', style: 'margin: 1px', name: 'q', 'data-testid': 'parts' },
        });
        const box = wrapper.get('[data-slot="search-field"]');
        expect(box.classes()).toContain('w-64');
        expect(box.attributes('style')).toContain('margin');
        const input = wrapper.get('input');
        expect(input.attributes('name')).toBe('q');
        expect(input.attributes('data-testid')).toBe('parts');
        expect(input.classes()).not.toContain('w-64');
    });

    it('draws a glyph of the caller in place of the magnifier', () => {
        const wrapper = mount(SearchField, {
            slots: { icon: () => h('svg', { 'data-testid': 'own' }) },
        });
        const icon = wrapper.get('[data-slot="search-field-icon"]');
        expect(icon.find('[data-testid="own"]').exists()).toBe(true);
        expect(icon.findAll('svg')).toHaveLength(1);
    });
});
