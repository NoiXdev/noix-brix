import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import TagInput from './TagInput.vue';

/*
 * Issue 176, as `SearchSelect` has it. While the list is open a press in the control but the
 * input must not move the focus out of it, and focus that leaves the control by any means closes
 * the list. jsdom moves no focus as a mousedown's default action, so the first half is held by
 * the default being prevented.
 *
 * The cases marked "Red first" failed before the fix; the others are regression guards that held
 * then too, and pin the behaviour the fix must not break.
 */

const suggestions = [
    { value: 'wheel-true', label: 'wheel-true' },
    { value: 'wheel-build', label: 'wheel-build' },
];

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
});

const slot = (name: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

/** The field beside a plain button, so the focus has somewhere outside to go. */
function render(props: Record<string, unknown> = {}) {
    const changes: string[][] = [];
    const model = ref<string[]>((props.modelValue as string[]) ?? ['warranty']);
    const Host = defineComponent({
        setup() {
            return () =>
                h('div', [
                    h(TagInput, {
                        suggestions,
                        ...props,
                        modelValue: model.value,
                        'onUpdate:modelValue': (next: string[]) => {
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

const input = () => slot('tag-input-input') as HTMLInputElement;
const outside = () => document.querySelector<HTMLElement>('[data-testid="outside"]')!;
const panel = () => slot('tag-input-panel');

async function openList(text = 'wh'): Promise<void> {
    input().focus();
    input().value = text;
    input().dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

const removeButton = () =>
    document.querySelector<HTMLButtonElement>('[data-slot="tag-input-chips"] li button')!;
const row = () => slot('tag-input-suggestion')!;

function pressOn(target: Element): MouseEvent {
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

describe('TagInput keeps the focus in the control', () => {
    // Red first.
    it('holds a press on the panel and the box while the list is open, never on the input', async () => {
        render();
        expect(pressOn(slot('tag-input-box')!).defaultPrevented).toBe(false);
        await openList();

        expect(pressOn(panel()!).defaultPrevented).toBe(true);
        expect(pressOn(slot('tag-input-box')!).defaultPrevented).toBe(true);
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

        expect(changes.at(-1)).toEqual(['warranty', 'wheel-true']);
    });
});

describe('TagInput closes when the focus leaves', () => {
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
        await openList();

        outside().focus();
        await flushPromises();

        expect(changes.at(-1)).toEqual(['warranty', 'wh']);
        expect(panel()).toBeNull();
    });
});
