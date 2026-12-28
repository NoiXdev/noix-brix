import { DEFAULT_UI_LABELS, maskDateKey } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import {
    StrictMode,
    createRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type ReactNode,
} from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { DateField, type DateFieldHandle, type DateFieldProps } from './DateField';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

interface Recorded {
    text: string[];
    open: boolean[];
    commit: number;
    clear: number;
    opened: number;
}

type FieldOverrides = Partial<DateFieldProps> & Record<string, unknown>;

/**
 * The shell as a picker drives it: the text and the open state live in the parent, so a text
 * change and an open change are written back, and commit, clear and opened are recorded.
 */
function renderField(props: FieldOverrides = {}, children: ReactNode = null) {
    const calls: Recorded = { text: [], open: [], commit: 0, clear: 0, opened: 0 };
    const controls: { setProps?: (next: FieldOverrides) => void } = {};
    function Harness() {
        const [extra, setExtra] = useState<FieldOverrides>({});
        const merged = { ...props, ...extra };
        const [text, setText] = useState((merged.text as string | undefined) ?? '');
        const [open, setOpen] = useState((merged.open as boolean | undefined) ?? false);
        controls.setProps = (next) => {
            setExtra((was) => ({ ...was, ...next }));
            if ('text' in next) setText(next.text as string);
            if ('open' in next) setOpen(next.open as boolean);
        };
        return (
            <DateField
                slotName="date-picker"
                placeholder="DD.MM.YYYY"
                narrow={false}
                {...merged}
                text={text}
                open={open}
                onTextChange={(value) => {
                    calls.text.push(value);
                    setText(value);
                }}
                onOpenChange={(value) => {
                    calls.open.push(value);
                    setOpen(value);
                }}
                onCommit={() => (calls.commit += 1)}
                onClear={() => (calls.clear += 1)}
                onOpened={() => (calls.opened += 1)}
            >
                {children}
            </DateField>
        );
    }
    const result = render(<Harness />);
    const setProps = (next: FieldOverrides) => act(() => controls.setProps!(next));
    return { ...result, calls, setProps };
}

function input(container: HTMLElement): HTMLInputElement {
    return container.querySelector('input')!;
}

const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

/** One character at the end, the way a keyboard types: value, caret, then an `insertText` event. */
function press(el: HTMLInputElement, char: string): void {
    act(() => {
        valueSetter.call(el, el.value + char);
        el.setSelectionRange(el.value.length, el.value.length);
        el.dispatchEvent(
            new InputEvent('input', { inputType: 'insertText', data: char, bubbles: true }),
        );
    });
}

function pressAll(el: HTMLInputElement, text: string): void {
    for (const char of text) {
        press(el, char);
    }
}

const calendar = <div data-testid="stub-calendar">calendar</div>;
const stubCalendar = () => document.body.querySelector('[data-testid="stub-calendar"]');
const sheet = () => document.body.querySelector<HTMLElement>('[data-testid="date-field-sheet"]');

function key(el: Element, name: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}

describe('DateField mask', () => {
    it.each([
        ['9999', '9.9.99'],
        ['10920', '10.9.20'],
        ['01011990', '01.01.1990'],
    ])('applies the mask prop while %j is typed at the end', (keys, shown) => {
        const { container, calls } = renderField({ mask: maskDateKey });

        pressAll(input(container), keys);

        expect(input(container).value).toBe(shown);
        expect(calls.text.at(-1)).toBe(shown);
    });

    it('takes whatever mask the parent passes in, and none without one', () => {
        const upper = renderField({
            mask: (_state: unknown, text: string) => ({
                text: text.toUpperCase(),
                typedSeparator: false,
            }),
        });
        pressAll(input(upper.container), 'ab');
        expect(input(upper.container).value).toBe('AB');

        const plain = renderField();
        pressAll(input(plain.container), 'ab');
        expect(input(plain.container).value).toBe('ab');
    });

    it('writes the masked text to the element even when the text would not change', () => {
        const { container } = renderField({ mask: maskDateKey });

        pressAll(input(container), '9.');

        expect(input(container).value).toBe('9.');
    });

    it('leaves deleting alone, so a backspace can take an automatic dot away', () => {
        const { container } = renderField({ mask: maskDateKey });
        pressAll(input(container), '9');
        const el = input(container);

        act(() => {
            valueSetter.call(el, '9');
            el.dispatchEvent(
                new InputEvent('input', { inputType: 'deleteContentBackward', bubbles: true }),
            );
        });

        expect(el.value).toBe('9');
    });

    it('leaves a paste alone: the mask runs on typing only', () => {
        const { container, calls } = renderField({ mask: maskDateKey });

        fireEvent.change(input(container), { target: { value: '9999' } });

        expect(input(container).value).toBe('9999');
        expect(calls.text.at(-1)).toBe('9999');
    });
});

