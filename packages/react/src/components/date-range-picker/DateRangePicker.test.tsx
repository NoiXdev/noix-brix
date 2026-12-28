import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { StrictMode, createRef, useEffect, useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { CalendarPanel, type CalendarPanelProps } from '../date-picker/CalendarPanel';
import { provideDateFieldGuard, type DateFieldGuard } from '../date-picker/dateFieldGuard';
import { Dialog } from '../dialog';
import { DateRangePicker, type DateRangePickerProps } from './DateRangePicker';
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
    // Only Date is faked (see DatePicker.test.tsx): the engines run on real timers, and the clock
    // keeps moving. Today is 03.11.2026.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
    document.documentElement.lang = 'en';
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.documentElement.lang = '';
});

type Props = Partial<DateRangePickerProps> & Record<string, unknown>;
type Range = { from: string; to: string };

/**
 * Rendered with both values wired back, as a parent holding them in state would. `calls` is
 * every report in the order it came, `froms`, `tos` and `ranges` each kind on its own, and
 * `setProps` re-renders it with props of its own.
 */
function renderPicker(props: Props = {}, strict = false) {
    const calls: string[] = [];
    const froms: string[] = [];
    const tos: string[] = [];
    const ranges: Range[] = [];
    const held: { set?: (next: Props) => void; from: string; to: string } = {
        from: (props.from as string | undefined) ?? '',
        to: (props.to as string | undefined) ?? '',
    };
    const expose = (set: (next: Props) => void) => {
        held.set = set;
    };
    function Harness() {
        const [extra, setExtra] = useState<Props>({});
        const [from, setFrom] = useState(held.from);
        const [to, setTo] = useState(held.to);
        useEffect(() => {
            expose((next) => {
                setExtra((was) => ({ ...was, ...next }));
                if ('from' in next) setFrom(next.from as string);
                if ('to' in next) setTo(next.to as string);
            });
        }, []);
        held.from = from;
        held.to = to;
        return (
            <DateRangePicker
                {...props}
                {...extra}
                from={from}
                to={to}
                onRangeChange={(range) => {
                    calls.push(`range ${range.from}|${range.to}`);
                    ranges.push(range);
                }}
                onFromChange={(next) => {
                    calls.push(`from ${next}`);
                    froms.push(next);
                    setFrom(next);
                }}
                onToChange={(next) => {
                    calls.push(`to ${next}`);
                    tos.push(next);
                    setTo(next);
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
    return { ...result, calls, froms, tos, ranges, held, setProps };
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

function clickDay(iso: string): void {
    fireEvent.click(day(iso));
}

function clickPrev(): void {
    fireEvent.click(find('button[aria-label="Previous month"]'));
}

function preset(key: string): HTMLElement {
    return find(`[data-testid="date-range-preset-${key}"]`);
}

async function open(container: HTMLElement): Promise<void> {
    fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
    await waitFor(() => expect(panel()).not.toBeNull());
}

async function closed(): Promise<void> {
    await waitFor(() => expect(panel()).toBeNull());
}

function escapeInput(container: HTMLElement): void {
    fireEvent.keyDown(input(container), { key: 'Escape' });
}

/** Opens an empty picker on October 2026 / November 2026 (today is in November). */
async function openOnOctober(props: Props = {}, strict = false) {
    const rendered = renderPicker(props, strict);
    await open(rendered.container);
    clickPrev();
    return rendered;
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

describe('DateRangePicker presets', () => {
    it('lists the presets in order', async () => {
        const { container } = renderPicker();
        await open(container);

        const presets = [...document.body.querySelectorAll('[data-testid^="date-range-preset-"]')];
        expect(presets.map((p) => p.getAttribute('data-testid'))).toEqual([
            'date-range-preset-today',
            'date-range-preset-thisWeek',
            'date-range-preset-thisMonth',
            'date-range-preset-lastMonth',
            'date-range-preset-last30Days',
            'date-range-preset-thisYear',
            'date-range-preset-lastYear',
        ]);
        expect(presets.map((p) => p.textContent?.trim())).toEqual([
            'Today',
            'This week',
            'This month',
            'Last month',
            'Last 30 days',
            'This year',
            'Last year',
        ]);
    });

    it('commits the last month and closes', async () => {
        const { container, froms, tos } = renderPicker();
        await open(container);
        fireEvent.click(preset('lastMonth'));

        expect(froms).toEqual(['2026-10-01']);
        expect(tos).toEqual(['2026-10-31']);
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');
        await closed();
    });

    it('commits the last 30 days across the month boundary', async () => {
        const { container, froms, tos } = renderPicker();
        await open(container);
        fireEvent.click(preset('last30Days'));

        expect(froms).toEqual(['2026-10-05']);
        expect(tos).toEqual(['2026-11-03']);
    });

    it('marks the preset that matches the current range', async () => {
        const { container } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);

        expect(preset('lastMonth').getAttribute('aria-pressed')).toBe('true');
        expect(preset('thisMonth').getAttribute('aria-pressed')).toBe('false');
    });
});

describe('DateRangePicker picking days', () => {
    it('shows two months side by side with ‹ and › moving both', async () => {
        const { container } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);

        const titles = () =>
            [...document.body.querySelectorAll('[data-testid="date-picker-month-title"]')].map(
                (el) => el.textContent?.trim(),
            );
        expect(titles()).toEqual(['October 2026', 'November 2026']);
        expect(document.body.querySelectorAll('table')).toHaveLength(2);
        // Plain titles instead of the header selects.
        expect(document.body.querySelector('[data-testid="date-picker-month"]')).toBeNull();

        clickPrev();
        expect(titles()).toEqual(['September 2026', 'October 2026']);

        fireEvent.click(find('button[aria-label="Next month"]'));
        fireEvent.click(find('button[aria-label="Next month"]'));
        expect(titles()).toEqual(['November 2026', 'December 2026']);
    });

    it('renders every day once: the days outside a month are blank', async () => {
        const { container } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);

        const dates = [...document.body.querySelectorAll('[data-date]')].map((el) =>
            el.getAttribute('data-date'),
        );
        expect(dates).toHaveLength(31 + 30);
        expect(new Set(dates).size).toBe(dates.length);
    });

    it('commits start then end, closes and shows the range', async () => {
        const { container, froms, tos } = await openOnOctober();
        clickDay('2026-10-05');
        clickDay('2026-10-20');

        expect(froms.at(-1)).toBe('2026-10-05');
        expect(tos.at(-1)).toBe('2026-10-20');
        expect(input(container).value).toBe('05.10.2026 – 20.10.2026');
        await closed();
    });

    it('commits nothing and stays open after the start alone', async () => {
        const { container, calls } = await openOnOctober();
        clickDay('2026-10-05');

        expect(calls).toEqual([]);
        expect(panel()).not.toBeNull();
        expect(input(container).value).toBe('from 05.10.2026');
        expect(day('2026-10-05').hasAttribute('data-range-start')).toBe(true);
    });

    it('swaps the ends when the second click is earlier', async () => {
        const { froms, tos } = await openOnOctober();
        clickDay('2026-10-20');
        clickDay('2026-10-05');

        expect(froms.at(-1)).toBe('2026-10-05');
        expect(tos.at(-1)).toBe('2026-10-20');
    });

    it('takes a second click on the same day as a one-day range', async () => {
        const { container, froms, tos } = await openOnOctober();
        clickDay('2026-10-05');
        clickDay('2026-10-05');

        expect(froms.at(-1)).toBe('2026-10-05');
        expect(tos.at(-1)).toBe('2026-10-05');
        expect(input(container).value).toBe('05.10.2026 – 05.10.2026');
    });

    it('starts a new range when a complete one is open and a day is clicked', async () => {
        const { container, froms } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        clickDay('2026-10-12');

        expect(froms).toEqual([]);
        expect(input(container).value).toBe('from 12.10.2026');
        expect(panel()).not.toBeNull();
    });

    it('hints at picking the end while only a start is picked', async () => {
        await openOnOctober();
        expect(panel()!.textContent).not.toContain('Now pick the end date');

        clickDay('2026-10-05');
        expect(panel()!.textContent).toContain('Now pick the end date');
    });

    it('marks the days between a picked start and end', async () => {
        await openOnOctober({ from: '2026-10-05', to: '2026-10-08' });
        expect(day('2026-10-06').hasAttribute('data-in-range')).toBe(true);
        expect(day('2026-10-05').hasAttribute('data-range-start')).toBe(true);
        expect(day('2026-10-08').hasAttribute('data-range-end')).toBe(true);
    });
});

describe('DateRangePicker at the touch size', () => {
    const root = document.documentElement;
    afterEach(() => root.removeAttribute('data-brix-control-size'));

    const grids = () => document.body.querySelectorAll('table').length;
    const layout = () => panel()?.getAttribute('data-layout');

    // Fails if: the popover keeps two months at the touch size, which with 48px days and the
    // presets is wider than a tablet's screen.
    it('draws one month with the document root at the touch size', async () => {
        root.setAttribute('data-brix-control-size', 'touch');
        const { container } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        expect(grids()).toBe(1);
        expect(layout()).toBe('one');
    });

    it('draws two months without it, as before', async () => {
        const { container } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        expect(grids()).toBe(2);
        expect(layout()).toBe('two');
    });

    // Fails if: the size is read once (at the first render) rather than as the calendar opens.
    it('follows the size when it changes between two opens', async () => {
        const { container } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        expect(grids()).toBe(2);
        escapeInput(container);
        await closed();

        root.setAttribute('data-brix-control-size', 'touch');
        await open(container);
        expect(grids()).toBe(1);
        expect(layout()).toBe('one');
        escapeInput(container);
        await closed();

        root.removeAttribute('data-brix-control-size');
        await open(container);
        expect(grids()).toBe(2);
    });
});

describe('DateRangePicker closing after only a start', () => {
    it('commits the start alone on Escape', async () => {
        const { container, froms, tos } = await openOnOctober();
        clickDay('2026-10-05');
        escapeInput(container);

        expect(froms).toEqual(['2026-10-05']);
        expect(tos.at(-1)).toBe('');
        expect(input(container).value).toBe('from 05.10.2026');
        await closed();
    });

    it('commits the start alone on a click outside', async () => {
        const { container, froms, tos } = await openOnOctober();
        clickDay('2026-10-05');
        // The engine listens for a press outside from the tick after it opened, and takes a
        // primary press as outside on the click that ends it.
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
        fireEvent.click(document.body);
        await closed();

        expect(froms).toEqual(['2026-10-05']);
        expect(tos.at(-1)).toBe('');
        expect(input(container).value).toBe('from 05.10.2026');
    });

    it('drops an old end when the start alone replaces a complete range', async () => {
        const { container, held } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        clickDay('2026-10-12');
        escapeInput(container);

        expect({ from: held.from, to: held.to }).toEqual({ from: '2026-10-12', to: '' });
    });

    it('commits nothing when it is closed without a pick', async () => {
        const { container, calls } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        escapeInput(container);
        await closed();

        expect(calls).toEqual([]);
    });

    // The Escape a keyboard user presses on a focused day, not in the input: the layer's own
    // dismissal, which the calendar hook does not cancel (no range state, ruling 2).
    it('commits the start alone on Escape inside the grid, and gives focus back to the input', async () => {
        const { container, calls } = await openOnOctober();
        clickDay('2026-10-05');
        const focused = day('2026-10-05');
        act(() => focused.focus());
        expect(document.activeElement).toBe(focused);

        fireEvent.keyDown(focused, { key: 'Escape' });

        expect(calls).toEqual(['range 2026-10-05|', 'from 2026-10-05', 'to ']);
        await closed();
        expect(input(container).value).toBe('from 05.10.2026');
        expect(document.activeElement).toBe(input(container));
    });
});

describe('DateRangePicker typing', () => {
    it('normalises a typed range on blur', () => {
        const { container, froms, tos } = renderPicker();
        type(input(container), '1.10.26 - 31.10.26');

        expect(froms).toEqual(['2026-10-01']);
        expect(tos).toEqual(['2026-10-31']);
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');
    });

    it('takes "until" as an end alone', () => {
        const { container, froms, tos } = renderPicker();
        type(input(container), 'until 31.10.2026');

        expect(froms).toEqual(['']);
        expect(tos).toEqual(['2026-10-31']);
        expect(input(container).value).toBe('to 31.10.2026');
    });

    it('takes "from" as a start alone', () => {
        const { container, froms, tos } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        type(input(container), 'from 05.10.2026');

        expect(froms).toEqual(['2026-10-05']);
        expect(tos).toEqual(['']);
    });

    it('takes a single date as a one-day range', () => {
        const { container, froms, tos } = renderPicker();
        type(input(container), '29.03.2026');

        expect(froms).toEqual(['2026-03-29']);
        expect(tos).toEqual(['2026-03-29']);
    });

    it('empties both ends when the text is cleared', () => {
        const { container, froms, tos } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        type(input(container), '');

        expect(froms).toEqual(['']);
        expect(tos).toEqual(['']);
    });

    it('keeps invalid text, shows the error and emits nothing', () => {
        const { container, calls } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        type(input(container), '31.02.2026 – 03.03.2026');

        const error = errorText(container)!;
        expect(error.textContent).toBe(ERROR_TEXT);
        expect(calls).toEqual([]);
        expect(input(container).value).toBe('31.02.2026 – 03.03.2026');
        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(input(container).getAttribute('aria-describedby')).toBe(error.getAttribute('id'));
        expect(input(container).validationMessage).toBe(ERROR_TEXT);
    });

    it('commits typed text on Enter without stopping the form submit', () => {
        const { container, froms, tos } = renderPicker();
        fireEvent.change(input(container), { target: { value: '1.10.2026 – 31.10.2026' } });
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            input(container).dispatchEvent(event);
        });

        expect(froms).toEqual(['2026-10-01']);
        expect(tos).toEqual(['2026-10-31']);
        expect(event.defaultPrevented).toBe(false);
    });

    it('leaves a stored range alone when the text is untouched', () => {
        const { container, calls } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        fireEvent.blur(input(container));

        expect(calls).toEqual([]);
    });

    it('replaces the text and clears the error when the model changes from outside', () => {
        const { container, setProps } = renderPicker();
        type(input(container), 'nonsense');
        expect(errorText(container)).not.toBeNull();

        setProps({ from: '2026-10-01', to: '2026-10-31' });

        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');
        expect(errorText(container)).toBeNull();
        expect(input(container).getAttribute('aria-invalid')).toBeNull();
        expect(input(container).validationMessage).toBe('');
    });
});

// #261: the range field carries no typing mask, so ISO typed key by key is read at both ends,
// as a paste is. Pinned so that a mask given to it later keeps this.
describe('DateRangePicker typing ISO key by key', () => {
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

    it.each([
        [{ format: 'DD.MM.YYYY' }, '01.12.2026 – 31.12.2026'],
        [{ format: 'locale', locale: 'de-DE' }, '01.12.2026 – 31.12.2026'],
        [{ format: 'MM/DD/YYYY' }, '12/01/2026 – 12/31/2026'],
    ] as [Props, string][])('reads both ends with %j', (props, shown) => {
        const { container, froms, tos } = renderPicker(props);

        pressAll(input(container), '2026-12-01 - 2026-12-31');
        expect(input(container).value).toBe('2026-12-01 - 2026-12-31');
        fireEvent.blur(input(container));

        expect(froms).toEqual(['2026-12-01']);
        expect(tos).toEqual(['2026-12-31']);
        expect(input(container).value).toBe(shown);
    });

    it('reads an ISO end mixed with one in the format, on Enter', () => {
        const { container, froms, tos } = renderPicker({ format: 'DD.MM.YYYY' });

        pressAll(input(container), '01.12.2026 – 2026-12-31');
        fireEvent.keyDown(input(container), { key: 'Enter' });

        expect(froms).toEqual(['2026-12-01']);
        expect(tos).toEqual(['2026-12-31']);
    });
});

describe('DateRangePicker clearing', () => {
    it('clears both ends from the × button', () => {
        const { container, froms, tos } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        fireEvent.click(container.querySelector('[data-testid="date-field-clear"]')!);

        expect(froms).toEqual(['']);
        expect(tos).toEqual(['']);
        expect(input(container).value).toBe('');
    });

    it('clears both ends and closes from "Clear"', async () => {
        const { container, froms, tos } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-reset"]'));

        expect(froms).toEqual(['']);
        expect(tos).toEqual(['']);
        await closed();
    });

    it('has no "Today" button: that is a preset here', async () => {
        const { container } = renderPicker();
        await open(container);

        expect(document.body.querySelector('[data-testid="date-picker-today"]')).toBeNull();
    });
});

describe('DateRangePicker attributes and states', () => {
    it('puts id, name, data-testid, aria-* and required on the inner input', () => {
        const { container } = renderPicker({
            id: 'range',
            name: 'range',
            'data-testid': 'filter-date-range',
            'aria-label': 'Period',
            required: true,
            style: { width: '300px' },
        });
        const el = input(container);
        const outer = container.firstElementChild as HTMLElement;

        expect(el.getAttribute('id')).toBe('range');
        expect(el.getAttribute('name')).toBe('range');
        expect(el.getAttribute('data-testid')).toBe('filter-date-range');
        expect(el.getAttribute('aria-label')).toBe('Period');
        // The syntax needs an en dash, a spaced hyphen and words, none of which a number pad has.
        expect(el.getAttribute('inputmode')).toBe('text');
        expect(el.required).toBe(true);
        expect(el.getAttribute('placeholder')).toBe('Select a period');
        // style goes to the outer element, not the input
        expect(outer.getAttribute('data-slot')).toBe('date-range-picker');
        expect(outer.style.width).toBe('300px');
        expect(el.getAttribute('style')).toBeNull();
    });

    it('gives a parent aria-invalid the red border only, without error text', () => {
        const { container } = renderPicker({ 'aria-invalid': 'true' });

        expect(input(container).getAttribute('aria-invalid')).toBe('true');
        expect(errorText(container)).toBeNull();
    });

    it('does not open when disabled', async () => {
        const { container } = renderPicker({ disabled: true });
        expect(input(container).disabled).toBe(true);
        expect(
            container.querySelector<HTMLButtonElement>('[data-testid="date-field-open"]')!.disabled,
        ).toBe(true);

        fireEvent.click(container.querySelector('[data-testid="date-field-open"]')!);
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(panel()).toBeNull();
    });

    it('opens on ArrowDown', async () => {
        const { container } = renderPicker();
        fireEvent.keyDown(input(container), { key: 'ArrowDown' });

        await waitFor(() => expect(panel()).not.toBeNull());
    });

    it('takes its strings from the provided labels', async () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{
                    dateRangePlaceholder: 'Pick a period',
                    dateRangeFrom: 'from {date}',
                    datePresetLastMonth: 'Last month',
                }}
            >
                <DateRangePicker from="2026-10-05" to="" />
            </UiLabelsProvider>,
        );
        expect(input(container).value).toBe('from 05.10.2026');

        await open(container);
        expect(preset('lastMonth').textContent?.trim()).toBe('Last month');
    });
});

