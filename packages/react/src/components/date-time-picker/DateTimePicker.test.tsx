import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { StrictMode, createRef, useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { Dialog } from '../dialog';
import { provideDateFieldGuard, type DateFieldGuard } from '../date-picker';
import { DateTimePicker, type DateTimePickerProps } from './DateTimePicker';
import { useBreakpoint } from '../../lib/useBreakpoint';

// A transparent spy: every suite below runs the real composable, and the breakpoint case reads
// which query the picker handed it.
vi.mock('../../lib/useBreakpoint', async (actual) => {
    const real = await actual<typeof import('../../lib/useBreakpoint')>();
    return { useBreakpoint: vi.fn(real.useBreakpoint) };
});

// The suite reads local wall-clock time, so the zone is pinned: the spring-forward case needs
// one that has a gap.
process.env.TZ = 'Europe/Berlin';

installDomShims();

const ERROR_TEXT = 'Enter a valid date (DD.MM.YYYY).';

beforeEach(() => {
    // Only Date is faked (see DatePicker.test.tsx): the engines run on real timers, and the clock
    // keeps moving. Today is 03.11.2026; the zone is the one this file pins at its top.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
    document.documentElement.lang = 'en';
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.lang = '';
});

type Props = Partial<DateTimePickerProps> & Record<string, unknown>;

/**
 * Rendered with the value wired back, as a parent holding it in state would. `emitted` is every
 * value reported, in order, and `setProps` re-renders it with props of its own.
 */
function renderPicker(props: Props = {}, strict = false) {
    const emitted: (string | null)[] = [];
    const held: { set?: (next: Props) => void; value: string | null } = {
        value: (props.value as string | null | undefined) ?? null,
    };
    const expose = (set: (next: Props) => void) => {
        held.set = set;
    };
    function Harness() {
        const [extra, setExtra] = useState<Props>({});
        const [value, setValue] = useState<string | null>(held.value);
        useEffect(() => {
            expose((next) => {
                setExtra((was) => ({ ...was, ...next }));
                if ('value' in next) setValue(next.value as string | null);
            });
        }, []);
        held.value = value;
        return (
            <DateTimePicker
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
    const result = render(
        strict ? (
            <StrictMode>
                <Harness />
            </StrictMode>
        ) : (
            <Harness />
        ),
    );
    const setProps = (next: Props) => act(() => held.set!(next));
    return { ...result, emitted, held, setProps };
}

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

const panel = () => document.body.querySelector<HTMLElement>('[data-testid="date-picker-panel"]');

function find(selector: string): HTMLElement {
    const element = document.body.querySelector<HTMLElement>(selector);
    if (element === null) {
        throw new Error(`nothing matches ${selector}`);
    }
    return element;
}

function day(iso: string): HTMLButtonElement {
    return find(`[data-date="${iso}"]`) as HTMLButtonElement;
}

function time(value: string): HTMLButtonElement {
    return find(`[data-time="${value}"]`) as HTMLButtonElement;
}

function timeList(): HTMLElement {
    return find('[data-testid="date-time-picker-times"]');
}

async function open(container: HTMLElement): Promise<void> {
    fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
    await waitFor(() => expect(panel()).not.toBeNull());
    // The layer hands focus to the calendar and scrolls the time list a microtask later.
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

async function closed(): Promise<void> {
    await waitFor(() => expect(panel()).toBeNull());
}

/** The ISO instant for a local wall-clock time, as the component converts it. */
function isoOf(local: string): string {
    return new Date(local).toISOString();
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

describe('DateTimePicker typing', () => {
    it('shows the value in local time as day.month.year hours:minutes', () => {
        const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        expect(input(container).value).toBe('05.11.2026 14:30');
    });

    it('emits the ISO instant for a typed local time and shows any minute exactly', () => {
        const { container, emitted } = renderPicker();
        type(input(container), '05.11.2026 14:07');

        expect(emitted).toEqual([isoOf('2026-11-05T14:07')]);
        expect(emitted).toEqual(['2026-11-05T13:07:00.000Z']);
        expect(input(container).value).toBe('05.11.2026 14:07');
    });

    it('shows a stored 14:07 as 14:07', () => {
        const { container } = renderPicker({ value: '2026-11-05T13:07:00.000Z' });
        expect(input(container).value).toBe('05.11.2026 14:07');
    });

    it('takes a typed date without a time as 09:00', () => {
        const { container, emitted } = renderPicker();
        type(input(container), '5.11.26');

        expect(emitted).toEqual([isoOf('2026-11-05T09:00')]);
        expect(input(container).value).toBe('05.11.2026 09:00');
    });

    it('commits a date typed without a time as a whole moment at the declared 09:00', () => {
        const { container, emitted } = renderPicker();
        type(input(container), '12.11.2026');

        // One report, a full ISO instant with its time part (not a bare date), and the field
        // shows the default time rather than an empty one.
        expect(emitted).toEqual([isoOf('2026-11-12T09:00')]);
        expect(emitted[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
        expect(input(container).value).toBe('12.11.2026 09:00');
    });

    it('commits a picked day with no time as a whole moment at 09:00', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(day('2026-11-20'));

        expect(emitted).toEqual([isoOf('2026-11-20T09:00')]);
        expect(emitted[0]).toMatch(/T\d{2}:\d{2}:00\.000Z$/);
        expect(input(container).value).toBe('20.11.2026 09:00');
    });

    it('runs in the zone the suite pins', () => {
        expect(new Date(2026, 10, 5, 14, 30).toISOString()).toBe('2026-11-05T13:30:00.000Z');
    });

    it('keeps unreadable text, shows the error and emits nothing', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        type(input(container), '05.11.2026 25:00');

        const error = errorText(container)!;
        expect(error.textContent).toBe(ERROR_TEXT);
        expect(emitted).toEqual([]);
        expect(input(container).value).toBe('05.11.2026 25:00');
        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(input(container).getAttribute('aria-describedby')).toBe(error.getAttribute('id'));
        expect(input(container).validationMessage).toBe(ERROR_TEXT);
    });

    it('emits null when the text is cleared', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        type(input(container), '');

        expect(emitted).toEqual([null]);
    });

    it('does not emit when the text is left unchanged', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        fireEvent.blur(input(container));

        expect(emitted).toEqual([]);
    });

    it('does not emit when the typed value equals the stored one', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        type(input(container), '5.11.2026 14:30');

        expect(emitted).toEqual([]);
        expect(input(container).value).toBe('05.11.2026 14:30');
    });

    it('replaces the text and clears the error when the value changes from outside', () => {
        const { container, setProps } = renderPicker();
        type(input(container), 'nonsense');
        expect(errorText(container)).not.toBeNull();

        setProps({ value: '2026-11-05T13:30:00.000Z' });

        expect(input(container).value).toBe('05.11.2026 14:30');
        expect(errorText(container)).toBeNull();
        expect(input(container).validationMessage).toBe('');
    });

    it('commits on Enter before the form submits, without preventing the submit', () => {
        const submitted: (string | null)[] = [];
        const latest: { value: string | null } = { value: null };
        function Harness() {
            const [value, setValue] = useState<string | null>(null);
            latest.value = value;
            return (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        submitted.push(latest.value);
                    }}
                >
                    <DateTimePicker value={value} onValueChange={setValue} />
                </form>
            );
        }
        const { container } = render(<Harness />);
        const field = input(container);
        fireEvent.change(field, { target: { value: '05.11.2026 14:07' } });

        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            field.dispatchEvent(enter);
        });
        fireEvent.submit(container.querySelector('form')!);

        expect(enter.defaultPrevented).toBe(false);
        expect(submitted).toEqual([isoOf('2026-11-05T14:07')]);
    });
});

