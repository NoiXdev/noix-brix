import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { MultiSelect } from './MultiSelect';
import type { MultiSelectOption } from './types';

/*
 * Issue 176, as `SearchSelect` has it. While the list is open a press in the control but the
 * input must not move the focus out of it, and focus that leaves the control by any means closes
 * the list. jsdom moves no focus as a mousedown's default action, so the first half is held by
 * the default being prevented (`fireEvent` returns `false` for a cancelled event).
 *
 * The cases marked "Red first" failed before the fix; the others are regression guards that held
 * then too, and pin the behaviour the fix must not break.
 */

const mechanics: MultiSelectOption[] = [
    { value: 'mara', label: 'Mara Linden' },
    { value: 'pavel', label: 'Pavel Idris' },
    { value: 'hannah', label: 'Hannah Voss' },
];

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const slot = (name: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

type Props = Partial<Parameters<typeof MultiSelect>[0]>;

/** The field beside a plain button, so the focus has somewhere outside to go. */
function render(props: Props = {}) {
    const changes: string[][] = [];
    function Host() {
        const [value, setValue] = useState<string[]>(props.value ?? ['mara']);
        return (
            <div>
                <MultiSelect
                    options={mechanics}
                    {...props}
                    value={value}
                    onValueChange={(next) => {
                        changes.push(next);
                        setValue(next);
                    }}
                />
                <button type="button" data-testid="outside">
                    Next field
                </button>
            </div>
        );
    }
    mount(<Host />);
    return { changes };
}

const input = () => slot('multi-select-input') as HTMLInputElement;
const outside = () => document.querySelector<HTMLElement>('[data-testid="outside"]')!;
const panel = () => slot('multi-select-panel');

async function openList(): Promise<void> {
    act(() => input().focus());
    fireEvent.keyDown(input(), { key: 'ArrowDown' });
    await settle();
}

const removeButton = () =>
    document.querySelector<HTMLButtonElement>('button[aria-label^="Remove "]')!;
const row = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="multi-select-option"]')].find((r) =>
        r.textContent?.includes('Pavel Idris'),
    )!;

describe('MultiSelect keeps the focus in the control', () => {
    // Red first.
    it('holds a press on the panel and the box while the list is open, never on the input', async () => {
        render();
        expect(fireEvent.mouseDown(slot('multi-select-box')!)).toBe(true);
        await openList();

        expect(fireEvent.mouseDown(panel()!)).toBe(false);
        expect(fireEvent.mouseDown(slot('multi-select-box')!)).toBe(false);
        expect(fireEvent.mouseDown(removeButton())).toBe(false);
        expect(fireEvent.mouseDown(input())).toBe(true);
    });

    it('removes a chip on a pointer click of its remove button, and keeps the list open', async () => {
        const { changes } = render();
        await openList();

        fireEvent.mouseDown(removeButton());
        fireEvent.click(removeButton(), { detail: 1 });
        await settle();

        expect(changes.at(-1)).toEqual([]);
        expect(panel()).not.toBeNull();
    });

    it('still takes a suggestion on a press', async () => {
        const { changes } = render();
        await openList();

        fireEvent.mouseDown(row());
        fireEvent.click(row());
        await settle();

        expect(changes.at(-1)).toEqual(['mara', 'pavel']);
    });

    // Red first.
    it('closes on a press on the chevron, with the focus kept in the input', async () => {
        render();
        await openList();
        const chevron = document.querySelector<HTMLElement>('[data-chevron]')!;

        expect(fireEvent.mouseDown(chevron)).toBe(false);
        fireEvent.click(chevron);
        await settle();

        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(input());
    });
});

describe('MultiSelect closes when the focus leaves', () => {
    // Red first.
    it('closes on a programmatic focus outside and leaves the focus there', async () => {
        render();
        await openList();
        expect(document.activeElement).toBe(input());

        act(() => outside().focus());
        await settle();

        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(outside());
    });

    // Red first.
    it('closes when the input is blurred to nothing', async () => {
        render();
        await openList();

        act(() => input().blur());
        await settle();

        expect(panel()).toBeNull();
    });

    it("stays open while the focus moves to a chip's remove button", async () => {
        render();
        await openList();

        act(() => removeButton().focus());
        await settle();

        expect(panel()).not.toBeNull();
    });

    it('stays open when a focus-out with no next target leaves the focus inside (the window blurs)', async () => {
        render();
        await openList();

        act(() => {
            input().dispatchEvent(
                new FocusEvent('focusout', { bubbles: true, relatedTarget: null }),
            );
        });
        await settle();

        expect(panel()).not.toBeNull();
        expect(document.activeElement).toBe(input());
    });
});
