import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { Dialog } from '../dialog';
import SearchSelect from './SearchSelect.vue';

/*
 * The React twin of this suite pins a fix: the React dialog heard Escape before the field did.
 * The Vue dialog's engine dismisses from a listener the field's own stopped key never reaches, so
 * these cases hold that one Escape in an open list closes the list and nothing else here too.
 */

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
];

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
});

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

function escapeOn(target: Element): void {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
}

const get = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

describe('SearchSelect inside a Dialog', () => {
    it('closes the list and keeps the dialog on one Escape, and closes it on the next', async () => {
        const open = ref(true);
        const Host = defineComponent({
            setup() {
                const value = ref<string | number | null>(null);
                return () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Job',
                            'onUpdate:open': (next: boolean) => (open.value = next),
                        },
                        () =>
                            h(SearchSelect, {
                                modelValue: value.value,
                                options,
                                'onUpdate:modelValue': (next: string | number | null) =>
                                    (value.value = next),
                            }),
                    );
            },
        });
        wrapper = mount(Host, { attachTo: document.body });
        await settle();
        get('search-select-trigger')!.click();
        await settle();
        const search = get('search-select-search');
        expect(search).not.toBeNull();

        escapeOn(search!);
        await settle();

        expect(get('search-select-search')).toBeNull();
        expect(open.value).toBe(true);

        escapeOn(get('search-select-trigger')!);
        await settle();
        expect(open.value).toBe(false);
    });
});
