import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { FormField } from '../form-field';
import { SelectField } from './SelectField';
import type { SelectFieldOption } from './types';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const sizes: readonly SelectFieldOption[] = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
    { value: 'xl', label: 'XL', disabled: true },
];

/** The engine mounts the list on a layout effect and positions it on another turn. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const trigger = (): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>('[data-slot="select-trigger"]')!;
const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];

/** A pointer press on the trigger, the event the engine opens on. */
async function open(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

async function choose(name: string): Promise<void> {
    await open();
    fireEvent.click(screen.getByRole('option', { name }));
    await settle();
}

const kinds: readonly SelectFieldOption[] = [
    { value: 'service', label: 'Full service', group: 'Workshop' },
    { value: 'note', label: 'Counter note' },
    { value: 'sale', label: 'Part sale', group: 'Shop' },
    { value: 'repair', label: 'Repair', group: 'Workshop' },
    { value: 'call', label: 'Phone call', group: '' },
    { value: '', label: 'Never drawn', group: 'Nothing' },
];

/** The open list as its runs: each heading (or `null`) with its rows. */
const runs = () => {
    const runOf = (row: HTMLElement) => row.parentElement!;
    return [...new Set(options().map(runOf))].map((run) => ({
        heading: run.querySelector('[data-slot="select-label"]')?.textContent?.trim() ?? null,
        rows: [...run.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim()),
    }));
};

describe('SelectField', () => {
    it('draws one tag as a full-width select', () => {
        render(<SelectField options={sizes} />);
        const classes = trigger().className.split(/\s+/);
        expect(classes).toContain('w-full');
        expect(classes).not.toContain('w-fit');
    });

    it('lists the options and chooses one', async () => {
        const onValueChange = vi.fn();
        render(<SelectField options={sizes} onValueChange={onValueChange} />);
        await choose('Medium');
        expect(onValueChange.mock.calls).toEqual([['m']]);
    });

    describe('groups', () => {
        it('draws one labelled group per heading, and the rest as one run', async () => {
            render(<SelectField options={kinds} />);
            await open();
            expect(runs()).toEqual([
                { heading: 'Workshop', rows: ['Full service', 'Repair'] },
                { heading: null, rows: ['Counter note', 'Phone call'] },
                { heading: 'Shop', rows: ['Part sale'] },
            ]);
            const groups = [...document.body.querySelectorAll('[role="group"]')];
            expect(
                groups.map(
                    (g) => document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent,
                ),
            ).toEqual(['Workshop', 'Shop']);
        });

        it('draws no group and no wrapper where no option has one', async () => {
            render(<SelectField options={sizes} />);
            await open();
            expect(document.body.querySelector('[role="group"]')).toBeNull();
            expect(options()[0]!.parentElement!.hasAttribute('data-position')).toBe(true);
        });

        it('keeps the empty entry first, beside a leading group and in a leading run', async () => {
            render(<SelectField options={kinds} emptyLabel="All" />);
            await open();
            expect(options()[0]!.textContent?.trim()).toBe('All');
            expect(runs()[0]).toEqual({ heading: null, rows: ['All'] });
        });

        it('puts the empty entry into a leading run', async () => {
            render(<SelectField options={[kinds[1]!, kinds[0]!]} emptyLabel="All" />);
            await open();
            expect(runs()[0]).toEqual({ heading: null, rows: ['All', 'Counter note'] });
        });

        it('walks and types ahead over the list as it is drawn', async () => {
            render(<SelectField options={kinds} />);
            await open();
            const press = async (key: string) => {
                document.activeElement!.dispatchEvent(
                    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
                );
                await settle();
                return document.activeElement?.textContent?.trim();
            };
            expect(await press('Home')).toBe('Full service');
            expect(await press('ArrowDown')).toBe('Repair');
            expect(await press('ArrowDown')).toBe('Counter note');
            expect(await press('p')).toBe('Phone call');
        });

        it('chooses an option of a group and submits it with a form', async () => {
            const onValueChange = vi.fn();
            render(
                <SelectField
                    options={kinds}
                    emptyLabel="All"
                    name="kind"
                    onValueChange={onValueChange}
                />,
            );
            await choose('Repair');
            expect(onValueChange.mock.calls).toEqual([['repair']]);
            const native = document.body.querySelector<HTMLSelectElement>('select[name="kind"]')!;
            expect(native.value).toBe('repair');
            expect(trigger().textContent?.trim()).toBe('Repair');
        });
    });

    it("shows the chosen option's current words after a rename under the same value", async () => {
        const renamed = sizes.map((o) => (o.value === 'm' ? { ...o, label: 'Medium frame' } : o));
        const { rerender } = render(<SelectField options={sizes} value="m" />);
        await settle();
        expect(trigger().textContent?.trim()).toBe('Medium');
        trigger().focus();
        rerender(<SelectField options={renamed} value="m" />);
        await settle();
        expect(trigger().textContent?.trim()).toBe('Medium frame');
        expect(document.activeElement).toBe(trigger());
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('renames the trigger while the list is open, and keeps it open', async () => {
        const renamed = sizes.map((o) => (o.value === 'm' ? { ...o, label: 'Medium frame' } : o));
        const { rerender } = render(<SelectField options={sizes} value="m" />);
        await open();
        const focused = document.activeElement;
        rerender(<SelectField options={renamed} value="m" />);
        await settle();
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(screen.getByRole('option', { name: 'Medium frame' })).toBeTruthy();
        expect(document.activeElement).toBe(focused);
        expect(trigger().querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Medium frame',
        );
    });

    it('renames the trigger of a field that keeps its own value', async () => {
        const renamed = sizes.map((o) => (o.value === 'l' ? { ...o, label: 'Large frame' } : o));
        const { rerender } = render(<SelectField options={sizes} />);
        await choose('Large');
        rerender(<SelectField options={renamed} />);
        await settle();
        expect(trigger().textContent?.trim()).toBe('Large frame');
    });

    it('shows the placeholder for a chosen option whose label is empty', async () => {
        const blank = sizes.map((o) => (o.value === 'm' ? { ...o, label: '' } : o));
        render(<SelectField options={blank} value="m" placeholder="Frame size" />);
        await settle();
        expect(trigger().textContent?.trim()).toBe('Frame size');
    });

    it('draws a disabled option disabled', async () => {
        render(<SelectField options={sizes} />);
        await open();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'Small',
            'Medium',
            'Large',
            'XL',
        ]);
        expect(screen.getByRole('option', { name: 'XL' }).getAttribute('aria-disabled')).toBe(
            'true',
        );
    });

    it("uses the label contract's placeholder", () => {
        const { unmount } = render(
            <UiLabelsProvider labels={{ selectPlaceholder: 'Pick a size…' }}>
                <SelectField options={sizes} />
            </UiLabelsProvider>,
        );
        expect(trigger().textContent).toBe('Pick a size…');
        unmount();
        render(<SelectField options={sizes} />);
        expect(trigger().textContent).toBe('Select…');
    });

    it('takes a placeholder of its own', () => {
        render(<SelectField options={sizes} placeholder="Frame size" />);
        expect(trigger().textContent).toBe('Frame size');
    });

    it('does not draw an option with an empty value', async () => {
        render(<SelectField options={[{ value: '', label: 'None' }, ...sizes]} />);
        await open();
        expect(options().map((o) => o.textContent?.trim())).not.toContain('None');
        expect(options()).toHaveLength(4);
    });

    it('lands id, aria-describedby and aria-invalid on the trigger', () => {
        const { container } = render(
            <FormField
                label="Frame size"
                error="Choose a size."
                note="Measured from the seat tube."
            >
                {({ id, describedBy }) => (
                    <SelectField
                        id={id}
                        aria-describedby={describedBy}
                        aria-invalid="true"
                        options={sizes}
                    />
                )}
            </FormField>,
        );
        const button = trigger();
        expect(screen.getByRole('combobox', { name: 'Frame size' })).toBe(button);
        const described = button.getAttribute('aria-describedby')!.split(' ');
        const texts = described.map((id) => document.getElementById(id)?.textContent?.trim());
        expect(texts).toEqual(['Measured from the seat tube.', 'Choose a size.']);
        expect(button.getAttribute('aria-invalid')).toBe('true');
        expect(button.className.split(/\s+/)).toContain('aria-invalid:border-destructive');
        expect(container.querySelectorAll('[aria-invalid]')).toHaveLength(1);
    });

    it('disables the trigger', () => {
        render(<SelectField options={sizes} disabled />);
        expect(trigger().disabled).toBe(true);
    });

    it('keeps a value the options do not hold', async () => {
        const onValueChange = vi.fn();
        render(
            <SelectField
                options={sizes}
                value="xxl"
                placeholder="Frame size"
                onValueChange={onValueChange}
            />,
        );
        await settle();
        expect(onValueChange).not.toHaveBeenCalled();
        // The placeholder's words, as the Vue field shows them; the trigger is not marked as
        // showing a placeholder, because a value is held.
        expect(document.querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Frame size',
        );
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);
    });

    it('keeps a starting value the options do not hold, and shows a chosen one after it', async () => {
        render(<SelectField options={sizes} defaultValue="xxl" placeholder="Frame size" />);
        await settle();
        expect(document.querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Frame size',
        );
        await choose('Large');
        expect(trigger().textContent).toBe('Large');
    });

    it('keeps its own value when uncontrolled', async () => {
        render(<SelectField options={sizes} />);
        await choose('Large');
        expect(trigger().textContent).toBe('Large');
    });

    it('follows a parent that owns the value', async () => {
        let seen = '';
        function Host() {
            const [value, setValue] = useState('s');
            seen = value;
            return <SelectField options={sizes} value={value} onValueChange={setValue} />;
        }
        render(<Host />);
        expect(trigger().textContent).toBe('Small');
        await choose('Medium');
        expect(seen).toBe('m');
        expect(trigger().textContent).toBe('Medium');
    });

    it('submits through name', async () => {
        render(
            <form>
                <SelectField options={sizes} name="frame" defaultValue="l" required />
            </form>,
        );
        await settle();
        const form = document.querySelector('form')!;
        expect(new FormData(form).get('frame')).toBe('l');
        expect(form.querySelector('select')?.required).toBe(true);
    });

    it('merges a consumer class on the trigger', () => {
        render(<SelectField options={sizes} className="w-64" />);
        const classes = trigger().className.split(/\s+/);
        expect(classes).toContain('w-64');
        expect(classes).not.toContain('w-full');
    });

    it('takes the small size', () => {
        render(<SelectField options={sizes} size="sm" />);
        expect(trigger().getAttribute('data-size')).toBe('sm');
    });

    it('follows the documented test path', async () => {
        const onValueChange = vi.fn();
        render(
            <FormField label="Frame size">
                {({ id, describedBy }) => (
                    <SelectField
                        id={id}
                        aria-describedby={describedBy}
                        options={sizes}
                        onValueChange={onValueChange}
                    />
                )}
            </FormField>,
        );
        // Find the trigger by its role and name, open it with a pointer press, press the option.
        fireEvent.pointerDown(screen.getByRole('combobox', { name: 'Frame size' }), {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        fireEvent.click(await screen.findByRole('option', { name: 'Medium' }));
        expect(onValueChange).toHaveBeenCalledWith('m');
    });
});

describe('SelectField emptyLabel', () => {
    const categories: readonly SelectFieldOption[] = [
        { value: 'tyres', label: 'Tyres' },
        { value: 'brakes', label: 'Brakes' },
        { value: 'drivetrain', label: 'Drivetrain' },
    ];
    const SENTINEL = '__brix-select-empty-entry__';

    it('draws a leading entry with the label', async () => {
        render(<SelectField options={categories} emptyLabel="All" />);
        await open();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'All',
            'Tyres',
            'Brakes',
            'Drivetrain',
        ]);
    });

    it.each([
        ['no value', undefined],
        ['null', null],
        ["''", ''],
    ])('shows the entry, checked, while the value is %s', async (_, value) => {
        render(<SelectField options={categories} emptyLabel="All" value={value} />);
        await settle();
        expect(document.querySelector('[data-slot="select-value"]')!.textContent).toBe('All');
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);
        await open();
        expect(screen.getByRole('option', { name: 'All' }).getAttribute('aria-selected')).toBe(
            'true',
        );
        expect(screen.getByRole('option', { name: 'Tyres' }).getAttribute('aria-selected')).toBe(
            'false',
        );
    });

    it('reports null for the entry', async () => {
        const onValueChange = vi.fn();
        render(
            <SelectField
                options={categories}
                emptyLabel="All"
                value="tyres"
                onValueChange={onValueChange}
            />,
        );
        await choose('All');
        expect(onValueChange.mock.calls).toEqual([[null]]);
    });

    it('returns to the entry when uncontrolled', async () => {
        const onValueChange = vi.fn();
        render(<SelectField options={categories} emptyLabel="All" onValueChange={onValueChange} />);
        await choose('Brakes');
        expect(trigger().textContent).toBe('Brakes');
        await choose('All');
        expect(trigger().textContent).toBe('All');
        expect(onValueChange.mock.calls).toEqual([['brakes'], [null]]);
    });

    it('follows a parent that owns a nullable value', async () => {
        let seen: string | null = 'brakes';
        function Host() {
            const [value, setValue] = useState<string | null>('brakes');
            seen = value;
            return (
                <SelectField
                    options={categories}
                    emptyLabel="All"
                    value={value}
                    onValueChange={setValue}
                />
            );
        }
        render(<Host />);
        await settle();
        expect(trigger().textContent).toBe('Brakes');
        await choose('All');
        expect(seen).toBe(null);
        expect(trigger().textContent).toBe('All');
    });

    it("submits '' for the entry", async () => {
        render(
            <form>
                <SelectField options={categories} emptyLabel="All" name="category" />
            </form>,
        );
        await settle();
        const form = document.querySelector('form')!;
        expect(new FormData(form).getAll('category')).toEqual(['']);
        await choose('Drivetrain');
        expect(new FormData(form).getAll('category')).toEqual(['drivetrain']);
        await choose('All');
        expect(new FormData(form).getAll('category')).toEqual(['']);
        expect([...new FormData(form).values()]).toEqual(['']);
    });

    it('fires one named change on the form per choice, never the sentinel', async () => {
        const heard: [string, string][] = [];
        const native: [string, string][] = [];
        render(
            <form
                onChange={(event) => {
                    const target = event.target as unknown as HTMLSelectElement;
                    heard.push([target.name, target.value]);
                }}
            >
                <SelectField options={categories} emptyLabel="All" name="category" />
            </form>,
        );
        const form = document.querySelector('form')!;
        form.addEventListener('change', (event) => {
            const target = event.target as HTMLSelectElement;
            native.push([target.name, target.value]);
        });
        await settle();
        await choose('Brakes');
        await choose('All');
        const expected = [
            ['category', 'brakes'],
            ['category', ''],
        ];
        expect(heard).toEqual(expected);
        expect(native).toEqual(expected);
    });

    it('puts its native select back on its value after a form reset', async () => {
        render(
            <form>
                <SelectField options={categories} emptyLabel="All" name="category" value="brakes" />
            </form>,
        );
        await settle();
        const form = document.querySelector('form')!;
        act(() => form.reset());
        await settle();
        expect(new FormData(form).getAll('category')).toEqual(['brakes']);
        expect(trigger().textContent).toBe('Brakes');
    });

    it.each([
        ['undefined', undefined],
        ['null', null],
        ["''", ''],
    ])('shows the entry again when the value goes back to %s', async (_, empty) => {
        const { rerender } = render(
            <SelectField options={categories} emptyLabel="All" value="brakes" />,
        );
        await settle();
        expect(trigger().textContent).toBe('Brakes');
        // A choice the parent does not take, so the field's own mirror differs from the value.
        await choose('Tyres');
        expect(trigger().textContent).toBe('Brakes');
        rerender(<SelectField options={categories} emptyLabel="All" value={empty} />);
        await settle();
        expect(trigger().textContent).toBe('All');
    });

    it('keeps its own value under a wrapper that forwards an optional value', async () => {
        function Wrapper({ value }: { value?: string | null }) {
            return <SelectField options={categories} emptyLabel="All" value={value} />;
        }
        const { rerender } = render(<Wrapper />);
        await choose('Brakes');
        expect(trigger().textContent).toBe('Brakes');
        rerender(<Wrapper value="tyres" />);
        await settle();
        expect(trigger().textContent).toBe('Tyres');
        rerender(<Wrapper value={undefined} />);
        await settle();
        expect(trigger().textContent).toBe('All');
    });

    it('announces nothing for a refused or a repeated choice', async () => {
        const heard: string[] = [];
        render(
            <form
                onChange={(event) =>
                    heard.push((event.target as unknown as HTMLSelectElement).value)
                }
            >
                <SelectField options={categories} emptyLabel="All" name="fixed" value="brakes" />
                <SelectField options={categories} emptyLabel="Any" name="own" />
            </form>,
        );
        await settle();
        const [fixed, own] = [...document.querySelectorAll<HTMLElement>('[role="combobox"]')];
        const pick = async (field: HTMLElement, name: string): Promise<void> => {
            fireEvent.pointerDown(field, { button: 0, ctrlKey: false, pointerType: 'mouse' });
            await settle();
            fireEvent.click(screen.getByRole('option', { name }));
            await settle();
        };
        // The parent does not take the choice, so the value does not move.
        await pick(fixed!, 'Tyres');
        expect(heard).toEqual([]);
        await pick(own!, 'Brakes');
        await pick(own!, 'Brakes');
        expect(heard).toEqual(['brakes']);
    });

    it("lets the native select's own change reach the form once", async () => {
        const heard: string[] = [];
        const onValueChange = vi.fn();
        render(
            <form
                onChange={(event) =>
                    heard.push((event.target as unknown as HTMLSelectElement).value)
                }
            >
                <SelectField
                    options={categories}
                    emptyLabel="All"
                    name="category"
                    onValueChange={onValueChange}
                />
            </form>,
        );
        await settle();
        // What autofill does: the native select takes a value and fires its own change.
        const select = document.querySelector<HTMLSelectElement>('select[name="category"]')!;
        act(() => {
            fireEvent.change(select, { target: { value: 'tyres' } });
        });
        await settle();
        expect(heard).toEqual(['tyres']);
        expect(trigger().textContent).toBe('Tyres');
        expect(onValueChange.mock.calls).toEqual([['tyres']]);
    });

    it('reads no process environment on mount', () => {
        const real = globalThis.process;
        let reads = 0;
        globalThis.process = new Proxy(real, {
            get(target, key, receiver) {
                if (key === 'env') reads += 1;
                return Reflect.get(target, key, receiver) as unknown;
            },
        });
        try {
            render(<SelectField options={categories} emptyLabel="All" />);
            render(<SelectField options={categories} />);
        } finally {
            globalThis.process = real;
        }
        expect(reads).toBe(0);
    });

    it.each(['', '  '])('draws no entry for a blank label (%j)', async (emptyLabel) => {
        render(<SelectField options={categories} emptyLabel={emptyLabel} />);
        await open();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'Tyres',
            'Brakes',
            'Drivetrain',
        ]);
    });

    it('keeps the entry as mounted and warns once when emptyLabel comes or goes', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const { rerender } = render(<SelectField options={categories} emptyLabel="All" />);
        rerender(<SelectField options={categories} />);
        rerender(<SelectField options={categories} emptyLabel="Any" />);
        rerender(<SelectField options={categories} emptyLabel="" />);
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
        rerender(<SelectField options={categories} emptyLabel="Any" />);
        await open();
        expect(options()[0]!.textContent?.trim()).toBe('Any');
    });

    it('shows no sentinel outside a form', async () => {
        render(<SelectField options={categories} emptyLabel="All" name="category" />);
        await settle();
        expect(document.body.innerHTML).not.toContain(SENTINEL);
        await open();
        expect(document.body.innerHTML).not.toContain(SENTINEL);
    });

    it("keeps dropping an option whose value is ''", async () => {
        render(
            <SelectField
                options={[{ value: '', label: 'None' }, ...categories]}
                emptyLabel="All"
            />,
        );
        await open();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'All',
            'Tyres',
            'Brakes',
            'Drivetrain',
        ]);
    });

    it('types null into the value only with emptyLabel', () => {
        // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
        const plain = (value: string): void => void value;
        const nullable = (value: string | null): void => void value;
        const fine = [
            <SelectField key="a" options={categories} onValueChange={plain} />,
            <SelectField key="b" options={categories} emptyLabel="All" onValueChange={nullable} />,
            // @ts-expect-error — with `emptyLabel` the field reports `null`, which `plain` refuses
            <SelectField key="c" options={categories} emptyLabel="All" onValueChange={plain} />,
            // @ts-expect-error — without `emptyLabel` a `null` value is never reported, so refused
            <SelectField key="d" options={categories} value={null} />,
        ];
        expect(fine).toHaveLength(4);
    });
});