describe('DateField events', () => {
    it('commits on blur and on Enter, and Enter is not prevented', () => {
        const { container, calls } = renderField({ text: '03.04.2025' });

        fireEvent.blur(input(container));
        expect(calls.commit).toBe(1);

        const enter = key(input(container), 'Enter');
        expect(calls.commit).toBe(2);
        expect(enter.defaultPrevented).toBe(false);
    });

    it('clears from the clear button and hides it while the text is empty', () => {
        const { container, calls, setProps } = renderField({ text: '03.04.2025' });
        const button = container.querySelector<HTMLElement>('[data-testid="date-field-clear"]')!;
        expect(button.classList).not.toContain('invisible');

        fireEvent.click(button);
        expect(calls.clear).toBe(1);

        setProps({ text: '' });
        expect(button.classList).toContain('invisible');
    });

    // A consumer's handler runs first, and nothing it does vetoes the field's own.
    it("runs a consumer's onKeyDown and onBlur first, and they cannot veto the field's", () => {
        const order: string[] = [];
        // Each consumer handler writes down what the field had done when it ran: nothing yet.
        const field = () =>
            `open ${calls.open.length} commit ${calls.commit} text ${calls.text.length}`;
        const { container, calls } = renderField({
            onKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => {
                order.push(`consumer ${event.key}, ${field()}`);
                event.preventDefault();
            },
            onBlur: () => order.push(`consumer blur, ${field()}`),
            onChange: () => order.push(`consumer change, ${field()}`),
        });
        const el = input(container);

        key(el, 'ArrowDown');
        expect(calls.open).toEqual([true]);
        key(el, 'Enter');
        expect(calls.commit).toBe(1);
        fireEvent.blur(el);
        expect(calls.commit).toBe(2);
        press(el, '1');
        expect(calls.text).toEqual(['1']);
        expect(order).toEqual([
            'consumer ArrowDown, open 0 commit 0 text 0',
            'consumer Enter, open 1 commit 0 text 0',
            'consumer blur, open 1 commit 1 text 0',
            'consumer change, open 1 commit 2 text 0',
        ]);
    });
});

