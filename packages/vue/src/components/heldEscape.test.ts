import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type Component } from 'vue';
import { Dialog } from './dialog';
import MultiSelect from './multi-select/MultiSelect.vue';
import { PopoverPanel } from './popover-panel';
import SearchSelect from './search-select/SearchSelect.vue';
import TagInput from './tag-input/TagInput.vue';
import RecipientField from './recipient-field/RecipientField.vue';

/*
 * A held Escape closes ONE layer. The press that closes a field's list is followed, while the key
 * stays down, by repeats sent to whatever has focus then (the trigger, or the field's input); every
 * one of them is swallowed until the key comes up, and only the next fresh press is the layer's.
 * Each family is driven through the real sequence inside a real `Dialog` and a real
 * `PopoverPanel`: press (the list closes, the layer stays), three repeats (the layer stays), the
 * key up, a press (the layer closes). An Escape an input method composes with closes nothing.
 */

const people = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
];
const mechanics = [
    { value: 'mara', label: 'Mara Linden' },
    { value: 'pavel', label: 'Pavel Idris' },
];
const tags = [
    { value: 'wheel', label: 'wheel truing' },
    { value: 'whistle', label: 'whistle bell' },
];

interface Family {
    name: string;
    field: () => Component;
    props: (value: { current: unknown }) => Record<string, unknown>;
    initial: unknown;
    open: () => Promise<void>;
    isOpen: () => boolean;
}

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

const q = <T extends Element = HTMLElement>(selector: string): T | null =>
    document.querySelector<T>(selector);

const families: Family[] = [
    {
        name: 'SearchSelect',
        field: () => SearchSelect,
        initial: null,
        props: () => ({ options: people }),
        open: async () => {
            q('[data-testid="search-select-trigger"]')!.click();
            await settle();
        },
        isOpen: () => q('[data-testid="search-select-search"]') !== null,
    },
    {
        name: 'MultiSelect',
        field: () => MultiSelect,
        initial: [],
        props: () => ({ options: mechanics }),
        open: async () => {
            const input = q<HTMLInputElement>('[data-slot="multi-select-input"]')!;
            input.focus();
            input.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
            await settle();
        },
        isOpen: () =>
            q('[data-slot="multi-select-input"]')!.getAttribute('aria-expanded') === 'true',
    },
    {
        name: 'TagInput',
        field: () => TagInput,
        initial: [],
        props: () => ({ suggestions: tags }),
        open: async () => {
            const input = q<HTMLInputElement>('[data-slot="tag-input-input"]')!;
            input.focus();
            input.value = 'wh';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await settle();
        },
        isOpen: () => q('[data-slot="tag-input-input"]')!.getAttribute('aria-expanded') === 'true',
    },
    {
        name: 'RecipientField',
        field: () => RecipientField,
        initial: [],
        props: () => ({
            suggestions: [{ name: 'Mara Linden', address: 'mara.linden@example.test' }],
        }),
        open: async () => {
            const input = q<HTMLInputElement>('[data-slot="recipient-field-input"]')!;
            input.focus();
            input.value = 'ma';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await settle();
        },
        isOpen: () =>
            q('[data-slot="recipient-field-input"]')!.getAttribute('aria-expanded') === 'true',
    },
];

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function fieldOf(family: Family) {
    const value = ref<unknown>(family.initial);
    return () =>
        h(family.field(), {
            modelValue: value.value,
            ...family.props({ current: value.value }),
            'onUpdate:modelValue': (next: unknown) => (value.value = next),
        });
}

function inDialog(family: Family) {
    const open = ref(true);
    const field = fieldOf(family);
    const Host = defineComponent({
        setup: () => () =>
            h(
                Dialog,
                {
                    open: open.value,
                    title: 'Job',
                    'onUpdate:open': (next: boolean) => (open.value = next),
                },
                () => field(),
            ),
    });
    wrapper = mount(Host, { attachTo: document.body });
    return open;
}

function inPanel(family: Family) {
    const open = ref(true);
    const field = fieldOf(family);
    const Host = defineComponent({
        setup: () => () =>
            h(
                PopoverPanel,
                { open: open.value, 'onUpdate:open': (next: boolean) => (open.value = next) },
                {
                    trigger: () => h('button', { type: 'button' }, 'Filters'),
                    panel: () => field(),
                },
            ),
    });
    wrapper = mount(Host, { attachTo: document.body });
    return open;
}

/** A key event on whatever holds focus now, which is where a held key's repeats go. */
function key(type: 'keydown' | 'keyup', init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent(type, {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
}

const shells = [
    { shell: 'a Dialog', host: inDialog },
    { shell: 'a PopoverPanel', host: inPanel },
];

describe.each(families)('$name, Escape held', (family) => {
    describe.each(shells)('inside $shell', ({ host }) => {
        it('closes the list, swallows the repeats until the key is up, then closes the layer', async () => {
            const open = host(family);
            await settle();
            await family.open();
            expect(family.isOpen()).toBe(true);

            key('keydown');
            await settle();
            expect(family.isOpen()).toBe(false);
            expect(open.value).toBe(true);

            for (let i = 0; i < 3; i += 1) {
                const repeat = key('keydown', { repeat: true });
                expect(repeat.defaultPrevented).toBe(true);
                await settle();
                expect(open.value).toBe(true);
            }

            key('keyup');
            await settle();
            expect(open.value).toBe(true);

            key('keydown');
            await settle();
            expect(open.value).toBe(false);
        });

        it('closes nothing on an Escape an input method composes with', async () => {
            const open = host(family);
            await settle();
            await family.open();

            key('keydown', { isComposing: true });
            await settle();

            expect(family.isOpen()).toBe(true);
            expect(open.value).toBe(true);
        });
    });
});
