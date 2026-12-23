import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import { providePortalTarget } from '../../portalTarget';
import RecipientField from './RecipientField.vue';

/*
 * Issue 176, as `SearchSelect` has it. While the list is open a press in the control but the
 * input must not move the focus out of it, and focus that leaves the control by any means closes
 * the list. jsdom moves no focus as a mousedown's default action, so the first half is held by
 * the default being prevented.
 *
 * The cases marked "Red first" failed before the fix; the others are regression guards that held
 * then too, and pin the behaviour the fix must not break.
 */

const MARA: Recipient = { name: 'Mara Linden', address: 'mara.linden@example.test' };
const HANNAH: Recipient = { name: 'Hannah Voss', address: 'hannah.voss@example.test' };
const TOMAS: Recipient = { name: 'Tomás Oyelaran', address: 't.oyelaran@example.test' };
const TEAM: Recipient = {
    name: 'Workshop team',
    address: 'team@example.test',
    group: { count: 2 },
};
const suggestions: RecipientSuggestion[] = [HANNAH, TOMAS];

class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
}

const mounted: ReturnType<typeof mount>[] = [];
beforeEach(() => {
    // jsdom has neither observer, and the tooltip's positioning layer asks for both.
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

const slot = (name: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

/** The field beside a plain button, so the focus has somewhere outside to go. */
function render(props: Record<string, unknown> = {}, inPlace = false) {
    const changes: Recipient[][] = [];
    const model = ref<Recipient[]>((props.modelValue as Recipient[]) ?? [MARA]);
    const Host = defineComponent({
        setup() {
            if (inPlace) providePortalTarget(null);
            return () =>
                h('div', [
                    h(RecipientField, {
                        suggestions,
                        ...props,
                        modelValue: model.value,
                        'onUpdate:modelValue': (next: Recipient[]) => {
                            changes.push(next);
                            model.value = next;
                        },
                    }),
                    h('button', { type: 'button', 'data-testid': 'outside' }, 'Next field'),
                ]);
        },
    });
    mounted.push(mount(Host, { attachTo: document.body }));
    return { changes };
}

const input = () => slot('recipient-field-input') as HTMLInputElement;
const outside = () => document.querySelector<HTMLElement>('[data-testid="outside"]')!;
const panel = () => slot('recipient-field-panel');

async function openList(text = 'ha'): Promise<void> {
    input().focus();
    input().value = text;
    input().dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

const removeButton = () => slot('recipient-field-remove') as HTMLButtonElement;
const row = () => slot('recipient-field-suggestion')!;

function pressOn(target: Element): MouseEvent {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

describe('RecipientField keeps the focus in the control', () => {
    // Red first.
    it('holds a press on the panel and the box while the list is open, never on the input', async () => {
        render();
        expect(pressOn(slot('recipient-field-box')!).defaultPrevented).toBe(false);
        await openList();

        expect(pressOn(panel()!).defaultPrevented).toBe(true);
        expect(pressOn(slot('recipient-field-box')!).defaultPrevented).toBe(true);
        expect(pressOn(removeButton()).defaultPrevented).toBe(true);
        expect(pressOn(input()).defaultPrevented).toBe(false);
    });

    it('removes a chip on a pointer click of its remove button, and keeps the list open', async () => {
        const { changes } = render();
        await openList();

        pressOn(removeButton());
        removeButton().click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await flushPromises();

        expect(changes.at(-1)).toEqual([]);
        expect(panel()).not.toBeNull();
    });

    it('still takes a suggestion on a press', async () => {
        const { changes } = render();
        await openList();

        pressOn(row());
        row().click();
        await flushPromises();

        expect(changes.at(-1)).toEqual([MARA, HANNAH]);
    });
});

describe('RecipientField closes when the focus leaves', () => {
    // Red first.
    it('closes on a programmatic focus outside and leaves the focus there', async () => {
        render();
        await openList();
        expect(document.activeElement).toBe(input());

        outside().focus();
        await flushPromises();

        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(outside());
    });

    // Red first.
    it('closes when the input is blurred to nothing', async () => {
        render();
        await openList();

        input().blur();
        await flushPromises();

        expect(panel()).toBeNull();
    });

    it("stays open while the focus moves to a chip's remove button", async () => {
        render();
        await openList();

        removeButton().focus();
        await flushPromises();

        expect(panel()).not.toBeNull();
    });

    it('stays open when a focus-out with no next target leaves the focus inside (the window blurs)', async () => {
        render();
        await openList();

        input().dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
        await flushPromises();

        expect(panel()).not.toBeNull();
        expect(document.activeElement).toBe(input());
    });

    it('commits the typed text with commitOnBlur, then closes, when the focus leaves', async () => {
        const { changes } = render({ commitOnBlur: true });
        await openList('spokes@example.test');
        expect(panel()).not.toBeNull();

        outside().focus();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
        await flushPromises();

        expect(changes.at(-1)).toEqual([MARA, { address: 'spokes@example.test' }]);
        expect(panel()).toBeNull();
    });
});

describe('RecipientField with a group chip, while the list is open', () => {
    const expand = () => slot('recipient-field-expand')!;
    const members = () => slot('recipient-field-members');

    it('closes the list as the members panel opens, and commits the typed text', async () => {
        const { changes } = render({
            modelValue: [MARA, TEAM],
            commitOnBlur: true,
            expandGroup: () => [HANNAH, TOMAS],
        });
        await openList('spokes@example.test');
        expect(panel()).not.toBeNull();

        pressOn(expand());
        expand().click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await flushPromises();

        expect(members()).not.toBeNull();
        expect(panel()).toBeNull();
        expect(changes.at(-1)).toEqual([MARA, TEAM, { address: 'spokes@example.test' }]);
    });

    it('keeps the list open beside the members panel under a portal target of null', async () => {
        render({ modelValue: [MARA, TEAM], expandGroup: () => [HANNAH, TOMAS] }, true);
        await openList();

        pressOn(expand());
        expand().click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await flushPromises();

        expect(members()).not.toBeNull();
        expect(panel()).not.toBeNull();
    });
});