// #261: the shared typing mask steps aside at the hyphen after an ISO year.
describe('DateTimePicker typing ISO key by key', () => {
    const valueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

    function pressAll(el: HTMLInputElement, text: string): void {
        for (const char of text) {
            act(() => {
                valueSetter.call(el, el.value + char);
                el.setSelectionRange(el.value.length, el.value.length);
                el.dispatchEvent(
                    new InputEvent('input', { inputType: 'insertText', data: char, bubbles: true }),
                );
            });
        }
    }

    it.each([[{ format: 'DD.MM.YYYY' }], [{ format: 'locale', locale: 'de-DE' }]] as [Props][])(
        'reads a date and a time with %j',
        (props) => {
            const { container, emitted } = renderPicker(props);

            pressAll(input(container), '2026-12-01 14:07');
            expect(input(container).value).toBe('2026-12-01 14:07');
            fireEvent.blur(input(container));

            expect(emitted).toEqual([isoOf('2026-12-01T14:07')]);
            expect(input(container).value).toBe('01.12.2026 14:07');
        },
    );

    it.each([
        [{ format: 'DD-MM-YYYY' }, '2012-12-01 14:07', '2012-12-01T14:07', '01-12-2012 14:07'],
        [
            { format: 'locale', locale: 'nl-NL' },
            '2012-12-01 14:07',
            '2012-12-01T14:07',
            '01-12-2012 14:07',
        ],
        [{ format: 'MM-DD-YYYY' }, '1231-12-01 14:07', '1231-12-01T14:07', '12-01-1231 14:07'],
        [{ format: 'DD-MM-YYYY' }, '20-12-2026 14:07', '2026-12-20T14:07', '20-12-2026 14:07'],
    ] as [Props, string, string, string][])(
        'reads %j in a hyphen format',
        (props, keys, local, shown) => {
            const { container, emitted } = renderPicker(props);

            pressAll(input(container), keys);
            expect(input(container).value).toBe(keys);
            fireEvent.blur(input(container));

            expect(emitted).toEqual([isoOf(local)]);
            expect(input(container).value).toBe(shown);
        },
    );

    it('still masks the date typed in the format order', () => {
        const { container } = renderPicker({ format: 'DD.MM.YYYY' });

        pressAll(input(container), '01122026');
        expect(input(container).value).toBe('01.12.2026');
    });
});