describe('DateField markup', () => {
    it('names the open and clear buttons from the contract', () => {
        const { container } = renderField({ text: '03.04.2025' });

        expect(
            container.querySelector('[data-testid="date-field-open"]')?.getAttribute('aria-label'),
        ).toBe(DEFAULT_UI_LABELS.dateOpen);
        expect(
            container.querySelector('[data-testid="date-field-clear"]')?.getAttribute('aria-label'),
        ).toBe(DEFAULT_UI_LABELS.dateClear);
    });

    it('follows a provided catalogue for the button name and the error text', () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{ dateOpen: 'Show the month', dateInvalid: 'That is not a date.' }}
            >
                <DateField
                    slotName="date-picker"
                    text=""
                    placeholder=""
                    open={false}
                    narrow={false}
                    error
                />
            </UiLabelsProvider>,
        );

        expect(
            container.querySelector('[data-testid="date-field-open"]')?.getAttribute('aria-label'),
        ).toBe('Show the month');
        expect(container.querySelector('[data-testid="date-field-error"]')?.textContent).toBe(
            'That is not a date.',
        );
    });

    it('shows the parent text and placeholder, and names the outer element by slotName', () => {
        const { container } = renderField({ text: '03.04.2025', slotName: 'my-field' });

        expect(input(container).value).toBe('03.04.2025');
        expect(input(container).getAttribute('placeholder')).toBe('DD.MM.YYYY');
        expect((container.firstElementChild as HTMLElement).getAttribute('data-slot')).toBe(
            'my-field',
        );
    });

    it('shows the error the parent raises and points the input at it', () => {
        const { container, setProps } = renderField();
        expect(container.querySelector('[data-testid="date-field-error"]')).toBeNull();
        expect(input(container).getAttribute('aria-invalid')).toBeNull();

        setProps({ error: true });

        const error = container.querySelector('[data-testid="date-field-error"]')!;
        expect(error.textContent).toBe(DEFAULT_UI_LABELS.dateInvalid);
        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(input(container).getAttribute('aria-describedby')).toBe(error.getAttribute('id'));
    });

    it('draws the calendar glyph by default and lets a consumer replace it', () => {
        const plain = renderField();
        expect(plain.container.querySelector('[data-testid="date-field-open"] svg')).not.toBeNull();

        const custom = renderField({ calendarIcon: <i data-testid="custom-glyph" /> });
        expect(custom.container.querySelector('[data-testid="custom-glyph"]')).not.toBeNull();
        expect(custom.container.querySelector('[data-testid="date-field-open"] svg')).toBeNull();
    });

    it('draws the clear glyph by default and lets a consumer replace it', () => {
        const plain = renderField({ text: '03.04.2025' });
        expect(
            plain.container.querySelector('[data-testid="date-field-clear"] svg'),
        ).not.toBeNull();

        const custom = renderField({
            text: '03.04.2025',
            clearIcon: <i data-testid="custom-clear" />,
        });
        expect(custom.container.querySelector('[data-testid="custom-clear"]')).not.toBeNull();
        expect(custom.container.querySelector('[data-testid="date-field-clear"] svg')).toBeNull();
    });

    it('forwards attributes to the input, with the keyboard prop and text type winning', () => {
        const { container } = renderField({
            id: 'start',
            name: 'start',
            required: true,
            type: 'date',
            inputMode: 'text',
        });

        expect(input(container).getAttribute('id')).toBe('start');
        expect(input(container).getAttribute('name')).toBe('start');
        expect(input(container).hasAttribute('required')).toBe(true);
        expect(input(container).getAttribute('type')).toBe('text');
        expect(input(container).getAttribute('inputmode')).toBe('numeric');
        expect(input(container).getAttribute('autocomplete')).toBe('off');
    });

    it('switches to the text keyboard when the parent asks for it', () => {
        const { container } = renderField({ keyboard: 'text' });
        expect(input(container).getAttribute('inputmode')).toBe('text');
    });

    it('disables the input and both buttons, and a readOnly field locks the buttons', () => {
        const disabled = renderField({ text: '03.04.2025', disabled: true });
        expect(input(disabled.container).disabled).toBe(true);
        for (const id of ['open', 'clear']) {
            expect(
                disabled.container.querySelector<HTMLButtonElement>(
                    `[data-testid="date-field-${id}"]`,
                )!.disabled,
            ).toBe(true);
        }

        const readonly = renderField({ text: '03.04.2025', readOnly: true });
        expect(input(readonly.container).hasAttribute('readonly')).toBe(true);
        for (const id of ['open', 'clear']) {
            expect(
                readonly.container.querySelector<HTMLButtonElement>(
                    `[data-testid="date-field-${id}"]`,
                )!.disabled,
            ).toBe(true);
        }
    });

    it('exposes the input element, and hands it to the picker’s input ref too', () => {
        const handle = createRef<DateFieldHandle>();
        const inputRef = createRef<HTMLInputElement>();
        const { container } = render(
            <DateField
                ref={handle}
                inputRef={inputRef}
                slotName="date-picker"
                text=""
                placeholder=""
                open={false}
                narrow={false}
            />,
        );
        expect(handle.current?.input).toBe(input(container));
        expect(inputRef.current).toBe(input(container));
    });
});

describe('DateField error text', () => {
    it('draws the given error text', () => {
        const { container } = renderField({
            error: true,
            errorText: 'Enter a valid date (MM/DD/YYYY).',
        });

        expect(
            container.querySelector('[data-testid="date-field-error"]')?.textContent?.trim(),
        ).toBe('Enter a valid date (MM/DD/YYYY).');
    });

    it('draws the dateInvalid label without one', () => {
        const { container } = renderField({ error: true });

        expect(
            container.querySelector('[data-testid="date-field-error"]')?.textContent?.trim(),
        ).toBe('Enter a valid date (DD.MM.YYYY).');
    });
});

