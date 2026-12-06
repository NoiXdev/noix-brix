import { useState } from 'react';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
    Dialog,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuTrigger,
    PopoverPanel,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from './index';
import { installDomShims } from './test/dom';

// The families that open a layer of their own are composed inside a dialog in ordinary use (a
// priority field in an edit dialog, a row's actions in a dialog's table). Each layer is the
// engine's, and the engine keeps a stack of them: these cases pin that the inner layer is the
// one that answers Escape, that the dialog outlives it, and that focus comes back to the control
// that opened the inner layer rather than leaving the dialog. Everything is mounted from the
// package barrel, as a consumer would.

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

/**
 * The engine mounts a layer on a layout effect, moves the focus on a zero-delay timer and hands
 * it back once the layer is gone. Thirty milliseconds covers all of it.
 */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

const at = (id: string): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const dialogOpen = (): boolean =>
    document.querySelector('[role="dialog"][data-state="open"]') !== null;

/** A primary-button press, the way the engine opens a select or a menu by pointer. */
async function pressDown(element: Element): Promise<void> {
    fireEvent.pointerDown(element, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

/** Escape, on whatever holds the focus, the way a keyboard user presses it. */
async function escape(): Promise<void> {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await settle();
}

/** A dialog the bench's opener opens, holding `children`. */
function Host({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
                Edit the job
            </button>
            <Dialog open={open} onOpenChange={setOpen} title="Repair job">
                {children}
            </Dialog>
        </>
    );
}

async function openDialog(): Promise<void> {
    const opener = at('opener');
    act(() => opener.focus());
    fireEvent.click(opener);
    await settle();
    expect(dialogOpen()).toBe(true);
}

describe('a primitive nested in an open dialog', () => {
    it('a select: Escape closes the list only, and the focus returns to its trigger', async () => {
        render(
            <Host>
                <Select>
                    <SelectTrigger data-testid="inner-trigger" aria-label="Priority">
                        <SelectValue placeholder="Job priority" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                </Select>
            </Host>,
        );
        await openDialog();
        await pressDown(at('inner-trigger'));
        expect(document.querySelector('[role="listbox"]')).not.toBeNull();

        await escape();
        expect(document.querySelector('[role="listbox"]')).toBeNull();
        expect(dialogOpen()).toBe(true);
        expect(document.activeElement).toBe(at('inner-trigger'));
    });

    it('a menu: Escape closes the menu only, and the focus returns to its trigger', async () => {
        render(
            <Host>
                <MenuRoot>
                    <MenuTrigger data-testid="inner-trigger">Actions</MenuTrigger>
                    <MenuContent>
                        <MenuItem>Rear wheel truing</MenuItem>
                    </MenuContent>
                </MenuRoot>
            </Host>,
        );
        await openDialog();
        await pressDown(at('inner-trigger'));
        expect(document.querySelector('[role="menu"]')).not.toBeNull();

        await escape();
        expect(document.querySelector('[role="menu"]')).toBeNull();
        expect(dialogOpen()).toBe(true);
        expect(document.activeElement).toBe(at('inner-trigger'));
    });

    it('a popover: Escape closes the panel only, and the focus returns to its trigger', async () => {
        render(
            <Host>
                <PopoverPanel
                    trigger={
                        <button type="button" data-testid="inner-trigger">
                            Frame colour
                        </button>
                    }
                    panel={<button type="button">Teal</button>}
                />
            </Host>,
        );
        await openDialog();
        fireEvent.click(at('inner-trigger'));
        await settle();
        expect(document.querySelector('[data-slot="popover-panel"]')).not.toBeNull();

        await escape();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(dialogOpen()).toBe(true);
        expect(document.activeElement).toBe(at('inner-trigger'));
    });
});