describe('DateTimePicker calendar and time list', () => {
    it('picking a day with no time set sets 09:00 and keeps the panel open', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(day('2026-11-12'));

        expect(emitted).toEqual([isoOf('2026-11-12T09:00')]);
        expect(input(container).value).toBe('12.11.2026 09:00');
        expect(panel()).not.toBeNull();
        expect(time('09:00').getAttribute('aria-pressed')).toBe('true');
        // The selected row's fill is --primary, so its focus ring is the fill's own ink.
        expect(time('09:00').className).toContain('focus-visible:ring-primary-foreground');
        expect(time('09:15').className).not.toContain('focus-visible:ring-primary-foreground');
    });

    it('picking a day keeps a time that is already set, and the panel open', async () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:07:00.000Z' });
        await open(container);
        fireEvent.click(day('2026-11-12'));

        expect(emitted).toEqual([isoOf('2026-11-12T14:07')]);
        expect(input(container).value).toBe('12.11.2026 14:07');
        expect(panel()).not.toBeNull();
    });

    it('picking a time commits and closes', async () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);
        fireEvent.click(time('14:15'));

        expect(emitted).toEqual([isoOf('2026-11-05T14:15')]);
        expect(input(container).value).toBe('05.11.2026 14:15');
        await closed();
    });

    it('a day then a time: two commits, then closed', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(day('2026-11-12'));
        fireEvent.click(time('14:15'));

        expect(emitted).toEqual([isoOf('2026-11-12T09:00'), isoOf('2026-11-12T14:15')]);
        await closed();
    });

    it('a time before any day waits for the day, which then commits both and closes', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(time('14:15'));

        expect(emitted).toEqual([]);
        expect(panel()).not.toBeNull();
        expect(time('14:15').getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(day('2026-11-12'));

        expect(emitted).toEqual([isoOf('2026-11-12T14:15')]);
        expect(input(container).value).toBe('12.11.2026 14:15');
        await closed();
    });

    it('forgets a time picked without a day when the panel closes', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(time('14:15'));
        fireEvent.keyDown(input(container), { key: 'Escape' });
        await closed();
        await open(container);
        fireEvent.click(day('2026-11-12'));

        expect(emitted).toEqual([isoOf('2026-11-12T09:00')]);
        expect(panel()).not.toBeNull();
    });

    it('does not emit when the picked day is the stored one', async () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);
        fireEvent.click(day('2026-11-05'));

        expect(emitted).toEqual([]);
        expect(panel()).not.toBeNull();
    });

    it('keeps DST days exact', async () => {
        const { container, emitted } = renderPicker({ value: '2026-03-10T08:00:00.000Z' });
        await open(container);
        fireEvent.click(day('2026-03-29'));
        expect(emitted.at(-1)).toBe('2026-03-29T07:00:00.000Z');
        expect(input(container).value).toBe('29.03.2026 09:00');

        type(input(container), '25.10.2026 09:00');
        expect(emitted.at(-1)).toBe('2026-10-25T08:00:00.000Z');
        expect(input(container).value).toBe('25.10.2026 09:00');
    });

    it('pins a typed time inside the spring-forward gap: 02:30 emits 01:30Z, shown as 03:30', () => {
        // 29.03.2026 02:00–03:00 does not exist in Europe/Berlin; Date moves it forward an hour.
        const { container, emitted } = renderPicker();
        type(input(container), '29.03.2026 02:30');

        expect(emitted).toEqual(['2026-03-29T01:30:00.000Z']);
        // The parent gives the value back (renderPicker wires it): the field shows 03:30.
        expect(input(container).value).toBe('29.03.2026 03:30');
    });

    it('drops a time picked before any day once a full date and time is typed', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(time('14:15'));
        type(input(container), '05.11.2026 10:00');
        expect(emitted).toEqual([isoOf('2026-11-05T10:00')]);
        expect(panel()).not.toBeNull();
        expect(time('14:15').getAttribute('aria-pressed')).toBe('false');
        expect(time('10:00').getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(day('2026-11-12'));

        expect(emitted.at(-1)).toBe(isoOf('2026-11-12T10:00'));
        // No time waited for this day, so the panel stays open for one.
        expect(panel()).not.toBeNull();
    });

    it('lists 96 times from 00:00 to 23:45 under the "Time" heading', async () => {
        const { container } = renderPicker();
        await open(container);

        const times = [...timeList().querySelectorAll('[data-time]')].map((b) =>
            b.getAttribute('data-time'),
        );
        expect(times).toHaveLength(96);
        expect(times[0]).toBe('00:00');
        expect(times[1]).toBe('00:15');
        expect(times.at(-1)).toBe('23:45');
        expect(timeList().getAttribute('aria-label')).toBe('Time');
        expect(find('[data-testid="date-time-picker-time-heading"]').textContent?.trim()).toBe(
            'Time',
        );
    });

    it('marks only an exact stored time in the list', async () => {
        const { container } = renderPicker({ value: '2026-11-05T13:07:00.000Z' });
        await open(container);

        expect(timeList().querySelectorAll('[aria-pressed="true"]')).toHaveLength(0);
    });

    describe('scrolling', () => {
        // jsdom lays nothing out: each time row is 30px high, the list shows 300px.
        beforeEach(() => {
            vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
                this: HTMLElement,
            ) {
                const value = this.dataset.time;
                if (value === undefined) {
                    return 0;
                }
                const [hours, minutes] = value.split(':').map(Number);
                return (hours! * 4 + minutes! / 15) * 30;
            });
            vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(30);
            vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        });

        /** The scrollTop that centres the row for `value`. */
        function centred(value: string): number {
            const [hours, minutes] = value.split(':').map(Number);
            return (hours! * 4 + minutes! / 15) * 30 - (300 - 30) / 2;
        }

        it('scrolls the selected time into view', async () => {
            const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
            await open(container);

            expect(timeList().scrollTop).toBe(centred('14:30'));
        });

        it('scrolls to 08:00 when no time is set', async () => {
            const { container } = renderPicker();
            await open(container);

            expect(timeList().scrollTop).toBe(centred('08:00'));
        });

        it('scrolls to the quarter hour before a time off the list', async () => {
            const { container } = renderPicker({ value: '2026-11-05T13:07:00.000Z' });
            await open(container);

            expect(timeList().scrollTop).toBe(centred('14:00'));
        });
    });

    it('is one tab stop: the set time (else 08:00), with ↑ / ↓ moving between times', async () => {
        const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);

        const stops = [...timeList().querySelectorAll('[tabindex="0"]')];
        expect(stops).toEqual([time('14:30')]);

        act(() => time('14:30').focus());
        const down = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            time('14:30').dispatchEvent(down);
        });
        expect(down.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(time('14:45'));

        fireEvent.keyDown(time('14:45'), { key: 'ArrowUp' });
        fireEvent.keyDown(time('14:30'), { key: 'ArrowUp' });
        expect(document.activeElement).toBe(time('14:15'));
    });

    it('makes 08:00 the tab stop when no time is set', async () => {
        const { container } = renderPicker();
        await open(container);

        expect([...timeList().querySelectorAll('[tabindex="0"]')]).toEqual([time('08:00')]);
    });

    it('"Today" picks today like a day: 09:00, still open', async () => {
        const { container, emitted } = renderPicker();
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-today"]'));

        expect(emitted).toEqual([isoOf('2026-11-03T09:00')]);
        expect(panel()).not.toBeNull();
    });

    it('opens on ArrowDown with focus on the selected day', async () => {
        const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        act(() => input(container).focus());
        fireEvent.keyDown(input(container), { key: 'ArrowDown' });

        await waitFor(() => expect(panel()).not.toBeNull());
        await waitFor(() => expect(document.activeElement).toBe(day('2026-11-05')));
    });
});

