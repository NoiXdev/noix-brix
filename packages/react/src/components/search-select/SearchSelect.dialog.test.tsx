import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dialog } from '../dialog';
import { PopoverPanel } from '../popover-panel';
import { SearchSelect } from './SearchSelect';

/*
 * The package's `Dialog` answers Escape from a capture-phase listener on the document, which runs
 * before the search field's own React handler, so stopping the key there comes too late. These
 * cases hold that one Escape in an open list closes the list and nothing else.
 */

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
];

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** Every open state the dialog asked for. */
const asked: boolean[] = [];

function Host({ initial = null }: { initial?: string | number | null }) {
    const [open, setOpen] = useState(true);
    const [value, setValue] = useState<string | number | null>(initial);
    const change = (next: boolean): void => {
        asked.push(next);
        setOpen(next);
    };
    return (
        <Dialog open={open} onOpenChange={change} title="Job">
            <SearchSelect value={value} onValueChange={setValue} options={options} />
        </Dialog>
    );
}

async function escapeOn(target: HTMLElement): Promise<void> {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await settle();
}

describe('SearchSelect inside a Dialog', () => {
    it('closes the list and keeps the dialog on one Escape, and closes it on the next', async () => {
        asked.length = 0;
        render(<Host />);
        await settle();
        fireEvent.click(screen.getByTestId('search-select-trigger'));
        await settle();
        const search = screen.getByTestId<HTMLInputElement>('search-select-search');

        await escapeOn(search);

        expect(screen.queryByTestId('search-select-search')).toBeNull();
        expect(asked).toEqual([]);

        await escapeOn(screen.getByTestId('search-select-trigger'));
        expect(asked).toEqual([false]);
    });

    it('closes the list from the trigger after Clear, and leaves the next Escape to the dialog', async () => {
        asked.length = 0;
        render(<Host initial={1} />);
        await settle();
        fireEvent.click(screen.getByTestId('search-select-trigger'));
        await settle();
        fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
        await settle();
        const trigger = screen.getByTestId('search-select-trigger');
        expect(document.activeElement).toBe(trigger);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        await escapeOn(trigger);

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(asked).toEqual([]);

        await escapeOn(trigger);
        expect(asked).toEqual([false]);
    });
});

function PanelHost() {
    const [open, setOpen] = useState(true);
    const [value, setValue] = useState<string | number | null>(null);
    const change = (next: boolean): void => {
        asked.push(next);
        setOpen(next);
    };
    return (
        <PopoverPanel
            open={open}
            onOpenChange={change}
            trigger={<button type="button">Filters</button>}
            panel={<SearchSelect value={value} onValueChange={setValue} options={options} />}
        />
    );
}

describe('SearchSelect inside a PopoverPanel', () => {
    it('closes the list and keeps the panel on one Escape, and closes the panel on the next', async () => {
        asked.length = 0;
        render(<PanelHost />);
        await settle();
        fireEvent.click(screen.getByTestId('search-select-trigger'));
        await settle();

        await escapeOn(screen.getByTestId('search-select-search'));

        expect(screen.queryByTestId('search-select-search')).toBeNull();
        expect(asked).toEqual([]);
        expect(screen.queryByTestId('search-select-trigger')).not.toBeNull();

        await escapeOn(screen.getByTestId('search-select-trigger'));
        expect(asked).toEqual([false]);
    });
});
