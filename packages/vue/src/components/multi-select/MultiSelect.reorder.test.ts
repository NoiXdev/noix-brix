import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, reactive, ref } from 'vue';
import MultiSelect from './MultiSelect.vue';
import type { MultiSelectOption } from './types';

const steps: MultiSelectOption[] = [
    { value: 'wash', label: 'Wash' },
    { value: 'true', label: 'True the wheels' },
    { value: 'brakes', label: 'Set the brakes' },
    { value: 'ride', label: 'Test ride' },
];
const ALL = ['wash', 'true', 'brakes', 'ride'];
const HINT = 'Alt+Arrow Up and Alt+Arrow Down move it one place earlier or later.';

const labelsDrawn = () =>
    [...document.querySelectorAll('[data-slot="multi-select-chips"] [data-slot="chip-label"]')].map(
        (label) => label.textContent,
    );
const removes = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chip-remove"]')];
const said = () => document.querySelector('[role="status"]')!.textContent;
const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
/** What the chip list holds, in order: a chip's label, or the bar. */
const drawn = () =>
    [...document.querySelectorAll('[data-slot="multi-select-chips"] > li')].map((item) =>
        item.getAttribute('data-slot') === 'multi-select-drop'
            ? '|'
            : item.querySelector('[data-slot="chip-label"]')!.textContent,
    );

const rect = (left: number, top: number, width: number, height: number) =>
    ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
    }) as DOMRect;

/** Two chips of 96 to a line in a box of 200, lines 30 apart, from the right when `rtl`. */
function layOut(rtl = false): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const items = [
            ...document.querySelectorAll('[data-slot="multi-select-chips"] > li:not([data-slot])'),
        ];
        const index = items.indexOf(this);
        if (index >= 0) {
            const start = (index % 2) * 100;
            return rect(rtl ? 104 - start : start, Math.floor(index / 2) * 30, 96, 26);
        }
        if (this.matches('[data-slot="multi-select-box"], [data-slot="multi-select"]'))
            return rect(0, 0, 200, 60);
        return rect(0, 0, 0, 0);
    });
}
function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        ...init,
    });
}
const chipLabel = (index: number) => document.querySelectorAll('[data-slot="chip-label"]')[index]!;