describe('DateTimePicker clearing', () => {
    it('clears from the × button', () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        fireEvent.click(container.querySelector('[data-testid="date-field-clear"]')!);

        expect(emitted).toEqual([null]);
        expect(input(container).value).toBe('');
    });

    it('clears and closes from "Clear"', async () => {
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-reset"]'));

        expect(emitted).toEqual([null]);
        expect(input(container).value).toBe('');
        await closed();
    });
});

describe('DateTimePicker attributes', () => {
    it('puts id, data-testid, required and aria-invalid on the inner input', () => {
        const { container } = renderPicker({
            id: 'remind-at',
            'data-testid': 'reminder-field',
            required: true,
            'aria-invalid': 'true',
            style: { width: '300px' },
        });
        const field = input(container);
        const outer = container.firstElementChild as HTMLElement;

        expect(field.getAttribute('id')).toBe('remind-at');
        expect(field.getAttribute('data-testid')).toBe('reminder-field');
        expect(field.required).toBe(true);
        expect(field.getAttribute('aria-invalid')).toBe('true');
        expect(field.getAttribute('type')).toBe('text');
        // Not the number pad: iOS has no '.', space or ':' there (Ruling Y).
        expect(field.getAttribute('inputmode')).toBe('text');
        expect(field.getAttribute('placeholder')).toBe('DD.MM.YYYY HH:MM');
        expect(outer.getAttribute('id')).toBeNull();
        expect(outer.getAttribute('data-slot')).toBe('date-time-picker');
        // style goes to the outer element, not the input
        expect(outer.style.width).toBe('300px');
        expect(field.getAttribute('style')).toBeNull();
        expect(errorText(container)).toBeNull();
    });

    it('keeps the text keyboard over a forwarded inputMode', () => {
        const { container } = renderPicker({ inputMode: 'numeric' });
        expect(input(container).getAttribute('inputmode')).toBe('text');
    });

    it('puts a caller className on the outer element', () => {
        const { container } = renderPicker({ className: 'w-56' });
        expect((container.firstElementChild as HTMLElement).classList).toContain('w-56');
        expect(input(container).classList).not.toContain('w-56');
    });

    it('disables the input and both buttons for a disabled attribute', async () => {
        const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z', disabled: true });

        expect(input(container).disabled).toBe(true);
        expect(
            container.querySelector<HTMLButtonElement>('[data-testid="date-field-open"]')!.disabled,
        ).toBe(true);
        expect(
            container.querySelector<HTMLButtonElement>('[data-testid="date-field-clear"]')!
                .disabled,
        ).toBe(true);
        // Positive control: the same key opens an enabled picker.
        const enabled = render(<DateTimePicker value={null} />);
        fireEvent.keyDown(input(enabled.container), { key: 'ArrowDown' });
        await waitFor(() => expect(panel()).not.toBeNull());
        enabled.unmount();
        await closed();

        fireEvent.keyDown(input(container), { key: 'ArrowDown' });
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(panel()).toBeNull();
    });

    it('takes the placeholder and the time heading from the ui labels', async () => {
        const { container } = render(
            <UiLabelsProvider labels={{ dateTimePlaceholder: 'Pick a moment', dateTime: 'Clock' }}>
                <DateTimePicker value={null} />
            </UiLabelsProvider>,
        );
        expect(input(container).getAttribute('placeholder')).toBe('Pick a moment');

        await open(container);
        expect(timeList().getAttribute('aria-label')).toBe('Clock');
    });
});