describe('DateField layer', () => {
    it('opens on ArrowDown and shows its children as a popover', async () => {
        const { container, calls } = renderField({}, calendar);
        const down = key(input(container), 'ArrowDown');

        expect(down.defaultPrevented).toBe(true);
        expect(calls.open.at(-1)).toBe(true);
        await waitFor(() => expect(stubCalendar()).not.toBeNull());
        expect(sheet()).toBeNull();
    });

    it('caps the popover at the height the engine leaves it, and lets it scroll there', async () => {
        // A short window (a repair-bench tablet on its side, 260px high) leaves the calendar less
        // room than it is tall on either side of its field; flip and shift only move a panel, so
        // the cap is what keeps it on the screen. The engine publishes the room it measured under
        // its own prefix, which the panel aliases to the name the class reads.
        renderField({ open: true }, calendar);
        await waitFor(() => expect(stubCalendar()).not.toBeNull());
        const panel = stubCalendar()!.parentElement!;
        const tokens = panel.className.split(/\s+/);

        expect(tokens).toContain('max-h-(--reka-popover-content-available-height)');
        expect(tokens).toContain('overflow-y-auto');
        expect(tokens).toContain('overflow-x-hidden');
        expect(panel.style.getPropertyValue('--reka-popover-content-available-height')).toBe(
            'var(--radix-popover-content-available-height)',
        );
    });

    it('closes on Escape in the input and claims the key', async () => {
        const { container, calls } = renderField({ open: true }, calendar);
        await waitFor(() => expect(stubCalendar()).not.toBeNull());

        const escape = key(input(container), 'Escape');

        expect(escape.defaultPrevented).toBe(true);
        expect(calls.open.at(-1)).toBe(false);
        await waitFor(() => expect(stubCalendar()).toBeNull());
    });

    it('leaves Escape alone while closed, for a surrounding dialog', () => {
        const { container, calls } = renderField({}, calendar);
        const escape = key(input(container), 'Escape');

        expect(escape.defaultPrevented).toBe(false);
        expect(calls.open).toEqual([]);
    });

    // The two halves of that, at the field's own handler: with the popover open its Escape is
    // claimed even with no layer listening above it, and a closed field leaves the key alone.
    it('claims Escape at the input only while the popover is open', () => {
        const seen: boolean[] = [];
        const outer = (event: { defaultPrevented: boolean; key: string }) => {
            if (event.key === 'Escape') seen.push(event.defaultPrevented);
        };
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <div onKeyDown={outer}>
                    <DateField
                        slotName="date-picker"
                        text=""
                        placeholder=""
                        open={open}
                        onOpenChange={setOpen}
                        narrow={false}
                    />
                </div>
            );
        }
        const { container } = render(<Host />);
        fireEvent.keyDown(input(container), { key: 'Escape' });
        fireEvent.keyDown(input(container), { key: 'Escape' });
        expect(seen).toEqual([true, false]);
    });

    it('opens from the open button', async () => {
        const { container, calls } = renderField({}, calendar);
        fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);

        expect(calls.open.at(-1)).toBe(true);
        await waitFor(() => expect(stubCalendar()).not.toBeNull());
    });

    it('does not open while disabled or readOnly', async () => {
        const disabled = renderField({ disabled: true }, calendar);
        key(input(disabled.container), 'ArrowDown');
        fireEvent.click(disabled.container.querySelector('[data-testid="date-field-open"]')!);
        expect(disabled.calls.open).not.toContain(true);

        const readonly = renderField({ readOnly: true }, calendar);
        key(input(readonly.container), 'ArrowDown');
        expect(readonly.calls.open).not.toContain(true);
        // Nothing is waiting to appear: a layer opens in the same commit as its state.
        await act(async () => {});
        expect(stubCalendar()).toBeNull();
    });

    it('announces `opened` once the layer is up', async () => {
        const { calls, setProps } = renderField({}, calendar);
        setProps({ open: true });

        await waitFor(() => expect(calls.opened).toBe(1));
        await act(async () => {});
        expect(calls.opened).toBe(1);
    });

    it('shows the same children as a bottom sheet named by the contract when narrow', async () => {
        renderField({ narrow: true, open: true }, calendar);
        await waitFor(() => expect(sheet()).not.toBeNull());

        // One calendar in the document: a regression that rendered the popover beside the
        // sheet would draw two.
        expect(document.body.querySelectorAll('[data-testid="stub-calendar"]')).toHaveLength(1);
        expect(sheet()?.querySelector('[data-testid="stub-calendar"]')).not.toBeNull();
        expect(sheet()?.textContent).toContain(DEFAULT_UI_LABELS.dateCalendar);
    });

    it('keeps the keyboard on the sheet: announces `opened` and closes on Escape', async () => {
        const { calls, setProps } = renderField({ narrow: true }, calendar);
        setProps({ open: true });
        await waitFor(() => expect(calls.opened).toBe(1));

        act(() => {
            sheet()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });

        expect(calls.open.at(-1)).toBe(false);
    });

    // ADR 0024: the popover's content, the sheet's scrim and the sheet's content are portalled,
    // and each ends React's dispatch, so nothing above the field hears what happens inside them.
    it('keeps a press and a key inside each layer from reaching handlers above the field', async () => {
        const heard: string[] = [];
        function Host({ narrow }: { narrow: boolean }) {
            return (
                <div
                    onClick={() => heard.push('click')}
                    onKeyDown={() => heard.push('keydown')}
                    onPointerDown={() => heard.push('pointerdown')}
                >
                    <DateField slotName="date-picker" text="" placeholder="" open narrow={narrow}>
                        <button type="button" data-testid="inside">
                            inside
                        </button>
                    </DateField>
                </div>
            );
        }
        const popover = render(<Host narrow={false} />);
        const inside = () => document.body.querySelector<HTMLElement>('[data-testid="inside"]')!;
        await waitFor(() => expect(inside()).not.toBeNull());
        fireEvent.click(inside());
        fireEvent.keyDown(inside(), { key: 'a' });
        expect(heard).toEqual([]);
        popover.unmount();

        render(<Host narrow />);
        await waitFor(() => expect(sheet()).not.toBeNull());
        fireEvent.click(inside());
        fireEvent.keyDown(inside(), { key: 'a' });
        fireEvent.click(sheet()!);
        const scrim = document.body.querySelector<HTMLElement>('.bg-black\\/40')!;
        expect(scrim).not.toBeNull();
        fireEvent.pointerDown(scrim);
        fireEvent.click(scrim);
        expect(heard).toEqual([]);
    });
});

