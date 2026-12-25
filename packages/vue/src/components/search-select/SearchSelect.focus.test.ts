import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { Dialog } from '../dialog';
import SearchSelect from './SearchSelect.vue';

/*
 * Issue 176. A press on the open panel's chrome must not move the focus out of the control, and
 * focus that leaves the control by any means closes the list. jsdom moves no focus as a
 * mousedown's default action, so the first half is held by the default being prevented.
 *
 * The cases marked "Red first" failed before the fix; the others are regression guards that held
 * then too, and pin the behaviour the fix must not break.
 */

const options = [
    { value: 1, label: 'Ines Kowalski', group: 'Mechanics' },
    { value: 2, label: 'Tomas Rivera', group: 'Front desk' },
];

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

const get = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

/** A select beside a plain button, so the focus has somewhere outside to go. */
function mountBeside(props: Record<string, unknown> = {}) {
    const value = ref<string | number | null>(null);
    const asked: boolean[] = [];
    const Host = defineComponent({
        setup() {
            return () =>
                h('div', [
                    h(SearchSelect, {
                        modelValue: value.value,
                        options,
                        'onUpdate:modelValue': (next: string | number | null) =>
                            (value.value = next),
                        'onUpdate:open': (next: boolean) => asked.push(next),
                        ...props,
                    }),
                    h('button', { type: 'button', 'data-testid': 'outside' }, 'Next field'),
                ]);
        },
    });
    mounted.push(mount(Host, { attachTo: document.body }));
    return { value, asked };
}

async function openList(): Promise<void> {
    get('search-select-trigger')!.click();
    await flushPromises();
}

function pressOn(target: Element): MouseEvent {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

describe('SearchSelect keeps the focus in the control', () => {
    // Red first.
    it('holds a press on the panel chrome and the search row, and lets the search field have it', async () => {
        mountBeside();
        await openList();
        const panel = get('search-select-panel')!;
        const search = get('search-select-search')!;

        expect(pressOn(panel).defaultPrevented).toBe(true);
        expect(pressOn(search.parentElement!).defaultPrevented).toBe(true);
        expect(pressOn(search).defaultPrevented).toBe(false);
    });

    it('holds a press on a group heading, an option, the create row and an action row', async () => {
        mountBeside({
            creatable: true,
            actions: [{ id: 'manage', label: 'Manage mechanics', onSelect: () => undefined }],
        });
        await openList();
        const search = get('search-select-search') as HTMLInputElement;
        search.value = 'Ines';
        search.dispatchEvent(new Event('input'));
        await flushPromises();

        const heading = document.querySelector('[data-slot="search-select-group-heading"]')!;
        expect(pressOn(heading).defaultPrevented).toBe(true);
        expect(pressOn(get('search-select-option-1')!).defaultPrevented).toBe(true);
        expect(pressOn(get('search-select-create')!).defaultPrevented).toBe(true);
        const action = document.querySelector('[data-action-id="manage"]')!;
        expect(pressOn(action).defaultPrevented).toBe(true);
    });

    // Red first.
    it('holds a press on the trigger and the clear button only while the list is open', async () => {
        mountBeside({ modelValue: 1, clearable: true });
        const trigger = get('search-select-trigger')!;
        const clear = document.querySelector('[data-slot="search-select-clear"]')!;
        expect(pressOn(trigger).defaultPrevented).toBe(false);

        await openList();

        // Where a pressed button takes no focus, a free press would blur the search field to the
        // page, close the list on the focus-out, and the click would open it again.
        expect(pressOn(trigger).defaultPrevented).toBe(true);
        expect(pressOn(clear).defaultPrevented).toBe(true);
    });

    it('closes on a press on the trigger, with the focus on the trigger', async () => {
        mountBeside();
        await openList();
        const trigger = get('search-select-trigger')!;

        pressOn(trigger);
        trigger.click();
        await flushPromises();

        expect(get('search-select-panel')).toBeNull();
        expect(document.activeElement).toBe(trigger);
    });

    it('still chooses an option on a press', async () => {
        const { value } = mountBeside();
        await openList();

        get('search-select-option-2')!.click();
        await flushPromises();

        expect(value.value).toBe(2);
        expect(get('search-select-panel')).toBeNull();
        expect(document.activeElement).toBe(get('search-select-trigger'));
    });
});

describe('SearchSelect puts the focus back without a ring after a pointer press', () => {
    function click(target: Element, detail: number): void {
        target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }));
    }

    // Red first.
    it('asks for no focus ring when a pointer press on the trigger or an option closes', async () => {
        mountBeside();
        const trigger = get('search-select-trigger')!;
        const focus = vi.spyOn(trigger, 'focus');

        await openList();
        click(trigger, 1);
        await flushPromises();
        expect(get('search-select-panel')).toBeNull();
        expect(focus).toHaveBeenLastCalledWith({ focusVisible: false });

        await openList();
        click(get('search-select-option-2')!, 1);
        await flushPromises();
        expect(focus).toHaveBeenLastCalledWith({ focusVisible: false });
    });

    it('keeps the ring for a close the keyboard made', async () => {
        mountBeside();
        const trigger = get('search-select-trigger')!;
        const focus = vi.spyOn(trigger, 'focus');

        await openList();
        get('search-select-search')!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(get('search-select-panel')).toBeNull();
        expect(focus.mock.lastCall?.[0]).toBeUndefined();

        // A keyboard activation of the trigger is a click with no press count.
        await openList();
        click(trigger, 0);
        await flushPromises();
        expect(get('search-select-panel')).toBeNull();
        expect(focus.mock.lastCall?.[0]).toBeUndefined();
    });
});