describe('DateTimePicker inside a dialog', () => {
    function renderInDialog(withValue = true) {
        const state: { dialogOpen: boolean; value: string | null } = {
            dialogOpen: true,
            value: null,
        };
        function Harness() {
            const [dialogOpen, setDialogOpen] = useState(true);
            const [value, setValue] = useState<string | null>(null);
            state.dialogOpen = dialogOpen;
            state.value = value;
            return (
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen} title="Reminder">
                    {withValue ? (
                        <DateTimePicker value={value} onValueChange={setValue} />
                    ) : (
                        <DateTimePicker value={null} />
                    )}
                </Dialog>
            );
        }
        render(<Harness />);
        return state;
    }

    it('picking a day and a time does not close the dialog', async () => {
        const state = renderInDialog();
        await waitFor(() => expect(document.body.querySelector('[role="dialog"]')).not.toBeNull());

        fireEvent.click(find('[data-testid="date-field-open"]'));
        await waitFor(() => expect(panel()).not.toBeNull());
        expect(document.body.querySelector('[role="dialog"]')!.contains(panel())).toBe(false);

        for (const target of [() => day('2026-11-12'), () => time('14:15')]) {
            fireEvent.pointerDown(target());
            fireEvent.click(target());
        }

        expect(state.value).toBe(isoOf('2026-11-12T14:15'));
        await closed();
        expect(state.dialogOpen).toBe(true);
    });

    it('closes only the popover on Escape and claims the key', async () => {
        const state = renderInDialog(false);
        await waitFor(() => expect(document.body.querySelector('[role="dialog"]')).not.toBeNull());
        fireEvent.click(find('[data-testid="date-field-open"]'));
        await waitFor(() => expect(panel()).not.toBeNull());

        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            find('input').dispatchEvent(escape);
        });

        expect(escape.defaultPrevented).toBe(true);
        await closed();
        expect(state.dialogOpen).toBe(true);
    });
});

describe('DateTimePicker on a phone', () => {
    it('opens a bottom sheet with large days and the time list below 640px', async () => {
        const matchMedia = stubMatchMedia(true);
        const { container, emitted } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);

        expect(matchMedia).toHaveBeenCalledWith('(max-width: 639px)');
        const sheet = find('[data-testid="date-field-sheet"]');
        expect(sheet.contains(panel())).toBe(true);
        expect(sheet.contains(timeList())).toBe(true);
        expect(day('2026-11-05').className).toContain('h-10');

        fireEvent.click(time('16:00'));
        expect(emitted).toEqual([isoOf('2026-11-05T16:00')]);
        await waitFor(() =>
            expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull(),
        );
    });
});

describe('DateTimePicker with the calendar open', () => {
    it('drops a time waiting for a day when the parent sets another value', async () => {
        const { container, emitted, setProps } = renderPicker();
        await open(container);
        fireEvent.click(time('14:15'));
        expect(time('14:15').getAttribute('aria-pressed')).toBe('true');

        setProps({ value: '2026-11-05T09:00:00.000Z' });

        // As on a typed commit: the given value carries its own time, and nothing waits now.
        expect(emitted).toEqual([]);
        expect(input(container).value).toBe('05.11.2026 10:00');
        expect(panel()).not.toBeNull();
        expect(time('14:15').getAttribute('aria-pressed')).toBe('false');
        expect(time('10:00').getAttribute('aria-pressed')).toBe('true');

        fireEvent.click(day('2026-11-12'));

        expect(emitted).toEqual([isoOf('2026-11-12T10:00')]);
        // No time waited for this day, so the panel stays open for one.
        expect(panel()).not.toBeNull();
    });
});

describe('DateTimePicker under a date field guard', () => {
    // The guard's reset() runs the picker's seed(), which drops a time waiting for a day, as a
    // parent's value does above. The Vue seed() leaves it (docs/residuals.md): this pins the
    // React half of that recorded difference.
    it("drops a time waiting for a day when the guard's reset() runs", async () => {
        const held: { guard?: DateFieldGuard } = {};
        const emitted: (string | null)[] = [];
        function Host() {
            const guard = provideDateFieldGuard();
            useEffect(() => {
                held.guard = guard;
            }, [guard]);
            return (
                <guard.Provider>
                    <DateTimePicker onValueChange={(next) => emitted.push(next)} />
                </guard.Provider>
            );
        }
        const { container } = render(<Host />);
        await open(container);
        fireEvent.click(time('14:15'));
        expect(time('14:15').getAttribute('aria-pressed')).toBe('true');

        act(() => held.guard!.reset());

        expect(panel()).not.toBeNull();
        expect(time('14:15').getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(day('2026-11-12'));

        // Nothing waits now: the day takes the declared 09:00 and the panel stays open for a time.
        expect(emitted).toEqual([isoOf('2026-11-12T09:00')]);
        expect(panel()).not.toBeNull();
    });
});

describe('DateTimePicker and a parent that lets go', () => {
    // Ruling 7: a withdrawn value keeps what the field shows, and reports nothing.
    it('keeps the shown moment when the value is withdrawn, and reports nothing', () => {
        const onValueChange = vi.fn();
        const { container, rerender } = render(
            <DateTimePicker value="2026-11-05T13:30:00.000Z" onValueChange={onValueChange} />,
        );

        rerender(<DateTimePicker onValueChange={onValueChange} />);
        expect(input(container).value).toBe('05.11.2026 14:30');
        expect(onValueChange).not.toHaveBeenCalled();

        // It goes on reporting from the moment it kept, so an unchanged commit stays silent.
        type(input(container), '5.11.2026 14:30');
        expect(onValueChange).not.toHaveBeenCalled();

        type(input(container), '5.11.2026 15:00');
        expect(onValueChange.mock.calls).toEqual([[isoOf('2026-11-05T15:00')]]);
        expect(input(container).value).toBe('05.11.2026 15:00');
    });

    it('takes null as a value, not as "not given"', () => {
        const { container, rerender } = render(<DateTimePicker value="2026-11-05T13:30:00.000Z" />);
        rerender(<DateTimePicker value={null} />);
        expect(input(container).value).toBe('');
    });

    it('keeps its own moment when no value is given', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <DateTimePicker
                defaultValue="2026-11-05T13:30:00.000Z"
                onValueChange={onValueChange}
            />,
        );
        expect(input(container).value).toBe('05.11.2026 14:30');

        type(input(container), '6.11.2026 08:15');

        expect(onValueChange.mock.calls).toEqual([[isoOf('2026-11-06T08:15')]]);
        expect(input(container).value).toBe('06.11.2026 08:15');
    });

    it('hands its ref to the inner input', () => {
        const ref = createRef<HTMLInputElement>();
        const { container } = render(<DateTimePicker value={null} ref={ref} />);
        expect(ref.current).toBe(input(container));
    });
});