const wait = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const mounted: VueWrapper[] = [];
afterEach(() => {
    while (mounted.length > 0) mounted.pop()?.unmount();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

function render(first: Record<string, unknown> = {}) {
    const { refuse = false, ...given } = first;
    const changes: string[][] = [];
    const model = ref<string[]>([...ALL]);
    const props = reactive<Record<string, unknown>>({ reorder: true, ...given });
    const Host = defineComponent({
        setup: () => () =>
            h(MultiSelect, {
                options: steps,
                ...props,
                modelValue: model.value,
                'onUpdate:modelValue': (next: string[]) => {
                    changes.push(next);
                    if (!refuse) model.value = next;
                },
            }),
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    return {
        changes,
        unmount: () => {
            mounted.splice(mounted.indexOf(wrapper), 1);
            wrapper.unmount();
        },
        async update({ only, ...next }: Record<string, unknown>) {
            if (only) model.value = only as string[];
            Object.assign(props, next);
            await wait();
        },
    };
}
async function send(target: EventTarget, event: Event): Promise<void> {
    target.dispatchEvent(event);
    await wait(2);
}
/** Presses Alt and `key` on `target`; answers whether the field took it. */
async function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}) {
    await wait(2);
    const event = new KeyboardEvent('keydown', {
        key,
        altKey: true,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    await send(target, event);
    return event.defaultPrevented;
}

describe('MultiSelect with reorder', () => {
    it('changes nothing without the prop', async () => {
        const { changes } = render({ reorder: false });
        expect(removes()[1]!.hasAttribute('aria-describedby')).toBe(false);
        expect(slot('multi-select-move-hint')).toBeNull();
        expect(document.querySelector('[data-slot="multi-select-chips"] > li')!.className).toBe(
            'flex max-w-full min-w-0',
        );
        await press(removes()[1]!, 'ArrowUp');
        expect(changes).toEqual([]);
        layOut();
        await send(chipLabel(3), pointer('pointerdown', 110, 40));
        await send(window, pointer('pointermove', 10, 10));
        expect(slot('multi-select-copy')).toBeNull();
        await send(window, pointer('pointerup', 10, 10));
        expect(changes).toEqual([]);
    });

    it('moves a chip one place with Alt and an arrow on its remove button, and keeps the focus', async () => {
        const { changes } = render();
        removes()[1]!.focus();
        expect(await press(removes()[1]!, 'ArrowDown')).toBe(true);
        expect(changes).toEqual([['wash', 'brakes', 'true', 'ride']]);
        expect(document.activeElement).toBe(removes()[2]);
        expect(document.activeElement!.getAttribute('aria-label')).toBe('Remove True the wheels');
        expect(said()).toBe('Position 3 of 4.');
        await press(removes()[2]!, 'ArrowUp');
        expect(changes.at(-1)).toEqual(ALL);
        expect(document.activeElement).toBe(removes()[1]);
        expect(said()).toBe('Position 2 of 4.');
    });

    it('stops at both ends, and moves once for a held key', async () => {
        const { changes } = render();
        await press(removes()[0]!, 'ArrowUp');
        await press(removes()[3]!, 'ArrowDown');
        expect(changes).toEqual([]);
        expect(await press(removes()[0]!, 'ArrowDown', { repeat: true })).toBe(true);
        expect(changes).toEqual([]);
    });

    it('leaves the arrows without Alt, and with another modifier, alone', async () => {
        const { changes } = render();
        for (const init of [
            { altKey: false },
            { ctrlKey: true },
            { metaKey: true },
            { shiftKey: true },
        ])
            expect(await press(removes()[1]!, 'ArrowDown', init)).toBe(false);
        expect(changes).toEqual([]);
    });

    it('describes the remove button with the keys, only while something can move', async () => {
        const { update } = render();
        const id = removes()[0]!.getAttribute('aria-describedby')!;
        expect(document.getElementById(id)!.textContent).toBe(HINT);
        await update({ only: ['wash'] });
        expect(removes()[0]!.hasAttribute('aria-describedby')).toBe(false);
        expect(slot('multi-select-move-hint')).toBeNull();
    });

    it('opens the fold for a move past the last drawn chip', async () => {
        const { changes } = render({ maxVisible: 2 });
        expect(labelsDrawn()).toEqual(['Wash', 'True the wheels']);
        removes()[0]!.focus();
        await press(removes()[0]!, 'ArrowDown');
        expect(labelsDrawn()).toEqual(['True the wheels', 'Wash']);
        await press(removes()[1]!, 'ArrowDown');
        expect(changes.at(-1)).toEqual(['true', 'brakes', 'wash', 'ride']);
        expect(labelsDrawn()).toEqual(['True the wheels', 'Set the brakes', 'Wash', 'Test ride']);
        expect(document.activeElement).toBe(removes()[2]);
    });

    it('keeps the focus on the chip when the parent keeps the old order', async () => {
        render({ refuse: true });
        removes()[1]!.focus();
        await press(removes()[1]!, 'ArrowDown');
        expect(document.activeElement).toBe(removes()[1]);
        expect(labelsDrawn()[1]).toBe('True the wheels');
    });

    it('moves nothing while disabled or read only', async () => {
        for (const state of ['disabled', 'readonly']) {
            const { changes, unmount } = render({ [state]: true });
            layOut();
            await send(chipLabel(3), pointer('pointerdown', 110, 40));
            await send(window, pointer('pointermove', 10, 10));
            expect(slot('multi-select-copy')).toBeNull();
            await send(window, pointer('pointerup', 10, 10));
            for (const button of removes()) await press(button, 'ArrowUp');
            expect(changes).toEqual([]);
            unmount();
        }
    });

    it('draws the old place, the bar in the line under the pointer, and the copy', async () => {
        const { changes } = render();
        layOut();
        await send(chipLabel(0), pointer('pointerdown', 10, 10));
        expect(slot('multi-select-copy')).toBeNull();
        // Over the second line's first half: before its second chip.
        await send(window, pointer('pointermove', 110, 40));
        expect(drawn()).toEqual(['Wash', 'True the wheels', 'Set the brakes', '|', 'Test ride']);
        const ghost = document.querySelector(
            '[data-slot="multi-select-chips"] [data-slot="chip"]',
        )!;
        expect(ghost.className).toContain('border-dashed');
        const copy = slot('multi-select-copy')!;
        expect(copy.textContent).toBe('Wash');
        // The picture is the chip, not its dashed outline.
        expect(copy.innerHTML).not.toContain('border-dashed');
        expect(copy.style.left).toBe('100px');
        expect(copy.style.top).toBe('30px');
        expect(copy.style.width).toBe('96px');
        expect(slot('multi-select')!.className).toContain('relative');
        expect(changes).toEqual([]);

        await send(window, pointer('pointerup', 110, 40));
        expect(changes).toEqual([['true', 'brakes', 'wash', 'ride']]);
        expect(said()).toBe('Wash dropped at position 3 of 4.');
        expect(slot('multi-select-copy')).toBeNull();
        expect(slot('multi-select-drop')).toBeNull();
        expect(slot('multi-select')!.className).not.toContain('relative');
    });

    it('reads the lines from the right in a right-to-left page', async () => {
        document.documentElement.dir = 'rtl';
        vi.spyOn(window, 'getComputedStyle').mockImplementation(
            () =>
                ({
                    direction: 'rtl',
                    getPropertyValue: () => '',
                }) as unknown as CSSStyleDeclaration,
        );
        const { changes } = render();
        layOut(true);
        // The first chip of a line is at its right: 104 to 200.
        await send(chipLabel(3), pointer('pointerdown', 10, 40));
        await send(window, pointer('pointermove', 190, 10));
        expect(drawn()[0]).toBe('|');
        await send(window, pointer('pointerup', 190, 10));
        expect(changes).toEqual([['ride', 'wash', 'true', 'brakes']]);
        document.documentElement.removeAttribute('dir');
    });

    it('draws no bar over its own place, and changes nothing when dropped there', async () => {
        const { changes } = render();
        layOut();
        await send(chipLabel(1), pointer('pointerdown', 110, 10));
        await send(window, pointer('pointermove', 120, 12));
        expect(slot('multi-select-copy')).not.toBeNull();
        expect(slot('multi-select-drop')).toBeNull();
        await send(window, pointer('pointerup', 120, 12));
        expect(changes).toEqual([]);
        expect(said()).toBe('True the wheels dropped at position 2 of 4.');
    });

    it('puts the chip back on Escape', async () => {
        const { changes } = render();
        layOut();
        await send(chipLabel(3), pointer('pointerdown', 110, 40));
        await send(window, pointer('pointermove', 10, 10));
        expect(drawn()[0]).toBe('|');
        await send(
            document.body,
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        expect(slot('multi-select-drop')).toBeNull();
        expect(changes).toEqual([]);
        expect(said()).toContain('Cancelled. Test ride is back');
        await send(window, pointer('pointerup', 10, 10));
    });

    it('opens the fold as a drag begins, and lands past it', async () => {
        const { changes } = render({ maxVisible: 2 });
        layOut();
        await send(chipLabel(0), pointer('pointerdown', 10, 10));
        await send(window, pointer('pointermove', 20, 10));
        expect(drawn()).toEqual(['Wash', 'True the wheels', 'Set the brakes', 'Test ride']);
        await send(window, pointer('pointermove', 190, 40));
        expect(drawn().at(-1)).toBe('|');
        await send(window, pointer('pointerup', 190, 40));
        expect(changes).toEqual([['true', 'brakes', 'ride', 'wash']]);
    });

    it('starts no drag from the remove button, and a press alone still opens the list', async () => {
        const { changes } = render();
        layOut();
        await send(removes()[0]!, pointer('pointerdown', 80, 10));
        await send(window, pointer('pointermove', 110, 40));
        expect(slot('multi-select-copy')).toBeNull();
        await send(window, pointer('pointerup', 110, 40));
        await send(chipLabel(0), pointer('pointerdown', 10, 10));
        await send(window, pointer('pointerup', 10, 10));
        await send(chipLabel(0), new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(document.querySelector('[role="listbox"]')).not.toBeNull();
        expect(changes).toEqual([]);
    });

    it('drags with a finger only after it was held still', async () => {
        const { changes } = render();
        layOut();
        const touch = { pointerType: 'touch' };
        await send(chipLabel(3), pointer('pointerdown', 110, 40, touch));
        await send(window, pointer('pointermove', 10, 10, touch));
        expect(slot('multi-select-copy')).toBeNull();
        await send(window, pointer('pointerup', 10, 10, touch));
        await send(chipLabel(3), pointer('pointerdown', 110, 40, touch));
        await wait(280);
        await send(window, pointer('pointermove', 10, 10, touch));
        expect(slot('multi-select-copy')).not.toBeNull();
        await send(window, pointer('pointerup', 10, 10, touch));
        expect(changes).toEqual([['ride', 'wash', 'true', 'brakes']]);
    });

    it('ends a drag when the field is shut under it', async () => {
        const { changes, update } = render();
        layOut();
        await send(chipLabel(3), pointer('pointerdown', 110, 40));
        await send(window, pointer('pointermove', 10, 10));
        await update({ disabled: true });
        expect(slot('multi-select-copy')).toBeNull();
        await send(window, pointer('pointerup', 10, 10));
        expect(changes).toEqual([]);
    });
});