// One request to close per gesture. One Escape in the input reaches both the layer's own document
// listener and the field's keydown handler, before any render in between; the owner hears one
// close, not two (a picker that commits on close would commit twice).
describe('DateField closes once', () => {
    function renderOpen(narrow: boolean, strict: boolean) {
        const open: boolean[] = [];
        function Harness() {
            const [shown, setShown] = useState(true);
            return (
                <DateField
                    slotName="date-picker"
                    text=""
                    placeholder=""
                    narrow={narrow}
                    open={shown}
                    onOpenChange={(value) => {
                        open.push(value);
                        setShown(value);
                    }}
                >
                    <button type="button" data-testid="inside">
                        inside
                    </button>
                </DateField>
            );
        }
        const tree = strict ? (
            <StrictMode>
                <Harness />
            </StrictMode>
        ) : (
            <Harness />
        );
        const result = render(tree);
        const inside = () => document.body.querySelector<HTMLElement>('[data-testid="inside"]');
        return { ...result, open, inside };
    }

    /** The layers listen for a press or focus outside from the tick after they opened. */
    async function tick(): Promise<void> {
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
    }

    describe.each([
        ['the popover', false],
        ['the sheet', true],
    ])('in %s', (_where, narrow) => {
        it.each([false, true])(
            'reports one close for one Escape in the input (StrictMode %s)',
            async (strict) => {
                const { container, open, inside } = renderOpen(narrow, strict);
                await waitFor(() => expect(inside()).not.toBeNull());
                await tick();

                const escape = key(input(container), 'Escape');

                expect(open).toEqual([false]);
                expect(escape.defaultPrevented).toBe(true);
                await waitFor(() => expect(inside()).toBeNull());
                expect(open).toEqual([false]);
            },
        );

        it.each([false, true])(
            'reports one close for one Escape inside the layer (StrictMode %s)',
            async (strict) => {
                const { open, inside } = renderOpen(narrow, strict);
                await waitFor(() => expect(inside()).not.toBeNull());
                await tick();

                key(inside()!, 'Escape');

                expect(open).toEqual([false]);
                await waitFor(() => expect(inside()).toBeNull());
            },
        );
    });

    it.each([false, true])(
        'reports one close for a press outside the popover (StrictMode %s)',
        async (strict) => {
            const { open, inside } = renderOpen(false, strict);
            await waitFor(() => expect(inside()).not.toBeNull());
            await tick();

            fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
            fireEvent.click(document.body);

            await waitFor(() => expect(inside()).toBeNull());
            expect(open).toEqual([false]);
        },
    );

    it.each([false, true])(
        'reports one close when focus leaves the popover (StrictMode %s)',
        async (strict) => {
            const { open, inside } = renderOpen(false, strict);
            await waitFor(() => expect(inside()).not.toBeNull());
            await tick();
            const elsewhere = document.createElement('button');
            document.body.appendChild(elsewhere);

            act(() => inside()!.focus());
            act(() => elsewhere.focus());

            await waitFor(() => expect(inside()).toBeNull());
            expect(open).toEqual([false]);
        },
    );

    it.each([false, true])(
        'reports one close for the open button pressed again (StrictMode %s)',
        async (strict) => {
            const { container, open, inside } = renderOpen(false, strict);
            await waitFor(() => expect(inside()).not.toBeNull());

            fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);

            await waitFor(() => expect(inside()).toBeNull());
            expect(open).toEqual([false]);
        },
    );

    it('closes nothing from the clear button', async () => {
        const { container, open, inside } = renderOpen(false, false);
        await waitFor(() => expect(inside()).not.toBeNull());

        fireEvent.click(container.querySelector('[data-testid="date-field-clear"]')!);

        expect(open).toEqual([]);
    });
});