describe('DateRangePicker inside a dialog', () => {
    function renderInDialog(onPicked?: (range: Range) => void) {
        const state = { dialogOpen: true, from: '', to: '' };
        function Harness() {
            const [dialogOpen, setDialogOpen] = useState(true);
            const [from, setFrom] = useState('');
            const [to, setTo] = useState('');
            state.dialogOpen = dialogOpen;
            state.from = from;
            state.to = to;
            return (
                <Dialog open={dialogOpen} onOpenChange={setDialogOpen} title="Filter the report">
                    <DateRangePicker
                        from={from}
                        to={to}
                        onFromChange={setFrom}
                        onToChange={setTo}
                        onRangeChange={onPicked}
                    />
                </Dialog>
            );
        }
        render(<Harness />);
        return state;
    }

    it('picking a range does not close the dialog', async () => {
        const state = renderInDialog();
        await waitFor(() => expect(document.body.querySelector('[role="dialog"]')).not.toBeNull());

        fireEvent.click(find('[data-testid="date-field-open"]'));
        await waitFor(() => expect(panel()).not.toBeNull());
        expect(document.body.querySelector('[role="dialog"]')!.contains(panel())).toBe(false);

        fireEvent.pointerDown(preset('lastMonth'));
        fireEvent.click(preset('lastMonth'));

        expect(state.from).toBe('2026-10-01');
        expect(state.to).toBe('2026-10-31');
        await closed();
        expect(state.dialogOpen).toBe(true);
    });

    it('closes only the popover on Escape and claims the key', async () => {
        const state = renderInDialog();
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

describe('DateRangePicker on a phone', () => {
    it('opens a bottom sheet with one month and large days', async () => {
        const matchMedia = stubMatchMedia(true);
        // Not "Last month" already: the preset below must change the value to emit.
        const { container, tos } = renderPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(container);

        // The two-month popover is about 724px wide, so the sheet starts below 768px.
        expect(matchMedia).toHaveBeenCalledWith('(max-width: 767px)');
        const sheet = find('[data-testid="date-field-sheet"]');
        expect(sheet.contains(panel())).toBe(true);
        expect(document.body.querySelectorAll('table')).toHaveLength(1);
        expect(day('2026-10-15').className).toContain('h-10');

        fireEvent.click(preset('lastMonth'));
        expect(tos).toEqual(['2026-10-31']);
        await waitFor(() =>
            expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull(),
        );
    });
});

describe('DateRangePicker onRangeChange', () => {
    // Filter views apply both sides at once; a commit is exactly one onRangeChange.
    it('emits one range for a preset', async () => {
        const { container, ranges } = renderPicker();
        await open(container);
        fireEvent.click(preset('lastMonth'));

        expect(ranges).toEqual([{ from: '2026-10-01', to: '2026-10-31' }]);
    });

    it('emits one range for a typed range', () => {
        const { container, ranges } = renderPicker();
        type(input(container), '1.10.26 - 31.10.26');

        expect(ranges).toEqual([{ from: '2026-10-01', to: '2026-10-31' }]);
    });

    it('emits one range for a typed end alone', () => {
        const { container, ranges } = renderPicker();
        type(input(container), 'until 31.10.2026');

        expect(ranges).toEqual([{ from: '', to: '2026-10-31' }]);
    });

    it('emits one ordered range when the second click is earlier', async () => {
        const { ranges } = await openOnOctober();
        clickDay('2026-10-20');
        expect(ranges).toEqual([]);
        clickDay('2026-10-05');

        expect(ranges).toEqual([{ from: '2026-10-05', to: '2026-10-20' }]);
    });

    it('emits one start-only range when closed after the first click', async () => {
        const { container, ranges } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        clickDay('2026-10-12');
        escapeInput(container);

        expect(ranges).toEqual([{ from: '2026-10-12', to: '' }]);
    });

    it('emits one empty range for "Clear" and for ×', async () => {
        const { container, ranges, setProps } = renderPicker({
            from: '2026-10-01',
            to: '2026-10-31',
        });
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-reset"]'));
        expect(ranges).toEqual([{ from: '', to: '' }]);
        await closed();

        setProps({ from: '2026-10-01', to: '2026-10-31' });
        fireEvent.click(container.querySelector('[data-testid="date-field-clear"]')!);
        expect(ranges).toEqual([
            { from: '', to: '' },
            { from: '', to: '' },
        ]);
    });

    it('emits onRangeChange before the from/to pair is applied', () => {
        const order: string[] = [];
        const { container } = render(
            <DateRangePicker
                from=""
                to=""
                onRangeChange={() => order.push('range')}
                onFromChange={() => order.push('from')}
                onToChange={() => order.push('to')}
            />,
        );
        type(input(container), '1.10.2026 - 31.10.2026');

        expect(order).toEqual(['range', 'from', 'to']);
    });
});

describe('DateRangePicker never commits a reversed range', () => {
    it('orders an end picked before the start, on every event it emits', async () => {
        const { froms, tos, ranges } = await openOnOctober();
        clickDay('2026-10-20');
        clickDay('2026-10-05');

        expect(froms).toEqual(['2026-10-05']);
        expect(tos).toEqual(['2026-10-20']);
        expect(ranges.length).toBeGreaterThan(0);
        for (const range of ranges) {
            expect(range.from <= range.to).toBe(true);
        }
    });

    it('orders a typed range whose end comes before its start', () => {
        const { container, ranges } = renderPicker();
        type(input(container), '31.10.2026 – 01.10.2026');

        expect(ranges).toEqual([{ from: '2026-10-01', to: '2026-10-31' }]);
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');
    });

    it('orders a second typed range that is reversed, replacing an existing one', () => {
        const { container, ranges } = renderPicker({ from: '2026-10-20', to: '2026-10-25' });
        type(input(container), '05.10.2026 – 01.10.2026');

        expect(ranges).toEqual([{ from: '2026-10-01', to: '2026-10-05' }]);
    });
});

describe('DateRangePicker no-op commits', () => {
    // A commit that equals the shown range reports nothing: a filter view would reload for nothing.
    it('emits nothing for a preset that is already set, and still closes', async () => {
        const { container, calls } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        await open(container);
        fireEvent.click(preset('lastMonth'));

        expect(calls).toEqual([]);
        await closed();
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');
    });

    it('emits nothing for "Clear" on an empty value, and still closes', async () => {
        const { container, calls } = renderPicker();
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-reset"]'));

        expect(calls).toEqual([]);
        await closed();
    });

    it('emits nothing for a picked pair equal to the current range', async () => {
        const { container, calls } = renderPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(container);
        clickDay('2026-10-20');
        clickDay('2026-10-05');

        expect(calls).toEqual([]);
        await closed();
        expect(input(container).value).toBe('05.10.2026 – 20.10.2026');
    });

    it('emits nothing when a start alone equal to the current one is closed', async () => {
        const { container, calls } = renderPicker({ from: '2026-10-05', to: '' });
        await open(container);
        clickDay('2026-10-05');
        escapeInput(container);
        await closed();

        expect(calls).toEqual([]);
        expect(input(container).value).toBe('from 05.10.2026');
    });

    it('emits nothing for typed text that reads as the current range, and normalises it', () => {
        const { container, calls } = renderPicker({ from: '2026-10-01', to: '2026-10-31' });
        type(input(container), '1.10.26 - 31.10.26');

        expect(calls).toEqual([]);
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');
    });

    it('still emits a pair that differs from the current range', async () => {
        const { container, ranges } = renderPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(container);
        clickDay('2026-10-05');
        clickDay('2026-10-21');

        expect(ranges).toEqual([{ from: '2026-10-05', to: '2026-10-21' }]);
    });
});

describe('DateRangePicker timezone', () => {
    it.each([
        ['29.03.2026', '2026-03-29'],
        ['25.10.2026', '2026-10-25'],
    ])('keeps the DST day %s as %s when typed as the end', (text, iso) => {
        const { container, tos } = renderPicker();
        type(input(container), `until ${text}`);

        expect(tos).toEqual([iso]);
    });
});

describe('CalendarPanel with two months', () => {
    function renderPanel(props: Partial<CalendarPanelProps>) {
        const onPick = vi.fn();
        const result = render(<CalendarPanel selected="" onPick={onPick} {...props} />);
        return { ...result, onPick };
    }

    it('lays the months out with titles, ‹ on the left and › on the right', () => {
        const { container } = renderPanel({
            months: 2,
            range: { from: '2026-10-05', to: '' },
        });
        const titles = [
            ...container.querySelectorAll('[data-testid="date-picker-month-title"]'),
        ].map((t) => t.textContent?.trim());

        expect(titles).toEqual(['October 2026', 'November 2026']);
        expect(container.querySelectorAll('button[aria-label="Previous month"]')).toHaveLength(1);
        expect(container.querySelectorAll('button[aria-label="Next month"]')).toHaveLength(1);
        expect(container.querySelector('[data-testid="date-picker-month"]')).toBeNull();
    });

    it('emits pick for each day clicked, once per date', () => {
        const { onPick } = renderPanel({ months: 2, range: { from: '2026-10-05', to: '' } });
        fireEvent.click(day('2026-10-31'));
        fireEvent.click(day('2026-11-01'));

        expect(onPick.mock.calls).toEqual([['2026-10-31'], ['2026-11-01']]);
    });

    it('gives the blank outside days the height of a day, so the panel does not jump', () => {
        const blanks = (props: Partial<CalendarPanelProps>) => {
            const { container, unmount } = renderPanel({
                months: 2,
                range: { from: '', to: '' },
                ...props,
            });
            const cells = [...container.querySelectorAll('td[aria-hidden="true"]')];
            const classes = cells.map((td) => td.className.split(/\s+/));
            unmount();
            return classes;
        };

        expect(blanks({}).length).toBeGreaterThan(0);
        expect(blanks({}).every((names) => names.includes('h-8'))).toBe(true);
        expect(blanks({ large: true }).every((names) => names.includes('h-10'))).toBe(true);
    });

    it('shows a hint in the footer instead of "Today" when given', () => {
        const { container } = renderPanel({
            months: 2,
            range: { from: '2026-10-05', to: '' },
            hint: 'Now pick the end date',
        });

        expect(container.textContent).toContain('Now pick the end date');
        expect(container.querySelector('[data-testid="date-picker-today"]')).toBeNull();
    });
});

// Review focus 2's twin: a range typed and committed while the calendar is open.
describe('DateRangePicker with the calendar open', () => {
    it('redraws both months for a range typed and committed with Enter, and stays open', async () => {
        const { container, calls } = renderPicker();
        await open(container);
        const titles = () =>
            [...document.body.querySelectorAll('[data-testid="date-picker-month-title"]')].map(
                (el) => el.textContent?.trim(),
            );
        expect(titles()).toEqual(['November 2026', 'December 2026']);
        expect(document.body.querySelector('[data-in-range]')).toBeNull();

        fireEvent.change(input(container), { target: { value: '05.11.2026 – 10.12.2026' } });
        fireEvent.keyDown(input(container), { key: 'Enter' });

        expect(calls).toEqual(['range 2026-11-05|2026-12-10', 'from 2026-11-05', 'to 2026-12-10']);
        expect(panel()).not.toBeNull();
        // The view stays where it was (probed: the Vue panel moves only for a single selection).
        expect(titles()).toEqual(['November 2026', 'December 2026']);
        expect(day('2026-11-05').hasAttribute('data-range-start')).toBe(true);
        expect(day('2026-11-20').hasAttribute('data-in-range')).toBe(true);
        expect(day('2026-12-03').hasAttribute('data-in-range')).toBe(true);
        expect(day('2026-12-10').hasAttribute('data-range-end')).toBe(true);
    });

    it('redraws the marks for a range the parent changes, drops a shown error and a pending start', async () => {
        const { container, calls, setProps } = renderPicker();
        await open(container);
        clickDay('2026-11-12');
        fireEvent.change(input(container), { target: { value: 'nonsense' } });
        fireEvent.keyDown(input(container), { key: 'Enter' });
        expect(errorText(container)).not.toBeNull();

        setProps({ from: '2026-11-20', to: '2026-12-02' });

        expect(calls).toEqual([]);
        expect(errorText(container)).toBeNull();
        expect(input(container).value).toBe('20.11.2026 – 02.12.2026');
        expect(panel()).not.toBeNull();
        expect(panel()!.textContent).not.toContain('Now pick the end date');
        expect(day('2026-11-12').hasAttribute('data-range-start')).toBe(false);
        expect(day('2026-11-20').hasAttribute('data-range-start')).toBe(true);
        expect(day('2026-12-02').hasAttribute('data-range-end')).toBe(true);

        // The pending start was dropped, so closing now commits nothing.
        escapeInput(container);
        await closed();
        expect(calls).toEqual([]);
    });
});

describe('DateRangePicker and a parent that lets go', () => {
    // Ruling 7: a withdrawn value keeps what the field shows, and reports nothing.
    it('keeps the shown range when from and to are withdrawn, and reports nothing', () => {
        const onFromChange = vi.fn();
        const onToChange = vi.fn();
        const onRangeChange = vi.fn();
        const handlers = { onFromChange, onToChange, onRangeChange };
        const { container, rerender } = render(
            <DateRangePicker from="2026-10-01" to="2026-10-31" {...handlers} />,
        );

        rerender(<DateRangePicker to="2026-10-31" {...handlers} />);
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');

        rerender(<DateRangePicker {...handlers} />);
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');

        expect(onFromChange).not.toHaveBeenCalled();
        expect(onToChange).not.toHaveBeenCalled();
        expect(onRangeChange).not.toHaveBeenCalled();
    });

    it('keeps reporting from the withdrawn range, so an unchanged commit stays silent', () => {
        const onRangeChange = vi.fn();
        const { container, rerender } = render(
            <DateRangePicker from="2026-10-01" to="2026-10-31" onRangeChange={onRangeChange} />,
        );
        rerender(<DateRangePicker onRangeChange={onRangeChange} />);

        type(input(container), '1.10.26 - 31.10.26');
        expect(onRangeChange).not.toHaveBeenCalled();

        type(input(container), '1.10.26 - 30.10.26');
        expect(onRangeChange.mock.calls).toEqual([[{ from: '2026-10-01', to: '2026-10-30' }]]);
        expect(input(container).value).toBe('01.10.2026 – 30.10.2026');
    });

    it('shows the committed range to a parent that ignores the callbacks', () => {
        const onRangeChange = vi.fn();
        const { container } = render(
            <DateRangePicker from="2026-10-01" to="2026-10-31" onRangeChange={onRangeChange} />,
        );

        type(input(container), '5.10.26 - 6.10.26');

        expect(onRangeChange.mock.calls).toEqual([[{ from: '2026-10-05', to: '2026-10-06' }]]);
        expect(input(container).value).toBe('05.10.2026 – 06.10.2026');
    });

    it('keeps its own range when no values are given', () => {
        const onFromChange = vi.fn();
        const { container } = render(
            <DateRangePicker
                defaultFrom="2026-10-01"
                defaultTo="2026-10-31"
                onFromChange={onFromChange}
            />,
        );
        expect(input(container).value).toBe('01.10.2026 – 31.10.2026');

        type(input(container), 'from 3.10.2026');

        expect(onFromChange.mock.calls).toEqual([['2026-10-03']]);
        expect(input(container).value).toBe('from 03.10.2026');
    });

    it('hands its ref to the inner input', () => {
        const ref = createRef<HTMLInputElement>();
        const { container } = render(<DateRangePicker from="" to="" ref={ref} />);
        expect(ref.current).toBe(input(container));
    });
});

// Review focus 5: every commit path, once and in order, under StrictMode.
describe('DateRangePicker under StrictMode', () => {
    it('reports a picked range once: range, from, to', async () => {
        const { calls } = await openOnOctober({}, true);
        clickDay('2026-10-05');
        expect(calls).toEqual([]);
        clickDay('2026-10-20');

        expect(calls).toEqual(['range 2026-10-05|2026-10-20', 'from 2026-10-05', 'to 2026-10-20']);
        await closed();
    });

    it('reports a range picked backwards once, ordered', async () => {
        const { calls } = await openOnOctober({}, true);
        clickDay('2026-10-20');
        clickDay('2026-10-05');

        expect(calls).toEqual(['range 2026-10-05|2026-10-20', 'from 2026-10-05', 'to 2026-10-20']);
    });

    it('reports a preset once', async () => {
        const { container, calls } = renderPicker({}, true);
        await open(container);
        fireEvent.click(preset('lastMonth'));

        expect(calls).toEqual(['range 2026-10-01|2026-10-31', 'from 2026-10-01', 'to 2026-10-31']);
        await closed();
    });

    it('reports a typed range once, on blur and on Enter', () => {
        const { container, calls } = renderPicker({}, true);
        type(input(container), '1.10.26 - 31.10.26');
        fireEvent.change(input(container), { target: { value: '2.10.26 - 30.10.26' } });
        fireEvent.keyDown(input(container), { key: 'Enter' });

        expect(calls).toEqual([
            'range 2026-10-01|2026-10-31',
            'from 2026-10-01',
            'to 2026-10-31',
            'range 2026-10-02|2026-10-30',
            'from 2026-10-02',
            'to 2026-10-30',
        ]);
    });

    it('reports a start alone once when closed after the first click', async () => {
        const { container, calls } = renderPicker({ from: '2026-10-01', to: '2026-10-31' }, true);
        await open(container);
        clickDay('2026-10-12');
        escapeInput(container);
        await closed();

        expect(calls).toEqual(['range 2026-10-12|', 'from 2026-10-12', 'to ']);
    });

    it('reports "Clear" and × once each', async () => {
        const { container, calls, setProps } = renderPicker(
            { from: '2026-10-01', to: '2026-10-31' },
            true,
        );
        await open(container);
        fireEvent.click(find('[data-testid="date-picker-reset"]'));
        await closed();
        setProps({ from: '2026-10-01', to: '2026-10-31' });
        fireEvent.click(container.querySelector('[data-testid="date-field-clear"]')!);

        expect(calls).toEqual(['range |', 'from ', 'to ', 'range |', 'from ', 'to ']);
    });

    // The spring change in Europe is 29.03.2026, the autumn one 25.10.2026: picked across the
    // first by its days, both dates arrive as they were picked.
    it('keeps both dates of a range picked across the DST change', async () => {
        const { container, calls } = renderPicker({ from: '2026-03-20', to: '' }, true);
        await open(container);
        clickDay('2026-03-28');
        fireEvent.click(find('button[aria-label="Next month"]'));
        clickDay('2026-04-02');

        expect(calls).toEqual(['range 2026-03-28|2026-04-02', 'from 2026-03-28', 'to 2026-04-02']);
        expect(input(container).value).toBe('28.03.2026 – 02.04.2026');
    });

    it('leaves no panel and no field in a guard after mount, unmount and mount', async () => {
        function renderGuarded() {
            const held: { guard?: DateFieldGuard } = {};
            const expose = (guard: DateFieldGuard) => {
                held.guard = guard;
            };
            function Host() {
                const guard = provideDateFieldGuard();
                const [from, setFrom] = useState('');
                const [to, setTo] = useState('');
                useEffect(() => {
                    expose(guard);
                }, [guard]);
                return (
                    <guard.Provider>
                        <DateRangePicker
                            from={from}
                            to={to}
                            onFromChange={setFrom}
                            onToChange={setTo}
                        />
                    </guard.Provider>
                );
            }
            const tree: ReactNode = (
                <StrictMode>
                    <Host />
                </StrictMode>
            );
            return { ...render(tree), guard: () => held.guard! };
        }

        const first = renderGuarded();
        await open(first.container);
        type(input(first.container), 'nonsense');
        const firstGuard = first.guard();
        expect(firstGuard.ensureValid()).toBe(false);
        first.unmount();

        expect(panel()).toBeNull();
        expect(firstGuard.ensureValid()).toBe(true);

        const second = renderGuarded();
        await open(second.container);
        expect(document.body.querySelectorAll('[data-testid="date-picker-panel"]')).toHaveLength(1);
        type(input(second.container), 'nonsense');
        expect(second.guard().ensureValid()).toBe(false);
        act(() => second.guard().reset());
        expect(second.guard().ensureValid()).toBe(true);
        expect(input(second.container).value).toBe('');
        second.unmount();
        expect(panel()).toBeNull();
    });
});

describe('DateRangePicker locale, format and wording', () => {
    it("keeps today's text and presets without the new props", async () => {
        const { container } = renderPicker({ from: '2026-11-02', to: '2026-11-08' });
        expect(input(container).value).toBe('02.11.2026 – 08.11.2026');
        expect(input(container).placeholder).toBe('Select a period');

        await open(container);
        expect(preset('thisWeek').getAttribute('aria-pressed')).toBe('true');
    });

    it('reads text worded by the catalogue', () => {
        const ranges: Range[] = [];
        const { container } = render(
            <UiLabelsProvider labels={{ dateRangeFrom: 'starting {date}' }}>
                <DateRangePicker onRangeChange={(range) => ranges.push(range)} />
            </UiLabelsProvider>,
        );
        type(input(container), 'starting 05.03.2026');

        expect(ranges).toEqual([{ from: '2026-03-05', to: '' }]);
        expect(errorText(container)).toBeNull();
        expect(input(container).value).toBe('starting 05.03.2026');
    });

    it('reads back its own text for labels with no space beside the date', () => {
        const ranges: Range[] = [];
        const { container } = render(
            <UiLabelsProvider labels={{ dateRangeFrom: '{date}から', dateRangeTo: '≤{date}' }}>
                <DateRangePicker
                    defaultFrom="2026-03-05"
                    onRangeChange={(range) => ranges.push(range)}
                />
            </UiLabelsProvider>,
        );
        expect(input(container).value).toBe('05.03.2026から');

        type(input(container), '06.03.2026から');
        type(input(container), '≤07.03.2026');

        expect(ranges).toEqual([
            { from: '2026-03-06', to: '' },
            { from: '', to: '2026-03-07' },
        ]);
        expect(errorText(container)).toBeNull();
    });

    it('shows and reads the range month first', () => {
        const { container, ranges } = renderPicker({
            format: 'MM/DD/YYYY',
            from: '2026-03-01',
            to: '2026-03-31',
        });
        expect(input(container).value).toBe('03/01/2026 – 03/31/2026');

        type(input(container), '04/01/2026 – 04/30/2026');
        expect(ranges).toEqual([{ from: '2026-04-01', to: '2026-04-30' }]);

        type(input(container), '13/01/2026');
        expect(errorText(container)?.textContent?.trim()).toBe('Enter a valid date (MM/DD/YYYY).');
    });

    it('marks This week from Sunday for weekStart sun', async () => {
        const { container } = renderPicker({
            weekStart: 'sun',
            from: '2026-11-01',
            to: '2026-11-07',
        });
        await open(container);

        expect(preset('thisWeek').getAttribute('aria-pressed')).toBe('true');
        expect(document.body.querySelector('thead th')?.textContent?.trim()).toBe('Sun');
    });

    it('commits This week from Sunday for weekStart locale in en-US', async () => {
        const { container, ranges } = renderPicker({ weekStart: 'locale', locale: 'en-US' });
        await open(container);
        fireEvent.click(preset('thisWeek'));

        expect(ranges).toEqual([{ from: '2026-11-01', to: '2026-11-07' }]);
    });
});

describe('DateRangePicker and the shared breakpoint', () => {
    // Fails if: the narrow screen is asked of a media query of the family's own rather than
    // through useBreakpoint, built from core's BREAKPOINTS.md.
    it('asks the shared breakpoint', async () => {
        stubMatchMedia(true);
        const { container } = renderPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(container);

        expect(vi.mocked(useBreakpoint)).toHaveBeenCalledWith('(max-width: 767px)');
        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).not.toBeNull();
    });

    // Fails if: the default moves, which a bare `!useBreakpoint('md')` does: it answers false
    // without matchMedia (on the server, in jsdom), and the picker would open its sheet there.
    it("keeps today's popover where matchMedia is absent", async () => {
        vi.unstubAllGlobals();
        expect(typeof window.matchMedia).toBe('undefined');
        const { container } = renderPicker({ from: '2026-10-05', to: '2026-10-20' });
        await open(container);

        expect(document.body.querySelector('[data-testid="date-field-sheet"]')).toBeNull();
        expect(document.body.querySelector('[data-date="2026-10-15"]')).not.toBeNull();
    });
});

describe('DateRangePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof DateRangePicker>[0]>[] = [
            // @ts-expect-error — the field is given the picker's own `placeholder`
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});
