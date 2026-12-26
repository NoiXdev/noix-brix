import { createRef, useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { MorphSelect } from './MorphSelect';
import type { MorphSelectProps } from './MorphSelect';

installDomShims();

type Related = { type: string; id: number } | null;

const types = [
    { value: 'customer', label: 'Customer' },
    { value: 'job', label: 'Repair job' },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

/** The engine mounts and unmounts the list across turns, and the search answers on a promise. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

const typeTrigger = (): HTMLButtonElement => screen.getByTestId('morph-type');
const entry = (): HTMLInputElement => screen.getByTestId('combobox-input');

/**
 * Picks a type the way a user does: opens the select from its own trigger with a pointer press,
 * then chooses the option by its visible label. The list is portalled to `document.body`, so the
 * option is looked up there.
 */
async function chooseType(label: string): Promise<void> {
    fireEvent.pointerDown(typeTrigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
    const option = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (el) => el.textContent?.trim() === label,
    );
    if (option === undefined) {
        throw new Error(`the open type select offers no option labelled "${label}"`);
    }
    fireEvent.click(option);
    await settle();
}

/** A parent that binds the model the way a form does, and reports every change it hears. */
function Bound({
    initial = null,
    changes,
    ...rest
}: {
    initial?: Related;
    changes?: (next: Related) => void;
} & Partial<MorphSelectProps>) {
    const [value, setValue] = useState<Related>(initial);
    return (
        <MorphSelect
            types={types}
            search={vi.fn().mockResolvedValue([])}
            {...rest}
            value={value}
            onValueChange={(next) => {
                changes?.(next);
                setValue(next);
            }}
        />
    );
}

describe('MorphSelect', () => {
    it('fetches options for the type chosen in the select, through the select', async () => {
        const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
        render(<MorphSelect value={null} types={types} search={search} />);

        await chooseType('Customer');

        expect(search).toHaveBeenCalledWith('customer', '');
        expect(typeTrigger().textContent).toContain('Customer');
    });

    it('shows an English type placeholder by default, not one language of the first consumer', () => {
        render(<MorphSelect value={null} types={types} search={vi.fn()} />);

        expect(typeTrigger().textContent).toContain('Choose a type…');
    });

    it('lets a caller override the type placeholder', () => {
        render(
            <MorphSelect value={null} types={types} search={vi.fn()} placeholder="Related to…" />,
        );

        expect(typeTrigger().textContent).toContain('Related to…');
    });

    it('defaults the entity Combobox placeholder to "Find an entry…"', () => {
        render(<MorphSelect value={null} types={types} search={vi.fn()} />);

        expect(entry().placeholder).toBe('Find an entry…');
    });

    it('lets a caller override the entity Combobox placeholder', () => {
        render(
            <MorphSelect
                value={null}
                types={types}
                search={vi.fn()}
                entityPlaceholder="Pick a customer…"
            />,
        );

        expect(entry().placeholder).toBe('Pick a customer…');
    });

    it('reports {type,id} when an entity is chosen', async () => {
        const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
        const changes = vi.fn();
        render(<Bound search={search} changes={changes} />);
        await chooseType('Customer');
        changes.mockClear();

        fireEvent.keyDown(entry(), { key: 'ArrowDown' });
        fireEvent.keyDown(entry(), { key: 'Enter' });

        expect(changes).toHaveBeenCalledTimes(1);
        expect(changes).toHaveBeenLastCalledWith({ type: 'customer', id: 7 });
    });

    it('reports null when the entity is cleared', () => {
        const onValueChange = vi.fn();
        render(
            <MorphSelect
                value={{ type: 'customer', id: 7 }}
                types={types}
                search={vi.fn()}
                initialOption={{ id: 7, label: 'Marta Lindqvist' }}
                onValueChange={onValueChange}
            />,
        );

        fireEvent.click(screen.getByLabelText('Clear selection'));

        expect(onValueChange).toHaveBeenLastCalledWith(null);
    });

    it('seeds the initial option label so the Combobox shows it without a search', () => {
        const search = vi.fn();
        render(
            <MorphSelect
                value={{ type: 'customer', id: 7 }}
                types={types}
                search={search}
                initialOption={{ id: 7, label: 'Marta Lindqvist' }}
            />,
        );

        expect(entry().value).toBe('Marta Lindqvist');
        expect(search).not.toHaveBeenCalled();
    });

    it('seeds the label when value and initialOption arrive after mount (async edit load)', () => {
        const search = vi.fn();
        const { rerender } = render(<MorphSelect value={null} types={types} search={search} />);
        expect(entry().value).toBe('');

        rerender(
            <MorphSelect
                value={{ type: 'customer', id: 7 }}
                types={types}
                search={search}
                initialOption={{ id: 7, label: 'Marta Lindqvist' }}
            />,
        );

        expect(entry().value).toBe('Marta Lindqvist');
        expect(search).not.toHaveBeenCalled();
    });

    it('keeps the newly chosen type after the reported null round-trips back through the parent (regression)', async () => {
        // A type change reports `null` by design (it clears the entity). A parent that binds the
        // value round-trips that null straight back in, and must not wipe the type just picked.
        const search = vi.fn().mockResolvedValue([{ id: 9, label: 'Job 4821: brake service' }]);
        const changes = vi.fn();
        render(<Bound initial={{ type: 'customer', id: 7 }} search={search} changes={changes} />);

        await chooseType('Repair job');

        expect(changes).toHaveBeenLastCalledWith(null);
        expect(typeTrigger().textContent).toContain('Repair job');

        fireEvent.keyDown(entry(), { key: 'ArrowDown' });
        fireEvent.keyDown(entry(), { key: 'Enter' });

        expect(changes).toHaveBeenLastCalledWith({ type: 'job', id: 9 });
    });

    it('names the entry combobox, which the field label cannot also name', () => {
        const search = vi.fn();
        const { unmount } = render(
            <MorphSelect
                value={null}
                types={types}
                search={search}
                entityLabel="Customer record"
            />,
        );
        expect(entry().getAttribute('aria-label')).toBe('Customer record');
        unmount();
        render(<MorphSelect value={null} types={types} search={search} />);
        expect(entry().getAttribute('aria-label')).toBe('Entry');
    });

    // Mounted through MorphSelect, because that is what a consumer mounts: a node that works on
    // the bare combobox and never arrives through its wrapper is the defect this guards.
    it('lets a consumer replace the entry clear glyph through MorphSelect', () => {
        const props = {
            value: { type: 'customer', id: 7 },
            types,
            search: vi.fn(),
            initialOption: { id: 7, label: 'Marta Lindqvist' },
        };
        const { unmount } = render(<MorphSelect {...props} />);
        expect(document.querySelector('[aria-label="Clear selection"] svg')).not.toBeNull();
        unmount();

        render(<MorphSelect {...props} clearIcon={<b data-testid="mine">x</b>} />);
        const button = screen.getByLabelText('Clear selection');
        expect(button.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(button.querySelector('svg')).toBeNull();
    });

    it('falls back to the own cross when the glyph is nothing', () => {
        render(
            <MorphSelect
                value={{ type: 'customer', id: 7 }}
                types={types}
                search={vi.fn()}
                initialOption={{ id: 7, label: 'Marta Lindqvist' }}
                clearIcon={false}
            />,
        );
        expect(document.querySelector('[aria-label="Clear selection"] svg')).not.toBeNull();
    });

    describe('with the keyboard', () => {
        it('chooses an entity with the arrow keys and Enter, once a type is set', async () => {
            const search = vi.fn().mockResolvedValue([
                { id: 7, label: 'Marta Lindqvist' },
                { id: 8, label: 'Dev Patel' },
            ]);
            const changes = vi.fn();
            render(<Bound search={search} changes={changes} />);
            await chooseType('Customer');

            fireEvent.keyDown(entry(), { key: 'ArrowDown' });
            fireEvent.keyDown(entry(), { key: 'ArrowDown' });
            fireEvent.keyDown(entry(), { key: 'Enter' });

            expect(changes).toHaveBeenLastCalledWith({ type: 'customer', id: 8 });
        });

        it('hands the id and the description a form field gives it to the type trigger', () => {
            const { container } = render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={vi.fn()}
                    id="related"
                    aria-describedby="related-error"
                    className="w-96"
                />,
            );
            expect(typeTrigger().id).toBe('related');
            expect(typeTrigger().getAttribute('aria-describedby')).toBe('related-error');
            expect(container.firstElementChild!.classList.contains('w-96')).toBe(true);
            expect(typeTrigger().classList.contains('w-96')).toBe(false);
            expect(entry().id).not.toBe('related');
        });

        /**
         * Two controls make one value, so one invalid field marks both halves. `id` and
         * `aria-describedby` go to the type trigger alone because they name a single control,
         * but `aria-invalid` is about the value.
         */
        it('marks both halves invalid, not just the one the attributes land on', () => {
            render(<MorphSelect value={null} types={types} search={vi.fn()} aria-invalid="true" />);

            expect(typeTrigger().getAttribute('aria-invalid')).toBe('true');
            expect(entry().getAttribute('aria-invalid')).toBe('true');
            // And on the element the entry's edge is drawn on, which is the input's parent.
            expect(entry().parentElement!.getAttribute('aria-invalid')).toBe('true');
        });

        it('leaves both halves unmarked when the field is valid', () => {
            render(<MorphSelect value={null} types={types} search={vi.fn()} />);

            expect(typeTrigger().getAttribute('aria-invalid')).toBeNull();
            expect(entry().getAttribute('aria-invalid')).toBeNull();
        });

        it('has a type trigger a keyboard can reach: a button, not a div with a handler', () => {
            render(<MorphSelect value={null} types={types} search={vi.fn()} />);

            expect(typeTrigger().tagName).toBe('BUTTON');
            expect(typeTrigger().getAttribute('tabindex')).not.toBe('-1');
        });

        it('opens the type list with ArrowDown on the trigger', async () => {
            render(<MorphSelect value={null} types={types} search={vi.fn()} />);
            typeTrigger().focus();
            fireEvent.keyDown(typeTrigger(), { key: 'ArrowDown' });
            await settle();

            expect(document.querySelectorAll('[role="option"]').length).toBe(2);
        });
    });

    describe('the label contract', () => {
        it('names the entry field and its placeholder from the contract, props still win', () => {
            const labels = { entryLabel: 'Eintrag', entryPlaceholder: 'Eintrag suchen…' };
            const { unmount } = render(
                <UiLabelsProvider labels={labels}>
                    <MorphSelect value={null} types={types} search={vi.fn()} />
                </UiLabelsProvider>,
            );
            expect(entry().getAttribute('aria-label')).toBe('Eintrag');
            expect(entry().placeholder).toBe('Eintrag suchen…');
            unmount();

            render(
                <UiLabelsProvider labels={labels}>
                    <MorphSelect
                        value={null}
                        types={types}
                        search={vi.fn()}
                        entityLabel="Customer"
                        entityPlaceholder="Who?"
                    />
                </UiLabelsProvider>,
            );
            expect(entry().getAttribute('aria-label')).toBe('Customer');
            expect(entry().placeholder).toBe('Who?');
        });

        it('takes the type placeholder from the contract too, and the prop still wins', () => {
            const labels = { typePlaceholder: 'Typ wählen…' };
            const { unmount } = render(
                <UiLabelsProvider labels={labels}>
                    <MorphSelect value={null} types={types} search={vi.fn()} />
                </UiLabelsProvider>,
            );
            expect(typeTrigger().textContent).toContain('Typ wählen…');
            unmount();

            render(
                <UiLabelsProvider labels={labels}>
                    <MorphSelect
                        value={null}
                        types={types}
                        search={vi.fn()}
                        placeholder="Related to…"
                    />
                </UiLabelsProvider>,
            );
            expect(typeTrigger().textContent).toContain('Related to…');
        });
    });

    describe('the model', () => {
        it('keeps its own value while the caller gives none, and starts on defaultValue', async () => {
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            const onValueChange = vi.fn();
            render(
                <MorphSelect
                    types={types}
                    search={search}
                    defaultValue={{ type: 'customer', id: 7 }}
                    initialOption={{ id: 7, label: 'Marta Lindqvist' }}
                    onValueChange={onValueChange}
                />,
            );
            expect(typeTrigger().textContent).toContain('Customer');
            expect(entry().value).toBe('Marta Lindqvist');

            fireEvent.click(screen.getByLabelText('Clear selection'));

            expect(onValueChange).toHaveBeenLastCalledWith(null);
            expect(entry().value).toBe('');
            expect(typeTrigger().textContent).toContain('Customer');
        });

        it('takes the type from a value the parent sets, and only clears the entry on null', () => {
            const search = vi.fn();
            const { rerender } = render(
                <MorphSelect value={{ type: 'customer', id: 7 }} types={types} search={search} />,
            );
            expect(typeTrigger().textContent).toContain('Customer');

            rerender(<MorphSelect value={{ type: 'job', id: 9 }} types={types} search={search} />);
            expect(typeTrigger().textContent).toContain('Repair job');

            rerender(<MorphSelect value={null} types={types} search={search} />);
            expect(typeTrigger().textContent).toContain('Repair job');
        });

        it('empties the entry on a type change even when the parent ignores the reported null', async () => {
            const search = vi.fn().mockResolvedValue([]);
            const onValueChange = vi.fn();
            render(
                <MorphSelect
                    value={{ type: 'customer', id: 7 }}
                    types={types}
                    search={search}
                    initialOption={{ id: 7, label: 'Marta Lindqvist' }}
                    onValueChange={onValueChange}
                />,
            );
            expect(entry().value).toBe('Marta Lindqvist');

            await chooseType('Repair job');

            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith(null);
            expect(entry().value).toBe('');
        });

        it('treats a value cleared with undefined, once given, as null', () => {
            const { rerender } = render(
                <MorphSelect
                    value={{ type: 'customer', id: 7 }}
                    types={types}
                    search={vi.fn()}
                    initialOption={{ id: 7, label: 'Marta Lindqvist' }}
                />,
            );
            expect(entry().value).toBe('Marta Lindqvist');

            rerender(
                <MorphSelect
                    value={undefined}
                    types={types}
                    search={vi.fn()}
                    initialOption={{ id: 7, label: 'Marta Lindqvist' }}
                />,
            );
            expect(entry().value).toBe('');
        });

        it('searches once per type choice, with an empty query, and again on typing', async () => {
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            render(<Bound search={search} />);

            await chooseType('Customer');
            expect(search).toHaveBeenCalledTimes(1);

            fireEvent.change(entry(), { target: { value: 'mar' } });
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
            expect(search).toHaveBeenLastCalledWith('customer', 'mar');
        });

        // The select engine reports no change for the value it already holds, so re-choosing the
        // chosen type is no type change here, and the Vue family now does the same.
        it('reports nothing and does not search again when the chosen type is chosen again', async () => {
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            const changes = vi.fn();
            render(<Bound search={search} changes={changes} />);
            await chooseType('Customer');
            const reported = changes.mock.calls.length;
            expect(search).toHaveBeenCalledTimes(1);

            await chooseType('Customer');

            expect(changes).toHaveBeenCalledTimes(reported);
            expect(search).toHaveBeenCalledTimes(1);
            expect(typeTrigger().textContent).toContain('Customer');
        });

        // A search answer that is no longer the latest request is dropped: a search for the first
        // type that answers after the second type's search must not replace the second type's list.
        it('drops a search that answers late for a type chosen before the latest one', async () => {
            let answerCustomers: (entries: { id: number; label: string }[]) => void = () => {};
            const search = vi.fn((type: string) =>
                type === 'customer'
                    ? new Promise<{ id: number; label: string }[]>((resolve) => {
                          answerCustomers = resolve;
                      })
                    : Promise.resolve([{ id: 42, label: 'W-1042 rear brake service' }]),
            );
            const changes = vi.fn();
            render(<Bound search={search} changes={changes} />);

            await chooseType('Customer');
            await chooseType('Repair job');
            await act(async () => {
                answerCustomers([{ id: 7, label: 'Marta Lindqvist' }]);
            });
            await settle();

            expect(typeTrigger().textContent).toContain('Repair job');
            fireEvent.keyDown(entry(), { key: 'ArrowDown' });
            fireEvent.keyDown(entry(), { key: 'Enter' });
            expect(changes).toHaveBeenLastCalledWith({ type: 'job', id: 42 });
        });

        it('keeps the entry loading while only a stale answer has arrived', async () => {
            let answerCustomers: (entries: { id: number; label: string }[]) => void = () => {};
            let answerJobs: (entries: { id: number; label: string }[]) => void = () => {};
            const search = vi.fn(
                (type: string) =>
                    new Promise<{ id: number; label: string }[]>((resolve) => {
                        if (type === 'customer') answerCustomers = resolve;
                        else answerJobs = resolve;
                    }),
            );
            render(<Bound search={search} />);
            await chooseType('Customer');
            await chooseType('Repair job');

            await act(async () => {
                answerCustomers([{ id: 7, label: 'Marta Lindqvist' }]);
            });
            await settle();
            fireEvent.keyDown(entry(), { key: 'ArrowDown' });
            expect(document.body.textContent).toContain('Loading…');

            await act(async () => {
                answerJobs([{ id: 42, label: 'W-1042 rear brake service' }]);
            });
            await settle();
            expect(document.body.textContent).not.toContain('Loading…');
        });

        it('writes no state and opens no list when an answer arrives after unmount', async () => {
            let answer: (entries: { id: number; label: string }[]) => void = () => {};
            const search = vi.fn(
                () =>
                    new Promise<{ id: number; label: string }[]>((resolve) => {
                        answer = resolve;
                    }),
            );
            const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
            try {
                const { unmount } = render(<Bound search={search} />);
                await chooseType('Customer');
                unmount();

                await act(async () => {
                    answer([{ id: 7, label: 'Marta Lindqvist' }]);
                });
                await settle();

                expect(document.body.querySelector('[role="listbox"]')).toBeNull();
                expect(logged).not.toHaveBeenCalled();
            } finally {
                logged.mockRestore();
            }
        });

        it('does not reopen a list that was closed while its answer was pending', async () => {
            let answer: (entries: { id: number; label: string }[]) => void = () => {};
            const search = vi
                .fn()
                .mockResolvedValueOnce([])
                .mockImplementationOnce(
                    () =>
                        new Promise<{ id: number; label: string }[]>((resolve) => {
                            answer = resolve;
                        }),
                );
            render(<Bound search={search} />);
            await chooseType('Customer');

            fireEvent.change(entry(), { target: { value: 'mar' } });
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
            expect(search).toHaveBeenLastCalledWith('customer', 'mar');
            fireEvent.keyDown(entry(), { key: 'Escape' });
            expect(document.body.querySelector('[role="listbox"]')).toBeNull();

            await act(async () => {
                answer([{ id: 7, label: 'Marta Lindqvist' }]);
            });
            await settle();

            expect(document.body.querySelector('[role="listbox"]')).toBeNull();
        });

        it('offers no entries before a type is chosen', async () => {
            const search = vi.fn();
            render(<Bound search={search} />);

            fireEvent.change(entry(), { target: { value: 'mar' } });
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));

            expect(search).not.toHaveBeenCalled();
        });
    });

    describe('what a consumer passes', () => {
        it('lets a consumer className win through tailwind-merge, on the outer box', () => {
            const { container } = render(
                <MorphSelect value={null} types={types} search={vi.fn()} className="gap-6" />,
            );
            const root = container.firstElementChild!;
            expect(root.classList.contains('gap-6')).toBe(true);
            expect(root.classList.contains('gap-2')).toBe(false);
            expect(root.classList.contains('flex')).toBe(true);
        });

        it('puts style on the outer box and every other attribute on the type trigger', () => {
            const { container } = render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={vi.fn()}
                    style={{ maxWidth: 400 }}
                    data-extra="yes"
                />,
            );
            expect((container.firstElementChild as HTMLElement).style.maxWidth).toBe('400px');
            expect(typeTrigger().getAttribute('data-extra')).toBe('yes');
            expect(container.firstElementChild!.getAttribute('data-extra')).toBeNull();
        });

        it('hands a ref to the type trigger', () => {
            const ref = createRef<HTMLButtonElement>();
            render(<MorphSelect value={null} types={types} search={vi.fn()} ref={ref} />);
            expect(ref.current).toBe(typeTrigger());
        });

        it('does not let a consumer override the trigger data-slot or the test hook', () => {
            render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={vi.fn()}
                    {...{ 'data-slot': 'mine', 'data-testid': 'mine' }}
                />,
            );
            expect(typeTrigger().getAttribute('data-slot')).toBe('select-trigger');
            expect(screen.queryByTestId('mine')).toBeNull();
        });

        it('lets an undefined-valued prop erase nothing the family writes', () => {
            render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={vi.fn()}
                    placeholder={undefined}
                    entityPlaceholder={undefined}
                    entityLabel={undefined}
                    initialOption={undefined}
                    clearIcon={undefined}
                    {...{ 'data-testid': undefined, role: undefined, 'aria-expanded': undefined }}
                />,
            );
            expect(typeTrigger().textContent).toContain('Choose a type…');
            expect(typeTrigger().getAttribute('role')).toBe('combobox');
            expect(typeTrigger().getAttribute('aria-expanded')).toBe('false');
            expect(entry().placeholder).toBe('Find an entry…');
            expect(entry().getAttribute('aria-label')).toBe('Entry');
        });
    });

    describe('string entry ids', () => {
        const kinds = [
            { value: 'customer', label: 'Customer' },
            { value: 'bike', label: 'Bicycle' },
        ];

        function pickFirstEntry(): void {
            fireEvent.keyDown(entry(), { key: 'ArrowDown' });
            fireEvent.keyDown(entry(), { key: 'Enter' });
        }

        it("keeps today's output without the new props", async () => {
            const onValueChange = vi.fn();
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            render(
                <MorphSelect
                    value={null}
                    types={kinds}
                    search={search}
                    onValueChange={onValueChange}
                />,
            );
            await chooseType('Customer');
            pickFirstEntry();
            expect(onValueChange.mock.calls).toEqual([[null], [{ type: 'customer', id: 7 }]]);
        });

        it('takes string entry ids', async () => {
            const onValueChange = vi.fn();
            const search = vi.fn().mockResolvedValue([{ id: 'bike_12', label: 'Road bike' }]);
            render(
                <MorphSelect
                    value={null}
                    types={kinds}
                    search={search}
                    onValueChange={onValueChange}
                />,
            );
            await chooseType('Bicycle');
            expect(search).toHaveBeenCalledWith('bike', '');
            pickFirstEntry();
            expect(onValueChange).toHaveBeenLastCalledWith({ type: 'bike', id: 'bike_12' });
        });

        it('seeds a string initialOption', () => {
            render(
                <MorphSelect
                    value={{ type: 'bike', id: 'bike_12' }}
                    types={kinds}
                    search={vi.fn().mockResolvedValue([])}
                    initialOption={{ id: 'bike_12', label: 'Road bike' }}
                />,
            );
            expect(entry().value).toBe('Road bike');
        });

        it("follows a parent that moves the id from 1 to '1'", () => {
            const search = vi.fn().mockResolvedValue([]);
            const { rerender } = render(
                <MorphSelect<string | number>
                    value={{ type: 'bike', id: 1 }}
                    types={kinds}
                    search={search}
                    initialOption={{ id: 1, label: 'Bench 1' }}
                />,
            );
            expect(entry().value).toBe('Bench 1');
            rerender(
                <MorphSelect<string | number>
                    value={{ type: 'bike', id: '1' }}
                    types={kinds}
                    search={search}
                    initialOption={{ id: '1', label: 'Locker 1' }}
                />,
            );
            expect(entry().value).toBe('Locker 1');
        });

        it('types its callback by the entry ids it is given', () => {
            // Checked by `pnpm typecheck`; at run time this only renders. The searches are
            // declared apart, as a caller's are: an inline literal id would infer its literal.
            const byNumber = async () => [{ id: 7, label: 'Marta Lindqvist' }];
            const byString = async () => [{ id: 'bike_12', label: 'Road bike' }];
            render(
                <>
                    <MorphSelect
                        value={null}
                        types={kinds}
                        search={byNumber}
                        onValueChange={(value) => {
                            expectTypeOf(value).toEqualTypeOf<{
                                type: string;
                                id: number;
                            } | null>();
                        }}
                    />
                    <MorphSelect
                        value={null}
                        types={kinds}
                        search={byString}
                        onValueChange={(value) => {
                            expectTypeOf(value).toEqualTypeOf<{
                                type: string;
                                id: string;
                            } | null>();
                        }}
                    />
                </>,
            );
            expect(screen.getAllByTestId('morph-type')).toHaveLength(2);
        });
    });
    describe('the quick-create row for the entry', () => {
        async function typedEntry(term: string): Promise<void> {
            fireEvent.change(entry(), { target: { value: term } });
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
        }
        const createRow = (): HTMLElement | null => screen.queryByTestId('combobox-create');
        const search = () => vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);

        it('offers it for every type, and reports the type with the trimmed term', async () => {
            const onCreate = vi.fn();
            const onValueChange = vi.fn();
            render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={search()}
                    creatable
                    onCreate={onCreate}
                    onValueChange={onValueChange}
                />,
            );
            await chooseType('Repair job');
            const changes = onValueChange.mock.calls.length;
            await typedEntry('  Job 4830: wheel build ');
            expect(createRow()!.textContent).toContain('Create “Job 4830: wheel build”');
            fireEvent.click(createRow()!);
            expect(onCreate).toHaveBeenCalledTimes(1);
            expect(onCreate).toHaveBeenCalledWith({ type: 'job', term: 'Job 4830: wheel build' });
            expect(onValueChange).toHaveBeenCalledTimes(changes);
        });

        it('offers it only for the types listed', async () => {
            const onCreate = vi.fn();
            render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={search()}
                    creatable={['customer']}
                    onCreate={onCreate}
                />,
            );
            await chooseType('Repair job');
            await typedEntry('Job 4830');
            expect(createRow()).toBeNull();

            await chooseType('Customer');
            await typedEntry('Jonas Berg');
            expect(createRow()).not.toBeNull();
            fireEvent.keyDown(entry(), { key: 'End' });
            fireEvent.keyDown(entry(), { key: 'Enter' });
            expect(onCreate).toHaveBeenCalledWith({ type: 'customer', term: 'Jonas Berg' });
        });

        it('offers nothing while no type is chosen', async () => {
            render(<MorphSelect value={null} types={types} search={search()} creatable />);
            await typedEntry('Jonas Berg');
            expect(createRow()).toBeNull();
        });

        it('offers nothing for an entry the list already holds', async () => {
            render(<MorphSelect value={null} types={types} search={search()} creatable />);
            await chooseType('Customer');
            await typedEntry('marta lindqvist');
            expect(createRow()).toBeNull();
        });

        it('offers nothing for an entry the list holds with accents and a sharp s', async () => {
            const held = vi.fn().mockResolvedValue([{ id: 8, label: 'Jörg Weißmann' }]);
            render(<MorphSelect value={null} types={types} search={held} creatable />);
            await chooseType('Customer');
            await typedEntry('JORG WEISSMANN');
            expect(createRow()).toBeNull();
        });

        it('does not hand creatable or onCreate to the type trigger', () => {
            render(
                <MorphSelect
                    value={null}
                    types={types}
                    search={search()}
                    creatable
                    onCreate={vi.fn()}
                />,
            );
            expect(typeTrigger().hasAttribute('creatable')).toBe(false);
        });
    });

    /*
     * The markup a morph select given no `creatable` draws, recorded from the code before the
     * quick-create row arrived and held byte for byte. Ids are renamed in order of appearance,
     * because they are not what a reader or a style sees.
     */
    describe('without creatable', () => {
        function normalised(html: string): string {
            let out = html;
            const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
            [...new Set(ids)]
                .sort((a, b) => b.length - a.length)
                .forEach((id) => {
                    out = out.replaceAll(id, `ID${ids.indexOf(id)}`);
                });
            return out;
        }

        it('draws both halves with no type chosen as before', () => {
            const { container } = render(
                <MorphSelect value={null} types={types} search={vi.fn()} />,
            );
            expect(normalised(container.innerHTML)).toMatchInlineSnapshot(
                `"<div class="flex gap-2"><button type="button" role="combobox" aria-expanded="false" aria-autocomplete="none" dir="ltr" data-state="closed" data-placeholder="" data-testid="morph-type" data-slot="select-trigger" data-size="default" class="border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&amp;_svg:not([class*=size-])]:size-4 flex items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 w-44"><span data-slot="select-value" style="pointer-events: none;">Choose a type…</span><span class="text-muted-foreground pointer-events-none inline-flex" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m6 9 6 6 6-6"></path></svg></span></button><div class="flex-1"><div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input aria-label="Entry" data-testid="combobox-input" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" placeholder="Find an entry…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" type="text" value=""></div></div></div></div>"`,
            );
        });

        it('draws the entry list for a typed term as before', async () => {
            const search = vi.fn().mockResolvedValue([{ id: 7, label: 'Marta Lindqvist' }]);
            const { container } = render(
                <MorphSelect value={null} types={types} search={search} />,
            );
            await chooseType('Customer');
            fireEvent.change(entry(), { target: { value: 'Jonas Berg' } });
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
            expect(normalised(container.innerHTML)).toMatchInlineSnapshot(
                `"<div class="flex gap-2"><button type="button" role="combobox" aria-expanded="false" aria-autocomplete="none" dir="ltr" data-state="closed" data-testid="morph-type" data-slot="select-trigger" data-size="default" class="border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&amp;_svg:not([class*=size-])]:size-4 flex items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 w-44"><span data-slot="select-value" style="pointer-events: none;">Customer</span><span class="text-muted-foreground pointer-events-none inline-flex" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="m6 9 6 6 6-6"></path></svg></span></button><div class="flex-1"><div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input aria-label="Entry" data-testid="combobox-input" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" placeholder="Find an entry…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" type="text" value="Jonas Berg" aria-controls="ID0"></div><ul id="ID0" role="listbox" tabindex="-1" class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"><li id="ID1" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-7" class="cursor-pointer rounded px-2 py-1.5 text-sm">Marta Lindqvist</li></ul></div></div></div>"`,
            );
        });
    });
});