describe('DateField and its parent', () => {
    it('reports a typed character once, as the parent sees it', () => {
        const onTextChange = vi.fn();
        const { container } = render(
            <DateField
                slotName="date-picker"
                text=""
                onTextChange={onTextChange}
                placeholder=""
                open={false}
                narrow={false}
            />,
        );
        press(input(container), '1');
        expect(onTextChange.mock.calls).toEqual([['1']]);
    });
});

// The phone calendar is the dialog's shared sheet (stage 3c), not a sheet of its own.
describe('DateField on the shared sheet', () => {
    const sheetEl = () =>
        document.body.querySelector<HTMLElement>('[data-testid="date-field-sheet"]');
    const handles = (root: HTMLElement) =>
        Array.from(root.querySelectorAll<HTMLElement>('div')).filter(
            (el) =>
                el.classList.contains('bg-border') && el.closest('[aria-hidden="true"]') !== null,
        );
    const POPOVER =
        'border-border bg-popover z-50 max-h-(--reka-popover-content-available-height) overflow-x-hidden overflow-y-auto rounded-xl border p-2.5 shadow-lg outline-none';

    // Fails if: the wide layer moves onto the dialog as well.
    it("keeps today's popover above the breakpoint", async () => {
        renderField({ open: true }, calendar);
        await waitFor(() => expect(stubCalendar()).not.toBeNull());
        expect(stubCalendar()!.parentElement!.className).toBe(POPOVER);
        expect(sheetEl()).toBeNull();
    });

    // Fails if: the field draws its own handle beside the shared sheet's.
    it("draws the shared sheet's handle once", async () => {
        renderField({ narrow: true, open: true }, calendar);
        await waitFor(() => expect(sheetEl()).not.toBeNull());
        const found = handles(sheetEl()!);
        expect(found).toHaveLength(1);
        expect([...found[0]!.classList].sort()).toEqual([
            'bg-border',
            'h-1',
            'rounded-full',
            'w-10',
        ]);
        expect(found[0]!.parentElement!.classList.contains('pt-2.5')).toBe(true);
    });

    it('caps the sheet at 85dvh and slides it in from the bottom', async () => {
        renderField({ narrow: true, open: true }, calendar);
        await waitFor(() => expect(sheetEl()).not.toBeNull());
        const tokens = sheetEl()!.className.split(/\s+/);
        expect(tokens).toContain('max-h-[85dvh]');
        expect(tokens).not.toContain('max-h-[90dvh]');
        expect(tokens).toContain('starting:translate-y-full');
        expect(tokens).toContain('overflow-y-auto');
        expect(document.body.querySelector('[data-testid="dialog-overlay"]')).not.toBeNull();
    });

    it('keeps its test id and its title', async () => {
        renderField({ narrow: true, open: true }, calendar);
        await waitFor(() => expect(sheetEl()).not.toBeNull());
        const panel = sheetEl()!;
        expect(panel.getAttribute('role')).toBe('dialog');
        const title = document.getElementById(panel.getAttribute('aria-labelledby')!);
        expect(title?.textContent).toBe(DEFAULT_UI_LABELS.dateCalendar);
        expect(title?.classList.contains('sr-only')).toBe(true);
        expect(panel.hasAttribute('aria-describedby')).toBe(false);
    });
});
