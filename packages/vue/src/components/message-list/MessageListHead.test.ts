import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import type { MessageListItem, SelectionKey } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import MessageListHead from './MessageListHead.vue';

const MESSAGES: MessageListItem[] = [
    {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Chain still skipping',
        date: '2026-12-18T08:00:00Z',
    },
    {
        key: 'm2',
        sender: 'Hannah Voss',
        subject: 'Cargo bike collection',
        date: '2026-12-18T08:00:00Z',
    },
    {
        key: 'm3',
        sender: 'Lena Hartwig',
        subject: 'Tandem wheel build',
        date: '2026-12-18T08:00:00Z',
    },
];

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);
const headBox = () => $('[data-slot="checkbox"]')!;

function head(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const selected = ref<SelectionKey[]>((props.selected as SelectionKey[]) ?? []);
    const Root = defineComponent({
        setup: () => () =>
            h(
                MessageListHead,
                {
                    messages: MESSAGES,
                    ...props,
                    selected: selected.value,
                    'onUpdate:selected': (keys: SelectionKey[]) => (selected.value = keys),
                },
                slots,
            ),
    });
    wrapper = mount(Root, { attachTo: document.body });
    return selected;
}

async function click(element: Element): Promise<void> {
    await wait();
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await flushPromises();
}

describe('MessageListHead', () => {
    it("draws the caller's head and the box, with the list's state", () => {
        head({}, { head: () => h('span', { 'data-testid': 'sort' }, 'Newest first') });
        const root = $('[data-slot="message-list-head"]')!;
        expect(root.getAttribute('data-state')).toBe('head');
        expect($('[data-testid="sort"]')).not.toBeNull();
        expect(headBox().getAttribute('aria-checked')).toBe('false');
    });

    it('checks every loaded row from the box and keeps it focused through the swap', async () => {
        const selected = head({}, { head: () => h('span', 'Newest first') });
        headBox().focus();
        const before = headBox();
        await click(headBox());
        expect(selected.value).toEqual(['m1', 'm2', 'm3']);
        expect(headBox()).toBe(before);
        expect(document.activeElement).toBe(before);
        expect($('[data-slot="message-list-head"]')!.getAttribute('data-state')).toBe('selection');
    });

    it('disables the box while loading or with no rows', () => {
        head({ loading: true });
        expect(headBox().hasAttribute('disabled')).toBe(true);
        wrapper!.unmount();
        head({ messages: [] });
        expect(headBox().hasAttribute('disabled')).toBe(true);
    });

    it('counts the selection with its number bold, in the provided words', () => {
        const Root = defineComponent({
            setup() {
                provideUiLabels({ messageListSelected: '{count} ausgewählt' });
                return () =>
                    h(MessageListHead, {
                        messages: MESSAGES,
                        selected: ['m1', 'm2'],
                        locale: 'de',
                    });
            },
        });
        wrapper = mount(Root, { attachTo: document.body });
        const bar = $('[data-slot="message-list-selection"]')!;
        expect(bar.textContent).toContain('2 ausgewählt');
        expect(bar.querySelector('.font-semibold')!.textContent).toBe('2');
    });

    it('clears from the bar and puts focus on its own box outside a list', async () => {
        const selected = head({ selected: ['m2'] });
        const clear = $<HTMLButtonElement>('[aria-label="Clear the selection"]')!;
        clear.focus();
        await click(clear);
        expect(selected.value).toEqual([]);
        expect(document.activeElement).toBe(headBox());
    });

    it('lands class and attributes on the root', () => {
        head({ class: 'bg-card', 'data-testid': 'list-head' });
        const root = $('[data-slot="message-list-head"]')!;
        expect(root.className).toContain('bg-card');
        expect(root.getAttribute('data-testid')).toBe('list-head');
    });
});
