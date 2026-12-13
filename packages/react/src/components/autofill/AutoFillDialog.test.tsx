import { createRef, useState, type ComponentProps } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
// The package barrel, not `./AutoFillDialog`: this has to be the component a consumer mounts.
import { AutoFillDialog } from '../../index';

installDomShims();

const ENTRIES = [
    { value: '1', label: 'Patience' },
    { value: '2', label: 'Curiosity' },
    { value: '3', label: 'Teamwork' },
    { value: '4', label: 'Reliability' },
];

const LABELS = {
    title: 'Take skills over from the profile',
    searchPlaceholder: 'Search …',
    cancelLabel: 'Cancel',
    confirmLabel: (n: number) => `Take over ${n}`,
    alreadyLabel: 'already listed',
    emptyLabel: 'No entries.',
};

type Props = ComponentProps<typeof AutoFillDialog>;
type Handle = { setTicked: (labels: string[]) => void };

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const entry = (value: string) => byId(`autofill-entry-${value}`) as HTMLElement;
const confirmButton = () => byId('autofill-confirm') as HTMLButtonElement | null;
const visibleEntries = () =>
    [...document.querySelectorAll('[data-testid^="autofill-entry-"]')].map((el) =>
        el.getAttribute('data-testid')?.replace('autofill-entry-', ''),
    );
const panel = () => document.querySelector<HTMLElement>('[role="dialog"]')!;

function typeSearch(text: string): void {
    fireEvent.change(byId('autofill-search') as HTMLInputElement, { target: { value: text } });
}

function pressEscape(): void {
    fireEvent.keyDown(document, { key: 'Escape' });
}

/** A primary-button press outside the panel: the two events a real one carries. */
function outsidePress(target: Element): void {
    fireEvent.pointerDown(target, { button: 0, pointerType: 'mouse' });
    fireEvent.click(target, { button: 0 });
}

async function open(props: Partial<Props> = {}) {
    const result = render(<AutoFillDialog open entries={ENTRIES} {...LABELS} {...props} />);
    await settle();
    return result;
}

