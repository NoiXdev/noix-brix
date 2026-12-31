import { act, cleanup, fireEvent, render as mount, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { MultiSelect } from './MultiSelect';
import type { MultiSelectOption } from './types';

const mechanics: MultiSelectOption[] = [
    { value: 'mara', label: 'Mara Linden', group: 'Bench', description: 'Wheels and brakes' },
    { value: 'tomas', label: 'Tomás Oyelaran', group: 'Bench', avatar: { initials: 'TO' } },
    { value: 'pavel', label: 'Pavel Idris', group: 'Bench' },
    { value: 'hannah', label: 'Hannah Voss', group: 'Front desk' },
    {
        value: 'jonas',
        label: 'Jonas Brandt',
        group: 'Front desk',
        disabled: true,
        description: 'On holiday until 6 January',
    },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const wait = (ms = 0) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

type Props = Partial<Parameters<typeof MultiSelect>[0]>;

function render(props: Props = {}) {
    const onValueChange = vi.fn();
    function Host() {
        const [value, setValue] = useState<string[]>(props.value ?? []);
        return (
            <MultiSelect
                options={mechanics}
                {...props}
                value={value}
                onValueChange={(next) => {
                    onValueChange(next);
                    setValue(next);
                }}
            />
        );
    }
    const result = mount(<Host />);
    const input = () =>
        result.container.querySelector<HTMLInputElement>('[data-slot="multi-select-input"]')!;
    return { ...result, onValueChange, input };
}

const option = (name: string) =>
    screen.getAllByRole('option').find((row) => row.textContent?.startsWith(name))!;
const removeButtons = () => screen.queryAllByRole('button', { name: /^Remove / });

function pick(input: HTMLInputElement, name: string) {
    fireEvent.click(input);
    fireEvent.click(option(name));
}

describe('MultiSelect', () => {
    it('keeps the order of choosing', () => {
        const { input, onValueChange, container } = render();
        pick(input(), 'Pavel Idris');
        pick(input(), 'Mara Linden');
        expect(onValueChange).toHaveBeenLastCalledWith(['pavel', 'mara']);
        expect(
            Array.from(container.querySelectorAll('[data-slot="chip-label"]')).map(
                (c) => c.textContent,
            ),
        ).toEqual(['Pavel Idris', 'Mara Linden']);
    });

    it('unticks a chosen row where it stands', () => {
        const { input, onValueChange } = render({ value: ['mara', 'pavel', 'hannah'] });
        pick(input(), 'Pavel Idris');
        expect(onValueChange).toHaveBeenLastCalledWith(['mara', 'hannah']);
    });

    it('stays open and ticks on Enter', () => {
        const { input } = render();
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        fireEvent.keyDown(input(), { key: 'Enter' });
        expect(screen.getByRole('listbox')).toBeTruthy();
        expect(option('Tomás Oyelaran').getAttribute('aria-selected')).toBe('true');
        expect(option('Tomás Oyelaran').querySelector('svg')).not.toBeNull();
    });

    it('is the combobox, opening and moving with the arrows, clamped at the ends', () => {
        const { input } = render();
        expect(input().getAttribute('role')).toBe('combobox');
        expect(input().getAttribute('aria-expanded')).toBe('false');
        expect(input().getAttribute('aria-controls')).toBeNull();
        fireEvent.keyDown(input(), { key: 'ArrowUp' });
        const list = screen.getByRole('listbox');
        expect(list.getAttribute('aria-multiselectable')).toBe('true');
        expect(input().getAttribute('aria-controls')).toBe(list.id);
        const active = () =>
            document.getElementById(input().getAttribute('aria-activedescendant')!);
        expect(active()?.textContent).toContain('Hannah Voss');
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        expect(active()?.textContent).toContain('Hannah Voss');
        fireEvent.keyDown(input(), { key: 'Home' });
        expect(active()?.textContent).toContain('Mara Linden');
        fireEvent.keyDown(input(), { key: 'ArrowUp' });
        expect(active()?.textContent).toContain('Mara Linden');
        fireEvent.keyDown(input(), { key: 'End' });
        expect(active()?.textContent).toContain('Hannah Voss');
    });

    it('closes on Escape and leaves a closed Escape alone', () => {
        const { input } = render();
        fireEvent.click(input());
        expect(fireEvent.keyDown(input(), { key: 'Escape' })).toBe(false);
        expect(screen.queryByRole('listbox')).toBeNull();
        expect(fireEvent.keyDown(input(), { key: 'Escape' })).toBe(true);
    });

    it('filters on the typed term and opens as it is typed', () => {
        const { input } = render();
        fireEvent.change(input(), { target: { value: 'brakes' } });
        expect(screen.getAllByRole('option').map((row) => row.getAttribute('aria-label'))).toEqual([
            'Mara Linden',
        ]);
    });

    it('keeps chips removable at the limit', () => {
        const { input, container } = render({ value: ['mara', 'pavel', 'hannah'], max: 3 });
        expect(input().hasAttribute('readonly')).toBe(true);
        expect(input().getAttribute('placeholder')).toBe('Limit reached');
        expect(removeButtons()).toHaveLength(3);
        const reason = container.querySelector('[data-slot="multi-select-reason"]')!;
        expect(reason.textContent).toBe('Up to 3. Remove one to choose another.');
        expect(input().getAttribute('aria-describedby')).toContain(reason.id);
        fireEvent.click(input());
        expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('shuts the picker and says why when the limit is reached', async () => {
        const { input } = render({ value: ['mara'], max: 2 });
        pick(input(), 'Pavel Idris');
        await wait();
        expect(screen.queryByRole('listbox')).toBeNull();
        expect(screen.getByRole('status').textContent).toBe(
            'Pavel Idris added. 2 chosen. Up to 2. Remove one to choose another.',
        );
    });

    it('takes the caller reason in place of the limit', () => {
        const { input, container } = render({
            value: ['mara'],
            pickerDisabled: true,
            pickerDisabledReason: 'Assign mechanics once the job is booked.',
        });
        expect(container.querySelector('[data-slot="multi-select-reason"]')?.textContent).toBe(
            'Assign mechanics once the job is booked.',
        );
        expect(input().hasAttribute('readonly')).toBe(true);
        expect(removeButtons()).toHaveLength(1);
    });

    it('hands focus to the next chip, and to the input after the last chip', async () => {
        const { input } = render({ value: ['mara', 'pavel'] });
        const first = screen.getByRole('button', { name: 'Remove Mara Linden' });
        first.focus();
        fireEvent.click(first);
        await wait();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Pavel Idris');
        fireEvent.click(screen.getByRole('button', { name: 'Remove Pavel Idris' }));
        await wait();
        expect(document.activeElement).toBe(input());
    });

    it('removes a chip on Delete and Backspace on its button', () => {
        const { onValueChange } = render({ value: ['mara', 'pavel'] });
        fireEvent.keyDown(screen.getByRole('button', { name: 'Remove Pavel Idris' }), {
            key: 'Delete',
        });
        expect(onValueChange).toHaveBeenLastCalledWith(['mara']);
        fireEvent.keyDown(screen.getByRole('button', { name: 'Remove Mara Linden' }), {
            key: 'Backspace',
        });
        expect(onValueChange).toHaveBeenLastCalledWith([]);
    });

    it('removes the last chip on Backspace in an empty query', () => {
        const { input, onValueChange } = render({ value: ['mara', 'pavel'] });
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(onValueChange).toHaveBeenLastCalledWith(['mara']);
    });

    it('leaves the chips alone on Backspace while a query is typed', () => {
        const { input, onValueChange } = render({ value: ['mara'] });
        fireEvent.change(input(), { target: { value: 'pa' } });
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('moves to the last remove button on ArrowLeft, and across the chips with the arrows', () => {
        const { input } = render({ value: ['mara', 'pavel'] });
        input().focus();
        fireEvent.keyDown(input(), { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Pavel Idris');
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Mara Linden');
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Mara Linden');
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(input());
    });

    it('keeps a value the options do not hold', () => {
        const { container } = render({
            value: ['mara', 'gone'],
            missingLabel: (id: string) => `${id} (no longer on the team)`,
        });
        const chip = container.querySelectorAll('[data-slot="chip"]')[1]!;
        expect(chip.textContent).toContain('gone (no longer on the team)');
        expect(chip.className).toContain('italic');
        cleanup();
        const bare = render({ value: ['gone'] });
        expect(bare.container.querySelector('[data-slot="chip"]')?.textContent).toContain('gone');
    });

    describe('selectedOptions', () => {
        const known = [
            { value: 'ines', label: 'Ines Varga', avatar: { initials: 'IV' } },
            { value: 'mara', label: 'An older name' },
        ];

        it('draws a chosen value found there as an ordinary chip, and lists none of them', () => {
            const { container } = render({
                value: ['ines', 'gone'],
                selectedOptions: known,
                missingLabel: (id: string) => `${id} (missing)`,
                serverFilter: true,
            });
            const [held, missing] = Array.from(container.querySelectorAll('[data-slot="chip"]'));
            expect(held!.querySelector('[data-slot="chip-label"]')?.textContent).toBe('Ines Varga');
            expect(held!.className).not.toContain('italic');
            expect(held!.textContent).toContain('IV');
            expect(missing!.textContent).toContain('gone (missing)');
            expect(missing!.className).toContain('italic');
            fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
            const listed = screen.getAllByRole('option').map((o) => o.textContent);
            expect(listed.length).toBeGreaterThan(0);
            expect(listed.join()).not.toContain('Ines Varga');
        });

        it('lets options win where both hold the value', () => {
            const { container } = render({ value: ['mara'], selectedOptions: known });
            expect(container.querySelector('[data-slot="chip-label"]')?.textContent).toBe(
                'Mara Linden',
            );
        });

        it('announces a removal by the label it holds', async () => {
            const { container } = render({ value: ['ines'], selectedOptions: known });
            fireEvent.click(container.querySelector('li button')!);
            await waitFor(() =>
                expect(container.querySelector('[role="status"]')?.textContent).toContain(
                    'Ines Varga',
                ),
            );
        });
    });

    it('folds past maxVisible', () => {
        const { container } = render({
            value: ['mara', 'tomas', 'pavel', 'hannah'],
            maxVisible: 2,
        });
        expect(
            Array.from(container.querySelectorAll('[data-slot="chip-label"]')).map(
                (c) => c.textContent,
            ),
        ).toEqual(['Mara Linden', 'Tomás Oyelaran', '+2 more']);
        const toggle = screen.getByRole('button', { name: 'Show 2 more chosen' });
        expect(toggle.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(toggle);
        expect(container.querySelectorAll('li [data-slot="chip-label"]')).toHaveLength(4);
        expect(
            screen.getByRole('button', { name: 'Show fewer' }).getAttribute('aria-pressed'),
        ).toBe('true');
    });

    it('disables everything when disabled', () => {
        const { input, container } = render({ value: ['mara'], disabled: true });
        expect(removeButtons()).toHaveLength(0);
        expect(input().disabled).toBe(true);
        const box = container.querySelector('[data-slot="multi-select-box"]')!;
        expect(box.className).toContain('opacity-50');
        fireEvent.click(box);
        expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('reads only', () => {
        const { input, container, onValueChange } = render({
            value: ['mara', 'pavel'],
            readonly: true,
        });
        expect(removeButtons()).toHaveLength(0);
        const box = container.querySelector('[data-slot="multi-select-box"]')!;
        expect(box.className).toContain('border-dashed');
        expect(box.className).not.toContain('opacity-50');
        expect(input().hasAttribute('readonly')).toBe(true);
        expect(input().disabled).toBe(false);
        fireEvent.click(input());
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        expect(screen.queryByRole('listbox')).toBeNull();
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(onValueChange).not.toHaveBeenCalled();
        expect(container.querySelector('[data-slot="multi-select-reason"]')).toBeNull();
    });

    it('names the chip list', () => {
        render({ value: ['mara', 'pavel', 'hannah'] });
        expect(screen.getByRole('list', { name: 'Chosen: 3' })).toBeTruthy();
        cleanup();
        render({ value: ['mara'], listLabel: 'Chosen mechanics' });
        expect(screen.getByRole('list', { name: 'Chosen mechanics: 1' })).toBeTruthy();
    });

    it('announces added and removed', async () => {
        const { input } = render({ value: ['mara'] });
        pick(input(), 'Hannah Voss');
        await wait();
        expect(screen.getByRole('status').textContent).toBe('Hannah Voss added. 2 chosen.');
        fireEvent.click(screen.getByRole('button', { name: 'Remove Mara Linden' }));
        await wait();
        expect(screen.getByRole('status').textContent).toBe('Mara Linden removed. 1 chosen.');
    });

    it('binds a form field attrs', () => {
        const { container } = mount(
            <FormField label="Mechanics" error="Choose at least one." required>
                {({ attrs }) => (
                    <MultiSelect {...attrs} value={[]} options={mechanics} className="w-64" />
                )}
            </FormField>,
        );
        const input = container.querySelector('[data-slot="multi-select-input"]')!;
        const label = container.querySelector('[data-slot="label"]')!;
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(input.id).toBeTruthy();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBeTruthy();
        expect(
            container.querySelector('[data-slot="multi-select-box"]')?.getAttribute('aria-invalid'),
        ).toBe('true');
        expect(container.querySelector('[data-slot="multi-select"]')?.className).toContain('w-64');
    });

    it('fades a disabled row but not its description', () => {
        const { input, onValueChange } = render();
        fireEvent.click(input());
        const row = option('Jonas Brandt');
        expect(row.getAttribute('aria-disabled')).toBe('true');
        expect(row.className).not.toContain('opacity-50');
        expect(row.querySelector('[data-slot="multi-select-box-tick"]')?.className).toContain(
            'opacity-50',
        );
        const description = document.getElementById(row.getAttribute('aria-describedby')!)!;
        expect(description.textContent).toBe('On holiday until 6 January');
        expect(description.className).not.toContain('opacity-50');
        fireEvent.click(row);
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('draws an avatar in the chip', () => {
        const { container } = render({ value: ['tomas'] });
        const avatar = container.querySelector('[data-slot="chip"] [data-slot="record-avatar"]')!;
        expect(avatar.textContent).toBe('TO');
        expect(avatar.className).toContain('size-[18px]');
    });

    it('groups the rows under their headings', () => {
        const { input } = render();
        fireEvent.click(input());
        expect(
            screen
                .getAllByRole('group')
                .map(
                    (g) =>
                        g.getAttribute('aria-label') ??
                        document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent,
                ),
        ).toEqual(['Bench', 'Front desk']);
    });

    it('emits search debounced with serverFilter', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const { input } = render({ serverFilter: true, onSearch });
        fireEvent.change(input(), { target: { value: 'ma' } });
        fireEvent.change(input(), { target: { value: 'mar' } });
        expect(onSearch).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(260);
        });
        expect(onSearch).toHaveBeenCalledTimes(1);
        expect(onSearch).toHaveBeenCalledWith('mar');
    });

    it('offers the create row', () => {
        const onCreate = vi.fn();
        const { input } = render({ creatable: true, onCreate });
        fireEvent.change(input(), { target: { value: 'Ilse Okafor' } });
        expect(screen.getAllByRole('option').at(-1)?.textContent).toContain('Create “Ilse Okafor”');
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        fireEvent.keyDown(input(), { key: 'Enter' });
        expect(onCreate).toHaveBeenCalledWith('Ilse Okafor');
    });

    it('reports no search for the old term after a create inside the window', () => {
        vi.useFakeTimers();
        const onCreate = vi.fn();
        const onSearch = vi.fn();
        const { input } = render({ creatable: true, serverFilter: true, onCreate, onSearch });
        fireEvent.change(input(), { target: { value: 'Ilse Okafor' } });
        // The list is the caller's under `serverFilter`, so the create row is the last one.
        fireEvent.keyDown(input(), { key: 'ArrowUp' });
        fireEvent.keyDown(input(), { key: 'Enter' });
        act(() => {
            vi.advanceTimersByTime(260);
        });
        expect(onCreate).toHaveBeenCalledWith('Ilse Okafor');
        expect(onSearch).not.toHaveBeenCalled();
    });

    it('still reports the term a pick keeps, since a pick leaves the term in place', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const { input } = render({ serverFilter: true, onSearch });
        fireEvent.change(input(), { target: { value: 'Mara' } });
        fireEvent.click(option('Mara Linden'));
        act(() => {
            vi.advanceTimersByTime(260);
        });
        expect(onSearch).toHaveBeenCalledTimes(1);
        expect(onSearch).toHaveBeenCalledWith('Mara');
    });

    it('offers no create row for a term that names an option, folded as the search folds', () => {
        const { input } = render({
            creatable: true,
            options: [...mechanics, { value: 'jorg', label: 'Jörg Weißmann' }],
        });
        for (const term of ['tomas oyelaran', 'JORG WEISSMANN', ' jörg weißmann ']) {
            fireEvent.change(input(), { target: { value: term } });
            expect(document.body.textContent, term).not.toContain('Create “');
        }
        // `oe` is no fold of `ö`, so a near name is still offered.
        fireEvent.change(input(), { target: { value: 'joerg weissmann' } });
        expect(document.body.textContent).toContain('Create “joerg weissmann”');
    });

    it('draws the loading line and the empty line', () => {
        const { input } = render({ loading: true });
        fireEvent.click(input());
        expect(screen.getByRole('listbox').textContent).toBe('Loading…');
        cleanup();
        const empty = render({ emptyText: 'No mechanic by that name.' });
        fireEvent.change(empty.input(), { target: { value: 'zz' } });
        expect(screen.getByRole('listbox').textContent).toBe('No mechanic by that name.');
    });

    it('keeps its own value without one given', () => {
        mount(<MultiSelect options={mechanics} defaultValue={['mara']} />);
        expect(screen.getByRole('list', { name: 'Chosen: 1' })).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Remove Mara Linden' }));
        expect(screen.queryByRole('list')).toBeNull();
    });

    describe('after the review', () => {
        const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            act(() => {
                el.dispatchEvent(event);
            });
            return event;
        };

        it('closes the list and keeps a Dialog open on one Escape, and closes it on the next', async () => {
            const asked: boolean[] = [];
            function InDialog() {
                const [open, setOpen] = useState(true);
                const [value, setValue] = useState<string[]>([]);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            asked.push(next);
                            setOpen(next);
                        }}
                        title="Job"
                    >
                        <MultiSelect value={value} onValueChange={setValue} options={mechanics} />
                    </Dialog>
                );
            }
            mount(<InDialog />);
            await wait(20);
            const input = () =>
                document.querySelector<HTMLInputElement>('[data-slot="multi-select-input"]')!;
            press(input(), 'ArrowDown');
            await wait(20);
            expect(screen.getByRole('listbox')).toBeTruthy();
            press(input(), 'Escape');
            await wait(20);
            expect(screen.queryByRole('listbox')).toBeNull();
            expect(asked).toEqual([]);
            press(input(), 'Escape');
            await wait(20);
            expect(asked).toEqual([false]);
        });

        it('unfolds on the first Backspace and removes only a chip that can be seen', async () => {
            const { input, onValueChange, container } = render({
                value: ['mara', 'tomas', 'pavel'],
                maxVisible: 1,
            });
            press(input(), 'Backspace');
            await wait();
            expect(onValueChange).not.toHaveBeenCalled();
            expect(container.querySelectorAll('li [data-slot="chip-label"]')).toHaveLength(3);
            expect(screen.getByRole('status').textContent).toBe(
                'All chosen are shown: 3. Backspace again removes Pavel Idris.',
            );
            press(input(), 'Backspace');
            expect(onValueChange).toHaveBeenLastCalledWith(['mara', 'tomas']);
        });

        it('removes one chip per press of a held Backspace, and ticks once on a held Enter', () => {
            const { input, onValueChange } = render({ value: ['mara', 'tomas'] });
            press(input(), 'Backspace');
            press(input(), 'Backspace', { repeat: true });
            press(input(), 'Backspace', { repeat: true });
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith(['mara']);
            press(input(), 'ArrowDown');
            press(input(), 'ArrowDown');
            press(input(), 'ArrowDown');
            press(input(), 'Enter');
            press(input(), 'Enter', { repeat: true });
            expect(onValueChange).toHaveBeenCalledTimes(2);
            expect(onValueChange).toHaveBeenLastCalledWith(['mara', 'pavel']);
        });

        it('keeps a ticked row second line in the muted ink the page draws', () => {
            const { input } = render({ value: ['mara'] });
            fireEvent.click(input());
            const description = option('Mara Linden').querySelector('[id$="-description"]')!;
            expect(description.className).toContain('text-muted-foreground');
            expect(description.className).not.toContain('group-aria-selected/option:');
        });

        it('draws no chevron when read only or disabled, and no placeholder when read only', () => {
            const view = render({ value: ['mara'], readonly: true, placeholder: 'Add a mechanic' });
            expect(view.container.querySelector('[data-chevron]')).toBeNull();
            expect(view.input().hasAttribute('placeholder')).toBe(false);
            cleanup();
            const off = render({ value: ['mara'], disabled: true, placeholder: 'Add a mechanic' });
            expect(off.container.querySelector('[data-chevron]')).toBeNull();
            expect(off.input().getAttribute('placeholder')).toBe('Add a mechanic');
        });

        it('says the limit is reached only at the limit', () => {
            const shut = render({ pickerDisabled: true, placeholder: 'Add a mechanic' });
            expect(shut.input().getAttribute('placeholder')).toBe('Add a mechanic');
            cleanup();
            const full = render({ value: ['mara'], max: 1 });
            expect(full.input().getAttribute('placeholder')).toBe('Limit reached');
        });

        it('draws a value that holds one id twice without a duplicate key', () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                render({ value: ['mara', 'mara'] });
                expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/);
                expect(removeButtons()).toHaveLength(2);
            } finally {
                errors.mockRestore();
            }
        });

        it('keeps the fold toggle of a disabled field at the field fade alone', () => {
            const { container } = render({
                value: ['mara', 'tomas', 'pavel'],
                maxVisible: 1,
                disabled: true,
            });
            const toggle = screen.getByRole('button', { name: 'Show 2 more chosen' });
            expect(toggle.hasAttribute('disabled')).toBe(false);
            fireEvent.click(toggle);
            expect(container.querySelectorAll('li [data-slot="chip-label"]')).toHaveLength(3);
        });

        it('names the list by the field aria-label when no label element names it', () => {
            const { input } = render({ 'aria-label': 'Mechanics' });
            fireEvent.click(input());
            expect(screen.getByRole('listbox').getAttribute('aria-label')).toBe('Mechanics');
        });

        it('closes the list when ArrowLeft leaves the input for a chip, and on Escape there', () => {
            const { input } = render({ value: ['mara'] });
            fireEvent.click(input());
            expect(screen.getByRole('listbox')).toBeTruthy();
            press(input(), 'ArrowLeft');
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove Mara Linden');
            expect(screen.queryByRole('listbox')).toBeNull();
            fireEvent.click(input());
            const button = screen.getByRole('button', { name: 'Remove Mara Linden' });
            button.focus();
            expect(press(button, 'Escape').defaultPrevented).toBe(true);
            expect(screen.queryByRole('listbox')).toBeNull();
        });

        it('runs a consumer onKeyDown and onChange first, and hands its ref the input', () => {
            const order: string[] = [];
            const ref = createRef<HTMLInputElement>();
            const { input } = render({
                ref,
                onKeyDown: (event) => order.push(`key ${String(event.defaultPrevented)}`),
                onChange: () => order.push('change'),
            });
            expect(ref.current).toBe(input());
            fireEvent.keyDown(input(), { key: 'ArrowDown' });
            fireEvent.change(input(), { target: { value: 'ma' } });
            expect(order).toEqual(['key false', 'change']);
            expect(screen.getByRole('listbox')).toBeTruthy();
        });

        it('closes the list when the picker is shut while it is open', () => {
            function Shut() {
                const [shut, setShut] = useState(false);
                return (
                    <>
                        <button type="button" onClick={() => setShut(true)}>
                            shut
                        </button>
                        <MultiSelect options={mechanics} pickerDisabled={shut} />
                    </>
                );
            }
            const { container } = mount(<Shut />);
            const field = container.querySelector<HTMLInputElement>(
                '[data-slot="multi-select-input"]',
            )!;
            fireEvent.click(field);
            expect(screen.getByRole('listbox')).toBeTruthy();
            fireEvent.click(screen.getByRole('button', { name: 'shut' }));
            expect(screen.queryByRole('listbox')).toBeNull();
        });

        it('takes no readOnly, because the field spells it readonly', () => {
            // @ts-expect-error The DOM spelling would be overwritten by the field's own.
            const { input } = render({ readOnly: true, value: ['mara'] });
            expect(removeButtons()).toHaveLength(1);
            expect(input().hasAttribute('readonly')).toBe(false);
        });

        it('draws what a controlled parent keeps when it refuses a change', () => {
            const onValueChange = vi.fn();
            mount(
                <MultiSelect options={mechanics} value={['mara']} onValueChange={onValueChange} />,
            );
            fireEvent.click(screen.getByRole('button', { name: 'Remove Mara Linden' }));
            expect(onValueChange).toHaveBeenCalledWith([]);
            expect(screen.getByRole('button', { name: 'Remove Mara Linden' })).toBeTruthy();
        });

        it('closes the list from a chip on one Escape inside a Dialog, and the dialog next', async () => {
            const asked: boolean[] = [];
            function InDialog() {
                const [open, setOpen] = useState(true);
                const [value, setValue] = useState<string[]>(['mara']);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            asked.push(next);
                            setOpen(next);
                        }}
                        title="Job"
                    >
                        <MultiSelect value={value} onValueChange={setValue} options={mechanics} />
                    </Dialog>
                );
            }
            mount(<InDialog />);
            await wait(20);
            const input = () =>
                document.querySelector<HTMLInputElement>('[data-slot="multi-select-input"]')!;
            press(input(), 'ArrowDown');
            await wait(20);
            expect(screen.getByRole('listbox')).toBeTruthy();
            const chip = screen.getByRole('button', { name: 'Remove Mara Linden' });
            act(() => chip.focus());
            press(chip, 'Escape');
            await wait(20);
            expect(screen.queryByRole('listbox')).toBeNull();
            expect(asked).toEqual([]);
            press(chip, 'Escape');
            await wait(20);
            expect(asked).toEqual([false]);
        });
    });
});

describe('MultiSelect types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role or autoComplete, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof MultiSelect>[0]>[] = [
            // @ts-expect-error — the input writes its own `role`
            { role: 'textbox' },
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
        ];
        expect(written).toHaveLength(2);
    });
});
