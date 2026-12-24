import { useState, type ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Button } from '../button';
import { DatePicker } from '../date-picker';
import { PopoverPanel } from '../popover-panel';
import { ResultWindow } from '../result-window';
import { SearchSelect } from '../search-select';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';
import { Dialog, type DialogProps } from './Dialog';

installDomShims();

/**
 * Issue 212: a press on the scrim while a picker inside the dialog holds its list or panel open.
 * The topmost layer takes the outside press alone: the picker closes and the dialog, and what was
 * typed in it, stays. A second press on the scrim then closes the dialog.
 */

const byId = (id: string) => document.getElementById(id) as HTMLElement;
const scrim = () => document.querySelector('[data-testid="dialog-overlay"]') as HTMLElement;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const searchTrigger = () =>
    document.querySelector('[data-testid="search-select-trigger"]') as HTMLElement | null;

afterEach(cleanup);

/** A mouse press on the scrim: the pointer goes down and the click follows. */
async function pressScrim(): Promise<void> {
    const at = scrim();
    act(() => {
        at.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        at.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
        at.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
        at.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));
        at.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }));
    });
    await settle();
}

/** A touch press on the scrim: the finger goes down and lifts, and the click follows. */
async function touchScrim(): Promise<void> {
    const at = scrim();
    const init = { bubbles: true, button: 0, pointerId: 7, pointerType: 'touch' };
    act(() => {
        at.dispatchEvent(new PointerEvent('pointerdown', init));
        at.dispatchEvent(new PointerEvent('pointerup', init));
        at.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, detail: 1 }));
    });
    await settle();
}

type Extra = Partial<Omit<DialogProps, 'open' | 'onOpenChange' | 'children'>>;

/** An open dialog holding a text field with typed text and `picker`. */
async function openDialog(picker: ReactNode, props: Extra = {}) {
    const closes: boolean[] = [];
    function Harness() {
        const [open, setOpen] = useState(true);
        return (
            <Dialog
                title="Repair job"
                open={open}
                onOpenChange={(value) => {
                    closes.push(value);
                    setOpen(value);
                }}
                {...props}
            >
                <input id="note" defaultValue="Rear hub creaks" />
                {picker}
            </Dialog>
        );
    }
    render(<Harness />);
    await settle();
    return { closes, open: () => document.querySelector('[role="dialog"]') !== null };
}

const parts = [
    { value: 'chain', label: 'Chain' },
    { value: 'tube', label: 'Inner tube' },
];

const searchSelect = <SearchSelect options={parts} value={null} aria-label="Part" />;

const popover = (
    <PopoverPanel
        trigger={<Button id="sizes">Wheel sizes</Button>}
        panel={<p id="sizes-panel">26, 28 and 29 inch wheels.</p>}
    />
);

const select = (
    <Select defaultValue="28">
        <SelectTrigger id="size" aria-label="Wheel size">
            <SelectValue />
        </SelectTrigger>
        <SelectContent>
            <SelectItem value="26">26 inch</SelectItem>
            <SelectItem value="28">28 inch</SelectItem>
        </SelectContent>
    </Select>
);

const datePicker = <DatePicker aria-label="Due" />;

describe('a press on the scrim while a picker inside the dialog is open', () => {
    it('closes a search select list alone, and a second press closes the dialog', async () => {
        const { closes, open } = await openDialog(searchSelect);
        act(() => searchTrigger()!.click());
        await settle();
        expect(searchTrigger()!.getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
        expect(searchTrigger()!.getAttribute('aria-expanded')).toBe('false');
        expect((byId('note') as HTMLInputElement).value).toBe('Rear hub creaks');

        await pressScrim();
        expect(closes).toEqual([false]);
        expect(open()).toBe(false);
    });

    it('closes a popover panel alone, and a second press closes the dialog', async () => {
        const { closes, open } = await openDialog(popover);
        act(() => byId('sizes').click());
        await settle();
        expect(document.getElementById('sizes-panel')).not.toBeNull();

        await pressScrim();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
        expect(byId('sizes').getAttribute('aria-expanded')).toBe('false');

        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('closes a select list alone, and a second press closes the dialog', async () => {
        const { closes, open } = await openDialog(select);
        act(() => {
            byId('size').dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
        });
        await settle();
        expect(byId('size').getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
        expect(byId('size').getAttribute('aria-expanded')).toBe('false');

        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('closes a date picker calendar alone, and a second press closes the dialog', async () => {
        const { closes, open } = await openDialog(datePicker);
        const button = () =>
            document.querySelector('[data-testid="date-field-open"]') as HTMLElement;
        act(() => button().click());
        await settle();
        expect(button().getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
        expect(button().getAttribute('aria-expanded')).toBe('false');

        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('closes a popover panel alone on a touch press, and a second one closes the dialog', async () => {
        const { closes, open } = await openDialog(popover);
        act(() => byId('sizes').click());
        await settle();
        expect(byId('sizes').getAttribute('aria-expanded')).toBe('true');

        await touchScrim();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
        expect(byId('sizes').getAttribute('aria-expanded')).toBe('false');

        await touchScrim();
        expect(closes).toEqual([false]);
    });

    // The consumer's own outside handler runs first; its veto is not overridden by the close the
    // surface would ask for once the press is over.
    it("keeps a consumer's veto, though a combobox stays expanded through the press", async () => {
        const { closes, open } = await openDialog(
            <input role="combobox" aria-expanded="true" aria-controls="rims" aria-label="Rim" />,
            { onInteractOutside: (event) => event.preventDefault() },
        );
        await pressScrim();
        await settle();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
    });

    it('still closes the dialog on the first press when no picker is open', async () => {
        const { closes } = await openDialog(searchSelect);
        await pressScrim();
        expect(closes).toEqual([false]);
    });

    it('keeps a persistent dialog open on both presses', async () => {
        const { closes, open } = await openDialog(popover, { persistent: true });
        act(() => byId('sizes').click());
        await settle();
        await pressScrim();
        await pressScrim();
        expect(open()).toBe(true);
        expect(closes).toEqual([]);
    });

    it('ignores a disclosure that is open in the panel, which is no layer', async () => {
        const { closes } = await openDialog(
            <button type="button" aria-expanded="true">
                Notes
            </button>,
        );
        await pressScrim();
        expect(closes).toEqual([false]);
    });

    // A command window's field is a combobox whose results are the window's own content, and stays
    // expanded through the press: nothing takes it, so the first press closes the window.
    it('closes a command window on the first press, though its field says it is expanded', async () => {
        const onOpenChange = vi.fn();
        render(
            <ResultWindow
                open
                query=""
                onOpenChange={onOpenChange}
                sections={[
                    {
                        key: 'jobs',
                        heading: 'Jobs',
                        rows: [{ id: 'j1', label: 'Wheel truing', opens: '/jobs/1' }],
                    },
                ]}
            />,
        );
        await settle();
        const field = document.querySelector('[role="combobox"]') as HTMLElement;
        expect(field.getAttribute('aria-expanded')).toBe('true');

        await pressScrim();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });
});
