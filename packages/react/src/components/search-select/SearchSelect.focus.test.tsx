import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { SearchSelect } from './SearchSelect';

/*
 * Issue 176. A press on the open panel's chrome must not move the focus out of the control, and
 * focus that leaves the control by any means closes the list. jsdom moves no focus as a
 * mousedown's default action, so the first half is held by the default being prevented
 * (`fireEvent` returns `false` for a cancelled event).
 *
 * The cases marked "Red first" failed before the fix; the others are regression guards that held
 * then too, and pin the behaviour the fix must not break.
 */

const options = [
    { value: 1, label: 'Ines Kowalski', group: 'Mechanics' },
    { value: 2, label: 'Tomas Rivera', group: 'Front desk' },
];

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** Every open state the select reported. */
const asked: boolean[] = [];

function Beside(props: Partial<Parameters<typeof SearchSelect>[0]>) {
    const [value, setValue] = useState<string | number | null>(null);
    return (
        <div>
            <SearchSelect
                value={value}
                onValueChange={setValue}
                options={options}
                onOpenChange={(next) => asked.push(next)}
                {...props}
            />
            <output data-testid="value">{String(value)}</output>
            <button type="button" data-testid="outside">
                Next field
            </button>
        </div>
    );
}

async function openList(): Promise<void> {
    fireEvent.click(screen.getByTestId('search-select-trigger'));
    await settle();
}

describe('SearchSelect keeps the focus in the control', () => {
    // Red first.
    it('holds a press on the panel chrome and the search row, and lets the search field have it', async () => {
        render(<Beside />);
        await openList();
        const panel = screen.getByTestId('search-select-panel');
        const search = screen.getByTestId('search-select-search');

        expect(fireEvent.mouseDown(panel)).toBe(false);
        expect(fireEvent.mouseDown(search.parentElement!)).toBe(false);
        expect(fireEvent.mouseDown(search)).toBe(true);
    });

    it('holds a press on a group heading, an option, the create row and an action row', async () => {
        render(
            <Beside
                creatable
                actions={[{ id: 'manage', label: 'Manage mechanics', onSelect: () => undefined }]}
            />,
        );
        await openList();
        fireEvent.change(screen.getByTestId('search-select-search'), {
            target: { value: 'Ines' },
        });
        await settle();

        const heading = document.querySelector('[data-slot="search-select-group-heading"]')!;
        expect(fireEvent.mouseDown(heading)).toBe(false);
        expect(fireEvent.mouseDown(screen.getByTestId('search-select-option-1'))).toBe(false);
        expect(fireEvent.mouseDown(screen.getByTestId('search-select-create'))).toBe(false);
        const action = document.querySelector('[data-action-id="manage"]')!;
        expect(fireEvent.mouseDown(action)).toBe(false);
    });

    // Red first.
    it('holds a press on the trigger and the clear button only while the list is open', async () => {
        render(<Beside value={1} clearable />);
        const trigger = screen.getByTestId('search-select-trigger');
        expect(fireEvent.mouseDown(trigger)).toBe(true);

        await openList();

        // Where a pressed button takes no focus, a free press would blur the search field to the
        // page, close the list on the focus-out, and the click would open it again.
        expect(fireEvent.mouseDown(trigger)).toBe(false);
        const clear = document.querySelector('[data-slot="search-select-clear"]')!;
        expect(fireEvent.mouseDown(clear)).toBe(false);
    });

    it('closes on a press on the trigger, with the focus on the trigger', async () => {
        render(<Beside />);
        await openList();
        const trigger = screen.getByTestId('search-select-trigger');

        fireEvent.mouseDown(trigger);
        fireEvent.click(trigger);
        await settle();

        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(document.activeElement).toBe(trigger);
    });

    it('still chooses an option on a press', async () => {
        render(<Beside />);
        await openList();

        fireEvent.click(screen.getByTestId('search-select-option-2'));
        await settle();

        expect(screen.getByTestId('value').textContent).toBe('2');
        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(document.activeElement).toBe(screen.getByTestId('search-select-trigger'));
    });
});

