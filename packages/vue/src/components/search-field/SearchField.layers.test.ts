import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type Ref } from 'vue';
import { Dialog } from '../dialog';
import { PopoverPanel } from '../popover-panel';
import SearchField from './SearchField.vue';

/*
 * One Escape does one thing. In a field with text it clears the field and the layer around it
 * stays open; in an empty field it is the layer's, which closes. A held Escape is one press.
 */

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

function escapeOn(target: Element, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    return event;
}

function keyUp(target: Element): void {
    target.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
}

const field = (): HTMLInputElement | null =>
    document.querySelector<HTMLInputElement>('[data-slot="search-field-input"]');

type Layer = 'dialog' | 'popover';

function mountIn(layer: Layer, start: string): { open: Ref<boolean>; text: Ref<string> } {
    const open = ref(true);
    const text = ref(start);
    const fieldNode = () =>
        h(SearchField, {
            modelValue: text.value,
            'onUpdate:modelValue': (next: string) => (text.value = next),
            label: 'Search parts',
        });
    const Host = defineComponent({
        setup() {
            return () =>
                layer === 'dialog'
                    ? h(
                          Dialog,
                          {
                              open: open.value,
                              title: 'Parts',
                              'onUpdate:open': (next: boolean) => (open.value = next),
                          },
                          () => fieldNode(),
                      )
                    : h(
                          PopoverPanel,
                          {
                              open: open.value,
                              'onUpdate:open': (next: boolean) => (open.value = next),
                          },
                          {
                              trigger: () => h('button', { type: 'button' }, 'Parts'),
                              panel: () => fieldNode(),
                          },
                      );
        },
    });
    wrapper = mount(Host, { attachTo: document.body });
    return { open, text };
}

describe.each<Layer>(['dialog', 'popover'])('SearchField inside a %s', (layer) => {
    it('clears on the first Escape with the layer open, and closes it on the second', async () => {
        const { open, text } = mountIn(layer, 'chain');
        await settle();
        field()!.focus();

        escapeOn(field()!);
        await settle();
        expect(text.value).toBe('');
        expect(open.value).toBe(true);
        expect(field()).not.toBeNull();

        escapeOn(field()!);
        await settle();
        expect(open.value).toBe(false);
    });

    it('never swallows an Escape in an empty field', async () => {
        const { open } = mountIn(layer, '');
        await settle();
        field()!.focus();
        escapeOn(field()!);
        await settle();
        expect(open.value).toBe(false);
    });

    it('acts once on a held Escape', async () => {
        const { open, text } = mountIn(layer, 'chain');
        await settle();
        field()!.focus();
        escapeOn(field()!);
        await settle();
        escapeOn(field()!, { repeat: true });
        escapeOn(field()!, { repeat: true });
        await settle();
        expect(text.value).toBe('');
        expect(open.value).toBe(true);

        keyUp(field()!);
        escapeOn(field()!);
        await settle();
        expect(open.value).toBe(false);
    });

    it('clears from the clear button with the layer open', async () => {
        const { open, text } = mountIn(layer, 'chain');
        await settle();
        const clear = document.querySelector<HTMLElement>('[data-slot="search-field-clear"]')!;
        clear.focus();
        escapeOn(clear);
        await settle();
        expect(text.value).toBe('');
        expect(open.value).toBe(true);
        expect(document.activeElement).toBe(field());
    });
});
