import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dialog } from './dialog';
import { MultiSelect } from './multi-select';
import { PopoverPanel } from './popover-panel';
import { SearchSelect } from './search-select';
import { TagInput } from './tag-input';
import { RecipientField } from './recipient-field';
import type { Recipient } from '@noix-dev/brix-core';

/*
 * A held Escape closes ONE layer. The press that closes a field's list is followed, while the key
 * stays down, by repeats sent to whatever has focus then (the trigger, or the field's input); every
 * one of them is swallowed until the key comes up, and only the next fresh press is the layer's.
 * Each family is driven through the real sequence inside a real `Dialog` and a real
 * `PopoverPanel`: press (the list closes, the layer stays), three repeats (the layer stays), the
 * key up, a press (the layer closes). An Escape an input method composes with closes nothing.
 */

const people = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
];
const mechanics = [
    { value: 'mara', label: 'Mara Linden' },
    { value: 'pavel', label: 'Pavel Idris' },
];
const tags = [
    { value: 'wheel', label: 'wheel truing' },
    { value: 'whistle', label: 'whistle bell' },
];

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const q = <T extends Element = HTMLElement>(selector: string): T | null =>
    document.querySelector<T>(selector);

function SearchField() {
    const [value, setValue] = useState<string | number | null>(null);
    return <SearchSelect value={value} onValueChange={setValue} options={people} />;
}
function MultiField() {
    const [value, setValue] = useState<string[]>([]);
    return <MultiSelect value={value} onValueChange={setValue} options={mechanics} />;
}
function TagField() {
    const [value, setValue] = useState<string[]>([]);
    return <TagInput value={value} onValueChange={setValue} suggestions={tags} />;
}
function RecipientsField() {
    const [value, setValue] = useState<Recipient[]>([]);
    return (
        <RecipientField
            value={value}
            onValueChange={setValue}
            suggestions={[{ name: 'Mara Linden', address: 'mara.linden@example.test' }]}
        />
    );
}

interface Family {
    name: string;
    field: () => ReactNode;
    open: () => Promise<void>;
    isOpen: () => boolean;
}

const families: Family[] = [
    {
        name: 'SearchSelect',
        field: () => <SearchField />,
        open: async () => {
            fireEvent.click(q('[data-testid="search-select-trigger"]')!);
            await settle();
        },
        isOpen: () => q('[data-testid="search-select-search"]') !== null,
    },
    {
        name: 'MultiSelect',
        field: () => <MultiField />,
        open: async () => {
            const input = q<HTMLInputElement>('[data-slot="multi-select-input"]')!;
            act(() => input.focus());
            fireEvent.keyDown(input, { key: 'ArrowDown' });
            await settle();
        },
        isOpen: () =>
            q('[data-slot="multi-select-input"]')!.getAttribute('aria-expanded') === 'true',
    },
    {
        name: 'TagInput',
        field: () => <TagField />,
        open: async () => {
            const input = q<HTMLInputElement>('[data-slot="tag-input-input"]')!;
            act(() => input.focus());
            fireEvent.change(input, { target: { value: 'wh' } });
            await settle();
        },
        isOpen: () => q('[data-slot="tag-input-input"]')!.getAttribute('aria-expanded') === 'true',
    },
    {
        name: 'RecipientField',
        field: () => <RecipientsField />,
        open: async () => {
            const input = q<HTMLInputElement>('[data-slot="recipient-field-input"]')!;
            act(() => input.focus());
            fireEvent.change(input, { target: { value: 'ma' } });
            await settle();
        },
        isOpen: () =>
            q('[data-slot="recipient-field-input"]')!.getAttribute('aria-expanded') === 'true',
    },
];

/** Every open state the shell asked for. */
const asked: boolean[] = [];

function DialogHost({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(true);
    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                asked.push(next);
                setOpen(next);
            }}
            title="Job"
        >
            {children}
        </Dialog>
    );
}

function PanelHost({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(true);
    return (
        <PopoverPanel
            open={open}
            onOpenChange={(next) => {
                asked.push(next);
                setOpen(next);
            }}
            trigger={<button type="button">Filters</button>}
            panel={children}
        />
    );
}

/** A key event on whatever holds focus now, which is where a held key's repeats go. */
function key(type: 'keydown' | 'keyup', init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent(type, {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    act(() => {
        (document.activeElement ?? document.body).dispatchEvent(event);
    });
    return event;
}

const shells = [
    { shell: 'a Dialog', Host: DialogHost },
    { shell: 'a PopoverPanel', Host: PanelHost },
];

describe.each(families)('$name, Escape held', (family) => {
    describe.each(shells)('inside $shell', ({ Host }) => {
        it('closes the list, swallows the repeats until the key is up, then closes the layer', async () => {
            asked.length = 0;
            render(<Host>{family.field()}</Host>);
            await settle();
            await family.open();
            expect(family.isOpen()).toBe(true);

            key('keydown');
            await settle();
            expect(family.isOpen()).toBe(false);
            expect(asked).toEqual([]);

            for (let i = 0; i < 3; i += 1) {
                const repeat = key('keydown', { repeat: true });
                expect(repeat.defaultPrevented).toBe(true);
                await settle();
                expect(asked).toEqual([]);
            }

            key('keyup');
            await settle();
            expect(asked).toEqual([]);

            key('keydown');
            await settle();
            expect(asked).toEqual([false]);
        });

        it('closes nothing on an Escape an input method composes with', async () => {
            asked.length = 0;
            render(<Host>{family.field()}</Host>);
            await settle();
            await family.open();

            key('keydown', { isComposing: true });
            await settle();

            expect(family.isOpen()).toBe(true);
            expect(asked).toEqual([]);
        });
    });
});