describe('SearchSelect closes when the focus leaves', () => {
    it('stays open while a script moves the focus to the trigger', async () => {
        mountBeside();
        await openList();

        get('search-select-trigger')!.focus();
        await flushPromises();

        expect(get('search-select-panel')).not.toBeNull();
    });

    // Red first.
    it('closes on a programmatic focus outside and leaves the focus there', async () => {
        const { asked } = mountBeside();
        await openList();
        expect(document.activeElement).toBe(get('search-select-search'));

        get('outside')!.focus();
        await flushPromises();

        expect(get('search-select-panel')).toBeNull();
        expect(asked).toEqual([true, false]);
        expect(document.activeElement).toBe(get('outside'));
    });

    it('stays open while the focus moves to the clear button', async () => {
        mountBeside({ modelValue: 1, clearable: true });
        await openList();

        document.querySelector<HTMLElement>('[data-slot="search-select-clear"]')!.focus();
        await flushPromises();

        expect(get('search-select-panel')).not.toBeNull();
    });

    // Red first.
    it('closes when the search field is blurred to nothing', async () => {
        const { asked } = mountBeside();
        await openList();

        get('search-select-search')!.blur();
        await flushPromises();

        expect(get('search-select-panel')).toBeNull();
        expect(asked).toEqual([true, false]);
    });

    it('stays open when a focus-out with no next target leaves the focus inside (the window blurs)', async () => {
        mountBeside();
        await openList();
        const search = get('search-select-search')!;

        search.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
        await flushPromises();

        expect(get('search-select-panel')).not.toBeNull();
        expect(document.activeElement).toBe(search);
    });
});

describe('SearchSelect inside a Dialog, when the focus moves', () => {
    // Red first.
    it('closes the list and keeps the dialog when another field in it takes the focus', async () => {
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
                        () => [
                            h(SearchSelect, {
                                modelValue: value.value,
                                options,
                                'onUpdate:modelValue': (next: string | number | null) =>
                                    (value.value = next),
                            }),
                            h('input', { 'data-testid': 'notes', 'aria-label': 'Notes' }),
                        ],
                    );
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await openList();

        get('notes')!.focus();
        await flushPromises();

        expect(get('search-select-panel')).toBeNull();
        expect(open.value).toBe(true);
        expect(document.activeElement).toBe(get('notes'));
    });
});