describe('DateTimePicker under StrictMode', () => {
    it('a day then a time: two commits, then closed', async () => {
        const { container, emitted } = renderPicker({}, true);
        await open(container);
        fireEvent.click(day('2026-11-12'));
        fireEvent.click(time('14:15'));

        expect(emitted).toEqual([isoOf('2026-11-12T09:00'), isoOf('2026-11-12T14:15')]);
        await closed();
    });

    it('a time before any day commits once, with the day', async () => {
        const { container, emitted } = renderPicker({}, true);
        await open(container);
        fireEvent.click(time('14:15'));
        fireEvent.click(day('2026-11-12'));

        expect(emitted).toEqual([isoOf('2026-11-12T14:15')]);
        await closed();
    });
});

describe('DateTimePicker zones, models, limits and defaults', () => {
    // The suite's runtime zone is Berlin (top of the file), so the field's zone is New York: a
    // case that passed by the two being one zone would prove nothing.
    const ZONE = 'America/New_York';

    it("emits an instant in the browser's zone without the new props", () => {
        const { container, emitted } = renderPicker();
        type(input(container), '05.03.2026 14:30');
        expect(emitted).toEqual([isoOf('2026-03-05T14:30')]);
        expect(emitted).toEqual(['2026-03-05T13:30:00.000Z']);
        expect(input(container).placeholder).toBe('DD.MM.YYYY HH:MM');
    });

    it('shows and emits in the given zone', () => {
        const { container, emitted } = renderPicker({
            value: '2026-12-10T13:30:00.000Z',
            timeZone: ZONE,
        });
        expect(input(container).value).toBe('10.12.2026 08:30');

        type(input(container), '10.12.2026 18:00');
        expect(emitted).toEqual(['2026-12-10T23:00:00.000Z']);
    });

    it("warns once and uses the browser's zone for an unknown zone", () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, emitted } = renderPicker(
            { value: '2026-12-10T13:30:00.000Z', timeZone: 'Europe/Berlinn' },
            true,
        );
        expect(input(container).value).toBe('10.12.2026 14:30');
        type(input(container), '10.12.2026 18:00');
        expect(emitted).toEqual(['2026-12-10T17:00:00.000Z']);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('Europe/Berlinn');
    });

    it('emits a wall value with model wall', () => {
        const { container, emitted } = renderPicker({ model: 'wall' });
        type(input(container), '10.12.2026 18:00');
        expect(emitted).toEqual(['2026-12-10T18:00']);
    });

    it('shows a wall value with seconds and emits nothing until a commit', () => {
        const { container, emitted } = renderPicker({
            model: 'wall',
            value: '2026-12-10T14:30:00',
        });
        expect(input(container).value).toBe('10.12.2026 14:30');
        expect(emitted).toEqual([]);
    });

    it('ignores the zone in the wall model and warns', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { container, emitted } = renderPicker({
            model: 'wall',
            timeZone: ZONE,
            value: '2026-12-10T14:30',
        });
        expect(input(container).value).toBe('10.12.2026 14:30');
        type(input(container), '10.12.2026 18:00');
        expect(emitted).toEqual(['2026-12-10T18:00']);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('empties to the empty value', () => {
        const blank = renderPicker({ value: '2026-12-10T13:30:00.000Z', emptyValue: '' });
        type(input(blank.container), '');
        expect(blank.emitted).toEqual(['']);
        cleanup();

        const plain = renderPicker({ value: '2026-12-10T13:30:00.000Z' });
        type(input(plain.container), '');
        expect(plain.emitted).toEqual([null]);
    });

    it('starts a picked day at the default time', async () => {
        const picked = renderPicker({ defaultTime: '18:00' });
        await open(picked.container);
        fireEvent.click(day('2026-11-12'));
        expect(picked.emitted).toEqual([isoOf('2026-11-12T18:00')]);
        cleanup();

        const typed = renderPicker({ defaultTime: '18:00' });
        type(input(typed.container), '12.11.2026');
        expect(typed.emitted).toEqual([isoOf('2026-11-12T18:00')]);
    });

    it('keeps the time already set on a day pick', async () => {
        const { container, emitted } = renderPicker({
            value: isoOf('2026-11-05T14:15'),
            defaultTime: '18:00',
        });
        await open(container);
        fireEvent.click(day('2026-11-12'));
        expect(emitted).toEqual([isoOf('2026-11-12T14:15')]);
    });

    it('disables the times outside min on its day', async () => {
        const { container } = renderPicker({
            value: isoOf('2026-11-05T15:00'),
            min: isoOf('2026-11-05T14:00'),
        });
        await open(container);
        expect(time('13:45').disabled).toBe(true);
        expect(time('13:45').className).toContain('disabled:opacity-50');
        expect(time('13:45').className).toContain('disabled:cursor-not-allowed');
        expect(time('14:00').disabled).toBe(false);

        act(() => time('14:15').focus());
        fireEvent.keyDown(time('14:15'), { key: 'ArrowUp' });
        expect(document.activeElement).toBe(time('14:00'));
        fireEvent.keyDown(time('14:00'), { key: 'ArrowUp' });
        expect(document.activeElement).toBe(time('14:00'));
    });

    it('puts the tab stop on the nearest enabled row', async () => {
        const { container } = renderPicker({
            value: isoOf('2026-11-05T15:00'),
            max: isoOf('2026-11-05T12:00'),
        });
        await open(container);
        expect(time('15:00').disabled).toBe(true);
        expect(time('12:00').getAttribute('tabindex')).toBe('0');
        expect(timeList().querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    });

    it('refuses typed text before min', () => {
        const held: { guard?: DateFieldGuard } = {};
        const emitted: (string | null)[] = [];
        function Host() {
            const guard = provideDateFieldGuard();
            useEffect(() => {
                held.guard = guard;
            }, [guard]);
            return (
                <guard.Provider>
                    <DateTimePicker
                        min={isoOf('2026-11-05T14:00')}
                        onValueChange={(next) => emitted.push(next)}
                    />
                </guard.Provider>
            );
        }
        const { container } = render(<Host />);
        type(input(container), '05.11.2026 13:30');

        expect(emitted).toEqual([]);
        expect(errorText(container)?.textContent?.trim()).toBe(ERROR_TEXT);
        expect(input(container).value).toBe('05.11.2026 13:30');
        let valid = true;
        act(() => {
            valid = held.guard!.ensureValid();
        });
        expect(valid).toBe(false);
        expect(document.activeElement).toBe(input(container));
    });

    it("pulls a picked day's time up to min", async () => {
        const { container, emitted } = renderPicker({
            value: isoOf('2026-11-04T09:00'),
            min: isoOf('2026-11-05T14:00'),
        });
        await open(container);
        fireEvent.click(day('2026-11-05'));
        expect(emitted).toEqual([isoOf('2026-11-05T14:00')]);
    });

    it('checks a time picked before any day when the day arrives', async () => {
        const { container, emitted } = renderPicker({ max: isoOf('2026-11-05T12:00') });
        await open(container);
        fireEvent.click(time('16:00'));
        fireEvent.click(day('2026-11-05'));
        expect(emitted).toEqual([isoOf('2026-11-05T12:00')]);
    });

    it('disables the days outside the bounds', async () => {
        const { container } = renderPicker({
            min: isoOf('2026-11-05T14:00'),
            max: isoOf('2026-11-20T10:00'),
        });
        await open(container);
        expect(day('2026-11-04').hasAttribute('data-disabled')).toBe(true);
        expect(day('2026-11-05').hasAttribute('data-disabled')).toBe(false);
        expect(day('2026-11-21').hasAttribute('data-disabled')).toBe(true);
    });

    it('runs in the zone the suite set', () => {
        expect(new Date('2026-12-10T13:30:00.000Z').getHours()).toBe(14);
    });

    it("picks today in the field's zone", async () => {
        // 18:30 on the 9th in New York, already the 10th in the suite's Berlin.
        vi.setSystemTime(new Date('2026-12-09T23:30:00Z'));
        const { container, emitted } = renderPicker({ timeZone: 'America/New_York' });
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-today"]'));
        expect(emitted).toEqual(['2026-12-09T14:00:00.000Z']);
    });

    it("takes a date-only min and max as the whole day in the field's zone", () => {
        const bounds = { timeZone: 'America/New_York', min: '2026-11-05', max: '2026-11-20' };
        const early = renderPicker(bounds);
        type(input(early.container), '04.11.2026 23:45');
        expect(early.emitted).toEqual([]);
        type(input(early.container), '05.11.2026 00:00');
        expect(early.emitted).toEqual(['2026-11-05T05:00:00.000Z']);
        early.unmount();

        const late = renderPicker(bounds);
        type(input(late.container), '21.11.2026 00:00');
        expect(late.emitted).toEqual([]);
        type(input(late.container), '20.11.2026 23:59');
        expect(late.emitted).toEqual(['2026-11-21T04:59:00.000Z']);
    });

    it('takes a date-only min and max as the whole day in the wall model', () => {
        const bounds = { model: 'wall', min: '2026-11-05', max: '2026-11-20' } as const;
        const early = renderPicker(bounds);
        type(input(early.container), '04.11.2026 23:45');
        expect(early.emitted).toEqual([]);
        type(input(early.container), '05.11.2026 00:00');
        expect(early.emitted).toEqual(['2026-11-05T00:00']);
        early.unmount();

        const late = renderPicker(bounds);
        type(input(late.container), '21.11.2026 00:00');
        expect(late.emitted).toEqual([]);
        type(input(late.container), '20.11.2026 23:59');
        expect(late.emitted).toEqual(['2026-11-20T23:59']);
    });

    it('reads a year below 100 in a zone as that year', () => {
        const { container, emitted } = renderPicker({ timeZone: 'Europe/Berlin' });
        type(input(container), '05.03.0026 14:30');
        expect(String(emitted[0])).toMatch(/^0026-03-05T13:/);
        expect(input(container).value).toBe('05.03.0026 14:30');
    });

    it('reads a pasted ISO date alone in a hyphen format', () => {
        const { container, emitted } = renderPicker({ format: 'DD-MM-YYYY' });
        type(input(container), '2026-03-05');
        expect(emitted).toEqual([isoOf('2026-03-05T09:00')]);
    });

    it('draws no hover tint on a disabled time row', async () => {
        const { container } = renderPicker({
            value: isoOf('2026-11-05T15:00'),
            min: isoOf('2026-11-05T14:00'),
        });
        await open(container);
        const tokens = time('13:45').className.split(/\s+/);
        expect(tokens).toContain('enabled:hover:bg-primary/10');
        expect(tokens).not.toContain('hover:bg-primary/10');
    });

    it('reads typed ISO', () => {
        const { container, emitted } = renderPicker();
        type(input(container), '2026-03-05T14:30');
        expect(emitted).toEqual([isoOf('2026-03-05T14:30')]);
    });

    it('shows month first with format MM/DD/YYYY', () => {
        const { container } = renderPicker({
            format: 'MM/DD/YYYY',
            value: isoOf('2026-03-05T14:30'),
        });
        expect(input(container).value).toBe('03/05/2026 14:30');
        expect(input(container).placeholder).toBe('MM/DD/YYYY HH:MM');

        type(input(container), '13/05/2026 10:00');
        expect(errorText(container)?.textContent?.trim()).toBe('Enter a valid date (MM/DD/YYYY).');
    });
});