describe('SearchSelect puts the focus back without a ring after a pointer press', () => {
    // Red first.
    it('asks for no focus ring when a pointer press on the trigger or an option closes', async () => {
        render(<Beside />);
        const trigger = screen.getByTestId('search-select-trigger');
        const focus = vi.spyOn(trigger, 'focus');

        await openList();
        fireEvent.click(trigger, { detail: 1 });
        await settle();
        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(focus).toHaveBeenLastCalledWith({ focusVisible: false });

        await openList();
        fireEvent.click(screen.getByTestId('search-select-option-2'), { detail: 1 });
        await settle();
        expect(focus).toHaveBeenLastCalledWith({ focusVisible: false });
    });

    it('keeps the ring for a close the keyboard made', async () => {
        render(<Beside />);
        const trigger = screen.getByTestId('search-select-trigger');
        const focus = vi.spyOn(trigger, 'focus');

        await openList();
        fireEvent.keyDown(screen.getByTestId('search-select-search'), { key: 'Escape' });
        await settle();
        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(focus.mock.lastCall?.[0]).toBeUndefined();

        // A keyboard activation of the trigger is a click with no press count.
        await openList();
        fireEvent.click(trigger, { detail: 0 });
        await settle();
        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(focus.mock.lastCall?.[0]).toBeUndefined();
    });
});

describe('SearchSelect closes when the focus leaves', () => {
    it('stays open while a script moves the focus to the trigger', async () => {
        render(<Beside />);
        await openList();

        act(() => screen.getByTestId('search-select-trigger').focus());
        await settle();

        expect(screen.queryByTestId('search-select-panel')).not.toBeNull();
    });

    // Red first.
    it('closes on a programmatic focus outside and leaves the focus there', async () => {
        asked.length = 0;
        render(<Beside />);
        await openList();
        expect(document.activeElement).toBe(screen.getByTestId('search-select-search'));

        act(() => screen.getByTestId('outside').focus());
        await settle();

        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(asked).toEqual([true, false]);
        expect(document.activeElement).toBe(screen.getByTestId('outside'));
    });

    it('stays open while the focus moves to the clear button', async () => {
        render(<Beside value={1} clearable />);
        await openList();

        act(() =>
            document.querySelector<HTMLElement>('[data-slot="search-select-clear"]')!.focus(),
        );
        await settle();

        expect(screen.queryByTestId('search-select-panel')).not.toBeNull();
    });

    // Red first.
    it('closes when the search field is blurred to nothing', async () => {
        asked.length = 0;
        render(<Beside />);
        await openList();

        act(() => screen.getByTestId('search-select-search').blur());
        await settle();

        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(asked).toEqual([true, false]);
    });

    it('stays open when a focus-out with no next target leaves the focus inside (the window blurs)', async () => {
        render(<Beside />);
        await openList();
        const search = screen.getByTestId('search-select-search');

        act(() => {
            search.dispatchEvent(
                new FocusEvent('focusout', { bubbles: true, relatedTarget: null }),
            );
        });
        await settle();

        expect(screen.queryByTestId('search-select-panel')).not.toBeNull();
        expect(document.activeElement).toBe(search);
    });
});

describe('SearchSelect inside a Dialog, when the focus moves', () => {
    function InDialog() {
        const [open, setOpen] = useState(true);
        const [value, setValue] = useState<string | number | null>(null);
        return (
            <>
                <Dialog open={open} onOpenChange={setOpen} title="Job">
                    <SearchSelect value={value} onValueChange={setValue} options={options} />
                    <input data-testid="notes" aria-label="Notes" />
                </Dialog>
                <output data-testid="dialog-open">{String(open)}</output>
            </>
        );
    }

    // Red first.
    it('closes the list and keeps the dialog when another field in it takes the focus', async () => {
        render(<InDialog />);
        await settle();
        await openList();

        act(() => screen.getByTestId('notes').focus());
        await settle();

        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(screen.getByTestId('dialog-open').textContent).toBe('true');
        expect(document.activeElement).toBe(screen.getByTestId('notes'));
    });
});
