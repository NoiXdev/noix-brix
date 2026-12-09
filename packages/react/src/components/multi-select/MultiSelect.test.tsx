import { act, cleanup, fireEvent, render as mount, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
});
