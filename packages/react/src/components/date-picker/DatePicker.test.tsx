import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import {
    StrictMode,
    Suspense,
    createRef,
    startTransition,
    useEffect,
    useState,
    type ReactNode,
} from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { DatePicker, type DatePickerProps } from './DatePicker';
import { provideDateFieldGuard, type DateFieldGuard } from './dateFieldGuard';
import { useBreakpoint } from '../../lib/useBreakpoint';

// A transparent spy: every suite below runs the real composable, and the breakpoint case reads
// which query the picker handed it.
vi.mock('../../lib/useBreakpoint', async (actual) => {
    const real = await actual<typeof import('../../lib/useBreakpoint')>();
    return { useBreakpoint: vi.fn(real.useBreakpoint) };
});

installDomShims();

const ERROR_TEXT = 'Enter a valid date (DD.MM.YYYY).';

beforeEach(() => {
    // Only Date is faked: the engines' focus handling and dismiss listeners run on real timers,
    // and the clock keeps moving.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

type Props = Partial<DatePickerProps> & Record<string, unknown>;

/**
 * Rendered with its value wired back, as a parent holding the value in state would. `setProps`
 * re-renders it with props of its own, `emitted` is every value it reported.
 */
function renderPicker(props: Props = {}) {
    const emitted: string[] = [];
    const controls: { set?: (next: Props) => void } = {};
    const expose = (set: (next: Props) => void) => {
        controls.set = set;
    };
    function Harness() {
        const [extra, setExtra] = useState<Props>({});
        const [value, setValue] = useState((props.value as string | undefined) ?? '');
        useEffect(() => {
            expose((next) => {
                setExtra((was) => ({ ...was, ...next }));
                if ('value' in next) setValue(next.value as string);
            });
        }, []);
        return (
            <DatePicker
                {...props}
                {...extra}
                value={value}
                onValueChange={(next) => {
                    emitted.push(next);
                    setValue(next);
                }}
            />
        );
    }
    const result = render(<Harness />);
    const setProps = (next: Props) => act(() => controls.set!(next));
    return { ...result, emitted, setProps };
}

const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

function input(container: HTMLElement): HTMLInputElement {
    return container.querySelector('input')!;
}

/** Puts `text` in the field as a paste would, and leaves the field. */
function type(el: HTMLInputElement, text: string): void {
    fireEvent.change(el, { target: { value: text } });
    fireEvent.blur(el);
}

function errorText(container: HTMLElement): HTMLElement | null {
    return container.querySelector('[data-testid="date-field-error"]');
}

function day(iso: string): HTMLButtonElement {
    const cell = document.body.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`);
    if (cell === null) {
        throw new Error(`no day cell for ${iso}`);
    }
    return cell;
}

const panel = () => document.body.querySelector('[data-testid="date-picker-panel"]');

async function open(container: HTMLElement): Promise<void> {
    fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
    await waitFor(() => expect(panel()).not.toBeNull());
}

/** A stand-in for window.matchMedia that answers every query with `matches`. */
function stubMatchMedia(matches: boolean) {
    const matchMedia = vi.fn((media: string) => ({
        matches,
        media,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
}

describe('DatePicker typing', () => {
    it('normalises a short date on blur and emits the ISO value', () => {
        const { container, emitted } = renderPicker();
        type(input(container), '3.4.25');

        expect(emitted).toEqual(['2025-04-03']);
        expect(input(container).value).toBe('03.04.2025');
    });

    it('shows the value as day.month.year', () => {
        const { container } = renderPicker({ value: '2027-03-31' });
        expect(input(container).value).toBe('31.03.2027');
    });

    it('keeps an impossible date as typed, shows the error and emits nothing', () => {
        const { container, emitted } = renderPicker();
        type(input(container), '31.02.2026');

        const error = errorText(container)!;
        expect(error.textContent).toBe(ERROR_TEXT);
        expect(emitted).toEqual([]);
        expect(input(container).value).toBe('31.02.2026');
        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(input(container).getAttribute('aria-describedby')).toBe(error.getAttribute('id'));
    });

    it('emits an empty string when the text is cleared', () => {
        const { container, emitted } = renderPicker({ value: '2025-04-03' });
        type(input(container), '');

        expect(emitted).toEqual(['']);
    });

    it('clears the field from the clear button', () => {
        const { container, emitted } = renderPicker({ value: '2025-04-03' });
        fireEvent.click(container.querySelector('[data-testid="date-field-clear"]')!);

        expect(emitted).toEqual(['']);
        expect(input(container).value).toBe('');
    });

    it('does not emit when the text is left unchanged', () => {
        const { container, emitted } = renderPicker({ value: '2025-04-03' });
        fireEvent.blur(input(container));

        expect(emitted).toEqual([]);
    });

    it('commits on Enter before the form submits, without preventing the submit', () => {
        const submitted: string[] = [];
        function Harness() {
            const [value, setValue] = useState('');
            return (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        submitted.push(value);
                    }}
                >
                    <DatePicker value={value} onValueChange={setValue} />
                </form>
            );
        }
        const { container } = render(<Harness />);
        const field = input(container);
        fireEvent.change(field, { target: { value: '03.04.2025' } });

        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            field.dispatchEvent(enter);
        });
        // The browser's implicit submission follows the keydown.
        fireEvent.submit(container.querySelector('form')!);

        expect(enter.defaultPrevented).toBe(false);
        expect(submitted).toEqual(['2025-04-03']);
    });

    it('takes the placeholder from the ui labels', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ datePlaceholder: 'YYYY-style' }}>
                <DatePicker value="" />
            </UiLabelsProvider>,
        );

        expect(input(container).getAttribute('placeholder')).toBe('YYYY-style');
    });

    it('uses the English placeholder and the numeric keypad by default', () => {
        const { container } = renderPicker();
        expect(input(container).getAttribute('placeholder')).toBe('DD.MM.YYYY');
        expect(input(container).getAttribute('inputmode')).toBe('numeric');
    });
});

describe('DatePicker bounds', () => {
    it('rejects a typed date before min: keeps the text, sets the error, leaves the value', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-10', min: '2026-11-03' });
        type(input(container), '02.11.2026');

        expect(errorText(container)).not.toBeNull();
        expect(input(container).value).toBe('02.11.2026');
        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(emitted).toEqual([]);
    });

    it('rejects a typed date after max: keeps the text, sets the error, leaves the value', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-01', max: '2026-11-03' });
        type(input(container), '04.11.2026');

        expect(errorText(container)).not.toBeNull();
        expect(input(container).value).toBe('04.11.2026');
        expect(emitted).toEqual([]);
    });

    // Fails if: a date that reads but lies outside a bound gets the words of a typo.
    it('words a date before min and after max by the limit it broke, and a typo as before', () => {
        const { container } = renderPicker({
            value: '2026-11-05',
            min: '2026-11-03',
            max: '2026-11-09',
        });
        type(input(container), '02.11.2026');
        expect(errorText(container)?.textContent?.trim()).toBe(
            'Choose a date on or after 03.11.2026.',
        );
        expect(input(container).validationMessage).toBe('Choose a date on or after 03.11.2026.');

        type(input(container), '10.11.2026');
        expect(errorText(container)?.textContent?.trim()).toBe(
            'Choose a date on or before 09.11.2026.',
        );

        type(input(container), '99.99.2026');
        expect(errorText(container)?.textContent?.trim()).toBe('Enter a valid date (DD.MM.YYYY).');
        expect(input(container).validationMessage).toBe('Enter a valid date (DD.MM.YYYY).');
    });

    it('falls back to the invalid-date words for a bound that is not a plain date', () => {
        const { container, emitted } = renderPicker({
            value: '2026-11-05',
            min: '2026-11-03T10:00',
        });
        type(input(container), '02.11.2026');

        expect(errorText(container)?.textContent?.trim()).toBe(ERROR_TEXT);
        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(emitted).toEqual([]);
    });

    // Fails if: the validity message waits for the layout effect of the next render.
    it('sets the validity message in the same call that refuses the date', () => {
        const { container } = renderPicker({
            value: '2026-11-05',
            min: '2026-11-03',
            max: '2026-11-09',
        });
        const el = input(container);
        // Outside `act`, so no render or effect runs between the refusal and the read.
        el.value = '02.11.2026';
        valueSetter.call(el, '02.11.2026');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        expect(el.validationMessage).toBe('Choose a date on or after 03.11.2026.');
    });

    it('accepts a typed date on the bound itself', () => {
        const { container, emitted } = renderPicker({ min: '2026-11-03', max: '2026-11-03' });
        type(input(container), '03.11.2026');

        expect(errorText(container)).toBeNull();
        expect(emitted).toEqual(['2026-11-03']);
    });

    it('shows a stored value outside min/max without an error until it is edited', () => {
        const { container, emitted } = renderPicker({ value: '2020-01-01', min: '2026-01-01' });

        expect(input(container).value).toBe('01.01.2020');
        expect(errorText(container)).toBeNull();

        fireEvent.blur(input(container));
        expect(errorText(container)).toBeNull();
        expect(emitted).toEqual([]);

        type(input(container), '2.1.2020');
        expect(errorText(container)).not.toBeNull();
    });

    it('replaces the text and clears a shown error when the value changes from outside', () => {
        const { container, setProps } = renderPicker();
        type(input(container), '31.02.2026');
        expect(errorText(container)).not.toBeNull();

        setProps({ value: '2025-01-01' });

        expect(input(container).value).toBe('01.01.2025');
        expect(errorText(container)).toBeNull();
        expect(input(container).getAttribute('aria-invalid')).toBeNull();
        expect(input(container).validationMessage).toBe('');
    });
});

/** Types one character at the end the way a keyboard does: value, caret, then an `insertText` input event. */
function press(el: HTMLInputElement, char: string): void {
    act(() => {
        valueSetter.call(el, el.value + char);
        el.setSelectionRange(el.value.length, el.value.length);
        el.dispatchEvent(
            new InputEvent('input', { inputType: 'insertText', data: char, bubbles: true }),
        );
    });
}

/** Sets the whole text with the caret at its end, then fires one input event of `inputType`. */
function edit(el: HTMLInputElement, text: string, inputType: string, data: string | null): void {
    act(() => {
        valueSetter.call(el, text);
        el.setSelectionRange(text.length, text.length);
        el.dispatchEvent(new InputEvent('input', { inputType, data, bubbles: true }));
    });
}

function pressAll(el: HTMLInputElement, text: string): void {
    for (const char of text) {
        press(el, char);
    }
}

describe('DatePicker typing mask', () => {
    it.each([
        ['9999', '9.9.99', '1999-09-09'],
        ['10920', '10.9.20', '2020-09-10'],
        ['01011990', '01.01.1990', '1990-01-01'],
    ])('puts in the dots while %j is typed, then normalises on blur', (keys, shown, iso) => {
        const { container, emitted } = renderPicker();

        pressAll(input(container), keys);
        expect(input(container).value).toBe(shown);

        fireEvent.blur(input(container));
        expect(emitted.at(-1)).toBe(iso);
    });

    it('swallows a dot typed right after an automatic one', () => {
        const { container } = renderPicker();

        pressAll(input(container), '9.');

        expect(input(container).value).toBe('9.');
    });

    // #261: the mask steps aside at the hyphen after an ISO year.
    it.each([
        [{ format: 'DD.MM.YYYY' }, '01.12.2026'],
        [{ format: 'locale', locale: 'de-DE' }, '01.12.2026'],
        [{ format: 'MM/DD/YYYY' }, '12/01/2026'],
        [{ format: 'DD-MM-YYYY' }, '01-12-2026'],
    ] as [Props, string][])('reads ISO typed key by key with %j', (props, shown) => {
        const { container, emitted } = renderPicker(props);

        pressAll(input(container), '2026');
        press(input(container), '-');
        expect(input(container).value).toBe('2026-');
        pressAll(input(container), '12-01');
        expect(input(container).value).toBe('2026-12-01');

        fireEvent.blur(input(container));
        expect(emitted).toEqual(['2026-12-01']);
        expect(input(container).value).toBe(shown);
        expect(errorText(container)).toBeNull();
    });

    it('commits ISO typed key by key on Enter', () => {
        const { container, emitted } = renderPicker({ format: 'DD.MM.YYYY' });

        pressAll(input(container), '2026-12-01');
        fireEvent.keyDown(input(container), { key: 'Enter' });

        expect(emitted).toEqual(['2026-12-01']);
    });

    it.each([
        [{ format: 'DD-MM-YYYY' }, '2012-12-01', '2012-12-01', '01-12-2012'],
        [{ format: 'locale', locale: 'nl-NL' }, '2012-12-01', '2012-12-01', '01-12-2012'],
        [{ format: 'DD-MM-YYYY' }, '2112-3-4', '2112-03-04', '04-03-2112'],
        [{ format: 'MM-DD-YYYY' }, '1231-12-01', '1231-12-01', '12-01-1231'],
        [{ format: 'MM-DD-YYYY' }, '2005-12-01', '2005-12-01', '12-01-2005'],
    ] as [Props, string, string, string][])(
        'reads ISO whose year fills a day and a month with %j',
        (props, keys, iso, shown) => {
            const { container, emitted } = renderPicker(props);

            pressAll(input(container), keys);
            expect(input(container).value).toBe(keys);

            fireEvent.blur(input(container));
            expect(emitted).toEqual([iso]);
            expect(input(container).value).toBe(shown);
        },
    );

    it.each([
        [{ format: 'DD-MM-YYYY' }, '20-12-2026', '2026-12-20'],
        [{ format: 'locale', locale: 'nl-NL' }, '20-12-2026', '2026-12-20'],
        [{ format: 'MM-DD-YYYY' }, '12-31-2026', '2026-12-31'],
    ] as [Props, string, string][])(
        'keeps hand-typed hyphens as the format with %j',
        (props, keys, iso) => {
            const { container, emitted } = renderPicker(props);

            pressAll(input(container), keys);
            expect(input(container).value).toBe(keys);

            fireEvent.blur(input(container));
            expect(emitted).toEqual([iso]);
        },
    );

    it('forgets the typing history once the field is emptied or committed', () => {
        const { container, emitted } = renderPicker({ format: 'DD-MM-YYYY' });

        // A hand-typed hyphen, then the field emptied: ISO typed next is read.
        pressAll(input(container), '20-');
        fireEvent.change(input(container), { target: { value: '' } });
        pressAll(input(container), '2012-12-01');
        expect(input(container).value).toBe('2012-12-01');
        fireEvent.blur(input(container));
        expect(emitted).toEqual(['2012-12-01']);
    });

    it('goes on masking after a paste', () => {
        const { container, emitted } = renderPicker({ format: 'DD-MM-YYYY' });
        const el = input(container);

        pressAll(el, '20-');
        edit(el, '20-12-', 'insertFromPaste', '12-');
        pressAll(el, '2026');
        expect(el.value).toBe('20-12-2026');
        fireEvent.blur(el);
        expect(emitted).toEqual(['2026-12-20']);

        edit(el, '2012-12', 'insertFromPaste', '2012-12');
        pressAll(el, '-01');
        expect(el.value).toBe('2012-12-01');
        fireEvent.blur(el);
        expect(emitted).toEqual(['2026-12-20', '2012-12-01']);
    });

    it('absorbs a hyphen typed over a selection at the end', () => {
        const { container, emitted } = renderPicker({ format: 'DD-MM-YYYY' });
        const el = input(container);

        pressAll(el, '20-12-');
        // `12-` selected and typed over with a hand-typed hyphen.
        edit(el, '20--', 'insertText', '-');
        expect(el.value).toBe('20-');
        pressAll(el, '12-2026');
        expect(el.value).toBe('20-12-2026');
        fireEvent.blur(el);
        expect(emitted).toEqual(['2026-12-20']);
    });

    it('takes an insertText with no data as the whole text', () => {
        const { container, emitted } = renderPicker({ format: 'DD-MM-YYYY' });
        const el = input(container);

        pressAll(el, '20-12-');
        edit(el, '20-12-2', 'insertText', null);
        expect(el.value).toBe('20-12-2');
        pressAll(el, '026');
        expect(el.value).toBe('20-12-2026');
        fireEvent.blur(el);
        expect(emitted).toEqual(['2026-12-20']);
    });

    it('still masks four digits typed in the format order', () => {
        const { container, emitted } = renderPicker({ format: 'DD.MM.YYYY' });

        pressAll(input(container), '0112');
        expect(input(container).value).toBe('01.12.');
        pressAll(input(container), '2026');
        expect(input(container).value).toBe('01.12.2026');

        fireEvent.blur(input(container));
        expect(emitted).toEqual(['2026-12-01']);
    });

    it('reads pasted digits the way typed ones would have been masked', () => {
        const { container, emitted } = renderPicker();

        type(input(container), '9999');

        expect(emitted.at(-1)).toBe('1999-09-09');
        expect(input(container).value).toBe('09.09.1999');
    });
});

describe('DatePicker attributes', () => {
    it('keeps the number pad against a forwarded inputMode', () => {
        const { container } = renderPicker({ inputMode: 'text' });
        expect(input(container).getAttribute('inputmode')).toBe('numeric');
    });

    it('forwards id, test id, name, required and aria-invalid to the inner input', () => {
        const { container } = renderPicker({
            id: 'birthday',
            'data-testid': 'field-birthday',
            name: 'birthday',
            required: true,
            'aria-invalid': 'true',
        });
        const field = input(container);
        const outer = container.firstElementChild as HTMLElement;

        expect(field.getAttribute('id')).toBe('birthday');
        expect(field.getAttribute('data-testid')).toBe('field-birthday');
        expect(field.getAttribute('name')).toBe('birthday');
        expect(field.hasAttribute('required')).toBe(true);
        expect(field.getAttribute('aria-invalid')).toBe('true');
        expect(outer.getAttribute('id')).toBeNull();
        expect(outer.getAttribute('data-testid')).toBeNull();
        // A parent-supplied error gives the red border only, not the component's own text.
        expect(errorText(container)).toBeNull();
    });

    it('puts a caller className and style on the outer element', () => {
        const { container } = renderPicker({ className: 'w-40', style: { maxWidth: '9rem' } });
        const outer = container.firstElementChild as HTMLElement;
        expect(outer.getAttribute('data-slot')).toBe('date-picker');
        expect(outer.classList).toContain('w-40');
        expect(outer.style.maxWidth).toBe('9rem');
        expect(input(container).classList).not.toContain('w-40');
        expect(input(container).getAttribute('style')).toBeNull();
    });

    it('hands its ref to the inner input', () => {
        const ref = createRef<HTMLInputElement>();
        const { container } = render(<DatePicker value="" ref={ref} />);
        expect(ref.current).toBe(input(container));
    });

    it('disables the input and both buttons', () => {
        const { container } = renderPicker({ value: '2025-04-03', disabled: true });

        expect(input(container).disabled).toBe(true);
        expect(
            container.querySelector<HTMLButtonElement>('[data-testid="date-field-open"]')!.disabled,
        ).toBe(true);
        expect(
            container.querySelector<HTMLButtonElement>('[data-testid="date-field-clear"]')!
                .disabled,
        ).toBe(true);
    });
});

describe('DatePicker calendar', () => {
    it('opens from the calendar button, shows the selected day and closes on a pick', async () => {
        stubMatchMedia(false);
        const { container, emitted } = renderPicker({ value: '2026-11-03' });
        await open(container);

        expect(day('2026-11-03').className).toContain('h-8');

        fireEvent.click(day('2026-11-15'));

        expect(emitted).toEqual(['2026-11-15']);
        expect(input(container).value).toBe('15.11.2026');
        await waitFor(() =>
            expect(document.body.querySelector('[data-date="2026-11-15"]')).toBeNull(),
        );
    });

    it('picks today from the footer', async () => {
        stubMatchMedia(false);
        const { container, emitted } = renderPicker();
        await open(container);

        fireEvent.click(document.body.querySelector('[data-testid="date-picker-today"]')!);

        expect(emitted).toEqual(['2026-11-03']);
    });

    it('clears from the footer', async () => {
        stubMatchMedia(false);
        const { container, emitted } = renderPicker({ value: '2026-11-03' });
        await open(container);

        fireEvent.click(document.body.querySelector('[data-testid="date-picker-reset"]')!);

        expect(emitted).toEqual(['']);
    });

    it('opens the calendar as a bottom sheet with large day cells below 640px', async () => {
        const matchMedia = stubMatchMedia(true);
        const { container } = renderPicker({ value: '2027-03-31' });
        await open(container);

        expect(matchMedia).toHaveBeenCalledWith('(max-width: 639px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
        expect(day('2027-03-31').className).toContain('h-10');
    });

    it('moves focus onto the selected day once the calendar is up', async () => {
        const { container } = renderPicker({ value: '2026-11-12' });
        await open(container);

        await waitFor(() =>
            expect(document.activeElement?.getAttribute('data-date')).toBe('2026-11-12'),
        );
    });

    // An `<html lang>` that `Intl` refuses (the underscore form a server writes) used to throw
    // while the calendar rendered, and the error unmounted the whole application. The panel now
    // falls back to German, where the Vue panel stays closed with an error (probed).
    it('opens in German under an <html lang> that is not a language tag', async () => {
        stubMatchMedia(false);
        document.documentElement.lang = 'en_US';
        try {
            const { container } = render(
                <div>
                    <p data-testid="rest-of-page">The bench</p>
                    <DatePicker defaultValue="2026-11-10" />
                </div>,
            );
            await open(container);

            expect(document.body.querySelector('[data-testid="rest-of-page"]')).not.toBeNull();
            const month = document.body.querySelector<HTMLSelectElement>(
                '[data-testid="date-picker-month"]',
            )!;
            expect(month.options[2]?.textContent).toBe('März');
            expect(day('2026-11-10').getAttribute('aria-label')).toBe(
                'Dienstag, 10. November 2026',
            );
        } finally {
            document.documentElement.lang = '';
        }
    });
});

// Review focus 2: typing, or a value from outside, while the calendar is open.
describe('DatePicker with the calendar open', () => {
    it('moves the grid to a date typed and committed with Enter, and stays open', async () => {
        const { container, emitted } = renderPicker({ value: '2026-11-03' });
        await open(container);

        const field = input(container);
        fireEvent.change(field, { target: { value: '15.12.2026' } });
        fireEvent.keyDown(field, { key: 'Enter' });

        expect(emitted).toEqual(['2026-12-15']);
        expect(panel()).not.toBeNull();
        expect(
            document.body.querySelector<HTMLSelectElement>('[data-testid="date-picker-month"]')!
                .value,
        ).toBe('12');
        expect(day('2026-12-15').getAttribute('data-selected')).toBe('true');
    });

    it('moves the grid to a value the parent changes, drops a shown error and reports nothing', async () => {
        const { container, emitted, setProps } = renderPicker({ value: '2026-11-03' });
        await open(container);
        fireEvent.change(input(container), { target: { value: '31.02.2026' } });
        fireEvent.keyDown(input(container), { key: 'Enter' });
        expect(errorText(container)).not.toBeNull();

        setProps({ value: '2027-01-20' });

        expect(emitted).toEqual([]);
        expect(errorText(container)).toBeNull();
        expect(input(container).value).toBe('20.01.2027');
        expect(panel()).not.toBeNull();
        expect(
            document.body.querySelector<HTMLSelectElement>('[data-testid="date-picker-year"]')!
                .value,
        ).toBe('2027');
        expect(day('2027-01-20').getAttribute('data-selected')).toBe('true');
    });
});

describe('DatePicker and a parent that lets go', () => {
    // Ruling 7: a withdrawn value keeps what the field shows, and reports nothing.
    it('keeps the shown date when the value is withdrawn, and reports nothing', () => {
        const onValueChange = vi.fn();
        const { container, rerender } = render(
            <DatePicker value="2026-11-10" onValueChange={onValueChange} />,
        );

        rerender(<DatePicker onValueChange={onValueChange} />);

        expect(input(container).value).toBe('10.11.2026');
        expect(onValueChange).not.toHaveBeenCalled();
    });

    // Ruling 8: the field shows what it committed even when the parent does not echo it.
    it('shows the committed text to a parent that ignores onValueChange', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <DatePicker value="2026-11-10" onValueChange={onValueChange} />,
        );

        type(input(container), '12.11.2026');

        expect(onValueChange.mock.calls).toEqual([['2026-11-12']]);
        expect(input(container).value).toBe('12.11.2026');
    });

    it('keeps its own value when no value is given', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <DatePicker defaultValue="2026-11-10" onValueChange={onValueChange} />,
        );
        expect(input(container).value).toBe('10.11.2026');

        type(input(container), '1.12.2026');

        expect(onValueChange.mock.calls).toEqual([['2026-12-01']]);
        expect(input(container).value).toBe('01.12.2026');
    });
});

describe('DatePicker and a render React throws away', () => {
    // Review minor 1: the re-seed for a new value runs during render. A render React discards (a
    // transition held back by a sibling that suspends) must leave the input's native validity as
    // the committed screen has it: the error still shown, the form still blocked.
    it('keeps the native validity of a shown error when the re-seeding render is discarded', async () => {
        const never = new Promise<never>(() => undefined);
        function Wait({ hold }: { hold: boolean }) {
            if (hold) {
                throw never;
            }
            return null;
        }
        const controls: { next?: () => void } = {};
        const expose = (next: () => void) => {
            controls.next = next;
        };
        function Host() {
            const [value, setValue] = useState('2026-11-03');
            const [hold, setHold] = useState(false);
            useEffect(() => {
                expose(() =>
                    startTransition(() => {
                        setValue('2026-12-01');
                        setHold(true);
                    }),
                );
            }, []);
            return (
                <Suspense fallback={<p data-testid="fallback" />}>
                    <form>
                        <DatePicker value={value} onValueChange={setValue} />
                    </form>
                    <Wait hold={hold} />
                </Suspense>
            );
        }
        const { container } = render(<Host />);
        type(input(container), '31.02.2026');
        expect(input(container).validationMessage).toBe(ERROR_TEXT);

        await act(async () => {
            controls.next!();
        });

        expect(container.querySelector('[data-testid="fallback"]')).toBeNull();
        expect(input(container).value).toBe('31.02.2026');
        expect(errorText(container)).not.toBeNull();
        expect(input(container).validationMessage).toBe(ERROR_TEXT);
        expect(container.querySelector('form')!.checkValidity()).toBe(false);
    });
});

describe('DatePicker native validity', () => {
    function renderInForm() {
        function Harness() {
            const [value, setValue] = useState('');
            return (
                <form>
                    <DatePicker value={value} onValueChange={setValue} />
                </form>
            );
        }
        const { container } = render(<Harness />);
        return { container, form: container.querySelector('form')! };
    }

    it('blocks the form while invalid text is shown, and frees it on a valid commit', () => {
        const { container, form } = renderInForm();
        const field = input(container);

        type(field, '31.02.2026');
        expect(form.checkValidity()).toBe(false);
        expect(field.validationMessage).toBe(ERROR_TEXT);

        type(field, '28.02.2026');
        expect(form.checkValidity()).toBe(true);
        expect(field.validationMessage).toBe('');
    });

    it('keeps a forwarded type="date" from bringing the native input back', () => {
        const { container } = renderPicker({ type: 'date', autoComplete: 'bday' });

        expect(input(container).getAttribute('type')).toBe('text');
        expect(input(container).getAttribute('autocomplete')).toBe('off');
    });
});

describe('date field guard', () => {
    /** A host that provides the guard around two pickers ("a" above "b"), with values wired back. */
    function renderGuarded(initial: { a?: string; b?: string } = {}, wrap = false) {
        const held: {
            guard?: DateFieldGuard;
            setA?: (value: string) => void;
            showB?: (shown: boolean) => void;
        } = {};
        const values: { a: string } = { a: initial.a ?? '' };
        const expose = (next: typeof held) => Object.assign(held, next);
        function Host() {
            const guard = provideDateFieldGuard();
            const [a, setA] = useState(initial.a ?? '');
            const [b, setB] = useState(initial.b ?? '');
            const [shownB, showB] = useState('b' in initial);
            useEffect(() => {
                expose({ guard, setA, showB });
            }, [guard]);
            return (
                <guard.Provider>
                    <div>
                        <DatePicker
                            value={a}
                            max="2026-12-31"
                            data-testid="a"
                            onValueChange={(v) => {
                                values.a = v;
                                setA(v);
                            }}
                        />
                        {shownB ? (
                            <DatePicker value={b} data-testid="b" onValueChange={setB} />
                        ) : null}
                    </div>
                </guard.Provider>
            );
        }
        const tree: ReactNode = <Host />;
        const result = render(wrap ? <StrictMode>{tree}</StrictMode> : tree);
        const field = (id: string) =>
            result.container.querySelector<HTMLInputElement>(`[data-testid="${id}"]`)!;
        const typeInto = (id: string, text: string) => type(field(id), text);
        return { ...result, guard: () => held.guard!, held, values, field, typeInto };
    }

    it('blocks an impossible typed date and focuses its field', () => {
        const { guard, field, typeInto, values } = renderGuarded({ a: '2026-11-05' });
        typeInto('a', '31.02.2026');

        expect(guard().ensureValid()).toBe(false);
        expect(document.activeElement).toBe(field('a'));
        expect(values.a).toBe('2026-11-05');
    });

    it('blocks a typed date outside max', () => {
        const { guard, typeInto } = renderGuarded();
        typeInto('a', '05.01.2027');

        expect(guard().ensureValid()).toBe(false);
    });

    it('passes valid and empty fields, also after an error was corrected', () => {
        const { guard, typeInto, values } = renderGuarded({ b: '' });
        expect(guard().ensureValid()).toBe(true);

        typeInto('a', '31.02.2026');
        expect(guard().ensureValid()).toBe(false);
        typeInto('a', '05.11.2026');
        expect(values.a).toBe('2026-11-05');
        expect(guard().ensureValid()).toBe(true);
    });

    it('no longer counts a field that is no longer rendered', () => {
        const { guard, typeInto, held } = renderGuarded({ b: '' });
        typeInto('b', '31.02.2026');
        expect(guard().ensureValid()).toBe(false);

        act(() => held.showB!(false));

        expect(guard().ensureValid()).toBe(true);
    });

    it('re-shows the value and drops the error on reset(), also when the value did not change', () => {
        const { container, guard, field, typeInto, held } = renderGuarded({ a: '2026-11-05' });
        typeInto('a', '31.02.2026');

        // An in-place reset to the value the field already holds: React sees no change.
        act(() => {
            held.setA!('2026-11-05');
            guard().reset();
        });

        expect(field('a').value).toBe('05.11.2026');
        expect(errorText(container)).toBeNull();
        expect(field('a').validationMessage).toBe('');
        expect(guard().ensureValid()).toBe(true);
    });

    // Review focus 5: mount, unmount and mount again, under StrictMode, leaves no panel behind
    // and no field in the guard.
    it('leaves no panel and no field behind after mount, unmount and mount, under StrictMode', async () => {
        const first = renderGuarded({ a: '2026-11-05' }, true);
        await open(first.container);
        first.typeInto('a', '31.02.2026');
        const firstGuard = first.guard();
        expect(firstGuard.ensureValid()).toBe(false);
        first.unmount();

        expect(panel()).toBeNull();
        expect(firstGuard.ensureValid()).toBe(true);

        const second = renderGuarded({ a: '2026-11-05' }, true);
        await open(second.container);
        expect(document.body.querySelectorAll('[data-testid="date-picker-panel"]')).toHaveLength(1);
        second.typeInto('a', '31.02.2026');
        expect(second.guard().ensureValid()).toBe(false);
        act(() => second.guard().reset());
        expect(second.guard().ensureValid()).toBe(true);
        second.unmount();
        expect(panel()).toBeNull();
    });
});

describe('date field guard in a host that re-renders', () => {
    // The natural call, `provideDateFieldGuard()` at the top of the host, on every render: a new
    // Provider per render would mount the form again, closing the calendar and dropping focus
    // and the text typed so far.
    it.each([false, true])(
        'keeps the field, its focus, its typed text and its calendar (StrictMode %s)',
        async (strict) => {
            const controls: { bump?: () => void } = {};
            const expose = (bump: () => void) => {
                controls.bump = bump;
            };
            function Host() {
                const dateFields = provideDateFieldGuard();
                const [note, setNote] = useState('');
                useEffect(() => {
                    expose(() => setNote((was) => `${was}x`));
                });
                return (
                    <dateFields.Provider>
                        <DatePicker value="2026-11-03" data-testid="d" />
                        <span data-testid="note">{note}</span>
                    </dateFields.Provider>
                );
            }
            const { container } = render(
                strict ? (
                    <StrictMode>
                        <Host />
                    </StrictMode>
                ) : (
                    <Host />
                ),
            );
            await open(container);
            const field = input(container);
            act(() => field.focus());
            fireEvent.change(field, { target: { value: '12.11' } });

            act(() => controls.bump!());
            act(() => controls.bump!());

            expect(container.querySelector('[data-testid="note"]')!.textContent).toBe('xx');
            expect(input(container)).toBe(field);
            expect(document.activeElement).toBe(field);
            expect(field.value).toBe('12.11');
            expect(panel()).not.toBeNull();
        },
    );
});

describe('DatePicker under StrictMode', () => {
    it('reports one value for one pick, and one for one typed commit', async () => {
        const onValueChange = vi.fn();
        function Harness() {
            const [value, setValue] = useState('2026-11-03');
            return (
                <DatePicker
                    value={value}
                    onValueChange={(next) => {
                        onValueChange(next);
                        setValue(next);
                    }}
                />
            );
        }
        const { container } = render(
            <StrictMode>
                <Harness />
            </StrictMode>,
        );
        await open(container);
        fireEvent.click(day('2026-11-20'));
        type(input(container), '1.12.2026');

        expect(onValueChange.mock.calls).toEqual([['2026-11-20'], ['2026-12-01']]);
    });
});

describe('DatePicker locale and format', () => {
    afterEach(() => {
        document.documentElement.lang = '';
    });

    function headerCells(): string[] {
        return Array.from(document.body.querySelectorAll('thead th')).map(
            (cell) => cell.textContent?.trim() ?? '',
        );
    }

    it("keeps today's format, placeholder and error without the new props", () => {
        const { container, emitted } = renderPicker();
        expect(input(container).placeholder).toBe('DD.MM.YYYY');

        type(input(container), '31.02.2026');
        expect(errorText(container)?.textContent?.trim()).toBe(ERROR_TEXT);
        expect(input(container).validationMessage).toBe(ERROR_TEXT);

        type(input(container), '02.03.2026');
        expect(emitted).toEqual(['2026-03-02']);
        expect(input(container).value).toBe('02.03.2026');
    });

    it('reads and shows month first with format MM/DD/YYYY', () => {
        const { container, emitted } = renderPicker({ format: 'MM/DD/YYYY' });
        expect(input(container).placeholder).toBe('MM/DD/YYYY');

        type(input(container), '03/05/2026');
        expect(emitted).toEqual(['2026-03-05']);
        expect(input(container).value).toBe('03/05/2026');
    });

    it('takes the format from the locale', () => {
        const { container } = renderPicker({
            format: 'locale',
            locale: 'en-US',
            value: '2026-12-24',
        });

        expect(input(container).value).toBe('12/24/2026');
        expect(input(container).placeholder).toBe('MM/DD/YYYY');
    });

    // O3: with typed ISO switched off (the opt-in answer) this case flips.
    it('reads a pasted ISO date in every format', () => {
        for (const format of [
            'DD.MM.YYYY',
            'DD-MM-YYYY',
            'MM/DD/YYYY',
            'MM-DD-YYYY',
            'YYYY-MM-DD',
        ] as const) {
            const { container, emitted, unmount } = renderPicker({ format });
            type(input(container), '2026-03-05');
            expect(emitted, format).toEqual(['2026-03-05']);
            expect(errorText(container)).toBeNull();
            unmount();
        }
    });

    it('reads a pasted ISO date with format="locale" under a hyphen locale', () => {
        const { container, emitted } = renderPicker({ format: 'locale', locale: 'nl-NL' });
        expect(input(container).getAttribute('placeholder')).toBe('DD-MM-YYYY');

        type(input(container), '2026-03-05');
        expect(emitted).toEqual(['2026-03-05']);
        expect(input(container).value).toBe('05-03-2026');
    });

    it('refuses six digits under a year-first format instead of reading a year below 1000', () => {
        const { container, emitted } = renderPicker({ format: 'YYYY-MM-DD' });
        type(input(container), '050326');
        expect(emitted).toEqual([]);
        expect(errorText(container)).not.toBeNull();
    });

    it('takes the default format for a locale the runtime has no data for', () => {
        const { container } = renderPicker({ format: 'locale', locale: 'xx', value: '2026-03-05' });
        expect(input(container).value).toBe('05.03.2026');
    });

    it('starts the week on Sunday for en-US with weekStart locale', async () => {
        const { container } = renderPicker({ locale: 'en-US', weekStart: 'locale' });
        await open(container);

        expect(headerCells()[0]).toBe('Sun');
    });

    it('keeps Monday for en-US without weekStart', async () => {
        const { container } = renderPicker({ locale: 'en-US' });
        await open(container);

        expect(headerCells()[0]).toBe('Mon');
    });

    it('re-shows the value when the format changes', () => {
        const { container, emitted, setProps } = renderPicker({ value: '2026-03-05' });
        expect(input(container).value).toBe('05.03.2026');

        setProps({ format: 'YYYY/MM/DD' });
        expect(input(container).value).toBe('2026/03/05');
        expect(emitted).toEqual([]);
    });

    it('refuses month-first text outside max', () => {
        const { container, emitted } = renderPicker({ format: 'MM/DD/YYYY', max: '2026-03-01' });
        type(input(container), '03/05/2026');

        expect(errorText(container)?.textContent?.trim()).toBe(
            'Choose a date on or before 03/01/2026.',
        );
        expect(input(container).validationMessage).toBe('Choose a date on or before 03/01/2026.');
        expect(input(container).value).toBe('03/05/2026');
        expect(emitted).toEqual([]);
    });
});

describe('DatePicker limit words follow what is current', () => {
    function view(labels: Record<string, string>, min: string, max: string): ReactNode {
        return (
            <UiLabelsProvider labels={labels}>
                <DatePicker value="2026-11-05" min={min} max={max} />
            </UiLabelsProvider>
        );
    }

    it('words the limit in German, Polish, French, Dutch and Romanian through the component', () => {
        for (const [catalogue, before, after] of [
            [
                de,
                'Bitte ein Datum ab dem 03.11.2026 wählen.',
                'Bitte ein Datum bis zum 09.11.2026 wählen.',
            ],
            [
                pl,
                'Wybierz datę nie wcześniejszą niż 03.11.2026.',
                'Wybierz datę nie późniejszą niż 09.11.2026.',
            ],
            [
                fr,
                'Choisissez une date à partir du 03.11.2026.',
                'Choisissez une date jusqu’au 09.11.2026 inclus.',
            ],
            [nl, 'Kies een datum vanaf 03.11.2026.', 'Kies een datum tot en met 09.11.2026.'],
            [
                ro,
                'Alegeți o dată începând cu 03.11.2026.',
                'Alegeți o dată până la 09.11.2026 inclusiv.',
            ],
        ] as const) {
            const { container, unmount } = render(
                view({ ...catalogue }, '2026-11-03', '2026-11-09'),
            );
            type(input(container), '02.11.2026');
            expect(errorText(container)?.textContent?.trim()).toBe(before);
            type(input(container), '10.11.2026');
            expect(errorText(container)?.textContent?.trim()).toBe(after);
            unmount();
        }
    });

    it('takes both limit words from a label override', () => {
        const { container } = render(
            view(
                { dateBeforeMin: 'Too early, from {date}.', dateAfterMax: 'Too late, to {date}.' },
                '2026-11-03',
                '2026-11-09',
            ),
        );
        type(input(container), '02.11.2026');
        expect(errorText(container)?.textContent?.trim()).toBe('Too early, from 03.11.2026.');
        type(input(container), '10.11.2026');
        expect(errorText(container)?.textContent?.trim()).toBe('Too late, to 09.11.2026.');
    });

    // Fails if: the sentence is kept as it was worded when the date was refused.
    it('re-words a shown limit error when the language changes', () => {
        const { container, rerender } = render(view({}, '2026-11-03', '2026-11-09'));
        type(input(container), '02.11.2026');
        expect(errorText(container)?.textContent?.trim()).toBe(
            'Choose a date on or after 03.11.2026.',
        );

        rerender(view({ ...de }, '2026-11-03', '2026-11-09'));
        expect(errorText(container)?.textContent?.trim()).toBe(
            'Bitte ein Datum ab dem 03.11.2026 wählen.',
        );
        expect(input(container).validationMessage).toBe(
            'Bitte ein Datum ab dem 03.11.2026 wählen.',
        );
    });

    it('drops the error, without emitting, when a bound moves past the refused date', () => {
        for (const next of [
            ['2026-11-01', '2026-11-09'],
            ['', '2026-11-09'],
        ] as const) {
            const emitted: string[] = [];
            const show = (min: string, max: string) => (
                <DatePicker
                    value="2026-11-05"
                    min={min}
                    max={max}
                    onValueChange={(v) => emitted.push(v)}
                />
            );
            const { container, rerender, unmount } = render(show('2026-11-03', '2026-11-09'));
            type(input(container), '02.11.2026');
            expect(errorText(container)).not.toBeNull();

            rerender(show(next[0], next[1]));
            expect(errorText(container)).toBeNull();
            expect(input(container).getAttribute('aria-invalid')).toBeNull();
            expect(input(container).validationMessage).toBe('');
            expect(input(container).value).toBe('02.11.2026');
            expect(emitted).toEqual([]);
            unmount();
        }
    });

    it('names the current limit when min or max changes while the error shows', () => {
        const { container, rerender } = render(view({}, '2026-11-03', '2026-11-09'));
        type(input(container), '02.11.2026');

        rerender(view({}, '2026-11-04', '2026-11-09'));
        expect(errorText(container)?.textContent?.trim()).toBe(
            'Choose a date on or after 04.11.2026.',
        );
        expect(input(container).validationMessage).toBe('Choose a date on or after 04.11.2026.');
    });
});

describe('DatePicker and the shared breakpoint', () => {
    // Fails if: the narrow screen is asked of a media query of the family's own rather than
    // through useBreakpoint, built from core's BREAKPOINTS.sm.
    it('asks the shared breakpoint', async () => {
        stubMatchMedia(true);
        const { container } = renderPicker({ value: '2027-03-31' });
        await open(container);

        expect(vi.mocked(useBreakpoint)).toHaveBeenCalledWith('(max-width: 639px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
    });

    // Fails if: the default moves, which a bare `!useBreakpoint('sm')` does: it answers false
    // without matchMedia (on the server, in jsdom), and the picker would open its sheet there.
    it("keeps today's popover where matchMedia is absent", async () => {
        vi.unstubAllGlobals();
        expect(typeof window.matchMedia).toBe('undefined');
        const { container } = renderPicker({ value: '2027-03-31' });
        await open(container);

        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
        expect(document.body.querySelector('[data-date="2027-03-31"]')).not.toBeNull();
    });
});

describe('DatePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof DatePicker>[0]>[] = [
            // @ts-expect-error — the field is given the picker's own `placeholder`, the typed format's
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. Opening the calendar puts focus on a day. The engine claims Escape from the
 * document's capture phase, ahead of any bubble listener, so the React picker needs no claim of
 * its own; this holds that it stays so.
 */
describe('DatePicker Escape in the open calendar, under a container on the document', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    beforeEach(() => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
    });
    // A held key's hold ends on its keyup: released here, so a failed case cannot leak one.
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    const escape = (from: Element) => {
        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void from.dispatchEvent(event));
        return event;
    };

    it.each([
        ['popover', false],
        ['bottom sheet', true],
    ])('is claimed on a day of the %s and closes the calendar alone', async (_name, narrow) => {
        stubMatchMedia(narrow);
        const { container: host } = renderPicker({ value: '2027-03-31' });
        await open(host);
        await waitFor(() => expect(document.activeElement).toBe(day('2027-03-31')));

        const event = escape(day('2027-03-31'));
        await waitFor(() => expect(panel()).toBeNull());
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.activeElement).toBe(input(host));
    });

    // A React control inside the calendar claims Escape from the window's capture phase, ahead of
    // the engine's capture listener on the document (`lib/useEscapeGuard.ts`).
    it('leaves an Escape a control inside the calendar already cancelled alone', async () => {
        const { container: host } = renderPicker({ value: '2027-03-31' });
        await open(host);
        await waitFor(() => expect(document.activeElement).toBe(day('2027-03-31')));
        const claim = (event: KeyboardEvent) => event.preventDefault();
        window.addEventListener('keydown', claim, { capture: true, once: true });

        escape(day('2027-03-31'));
        await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        expect(containerClosed).toBe(0);
        expect(panel()).not.toBeNull();
        // Nothing closed, so nothing holds the key: a repeat reaching the window is not swallowed.
        const repeat = new KeyboardEvent('keydown', {
            key: 'Escape',
            cancelable: true,
            repeat: true,
        });
        window.dispatchEvent(repeat);
        expect(repeat.defaultPrevented).toBe(false);
    });

    it.each([
        ['a day', () => day('2027-03-31')],
        ['the input', (host: HTMLElement) => input(host)],
    ])('swallows the repeats of a held Escape that closed it from %s', async (_name, from) => {
        const { container: host } = renderPicker({ value: '2027-03-31' });
        await open(host);
        await waitFor(() => expect(document.activeElement).toBe(day('2027-03-31')));
        const target = from(host);
        if (target instanceof HTMLInputElement) act(() => target.focus());

        escape(target);
        await waitFor(() => expect(panel()).toBeNull());
        const repeat = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
            repeat: true,
        });
        act(() => void input(host).dispatchEvent(repeat));
        expect(repeat.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it('leaves Escape to the container while the calendar is shut', () => {
        const { container: host } = renderPicker({ value: '2027-03-31' });
        const event = escape(input(host));
        expect(event.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });
});
