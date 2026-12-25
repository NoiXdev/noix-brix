import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import {
    CalendarPanel,
    resolveWeekStart,
    type CalendarPanelHandle,
    type CalendarPanelProps,
} from './CalendarPanel';

beforeEach(() => {
    // Only Date is faked: the hooks' focus handling runs on real timers, and the clock keeps moving.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

function renderPanel(props: Partial<CalendarPanelProps> = {}) {
    const onPick = vi.fn();
    const onToday = vi.fn();
    const onClear = vi.fn();
    const result = render(
        <CalendarPanel
            selected=""
            onPick={onPick}
            onToday={onToday}
            onClear={onClear}
            {...props}
        />,
    );
    return { ...result, onPick, onToday, onClear };
}

/** Rendered under a provider whose labels are distinct from the defaults. */
function renderLabelled(props: Partial<CalendarPanelProps> = {}) {
    return render(
        <UiLabelsProvider
            labels={{
                dateCalendar: 'Pick a day',
                datePrevMonth: 'Back one month',
                dateNextMonth: 'Forward one month',
                dateToday: 'Right now',
            }}
        >
            <CalendarPanel selected="" {...props} />
        </UiLabelsProvider>,
    );
}

function day(iso: string): HTMLButtonElement {
    const cell = document.body.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`);
    if (cell === null) {
        throw new Error(`no day cell for ${iso}`);
    }
    return cell;
}

function select(testid: string): HTMLSelectElement {
    return document.body.querySelector<HTMLSelectElement>(`[data-testid="${testid}"]`)!;
}

const picks = (onPick: ReturnType<typeof vi.fn>) => onPick.mock.calls.map((call) => call[0]);

/** The ISO date of the element that holds focus, or `null`. */
const focused = () => document.activeElement?.getAttribute('data-date') ?? null;

/** Puts focus on a day, as a keyboard user arrives there. */
function focusDay(iso: string): void {
    act(() => day(iso).focus());
    expect(focused()).toBe(iso);
}

/** A key on whatever holds focus, down and up. */
function press(key: string, init: Partial<KeyboardEventInit> = {}): void {
    const target = document.activeElement ?? document.body;
    fireEvent.keyDown(target, { key, ...init });
    fireEvent.keyUp(document.activeElement ?? target, { key, ...init });
}

describe('CalendarPanel grid', () => {
    it('shows the month of the seeded value', () => {
        renderPanel({ selected: '2026-03-10' });

        expect(select('date-picker-month').value).toBe('3');
        expect(select('date-picker-year').value).toBe('2026');
        expect(day('2026-03-15').hasAttribute('data-outside-view')).toBe(false);
        expect(document.body.querySelector('[data-date="2026-11-15"]')).toBeNull();
    });

    it('opens on today when nothing is selected', () => {
        renderPanel();

        expect(select('date-picker-month').value).toBe('11');
        expect(day('2026-11-03').getAttribute('aria-current')).toBe('date');
    });

    it('keeps aria-current on today when today is also the selected day', () => {
        renderPanel({ selected: '2026-11-03' });

        expect(day('2026-11-03').getAttribute('aria-current')).toBe('date');
        expect(day('2026-11-03').hasAttribute('data-selected')).toBe(true);
    });

    // The contract's today-ring entries rest on this class string, not on the cell's mark.
    it('draws the today ring on today only', () => {
        renderPanel({ selected: '2026-11-10' });

        const ring = 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]';
        expect(day('2026-11-03').className).toContain(ring);
        expect(day('2026-11-03').className).toContain(
            'dark:shadow-[inset_0_0_0_1.5px_var(--brand-alt-light)]',
        );
        expect(day('2026-11-04').className).not.toContain('var(--brand-alt)');
        expect(day('2026-11-10').className).not.toContain('var(--brand-alt)');
    });

    // The orange ring read 1.05 to 3.08 against the selected fill in light and 1.03 to 1.53 in
    // dark, so on a selected today it
    // takes the fill's ink (the owner's decision of 2026-12-25), which the contract enforces.
    it('draws the today ring of a selected today in the fill ink', () => {
        renderPanel({ selected: '2026-11-03' });

        expect(day('2026-11-03').className).toContain(
            'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]',
        );
        expect(day('2026-11-03').className).not.toContain('var(--brand-alt');
        expect(day('2026-11-10').className).not.toContain('var(--primary-foreground)');
    });

    // A range's end is the same fill, so today on it takes the same ring; a today inside the
    // range sits on the bg-primary/20 band and keeps the orange.
    it('draws the fill-ink ring on a range end that is today', () => {
        renderPanel({ range: { from: '2026-11-03', to: '2026-11-06' } });
        expect(day('2026-11-03').className).toContain(
            'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]',
        );
        expect(day('2026-11-03').className).not.toContain('var(--brand-alt');
    });

    it('keeps the orange ring on a today inside a range', () => {
        renderPanel({ range: { from: '2026-11-01', to: '2026-11-05' } });
        expect(day('2026-11-03').className).toContain('bg-primary/20');
        expect(day('2026-11-03').className).toContain(
            'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]',
        );
        expect(day('2026-11-03').className).not.toContain('var(--primary-foreground)');
    });

    // A selected day takes the primary fill, and a ring in --ring over it measured 1.00:1 in
    // five of six theme/mode pairs, so the focus ring on that branch is the fill's own ink.
    it('draws the focus ring of a selected day in the fill ink, and of any other in --ring', () => {
        renderPanel({ selected: '2026-11-10' });

        expect(day('2026-11-10').className).toContain('focus-visible:ring-primary-foreground');
        expect(day('2026-11-11').className).not.toContain('focus-visible:ring-primary-foreground');
        expect(day('2026-11-11').className).toContain('focus-visible:ring-ring');
    });

    it('starts the week on Monday', () => {
        renderPanel({ selected: '2026-11-10' });

        const weekdays = [...document.body.querySelectorAll('th')].map((th) =>
            th.textContent?.trim(),
        );
        expect(weekdays).toHaveLength(7);
        expect(weekdays[0]).toMatch(/^Mo/);
    });

    it('disables a day outside min and max, and a click on it emits nothing', () => {
        const { onPick } = renderPanel({
            selected: '2026-11-10',
            min: '2026-11-05',
            max: '2026-11-20',
        });

        expect(day('2026-11-04').disabled).toBe(true);
        expect(day('2026-11-21').disabled).toBe(true);
        expect(day('2026-11-05').disabled).toBe(false);
        expect(day('2026-11-20').disabled).toBe(false);

        fireEvent.click(day('2026-11-04'));
        fireEvent.click(day('2026-11-21'));
        expect(onPick).not.toHaveBeenCalled();

        fireEvent.click(day('2026-11-12'));
        expect(picks(onPick)).toEqual(['2026-11-12']);
    });

    it('emits pick with the ISO date, and today / clear from the footer', () => {
        const { onPick, onToday, onClear } = renderPanel({ selected: '2026-11-10' });

        fireEvent.click(day('2026-11-12'));
        fireEvent.click(document.body.querySelector('[data-testid="date-picker-today"]')!);
        fireEvent.click(document.body.querySelector('[data-testid="date-picker-reset"]')!);

        expect(picks(onPick)).toEqual(['2026-11-12']);
        expect(onToday).toHaveBeenCalledTimes(1);
        expect(onClear).toHaveBeenCalledTimes(1);
    });

    it('re-emits pick for the day that is already selected', () => {
        const { onPick } = renderPanel({ selected: '2026-11-10' });
        fireEvent.click(day('2026-11-10'));

        expect(picks(onPick)).toEqual(['2026-11-10']);
    });
});

describe('CalendarPanel locale', () => {
    afterEach(() => {
        document.documentElement.lang = '';
    });

    // The locale is read when a panel mounts, so every case uses the module imported above, with
    // `lang` set after that import, as an application sets it after its own imports.
    function renderWith(
        lang: string,
        props: Partial<CalendarPanelProps> = {},
    ): ReturnType<typeof vi.fn> {
        document.documentElement.lang = lang;
        const onPick = vi.fn();
        render(<CalendarPanel selected="" onPick={onPick} {...props} />);
        return onPick;
    }

    const monthNames = () =>
        Array.from(select('date-picker-month').options).map((o) => o.textContent!.trim());

    it('names the months after <html lang> when it is set', async () => {
        renderWith('en');
        expect(monthNames()[2]).toBe('March');
    });

    it('falls back to German month names when <html lang> is empty', async () => {
        renderWith('');
        expect(monthNames()[2]).toBe('März');
    });

    // `Intl` throws on a tag it refuses, such as the underscore form a server writes. The panel
    // tests the language once and falls back to German rather than throwing while it renders.
    it.each(['en_US', 'not a tag'])(
        'falls back to German names when <html lang> is %j, which is not a language tag',
        (lang) => {
            renderWith(lang, { selected: '2026-11-10' });
            expect(monthNames()[2]).toBe('März');
            expect(document.body.querySelector('th')?.textContent).toBe('Mo');
            expect(day('2026-11-03').getAttribute('aria-label')).toBe('Dienstag, 3. November 2026');
        },
    );

    // The Vue panel reads `<html lang>` at each mount (probed). A language set after the module
    // was imported, with no fresh import, names the next panel; a panel already open keeps its own.
    it('reads <html lang> when a panel mounts, not when the module loads', () => {
        const heads = () => [...document.body.querySelectorAll('th')].map((th) => th.textContent);
        renderWith('');
        expect(heads()[0]).toBe('Mo');
        expect(day('2026-11-03').getAttribute('aria-label')).toBe('Dienstag, 3. November 2026');
        cleanup();

        renderWith('en-US');
        expect(heads()[0]).toBe('Mon');
        expect(monthNames()[2]).toBe('March');
        expect(day('2026-11-03').getAttribute('aria-label')).toBe('Tuesday, November 3, 2026');

        document.documentElement.lang = 'de';
        fireEvent.click(document.body.querySelector('[data-testid="date-picker-month"]')!);
        expect(heads()[0]).toBe('Mon');
    });

    // Review focus 4: a language whose week starts on Sunday, one with another calendar that
    // reads right to left, and none at all. The grid, the dates and what a pick reports do not
    // move with it; only the names do.
    it.each([
        ['en-US', /^Mon/, 'March'],
        ['ar-SA', /[؀-ۿ]/, /[؀-ۿ]/],
        ['', /^Mo/, 'März'],
    ] as const)(
        'under lang %j: Monday first, Gregorian ISO dates, names in that language',
        async (lang, weekday, march) => {
            const onPick = renderWith(lang, { selected: '2026-11-10' });

            const heads = [...document.body.querySelectorAll('th')].map((th) => th.textContent);
            expect(heads[0]).toMatch(weekday);
            // 2 November 2026 was a Monday: the first row starts on it, or on the Monday before.
            const dates = [...document.body.querySelectorAll('[data-date]')].map((el) =>
                el.getAttribute('data-date'),
            );
            expect(dates[0]).toBe('2026-10-26');
            expect(dates).toHaveLength(42);
            expect(dates.every((iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso ?? ''))).toBe(true);
            expect(dates).toContain('2026-11-30');
            if (typeof march === 'string') {
                expect(monthNames()[2]).toBe(march);
            } else {
                expect(monthNames()[2]).toMatch(march);
            }

            fireEvent.click(day('2026-11-12'));
            expect(picks(onPick)).toEqual(['2026-11-12']);
        },
    );

    // Ruling 12, the third difference: the hook follows the direction of the language, where the
    // Vue engine reads left to right unless it is told otherwise.
    it('DIFFERENCE: under a right-to-left language ArrowLeft moves to the next day', async () => {
        renderWith('ar-SA', { selected: '2026-11-10' });
        focusDay('2026-11-10');

        press('ArrowLeft');
        expect(focused()).toBe('2026-11-11');
    });
});

describe('CalendarPanel week start, language and zone', () => {
    afterEach(() => {
        document.documentElement.lang = '';
    });

    function headerCells(): string[] {
        return Array.from(document.body.querySelectorAll('thead th')).map(
            (cell) => cell.textContent?.trim() ?? '',
        );
    }

    /** The dates of the first grid row, in column order. */
    function firstRow(): string[] {
        return Array.from(document.body.querySelectorAll('tbody tr:first-child [data-date]')).map(
            (cell) => cell.getAttribute('data-date') ?? '',
        );
    }

    it('starts the week on Monday by default', () => {
        renderPanel({ selected: '2026-11-11' });

        expect(headerCells()[0]).toBe('Mo');
        expect(firstRow()[0]).toBe('2026-10-26');
    });

    it('starts the week on Sunday for weekStart 0', () => {
        renderPanel({ selected: '2026-11-11', weekStart: 0 });

        expect(headerCells()[0]).toBe('So');
        expect(headerCells()[6]).toBe('Sa');
        expect(firstRow()[0]).toBe('2026-11-01');

        focusDay('2026-11-11');
        press('Home');
        expect(focused()).toBe('2026-11-08');
        press('End');
        expect(focused()).toBe('2026-11-14');
    });

    it('names months in the given locale', () => {
        document.documentElement.lang = 'de';
        renderPanel({ locale: 'en-GB' });

        expect(select('date-picker-month').options[0]!.textContent?.trim()).toBe('January');
    });

    it('does not throw on a refused document tag', () => {
        document.documentElement.lang = 'en_US';
        renderPanel({ selected: '2026-03-10' });

        expect(select('date-picker-month').options[2]!.textContent?.trim()).toBe('März');
    });

    // Two zones on either side of the date line at one instant: whatever the machine's own zone,
    // a panel that ignored the zone would mark the same day in both.
    it('marks today in the given zone', () => {
        vi.setSystemTime(new Date('2026-12-09T23:30:00Z'));
        const tokyo = renderPanel({ timeZone: 'Asia/Tokyo' });

        expect(day('2026-12-10').getAttribute('aria-current')).toBe('date');
        expect(day('2026-12-09').getAttribute('aria-current')).toBeNull();

        tokyo.unmount();
        renderPanel({ timeZone: 'America/New_York' });

        expect(day('2026-12-09').getAttribute('aria-current')).toBe('date');
        expect(day('2026-12-10').getAttribute('aria-current')).toBeNull();
    });

    it('takes the browser zone for an unknown zone', () => {
        renderPanel({ timeZone: 'Europe/Berlinn' });

        expect(day('2026-11-03').getAttribute('aria-current')).toBe('date');
    });

    it('resolves a week start setting to a weekday', () => {
        expect(resolveWeekStart('mon', 'en-US')).toBe(1);
        expect(resolveWeekStart('locale', 'en-US')).toBe(0);
        expect(resolveWeekStart('locale', 'de-DE')).toBe(1);
        expect(resolveWeekStart('sat', 'de')).toBe(6);
    });
});

describe('CalendarPanel labels', () => {
    it('names the calendar after labels.dateCalendar, followed by the month on show', () => {
        renderLabelled({ selected: '2026-11-10' });

        const grid = document.body.querySelector('table');
        expect(grid?.closest('[aria-label]')?.getAttribute('aria-label')).toMatch(/^Pick a day, /);
    });

    it('names the month buttons after labels.datePrevMonth and dateNextMonth', () => {
        renderLabelled({ selected: '2026-11-10' });

        expect(document.body.querySelector('[aria-label="Back one month"]')).not.toBeNull();
        expect(document.body.querySelector('[aria-label="Forward one month"]')).not.toBeNull();
    });

    it('names the footer button after labels.dateToday', () => {
        renderLabelled({ selected: '2026-11-10' });

        expect(
            document.body.querySelector('[data-testid="date-picker-today"]')?.textContent?.trim(),
        ).toBe('Right now');
    });

    // The hook names a day in its own words ("… ausgewählt", "Heute, …", "Mindestdatum"); the
    // panel writes the plain long date over it, as the Vue engine names a day.
    it('names a day with the plain long date and no word of the hook’s', () => {
        renderPanel({ selected: '2026-11-10', min: '2026-11-03' });

        expect(day('2026-11-10').getAttribute('aria-label')).toBe('Dienstag, 10. November 2026');
        expect(day('2026-11-03').getAttribute('aria-label')).toBe('Dienstag, 3. November 2026');
        for (const el of document.body.querySelectorAll('[data-date]')) {
            expect(el.getAttribute('aria-label')).not.toMatch(
                /ausgewählt|selected|heute|today|mindest|minimum|höchst|maximum/i,
            );
        }
    });
});

describe('CalendarPanel paging', () => {
    // Seeded on the 31st: a month later has no 31st (30 days, 28 in February). The panel must
    // show the month the user asked for, and stepping is not a pick.
    it('steps from the 31st to the month asked for and emits no value', () => {
        const { onPick } = renderPanel({ selected: '2026-10-31' });
        const button = (name: string) =>
            document.body.querySelector<HTMLElement>(`[aria-label="${name}"]`)!;
        expect(select('date-picker-month').value).toBe('10');

        fireEvent.click(button('Next month'));
        expect(select('date-picker-month').value).toBe('11');
        expect(select('date-picker-year').value).toBe('2026');

        fireEvent.click(button('Next month'));
        expect(select('date-picker-month').value).toBe('12');

        fireEvent.click(button('Previous month'));
        fireEvent.click(button('Previous month'));
        expect(select('date-picker-month').value).toBe('10');
        expect(onPick).not.toHaveBeenCalled();
    });

    it('steps from 31 January into February, not March', () => {
        const { onPick } = renderPanel({ selected: '2027-01-31' });

        fireEvent.click(document.body.querySelector('[aria-label="Next month"]')!);

        expect(select('date-picker-month').value).toBe('2');
        expect(day('2027-02-15').hasAttribute('data-outside-view')).toBe(false);
        expect(onPick).not.toHaveBeenCalled();
    });
});

describe('CalendarPanel range', () => {
    it('marks both range ends, and only them, as selected, also after a click', () => {
        const { onPick } = renderPanel({ range: { from: '2026-11-10', to: '2026-11-13' } });
        const selected = () => ({
            cells: [...document.body.querySelectorAll('[aria-selected="true"]')].map((cell) =>
                cell.querySelector('[data-date]')?.getAttribute('data-date'),
            ),
            days: [...document.body.querySelectorAll('[data-selected]')].map((cell) =>
                cell.getAttribute('data-date'),
            ),
        });
        const ends = { cells: ['2026-11-10', '2026-11-13'], days: ['2026-11-10', '2026-11-13'] };

        expect(selected()).toEqual(ends);

        // The field owns the range: a click reports the day and leaves the marks to the range.
        fireEvent.click(day('2026-11-20'));
        expect(picks(onPick)).toEqual(['2026-11-20']);
        expect(selected()).toEqual(ends);
    });

    it('shows a given range: both ends selected, the days between marked', () => {
        renderPanel({ range: { from: '2026-11-10', to: '2026-11-13' } });

        expect(day('2026-11-10').getAttribute('data-range-start')).toBe('');
        expect(day('2026-11-13').getAttribute('data-range-end')).toBe('');
        expect(day('2026-11-11').getAttribute('data-in-range')).toBe('');
        expect(day('2026-11-14').getAttribute('data-in-range')).toBeNull();
    });
});

describe('CalendarPanel two months', () => {
    it('titles both months, leaves the spilled days blank and pages by one month', () => {
        renderPanel({ selected: '2026-11-10', months: 2 });

        const titles = () =>
            [...document.body.querySelectorAll('[data-testid="date-picker-month-title"]')].map(
                (el) => el.textContent,
            );
        expect(titles()).toEqual(['November 2026', 'Dezember 2026']);
        expect(document.body.querySelector('[data-testid="date-picker-month"]')).toBeNull();
        // Each day once: 1 December sits in the second grid only, and no day of October shows.
        expect(document.body.querySelectorAll('[data-date="2026-12-01"]')).toHaveLength(1);
        expect(document.body.querySelector('[data-date="2026-10-31"]')).toBeNull();
        expect(document.body.querySelectorAll('td[aria-hidden="true"]').length).toBeGreaterThan(0);
        // One previous button on the left, one next button on the right.
        expect(document.body.querySelectorAll('[aria-label="Previous month"]')).toHaveLength(1);
        expect(document.body.querySelectorAll('[aria-label="Next month"]')).toHaveLength(1);

        fireEvent.click(document.body.querySelector('[aria-label="Next month"]')!);
        expect(titles()).toEqual(['Dezember 2026', 'Januar 2027']);
    });

    // The hook names the calendar after its visible range and joins two months with the
    // library's own word for "to" ("bis", "to"). The family writes the Vue engine's wording over
    // it, probed: the label, then the months joined by a hyphen, the year once when it is shared.
    it("names the calendar as the Vue panel does, never in the hook's words", () => {
        const name = () =>
            document.body.querySelector('[role="application"]')!.getAttribute('aria-label');
        renderPanel({ selected: '2026-11-10', months: 2 });
        expect(name()).toBe('Calendar, November - Dezember 2026');

        fireEvent.click(document.body.querySelector('[aria-label="Next month"]')!);
        expect(name()).toBe('Calendar, Dezember 2026 - Januar 2027');
        cleanup();

        document.documentElement.lang = 'en-US';
        try {
            renderPanel({ selected: '2026-11-10', months: 2 });
            expect(name()).toBe('Calendar, November - December 2026');
            cleanup();
            renderPanel({ selected: '2026-11-10' });
            expect(name()).toBe('Calendar, November 2026');
        } finally {
            document.documentElement.lang = '';
        }
    });
});

describe('CalendarPanel focus handle', () => {
    it('moves focus onto the selected day, and onto today without a selection', () => {
        const handle = createRef<CalendarPanelHandle>();
        const { unmount } = render(<CalendarPanel ref={handle} selected="2026-11-10" />);
        act(() => handle.current?.focus());
        expect(focused()).toBe('2026-11-10');
        unmount();

        render(<CalendarPanel ref={handle} selected="" />);
        act(() => handle.current?.focus());
        expect(focused()).toBe('2026-11-03');
    });

    // Ruling 13: the playground's drive finds the popover layer as the nearest element with an
    // id above the panel, so the panel itself must not carry one.
    it('carries no id on the panel root', () => {
        renderPanel({ selected: '2026-11-10' });
        expect(
            document.body.querySelector('[data-testid="date-picker-panel"]')?.hasAttribute('id'),
        ).toBe(false);
    });
});

describe('CalendarPanel keyboard', () => {
    it('picks the focused day with Enter, once', () => {
        const { onPick } = renderPanel({ selected: '2026-11-10' });
        focusDay('2026-11-10');
        press('ArrowRight');
        expect(focused()).toBe('2026-11-11');

        press('Enter');
        expect(picks(onPick)).toEqual(['2026-11-11']);
    });

    // Ruling 11: the Vue panel's keys, probed: Home and End go to the ends of the WEEK.
    it('goes to the Monday and the Sunday of the week on Home and End', () => {
        renderPanel({ selected: '2026-11-12' });
        focusDay('2026-11-12');

        press('Home');
        expect(focused()).toBe('2026-11-09');
        press('End');
        expect(focused()).toBe('2026-11-15');
    });

    // Ruling 11 again: Shift with a page key is still a month, as in the Vue panel (probed).
    it('steps a month, not a year, with Shift and a page key', () => {
        renderPanel({ selected: '2026-11-12' });
        focusDay('2026-11-12');

        press('PageDown', { shiftKey: true });
        expect(focused()).toBe('2026-12-12');
        expect(select('date-picker-year').value).toBe('2026');

        press('PageUp', { shiftKey: true });
        press('PageUp');
        expect(focused()).toBe('2026-10-12');
    });

    // Review focus 3: bounds in neighbouring months. No key puts focus on a disabled day, the
    // month buttons stop at the bound months, and a struck-through day reports nothing.
    it('keeps focus inside min and max across a month edge, and stops the month buttons', () => {
        const { onPick } = renderPanel({
            selected: '2026-10-29',
            min: '2026-10-28',
            max: '2026-11-04',
        });
        const prev = () =>
            document.body.querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!;
        const next = () =>
            document.body.querySelector<HTMLButtonElement>('[aria-label="Next month"]')!;
        const onAllowedDay = () => {
            const el = document.activeElement as HTMLButtonElement;
            expect(el.hasAttribute('data-date')).toBe(true);
            expect(el.disabled).toBe(false);
            expect(el.hasAttribute('data-disabled')).toBe(false);
        };
        expect(prev().disabled).toBe(true);
        expect(next().disabled).toBe(false);

        focusDay('2026-10-29');
        for (const key of ['ArrowLeft', 'ArrowLeft', 'ArrowUp', 'Home', 'PageUp']) {
            press(key);
            onAllowedDay();
            expect(focused()).toBe('2026-10-28');
        }
        for (const key of ['End', 'ArrowDown', 'ArrowRight', 'PageDown', 'End', 'ArrowDown']) {
            press(key);
            onAllowedDay();
        }
        expect(focused()).toBe('2026-11-04');
        expect(select('date-picker-month').value).toBe('11');
        expect(prev().disabled).toBe(false);
        expect(next().disabled).toBe(true);

        // 5 November is struck through, and a press on it reports nothing.
        expect(day('2026-11-05').disabled).toBe(true);
        fireEvent.click(day('2026-11-05'));
        expect(onPick).not.toHaveBeenCalled();
    });

    // Ruling 12, the first difference: an arrow that would cross a bound lands on it, where the
    // Vue engine leaves focus where it was.
    it('DIFFERENCE: an arrow that would cross min lands on min', () => {
        renderPanel({ selected: '2026-11-03', min: '2026-11-01' });
        focusDay('2026-11-03');

        press('ArrowUp');
        expect(focused()).toBe('2026-11-01');
    });

    // Ruling 12, the second difference: the hook will not show a month wholly outside the
    // bounds, so a stored value outside them opens on the nearest allowed month, where the Vue
    // panel shows the stored month; paging and the selects stop at the bound months too.
    it('DIFFERENCE: a stored value outside the bounds opens on the nearest allowed month', () => {
        renderPanel({ selected: '2020-03-10', min: '2026-01-01' });

        expect(select('date-picker-month').value).toBe('1');
        expect(select('date-picker-year').value).toBe('2026');

        fireEvent.change(select('date-picker-year'), { target: { value: '2020' } });
        expect(select('date-picker-year').value).toBe('2026');
    });

    // The fourth difference: in the two-month view a key that takes focus out of the months on
    // show moves the view by two months, because the state aligns the new range to the focused
    // day's far end. The Vue panel moves by one month, so the day left behind stays in view
    // (probed: ArrowLeft on 1 November shows October and November there).
    it('DIFFERENCE: in two months, a key that leaves the view moves it by two months', () => {
        const titles = () =>
            [...document.body.querySelectorAll('[data-testid="date-picker-month-title"]')].map(
                (el) => el.textContent,
            );
        renderPanel({ selected: '', range: { from: '2026-11-10', to: '' }, months: 2 });
        expect(titles()).toEqual(['November 2026', 'Dezember 2026']);
        focusDay('2026-11-01');

        press('ArrowLeft');
        expect(focused()).toBe('2026-10-31');
        expect(titles()).toEqual(['September 2026', 'Oktober 2026']);
    });
});

describe('CalendarPanel neighbouring months', () => {
    // Ruling 10: the Vue engine lets a pointer pick a day of the neighbouring month in the
    // one-month view (probed); the state disables those, so the panel draws them itself.
    it('lets a pointer pick a day of the neighbouring month, out of the tab order', () => {
        const { onPick } = renderPanel({ selected: '2026-11-10' });
        const neighbour = day('2026-10-26');

        expect(neighbour.hasAttribute('data-outside-view')).toBe(true);
        expect(neighbour.getAttribute('tabindex')).toBe('-1');
        expect(neighbour.className).toContain('text-muted-foreground/60');
        fireEvent.click(neighbour);
        expect(picks(onPick)).toEqual(['2026-10-26']);
    });

    it('reports nothing for a neighbouring day outside the bounds', () => {
        const { onPick } = renderPanel({ selected: '2026-11-10', min: '2026-11-01' });

        expect(day('2026-10-26').disabled).toBe(true);
        fireEvent.click(day('2026-10-26'));
        expect(onPick).not.toHaveBeenCalled();
    });
});

describe('CalendarPanel moving with its value', () => {
    it('moves the grid to a changed selection and marks the day, picking nothing', () => {
        const onPick = vi.fn();
        const { rerender } = render(<CalendarPanel selected="2026-11-10" onPick={onPick} />);

        rerender(<CalendarPanel selected="2027-02-14" onPick={onPick} />);

        expect(select('date-picker-month').value).toBe('2');
        expect(select('date-picker-year').value).toBe('2027');
        expect(day('2027-02-14').getAttribute('data-selected')).toBe('true');
        expect(onPick).not.toHaveBeenCalled();
    });
});

describe('CalendarPanel under StrictMode', () => {
    it('reports one pick for one press', () => {
        const onPick = vi.fn();
        render(
            <StrictMode>
                <CalendarPanel selected="2026-11-10" onPick={onPick} />
            </StrictMode>,
        );

        fireEvent.click(day('2026-11-12'));
        expect(picks(onPick)).toEqual(['2026-11-12']);

        fireEvent.click(day('2026-10-27'));
        expect(picks(onPick)).toEqual(['2026-11-12', '2026-10-27']);
    });

    // Stage 3d fix: the muted ink read 4.00 on the 10% primary hover in kingfisher light.
    it("darkens Clear's ink on hover, and leaves Today as it was", () => {
        renderPanel();
        const reset = document.body.querySelector('[data-testid="date-picker-reset"]')!;
        expect(reset.className).toContain('text-muted-foreground');
        expect(reset.className).toContain('hover:text-foreground');
        const today = document.body.querySelector('[data-testid="date-picker-today"]')!;
        expect(today.className).not.toContain('hover:text-foreground');
        expect(today.className).toContain('text-primary');
    });
});