describe('SelectField without emptyLabel', () => {
    /** The page's markup with the engine's counted ids taken out. */
    const markup = (): string => document.body.innerHTML.replace(/radix-[^"\s]+/g, 'radix-N');

    it('draws the markup it drew before emptyLabel existed', async () => {
        // Taken from the field as it was before `emptyLabel`: no node or attribute more.
        render(
            <form>
                <SelectField options={sizes} name="frame" defaultValue="m" />
            </form>,
        );
        await settle();
        expect(markup()).toMatchInlineSnapshot(
            `"<div><form><button type="button" role="combobox" aria-expanded="false" aria-autocomplete="none" dir="ltr" data-state="closed" data-slot="select-trigger" data-size="default" class="border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&amp;_svg:not([class*=size-])]:size-4 flex items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 w-full"><span data-slot="select-value" style="pointer-events: none;">Medium</span><span class="text-muted-foreground pointer-events-none inline-flex" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m6 9 6 6 6-6"></path></svg></span></button><select aria-hidden="true" tabindex="-1" name="frame" style="position: absolute; border: 0px; width: 1px; height: 1px; padding: 0px; margin: -1px; overflow: hidden; clip: rect(0px, 0px, 0px, 0px); white-space: nowrap; word-wrap: normal;"><option value="s">Small</option><option value="m" selected="">Medium</option><option value="l">Large</option><option value="xl" disabled="">XL</option></select></form></div>"`,
        );
        await open();
        expect(
            document
                .querySelector('[role="listbox"]')!
                .innerHTML.replace(/radix-[^"\s]+/g, 'radix-N'),
        ).toMatchInlineSnapshot(
            `"<style>[data-radix-N data-radix-N"" role="presentation" data-position="item-aligned" class="data-[position=popper]:h-(--reka-select-trigger-height) data-[position=popper]:w-full data-[position=popper]:min-w-(--reka-select-trigger-width)" style="position: relative; flex: 1 1 0%; overflow-x: hidden; overflow-y: auto;"><div role="option" aria-labelledby="radix-N" aria-selected="false" data-state="unchecked" tabindex="-1" data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-radix-N""><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"></span><span id="radix-N" data-slot="select-item-text">Small</span></div><div role="option" aria-labelledby="radix-N" aria-selected="true" data-state="checked" tabindex="-1" data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-radix-N"" data-highlighted=""><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"><span aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 pointer-events-none"><path d="m5 12 5 5 9-10"></path></svg></span></span><span id="radix-N" data-slot="select-item-text">Medium</span></div><div role="option" aria-labelledby="radix-N" aria-selected="false" data-state="unchecked" tabindex="-1" data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-radix-N""><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"></span><span id="radix-N" data-slot="select-item-text">Large</span></div><div role="option" aria-labelledby="radix-N" aria-selected="false" data-state="unchecked" aria-disabled="true" data-disabled="" data-slot="select-item" class="focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&amp;_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0" data-radix-N""><span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"></span><span id="radix-N" data-slot="select-item-text">XL</span></div></div>"`,
        );
    });

    it('shows the placeholder for null, as for no value', async () => {
        // @ts-expect-error — a `null` value is typed only with `emptyLabel`; at run time it is empty
        render(<SelectField options={sizes} value={null} placeholder="Frame size" />);
        await settle();
        expect(document.querySelector('[data-slot="select-value"]')!.textContent).toBe(
            'Frame size',
        );
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
    });
});