describe('DateTimePicker a date typed alone over a value', () => {
    // Fails if: a date typed alone takes defaultTime over a field that holds a value, so retyping
    // the date of an edit form puts its time back to 09:00 (issue 186).
    it('keeps the time the field holds', () => {
        const { container, emitted } = renderPicker({ model: 'wall', value: '2026-03-06T18:30' });
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T18:30']);
        expect(input(container).value).toBe('10.03.2026 18:30');
    });

    it('emits nothing for the same date typed alone', () => {
        const { container, emitted } = renderPicker({ model: 'wall', value: '2026-03-06T18:30' });
        type(input(container), '06.03.2026');
        expect(emitted).toEqual([]);
        expect(input(container).value).toBe('06.03.2026 18:30');
    });

    it('takes defaultTime over an empty field', () => {
        const { container, emitted } = renderPicker({ model: 'wall', defaultTime: '07:15' });
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T07:15']);
    });

    it('commits a typed time over the one the field holds', () => {
        const { container, emitted } = renderPicker({ model: 'wall', value: '2026-03-06T18:30' });
        type(input(container), '10.03.2026 08:05');
        expect(emitted).toEqual(['2026-03-10T08:05']);
    });

    it('keeps the wall time in the field’s zone', () => {
        // 18:30 in New York on 6 March; the suite runs in Berlin, so a time read in the runtime's
        // zone would come out six hours off. Both dates are before either zone's summer time.
        const { container, emitted } = renderPicker({
            value: '2026-03-06T23:30:00.000Z',
            timeZone: 'America/New_York',
        });
        expect(input(container).value).toBe('06.03.2026 18:30');
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T22:30:00.000Z']);
    });

    it("moves a kept time onto min on min's day, as a picked day does", () => {
        const { container, emitted } = renderPicker({
            model: 'wall',
            value: '2026-03-06T08:00',
            min: '2026-03-10T10:00',
        });
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T10:00']);
    });

    it("pulls defaultTime up to min on an empty field's typed min day", () => {
        const { container, emitted } = renderPicker({ model: 'wall', min: '2026-03-10T10:00' });
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T10:00']);
    });

    it("brings defaultTime down to max on an empty field's typed max day", () => {
        const { container, emitted } = renderPicker({
            model: 'wall',
            defaultTime: '23:00',
            max: '2026-03-10T18:00',
        });
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T18:00']);
    });

    it('takes a time picked before any day when the day is typed', async () => {
        const { container, emitted } = renderPicker({ model: 'wall' });
        await open(container);
        fireEvent.click(time('14:00'));
        expect(emitted).toEqual([]);
        type(input(container), '10.03.2026');
        expect(emitted).toEqual(['2026-03-10T14:00']);
    });

    it('still refuses a date alone outside the bounds', () => {
        const { container, emitted } = renderPicker({
            model: 'wall',
            value: '2026-03-12T08:00',
            min: '2026-03-10T10:00',
        });
        type(input(container), '09.03.2026');
        expect(emitted).toEqual([]);
        expect(errorText(container)?.textContent).toBe(ERROR_TEXT);
    });
});