/** A parent that owns `open`, as an application does. */
function Harness(props: Partial<Props> & { startOpen?: boolean }) {
    const { startOpen = true, onOpenChange, ...rest } = props;
    const [isOpen, setOpen] = useState(startOpen);
    return (
        <>
            <button type="button" data-testid="opener" onClick={() => setOpen(true)}>
                open
            </button>
            <AutoFillDialog
                entries={ENTRIES}
                {...LABELS}
                {...rest}
                open={isOpen}
                onOpenChange={(next) => {
                    onOpenChange?.(next);
                    setOpen(next);
                }}
            />
        </>
    );
}

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('AutoFillDialog', () => {
    it('filters by search, case-insensitively', async () => {
        await open();
        expect(visibleEntries()).toEqual(['1', '2', '3', '4']);

        typeSearch('  TEAM');
        expect(visibleEntries()).toEqual(['3']);

        typeSearch('zzz');
        expect(visibleEntries()).toEqual([]);
        expect(byId('autofill-empty')?.textContent).toBe('No entries.');
    });

    it('a single click reports pick and asks to close', async () => {
        const onPick = vi.fn();
        const onOpenChange = vi.fn();
        const onConfirm = vi.fn();
        await open({ onPick, onOpenChange, onConfirm });

        fireEvent.click(entry('2'));

        expect(onPick.mock.calls).toEqual([['Curiosity']]);
        expect(onOpenChange.mock.calls).toEqual([[false]]);
        expect(onConfirm).not.toHaveBeenCalled();
        // A single-use dialog has nothing to confirm.
        expect(byId('autofill-confirm')).toBeNull();
    });

    it('multiple reports the ticked labels on confirm', async () => {
        const onConfirm = vi.fn();
        const onOpenChange = vi.fn();
        const onPick = vi.fn();
        await open({ multiple: true, onConfirm, onOpenChange, onPick });

        fireEvent.click(entry('3'));
        fireEvent.click(entry('1'));
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 2');
        fireEvent.click(confirmButton()!);

        // In the list's order, not the order of the ticks.
        expect(onConfirm.mock.calls).toEqual([[['Patience', 'Teamwork']]]);
        // The caller closes it once the labels are taken over.
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(onPick).not.toHaveBeenCalled();
    });

    it('disabled labels cannot be ticked and say so', async () => {
        const onConfirm = vi.fn();
        await open({ multiple: true, disabledLabels: ['  teamwork '], onConfirm });

        expect(entry('3').hasAttribute('disabled')).toBe(true);
        expect(document.body.textContent).toContain('already listed');
        expect(document.body.textContent?.match(/already listed/g)).toHaveLength(1);

        fireEvent.click(entry('3'));
        expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it("draws the single-mode row's disabled and focus states as the control-state recipe says", async () => {
        await open({ disabledLabels: ['Teamwork'] });
        const row = entry('3');
        expect(row.tagName).toBe('BUTTON');
        expect(row.hasAttribute('disabled')).toBe(true);

        // Whole tokens, so `ring-ring/50` or `disabled:opacity-5` cannot satisfy a check.
        const tokens = row.className.split(/\s+/);
        for (const token of [
            'disabled:opacity-50',
            'disabled:cursor-not-allowed',
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-inset',
            'focus-visible:ring-ring',
        ]) {
            expect(tokens, token).toContain(token);
        }
        expect(tokens.filter((t) => /ring-offset/.test(t))).toEqual([]);
        expect(tokens).not.toContain('disabled:text-muted-foreground');
    });

    it('no more than limitLeft can be ticked', async () => {
        const onConfirm = vi.fn();
        await open({ multiple: true, limitLeft: 2, onConfirm });

        fireEvent.click(entry('1'));
        fireEvent.click(entry('2'));
        expect(entry('3').hasAttribute('disabled')).toBe(true);
        expect(entry('4').hasAttribute('disabled')).toBe(true);
        // The ticked ones stay reachable, so one can be swapped.
        expect(entry('1').hasAttribute('disabled')).toBe(false);

        fireEvent.click(entry('3'));
        fireEvent.click(confirmButton()!);
        expect(onConfirm.mock.calls).toEqual([[['Patience', 'Curiosity']]]);

        fireEvent.click(entry('1'));
        expect(entry('3').hasAttribute('disabled')).toBe(false);
    });

    it('confirm is disabled with nothing ticked', async () => {
        const onConfirm = vi.fn();
        await open({ multiple: true, onConfirm });

        expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 0');
        fireEvent.click(confirmButton()!);
        expect(onConfirm).not.toHaveBeenCalled();

        fireEvent.click(entry('1'));
        expect(confirmButton()?.hasAttribute('disabled')).toBe(false);
        fireEvent.click(entry('1'));
        expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
    });

    it('confirm waits for the caller when it says so', async () => {
        const onConfirm = vi.fn();
        const { rerender } = await open({ multiple: true, confirmDisabled: true, onConfirm });

        fireEvent.click(entry('1'));
        expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
        fireEvent.click(confirmButton()!);
        expect(onConfirm).not.toHaveBeenCalled();

        rerender(
            <AutoFillDialog
                open
                entries={ENTRIES}
                {...LABELS}
                multiple
                confirmDisabled={false}
                onConfirm={onConfirm}
            />,
        );
        fireEvent.click(confirmButton()!);
        expect(onConfirm.mock.calls).toEqual([[['Patience']]]);
    });

    it('shows the error and stays open', async () => {
        const onOpenChange = vi.fn();
        await open({ multiple: true, error: 'Not taken over: Curiosity', onOpenChange });

        const error = byId('autofill-error')!;
        expect(error.textContent).toBe('Not taken over: Curiosity');
        expect(error.getAttribute('role')).toBe('alert');
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(byId('autofill-search')).not.toBeNull();
    });

    it('drops a tick when its label becomes disabled, so a retry sends only what is left', async () => {
        const onConfirm = vi.fn();
        const base = { open: true, entries: ENTRIES, ...LABELS, multiple: true, onConfirm };
        const { rerender } = render(<AutoFillDialog {...base} />);
        await settle();

        fireEvent.click(entry('1'));
        fireEvent.click(entry('2'));
        // The first one was saved meanwhile and now shows up among the section's titles.
        rerender(<AutoFillDialog {...base} disabledLabels={['Patience']} />);
        fireEvent.click(confirmButton()!);

        expect(onConfirm.mock.calls).toEqual([[['Curiosity']]]);
    });

    it('lets the caller tick exactly the labels that failed', async () => {
        const onConfirm = vi.fn();
        const handle = createRef<Handle>();
        await open({ multiple: true, onConfirm, ref: handle as never });

        fireEvent.click(entry('1'));
        fireEvent.click(entry('2'));
        act(() => handle.current!.setTicked(['  curiosity ']));
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 1');
        fireEvent.click(confirmButton()!);

        expect(onConfirm.mock.calls).toEqual([[['Curiosity']]]);
    });

    it('drops ticks set in the same tick as opening, because opening starts empty', async () => {
        const handle = createRef<Handle>();
        function OpenAndTick() {
            const [isOpen, setOpen] = useState(false);
            return (
                <>
                    <button
                        type="button"
                        data-testid="open-and-tick"
                        onClick={() => {
                            setOpen(true);
                            handle.current!.setTicked(['Curiosity']);
                        }}
                    >
                        open
                    </button>
                    <AutoFillDialog
                        ref={handle as never}
                        open={isOpen}
                        onOpenChange={setOpen}
                        entries={ENTRIES}
                        {...LABELS}
                        multiple
                    />
                </>
            );
        }
        render(<OpenAndTick />);
        await settle();
        fireEvent.click(byId('open-and-tick')!);
        await settle();
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 0');
        // Set after the opening has rendered, the same call ticks.
        act(() => handle.current!.setTicked(['Curiosity']));
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 1');
    });

    it('drops ticks set while closed when it next opens', async () => {
        const handle = createRef<Handle>();
        const view = render(
            <AutoFillDialog
                ref={handle as never}
                open={false}
                entries={ENTRIES}
                {...LABELS}
                multiple
            />,
        );
        await settle();
        act(() => handle.current!.setTicked(['Curiosity', 'Teamwork']));
        view.rerender(
            <AutoFillDialog ref={handle as never} open entries={ENTRIES} {...LABELS} multiple />,
        );
        await settle();
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 0');
    });

    it('starts empty every time it opens', async () => {
        render(<Harness multiple />);
        await settle();
        fireEvent.click(entry('1'));
        typeSearch('neu');

        fireEvent.click(byId('autofill-cancel')!);
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        fireEvent.click(byId('opener')!);
        await settle();

        expect((byId('autofill-search') as HTMLInputElement).value).toBe('');
        expect(visibleEntries()).toEqual(['1', '2', '3', '4']);
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 0');
    });

    it('cancels without acting, and locks while busy', async () => {
        const onOpenChange = vi.fn();
        const onConfirm = vi.fn();
        const { rerender } = await open({ multiple: true, onOpenChange, onConfirm });
        fireEvent.click(entry('1'));
        fireEvent.click(byId('autofill-cancel')!);
        expect(onOpenChange.mock.calls).toEqual([[false]]);
        expect(onConfirm).not.toHaveBeenCalled();

        rerender(<AutoFillDialog open entries={ENTRIES} {...LABELS} multiple busy />);
        expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
        expect(byId('autofill-cancel')?.hasAttribute('disabled')).toBe(true);
    });

    it('locks the single-mode entries while busy', async () => {
        await open({ busy: true });
        expect(visibleEntries()).toEqual(['1', '2', '3', '4']);
        expect([1, 2, 3, 4].every((n) => entry(String(n)).hasAttribute('disabled'))).toBe(true);
    });

    it('locks every entry of a multiple dialog while busy, and keeps what was ticked', async () => {
        const { rerender } = await open({ multiple: true });
        fireEvent.click(entry('1'));

        const draw = (busy: boolean) =>
            rerender(<AutoFillDialog open entries={ENTRIES} {...LABELS} multiple busy={busy} />);
        draw(true);
        expect([1, 2, 3, 4].every((n) => entry(String(n)).hasAttribute('disabled'))).toBe(true);
        fireEvent.click(entry('2'));
        fireEvent.click(entry('1'));
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 1');

        draw(false);
        expect(entry('2').hasAttribute('disabled')).toBe(false);
        fireEvent.click(entry('2'));
        expect(confirmButton()?.textContent?.trim()).toBe('Take over 2');
    });

    it('renders the hint and both node props, and children replace the list', async () => {
        await open({
            multiple: true,
            hint: 'Several can be picked · 2 of 3 left',
            headerAction: (
                <button type="button" data-testid="edit">
                    Edit
                </button>
            ),
            extra: <div data-testid="rating">Rating</div>,
        });
        expect(document.body.textContent).toContain('Several can be picked · 2 of 3 left');
        expect(byId('edit')).not.toBeNull();
        expect(byId('rating')).not.toBeNull();
        cleanup();
        document.body.innerHTML = '';

        await open({ children: <div data-testid="editor">Editor</div> });
        expect(byId('editor')).not.toBeNull();
        expect(byId('autofill-search')).toBeNull();
        expect(visibleEntries()).toEqual([]);
        // The children replace the footer too.
        cleanup();
        document.body.innerHTML = '';
        await open({ multiple: true, children: <div data-testid="editor">Editor</div> });
        expect(byId('autofill-confirm')).toBeNull();
    });

    it('draws no extra region in single mode, and no header row without a hint or an action', async () => {
        await open({ extra: <div data-testid="rating">Rating</div> });
        expect(byId('rating')).toBeNull();
        expect(byId('autofill-hint')).toBeNull();
    });

    it('puts the extra node between the search and the list', async () => {
        await open({ multiple: true, extra: <div data-testid="rating">Rating</div> });
        const follows = (a: Element, b: Element) =>
            (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
        expect(follows(byId('autofill-search')!, byId('rating')!)).toBe(true);
        expect(follows(byId('rating')!, entry('1'))).toBe(true);
    });

    it('shows the entry render function beside each ticked entry only, without ticking through it', async () => {
        await open({
            multiple: true,
            entry: ({ label, value }) => (
                <button type="button" data-testid={`stars-${value}`}>
                    {label}
                </button>
            ),
        });
        expect(byId('stars-1')).toBeNull();

        fireEvent.click(entry('1'));
        fireEvent.click(entry('3'));
        expect(byId('stars-1')?.textContent).toBe('Patience');
        expect(byId('stars-3')?.textContent).toBe('Teamwork');
        expect(byId('stars-2')).toBeNull();

        // A click on the slot's control leaves the tick alone.
        fireEvent.click(byId('stars-1')!);
        expect(entry('1').getAttribute('aria-checked')).toBe('true');
    });

    it('ignores a request to close while busy, so a failure report is not swallowed', async () => {
        const onOpenChange = vi.fn();
        const { rerender } = await open({ multiple: true, busy: true, onOpenChange });

        fireEvent.click(byId('dialog-close')!);
        pressEscape();
        outsidePress(document.body);
        await settle();
        expect(onOpenChange).not.toHaveBeenCalled();

        rerender(
            <AutoFillDialog
                open
                entries={ENTRIES}
                {...LABELS}
                multiple
                busy={false}
                onOpenChange={onOpenChange}
            />,
        );
        fireEvent.click(byId('dialog-close')!);
        expect(onOpenChange.mock.calls).toEqual([[false]]);
    });

    it('forwards onCloseAutoFocus so the caller can return the focus to its button', async () => {
        const onCloseAutoFocus = vi.fn();
        const base = { entries: ENTRIES, ...LABELS, onCloseAutoFocus };
        const { rerender } = render(<AutoFillDialog open {...base} />);
        await settle();

        rerender(<AutoFillDialog open={false} {...base} />);
        await settle();

        expect(onCloseAutoFocus).toHaveBeenCalledTimes(1);
        expect(onCloseAutoFocus.mock.calls[0]![0]).toBeInstanceOf(Event);
    });

    it('is announced with the hint once: the visible hint is hidden from assistive tech', async () => {
        await open({ multiple: true, hint: 'Several can be picked' });

        const described = document.getElementById(panel().getAttribute('aria-describedby')!);
        expect(described?.textContent).toBe('Several can be picked');
        expect(byId('autofill-hint')?.getAttribute('aria-hidden')).toBe('true');
        cleanup();
        document.body.innerHTML = '';

        // Without a hint there is no second reading of the title either.
        await open({ multiple: true });
        expect(panel().hasAttribute('aria-describedby')).toBe(false);
    });

    it('never submits a surrounding form from its buttons', async () => {
        await open({ multiple: true });
        const buttons = [...document.querySelectorAll('[role="dialog"] button')];

        expect(buttons.length).toBeGreaterThan(0);
        expect(buttons.every((b) => b.getAttribute('type') === 'button')).toBe(true);
    });

    it('keeps the default close label unless the caller passes its own', async () => {
        await open();
        expect(byId('dialog-close')?.getAttribute('aria-label')).toBe('Close');
        cleanup();
        document.body.innerHTML = '';

        await open({ closeLabel: 'Dismiss' });
        expect(byId('dialog-close')?.getAttribute('aria-label')).toBe('Dismiss');
    });

    it('draws its refusal in --destructive, not a palette red', async () => {
        await open({ multiple: true, error: 'Not taken over: Curiosity' });

        const tokens = byId('autofill-error')?.className.split(/\s+/) ?? [];
        expect(tokens).toContain('text-destructive');
        expect(tokens.filter((token) => /^text-red-/.test(token))).toEqual([]);
        expect(tokens).not.toContain('text-destructive/50');
    });

    it('opens the focus in the search field, not on the close control', async () => {
        await open();
        await settle();

        expect(document.activeElement).toBe(byId('autofill-search'));
    });

    it('lets a consumer onOpenAutoFocus run first, then puts the focus in the search field', async () => {
        const onOpenAutoFocus = vi.fn();
        await open({ onOpenAutoFocus });
        expect(onOpenAutoFocus).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(byId('autofill-search'));
    });

    describe('the layout and the contract the Vue family draws', () => {
        it('draws at the md step, with the dialog slots', async () => {
            await open({ multiple: true });
            expect(panel().className.split(/\s+/)).toContain('max-w-md');
            expect(byId('dialog-footer')).not.toBeNull();
            expect(byId('autofill-search')?.getAttribute('data-slot')).toBe('input');
            expect(byId('autofill-search')?.getAttribute('autocomplete')).toBe('off');
            expect(byId('autofill-search')?.getAttribute('aria-label')).toBe('Search …');
            expect(byId('autofill-search')?.getAttribute('placeholder')).toBe('Search …');
        });

        it('draws the footer in multiple mode only', async () => {
            await open();
            expect(byId('dialog-footer')).toBeNull();
        });

        it('shows the title as the dialog name', async () => {
            await open();
            const label = document.getElementById(panel().getAttribute('aria-labelledby')!);
            expect(label?.textContent).toBe('Take skills over from the profile');
        });

        it('marks a taken entry in muted ink, and an untaken one not', async () => {
            await open({ multiple: true, disabledLabels: ['Teamwork'] });
            const row = (value: string) => entry(value).closest('div.flex')!;
            expect(row('3').className.split(/\s+/)).toContain('text-muted-foreground');
            expect(row('1').className.split(/\s+/)).not.toContain('text-muted-foreground');
        });

        it('says "already" beside a taken entry in single mode too', async () => {
            await open({ disabledLabels: ['teamwork'] });
            expect(entry('3').textContent).toContain('already listed');
            expect(entry('1').textContent).not.toContain('already listed');
        });
    });

    describe('what a consumer may and may not do', () => {
        it('lets a consumer className win through tailwind-merge', async () => {
            await open({ className: 'max-w-sm' });
            const tokens = panel().className.split(/\s+/);
            expect(tokens).toContain('max-w-sm');
            expect(tokens).not.toContain('max-w-md');
        });

        it('lands a data attribute on the dialog panel, as the Vue fallthrough does', async () => {
            await open({ 'data-marker': 'x' } as Partial<Props>);
            expect(panel().getAttribute('data-marker')).toBe('x');
        });

        it('writes no data-slot of its own: a consumer one lands on the panel and the field keeps its own', async () => {
            await open({ 'data-slot': 'mine' } as Partial<Props>);
            expect(byId('autofill-search')?.getAttribute('data-slot')).toBe('input');
            expect(panel().getAttribute('data-slot')).toBe('mine');
        });

        it('erases nothing it writes when a consumer prop is undefined', async () => {
            await open({
                multiple: true,
                role: undefined,
                id: undefined,
                'aria-labelledby': undefined,
                'aria-describedby': undefined,
                hint: 'A hint',
            } as Partial<Props>);
            expect(panel().getAttribute('role')).toBe('dialog');
            expect(panel().getAttribute('aria-labelledby')).toBeTruthy();
            expect(panel().getAttribute('aria-describedby')).toBeTruthy();
            expect(panel().id).toBeTruthy();
        });

        it('reports a closed request once per route: Escape asks for false, nothing else', async () => {
            const onOpenChange = vi.fn();
            await open({ onOpenChange });
            pressEscape();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('keeps its own open state when only defaultOpen is given', async () => {
            const onOpenChange = vi.fn();
            render(
                <AutoFillDialog
                    defaultOpen
                    entries={ENTRIES}
                    {...LABELS}
                    onOpenChange={onOpenChange}
                />,
            );
            await settle();
            expect(byId('autofill-search')).not.toBeNull();
            fireEvent.click(entry('1'));
            await settle();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
            expect(byId('autofill-search')).toBeNull();
        });
    });

    // Review Focus 4: a list that is empty, or a search that finds nothing.
    describe('an empty list', () => {
        it('with no entries: the empty text, a disabled confirm, nothing reported', async () => {
            const onConfirm = vi.fn();
            const onPick = vi.fn();
            const onOpenChange = vi.fn();
            await open({ multiple: true, entries: [], onConfirm, onPick, onOpenChange });
            expect(byId('autofill-empty')?.textContent).toBe('No entries.');
            expect(visibleEntries()).toEqual([]);
            expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
            expect(confirmButton()?.textContent?.trim()).toBe('Take over 0');
            fireEvent.click(confirmButton()!);
            expect(onConfirm).not.toHaveBeenCalled();
            expect(onPick).not.toHaveBeenCalled();
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('with no entries in single mode: the empty text and nothing else to press', async () => {
            await open({ entries: [] });
            expect(byId('autofill-empty')?.textContent).toBe('No entries.');
            expect(byId('autofill-confirm')).toBeNull();
        });

        it('with only disabled entries: they show, none can be ticked, confirm stays disabled', async () => {
            const onConfirm = vi.fn();
            await open({
                multiple: true,
                disabledLabels: ['patience', 'CURIOSITY', 'Teamwork', ' Reliability '],
                onConfirm,
            });
            // The Vue family draws the entries, not the empty text, when all are taken.
            expect(byId('autofill-empty')).toBeNull();
            expect(visibleEntries()).toEqual(['1', '2', '3', '4']);
            for (const value of ['1', '2', '3', '4']) {
                expect(entry(value).hasAttribute('disabled')).toBe(true);
                fireEvent.click(entry(value));
            }
            expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
            fireEvent.click(confirmButton()!);
            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('with only disabled entries in single mode: none can be picked', async () => {
            const onPick = vi.fn();
            await open({
                disabledLabels: ['Patience', 'Curiosity', 'Teamwork', 'Reliability'],
                onPick,
            });
            for (const value of ['1', '2', '3', '4']) fireEvent.click(entry(value));
            expect(onPick).not.toHaveBeenCalled();
        });

        it('with a search that leaves none: the empty text, ticks kept, nothing reported', async () => {
            const onConfirm = vi.fn();
            await open({ multiple: true, onConfirm });
            fireEvent.click(entry('2'));
            typeSearch('zzz');
            expect(byId('autofill-empty')?.textContent).toBe('No entries.');
            expect(confirmButton()?.textContent?.trim()).toBe('Take over 1');
            expect(onConfirm).not.toHaveBeenCalled();
            // Clearing the search shows the tick again.
            typeSearch('');
            expect(entry('2').getAttribute('aria-checked')).toBe('true');
        });

        it('with a search that matches only taken entries: they show, disabled', async () => {
            await open({ multiple: true, disabledLabels: ['Teamwork'] });
            typeSearch('team');
            expect(visibleEntries()).toEqual(['3']);
            expect(entry('3').hasAttribute('disabled')).toBe(true);
            expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
        });

        it('with a limit of zero, nothing can be ticked', async () => {
            await open({ multiple: true, limitLeft: 0 });
            for (const value of ['1', '2', '3', '4']) {
                expect(entry(value).hasAttribute('disabled')).toBe(true);
            }
            expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
        });
    });

    // Review Focus 5: abandoned or answered twice.
    describe('an abandoned dialog and a double press', () => {
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['performance'] });
        });
        afterEach(() => {
            vi.useRealTimers();
        });

        const ticked = async (props: Partial<Props> = {}) => {
            render(<Harness multiple {...props} />);
            await settle();
            fireEvent.click(entry('1'));
            typeSearch('cur');
        };
        const reopenedClean = async () => {
            fireEvent.click(byId('opener')!);
            await settle();
            expect((byId('autofill-search') as HTMLInputElement).value).toBe('');
            expect(visibleEntries()).toEqual(['1', '2', '3', '4']);
            expect(entry('1').getAttribute('aria-checked')).toBe('false');
            expect(confirmButton()?.textContent?.trim()).toBe('Take over 0');
        };

        it('Cancel discards what was ticked and typed, and a reopen starts clean', async () => {
            const onConfirm = vi.fn();
            await ticked({ onConfirm });
            fireEvent.click(byId('autofill-cancel')!);
            await settle();
            expect(byId('autofill-search')).toBeNull();
            await reopenedClean();
            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('Escape discards what was ticked and typed, and a reopen starts clean', async () => {
            const onConfirm = vi.fn();
            await ticked({ onConfirm });
            pressEscape();
            await settle();
            expect(byId('autofill-search')).toBeNull();
            await reopenedClean();
            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('a press outside discards what was ticked and typed, and a reopen starts clean', async () => {
            const onConfirm = vi.fn();
            await ticked({ onConfirm });
            outsidePress(byId('dialog-overlay') ?? document.body);
            await settle();
            expect(byId('autofill-search')).toBeNull();
            await reopenedClean();
            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('a single pick closes it and a reopen starts with an empty search', async () => {
            render(<Harness />);
            await settle();
            typeSearch('cur');
            fireEvent.click(entry('2'));
            await settle();
            fireEvent.click(byId('opener')!);
            await settle();
            expect((byId('autofill-search') as HTMLInputElement).value).toBe('');
        });

        it('a refused close leaves the ticks and the search where they were', async () => {
            const onOpenChange = vi.fn();
            const { rerender } = await open({ multiple: true, onOpenChange });
            fireEvent.click(entry('1'));
            rerender(
                <AutoFillDialog
                    open
                    entries={ENTRIES}
                    {...LABELS}
                    multiple
                    busy
                    onOpenChange={onOpenChange}
                />,
            );
            typeSearch('pat');
            pressEscape();
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect((byId('autofill-search') as HTMLInputElement).value).toBe('pat');
            expect(entry('1').getAttribute('aria-checked')).toBe('true');
        });

        // Two bare `.click()` calls in one tick, outside `act`: `fireEvent` would apply a state
        // change before the next press and so hide a double report. The first press that reports is
        // the only one heard until the dialog is drawn again, as in the Vue family.
        it('a double press on a single-mode entry reports once', async () => {
            const onPick = vi.fn();
            const onOpenChange = vi.fn();
            await open({ onPick, onOpenChange });
            const row = entry('1');
            row.click();
            row.click();
            await settle();
            expect(onPick.mock.calls).toEqual([['Patience']]);
            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('a double press on confirm reports once', async () => {
            const onConfirm = vi.fn();
            await open({ multiple: true, onConfirm });
            fireEvent.click(entry('1'));
            const button = confirmButton()!;
            button.click();
            button.click();
            await settle();
            expect(onConfirm.mock.calls).toEqual([[['Patience']]]);
        });

        it('a double press on Cancel asks to close once, and a confirm after it is not heard', async () => {
            const onOpenChange = vi.fn();
            const onConfirm = vi.fn();
            await open({ multiple: true, onOpenChange, onConfirm });
            fireEvent.click(entry('1'));
            byId('autofill-cancel')!.click();
            byId('autofill-cancel')!.click();
            confirmButton()!.click();
            await settle();
            expect(onOpenChange.mock.calls).toEqual([[false]]);
            expect(onConfirm).not.toHaveBeenCalled();
        });

        it('reports on the first press after the dialog is closed and opened again inside the window', async () => {
            const onPick = vi.fn();
            const view = await open({ onPick });
            entry('1').click();
            entry('1').click();
            await settle();

            view.rerender(
                <AutoFillDialog open={false} entries={ENTRIES} {...LABELS} onPick={onPick} />,
            );
            await settle();
            view.rerender(<AutoFillDialog open entries={ENTRIES} {...LABELS} onPick={onPick} />);
            await settle();
            entry('2').click();
            await settle();

            expect(onPick.mock.calls).toEqual([['Patience'], ['Curiosity']]);
        });

        it('holds through an unrelated redraw of the parent and through a refusal inside the window', async () => {
            const onConfirm = vi.fn();
            const view = await open({ multiple: true, onConfirm });
            fireEvent.click(entry('1'));
            confirmButton()!.click();
            await settle();
            expect(onConfirm).toHaveBeenCalledTimes(1);

            vi.advanceTimersByTime(150);
            view.rerender(
                <AutoFillDialog
                    open
                    multiple
                    entries={ENTRIES}
                    {...LABELS}
                    onConfirm={onConfirm}
                />,
            );
            await settle();
            confirmButton()!.click();
            view.rerender(
                <AutoFillDialog
                    open
                    multiple
                    entries={ENTRIES}
                    {...LABELS}
                    error="The profile could not be read."
                    onConfirm={onConfirm}
                />,
            );
            await settle();
            confirmButton()!.click();
            await settle();

            expect(onConfirm).toHaveBeenCalledTimes(1);
        });

        it('reports again after the window, with the dialog open and nothing changed', async () => {
            const onConfirm = vi.fn();
            await open({ multiple: true, onConfirm });
            fireEvent.click(entry('1'));
            confirmButton()!.click();
            await settle();

            vi.advanceTimersByTime(600);
            confirmButton()!.click();
            await settle();
            expect(onConfirm).toHaveBeenCalledTimes(2);
        });

        it('a caller that sets busy from the handler locks the button after the re-render', async () => {
            const onConfirm = vi.fn();
            function Busy() {
                const [busy, setBusy] = useState(false);
                return (
                    <AutoFillDialog
                        open
                        multiple
                        entries={ENTRIES}
                        {...LABELS}
                        busy={busy}
                        onConfirm={(labels) => {
                            onConfirm(labels);
                            setBusy(true);
                        }}
                    />
                );
            }
            render(<Busy />);
            await settle();
            fireEvent.click(entry('1'));
            const button = confirmButton()!;
            button.click();
            button.click();
            // One report for both presses of one tick: the re-render that locks the button has not
            // happened yet, and the dialog holds the second press itself.
            expect(onConfirm).toHaveBeenCalledTimes(1);
            await settle();
            expect(confirmButton()?.hasAttribute('disabled')).toBe(true);
            confirmButton()!.click();
            expect(onConfirm).toHaveBeenCalledTimes(1);
        });

        it('a double press on a ticked-then-limited box never reports a tick twice', async () => {
            const onConfirm = vi.fn();
            await open({ multiple: true, limitLeft: 1, onConfirm });
            fireEvent.click(entry('1'));
            fireEvent.click(confirmButton()!);
            expect(onConfirm.mock.calls).toEqual([[['Patience']]]);
        });
    });

    describe('keys', () => {
        it("draws entries whose values look like the family's own prefixed keys", async () => {
            // Keys are `e:<value>`: a value that already reads like one still draws its own row.
            await open({
                entries: [
                    { value: 'a', label: 'One' },
                    { value: 'e:a', label: 'Two' },
                    { value: 'empty', label: 'Three' },
                ],
            });
            expect(visibleEntries()).toEqual(['a', 'e:a', 'empty']);
            expect(byId('autofill-empty')).toBeNull();
        });
    });
});

describe('AutoFillDialog search without accents', () => {
    // Skills of the demo workshop's mechanics, one written with accents and one without.
    const SKILLS = [
        { value: '1', label: 'Wheel truing' },
        { value: '2', label: 'Rétro frame repair' },
        { value: '3', label: 'Cafe racer builds' },
    ];

    it('finds an accented label by its plain spelling, and a plain one by an accented spelling', async () => {
        await open({ entries: SKILLS });
        typeSearch('retro');
        expect(visibleEntries()).toEqual(['2']);
        typeSearch('CAFÉ');
        expect(visibleEntries()).toEqual(['3']);
    });
});