describe('DateTimePicker and the shared breakpoint', () => {
    // Fails if: the narrow screen is asked of a media query of the family's own rather than
    // through useBreakpoint, built from core's BREAKPOINTS.sm.
    it('asks the shared breakpoint', async () => {
        stubMatchMedia(true);
        const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);

        expect(vi.mocked(useBreakpoint)).toHaveBeenCalledWith('(max-width: 639px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
    });

    // Fails if: the default moves, which a bare `!useBreakpoint('sm')` does: it answers false
    // without matchMedia (on the server, in jsdom), and the picker would open its sheet there.
    it("keeps today's popover where matchMedia is absent", async () => {
        vi.unstubAllGlobals();
        expect(typeof window.matchMedia).toBe('undefined');
        const { container } = renderPicker({ value: '2026-11-05T13:30:00.000Z' });
        await open(container);

        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
        expect(document.body.querySelector('[data-date="2026-11-05"]')).not.toBeNull();
    });
});

describe('DateTimePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof DateTimePicker>[0]>[] = [
            // @ts-expect-error — the field is given the picker's own `placeholder`, the typed format's
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. The engine claims Escape from the document's capture phase, so an Escape on a day
 * or a time row closes the panel alone; this holds that it stays so.
 */
describe('DateTimePicker Escape in the open panel, under a container on the document', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    beforeEach(() => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
    });
    afterEach(() => document.removeEventListener('keydown', container));

    it.each([
        ['a day', () => day('2027-03-31')],
        ['a time row', () => time('14:30')],
    ])('is claimed on %s and closes the panel alone', async (_name, target) => {
        const { container: host } = renderPicker({ value: '2027-03-31T14:30' });
        await open(host);
        act(() => target().focus());

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void target().dispatchEvent(event));
        await closed();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.activeElement).toBe(input(host));
    });
});
