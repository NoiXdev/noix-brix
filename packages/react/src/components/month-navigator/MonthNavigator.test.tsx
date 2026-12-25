import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { MonthNavigator, type MonthNavigatorProps } from './MonthNavigator';

afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute('dir');
});

const NOW = '2026-12-09T10:40:00Z';

function draw(props: Partial<MonthNavigatorProps> = {}, labels?: Record<string, string>) {
    const navigator = <MonthNavigator now={NOW} timeZone="UTC" locale="en-GB" {...props} />;
    return render(
        <StrictMode>
            {labels ? <UiLabelsProvider labels={labels}>{navigator}</UiLabelsProvider> : navigator}
        </StrictMode>,
    );
}

const root = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-slot="month-navigator"]')!;
const day = (c: HTMLElement, d: string) =>
    c.querySelector<HTMLElement>(`[data-slot="month-navigator-day"][data-day="${d}"]`)!;
const days = (c: HTMLElement) => [
    ...c.querySelectorAll<HTMLElement>('[data-slot="month-navigator-day"]'),
];
const stop = (c: HTMLElement) =>
    [...c.querySelectorAll<HTMLElement>('[tabindex="0"]')].map(
        (b) => b.getAttribute('data-day') ?? `week ${b.getAttribute('data-week')}`,
    );
const title = (c: HTMLElement) =>
    c.querySelector('[data-slot="month-navigator-title"]')!.textContent;
const classes = (el: Element) => [...el.classList];

function key(c: HTMLElement, d: string, k: string, extra: Record<string, unknown> = {}) {
    const target = d.startsWith('week ')
        ? c.querySelector<HTMLElement>(
              `[data-slot="month-navigator-week"][data-week="${d.slice(5)}"]`,
          )!
        : day(c, d);
    act(() => {
        // A key comes from the focused element, and a keyboard move takes the focus only from there.
        target.focus();
        fireEvent.keyDown(target, { key: k, ...extra });
    });
}

describe('MonthNavigator', () => {
    it('draws six weeks of the month from Monday, in a grid named by its title', () => {
        const { container } = draw({ date: '2026-12-09' });
        expect(title(container)).toBe('December 2026');
        const grid = container.querySelector('table')!;
        expect(grid.getAttribute('role')).toBe('grid');
        expect(grid.getAttribute('aria-label')).toBe('December 2026');
        expect(days(container)).toHaveLength(42);
        expect(days(container)[0]!.getAttribute('data-day')).toBe('2026-11-30');
        expect([...container.querySelectorAll('thead th')].map((th) => th.textContent)).toEqual([
            'Mon',
            'Tue',
            'Wed',
            'Thu',
            'Fri',
            'Sat',
            'Sun',
        ]);
    });

    it('draws a selected today ring in the fill ink', () => {
        const { container } = draw({ date: '2026-12-09' });
        const today = day(container, '2026-12-09');
        expect(classes(today)).toEqual(
            expect.arrayContaining([
                'bg-primary',
                'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]',
            ]),
        );
        expect(classes(today).join(' ')).not.toContain('var(--brand-alt');
    });

    it('draws each day state with the panel strings', () => {
        const { container } = draw({ date: '2026-12-11', min: '2026-12-03' });
        expect(classes(day(container, '2026-12-31'))).not.toContain('text-muted-foreground/60');
        expect(classes(day(container, '2027-01-04'))).toContain('text-muted-foreground/60');
        expect(day(container, '2027-01-04').getAttribute('data-outside')).toBe('');
        const today = day(container, '2026-12-09');
        expect(classes(today)).toContain('shadow-[inset_0_0_0_1.5px_var(--brand-alt)]');
        expect(today.getAttribute('aria-current')).toBe('date');
        const chosen = day(container, '2026-12-11');
        expect(classes(chosen)).toEqual(expect.arrayContaining(['bg-primary', 'font-bold']));
        expect(chosen.parentElement!.getAttribute('aria-selected')).toBe('true');
        expect(today.parentElement!.getAttribute('aria-selected')).toBe('false');
        const before = day(container, '2026-12-02');
        expect(before.hasAttribute('disabled')).toBe(true);
        expect(classes(before)).toContain('line-through');
    });

    it('selects nothing without a date, and when the date is not a day', () => {
        const { container, rerender } = draw();
        expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
        rerender(<MonthNavigator now={NOW} timeZone="UTC" locale="en-GB" date="9 December" />);
        expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
        rerender(<MonthNavigator now={NOW} timeZone="UTC" locale="en-GB" date="2026-02-30" />);
        expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
    });

    it('names a day with its date, today and its mark', () => {
        const { container } = draw({
            marks: [
                { day: '2026-12-09', count: 4, tone: 'info' },
                { day: '2026-12-10', count: 1, tone: 'warning' },
                { day: '2026-12-14' },
                { day: '2026-12-15', count: 0 },
                { day: '2026-12-21', count: 22 },
            ],
        });
        const name = (d: string) => day(container, d).getAttribute('aria-label');
        expect(name('2026-12-09')).toBe('Wednesday, 9 December 2026, today, events: 4');
        expect(name('2026-12-10')).toBe('Thursday, 10 December 2026, 1 event');
        expect(name('2026-12-14')).toBe('Monday, 14 December 2026, has events');
        expect(name('2026-12-15')).toBe('Tuesday, 15 December 2026');
        expect(name('2026-12-21')).toContain('events: 22');
    });

    it('draws one hidden dot per marked day, in its tone', () => {
        const { container } = draw({
            date: '2026-12-10',
            min: '2026-12-02',
            marks: [
                { day: '2026-12-09', tone: 'info' },
                { day: '2026-12-09', tone: 'danger' },
                { day: '2026-12-10', tone: 'success' },
                { day: '2026-12-01', tone: 'warning' },
                { day: '2026-12-14' },
            ],
        });
        const mark = (d: string) =>
            day(container, d).querySelector('[data-slot="month-navigator-mark"]');
        expect(classes(mark('2026-12-09')!)).toContain('bg-destructive');
        expect(mark('2026-12-09')!.getAttribute('aria-hidden')).toBe('true');
        expect(classes(mark('2026-12-14')!)).toContain('bg-muted-foreground');
        expect(classes(mark('2026-12-10')!)).toContain('bg-primary-foreground');
        expect(classes(mark('2026-12-10')!)).not.toContain('bg-success');
        expect(classes(mark('2026-12-01')!)).toEqual(
            expect.arrayContaining(['bg-warning', 'opacity-50']),
        );
        expect(mark('2026-12-11')).toBeNull();
        expect(container.querySelectorAll('[data-slot="month-navigator-mark"]')).toHaveLength(4);
    });

    it('draws the shown range as a band, rounded at its ends and at the rows', () => {
        const { container } = draw({ visible: { start: '2026-12-09', end: '2026-12-16' } });
        const band = days(container)
            .filter((d) => d.classList.contains('bg-muted'))
            .map((d) => d.getAttribute('data-day'));
        expect(band).toEqual([
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
            '2026-12-12',
            '2026-12-13',
            '2026-12-14',
            '2026-12-15',
            '2026-12-16',
        ]);
        expect(classes(day(container, '2026-12-09'))).toContain('rounded-s-lg');
        expect(classes(day(container, '2026-12-13'))).toContain('rounded-e-lg');
        expect(classes(day(container, '2026-12-14'))).toContain('rounded-s-lg');
        expect(classes(day(container, '2026-12-11'))).toContain('rounded-none');
    });

    it('draws no band for a range that covers the month on show', () => {
        const { container } = draw({ visible: { start: '2026-11-30', end: '2027-01-03' } });
        expect(days(container).filter((d) => d.classList.contains('bg-muted'))).toHaveLength(0);
    });

    it('draws plain week numbers without a listener, named and out of the tab order', () => {
        const { container } = draw({ weekNumbers: true });
        expect(container.querySelector('[data-slot="month-navigator-week"]')).toBeNull();
        expect(container.querySelector('[data-slot="month-navigator-week-col"]')).not.toBeNull();
        const heads = [...container.querySelectorAll('tbody th[scope="row"]')];
        expect(heads).toHaveLength(6);
        expect(heads[0]!.textContent).toContain('Week 49');
        expect(heads.map((th) => th.querySelector('[aria-hidden="true"]')!.textContent)).toEqual([
            '49',
            '50',
            '51',
            '52',
            '53',
            '1',
        ]);
        expect(container.querySelector('thead th')!.textContent).toBe('Week');
    });

    it('makes the week numbers buttons when something listens, and says which week', () => {
        const picked = vi.fn();
        const { container } = draw({ weekNumbers: true, onWeekSelect: picked });
        const week = container.querySelector<HTMLElement>(
            '[data-slot="month-navigator-week"][data-week="2026-12-07"]',
        )!;
        expect(week.getAttribute('aria-label')).toBe('Week 50');
        expect(week.getAttribute('tabindex')).toBe('-1');
        fireEvent.click(week);
        expect(picked).toHaveBeenLastCalledWith('2026-12-07');
        key(container, '2026-12-14', 'ArrowLeft');
        expect(stop(container)).toEqual(['week 2026-12-14']);
        expect(document.activeElement?.getAttribute('data-week')).toBe('2026-12-14');
        key(container, 'week 2026-12-14', 'ArrowUp');
        expect(stop(container)).toEqual(['week 2026-12-07']);
        key(container, 'week 2026-12-07', 'Enter');
        expect(picked).toHaveBeenCalledTimes(2);
        key(container, 'week 2026-12-07', 'ArrowRight');
        expect(stop(container)).toEqual(['2026-12-07']);
    });

    it('asks for a day on a press, and not on an unavailable one', () => {
        const onDateChange = vi.fn();
        const { container } = draw({ max: '2026-12-20', onDateChange });
        fireEvent.click(day(container, '2026-12-12'));
        expect(onDateChange).toHaveBeenCalledWith('2026-12-12');
        fireEvent.click(day(container, '2026-12-24'));
        expect(onDateChange).toHaveBeenCalledTimes(1);
    });

    it('rests its one tab stop on the selected day, else today, else the first available day', () => {
        expect(stop(draw({ date: '2026-12-11' }).container)).toEqual(['2026-12-11']);
        cleanup();
        expect(stop(draw().container)).toEqual(['2026-12-09']);
        cleanup();
        expect(stop(draw({ month: '2027-02', min: '2027-02-03' }).container)).toEqual([
            '2027-02-03',
        ]);
    });

    it('moves with the arrows, Home and End, and the page keys', () => {
        const onMonthChange = vi.fn();
        const { container } = draw({ defaultDate: '2026-12-09', onMonthChange });
        key(container, '2026-12-09', 'ArrowRight');
        expect(stop(container)).toEqual(['2026-12-10']);
        expect(document.activeElement).toBe(day(container, '2026-12-10'));
        key(container, '2026-12-10', 'ArrowDown');
        expect(stop(container)).toEqual(['2026-12-17']);
        key(container, '2026-12-17', 'Home');
        expect(stop(container)).toEqual(['2026-12-14']);
        key(container, '2026-12-14', 'End');
        expect(stop(container)).toEqual(['2026-12-20']);
        key(container, '2026-12-20', 'ArrowUp');
        expect(stop(container)).toEqual(['2026-12-13']);
        key(container, '2026-12-13', 'ArrowLeft');
        expect(stop(container)).toEqual(['2026-12-12']);
        key(container, '2026-12-12', 'PageDown');
        expect(onMonthChange).toHaveBeenLastCalledWith('2027-01');
        expect(title(container)).toBe('January 2027');
        expect(stop(container)).toEqual(['2027-01-12']);
        key(container, '2027-01-12', 'PageUp', { shiftKey: true });
        expect(onMonthChange).toHaveBeenLastCalledWith('2026-01');
        expect(stop(container)).toEqual(['2026-01-12']);
        key(container, '2026-01-12', 'ArrowLeft', { altKey: true });
        expect(stop(container)).toEqual(['2026-01-12']);
    });

    it('turns the month when an arrow crosses its edge', () => {
        const onMonthChange = vi.fn();
        const { container } = draw({ date: '2026-12-31', onMonthChange });
        key(container, '2026-12-31', 'ArrowRight');
        expect(onMonthChange).toHaveBeenCalledWith('2027-01');
        expect(stop(container)).toEqual(['2027-01-01']);
    });

    it('stops at min and max, and stops the chevrons there', () => {
        const onMonthChange = vi.fn();
        const { container } = draw({
            date: '2026-12-04',
            min: '2026-12-03',
            max: '2026-12-28',
            onMonthChange,
        });
        key(container, '2026-12-04', 'ArrowLeft');
        key(container, '2026-12-03', 'ArrowLeft');
        expect(stop(container)).toEqual(['2026-12-03']);
        key(container, '2026-12-03', 'PageDown');
        expect(stop(container)).toEqual(['2026-12-28']);
        expect(onMonthChange).not.toHaveBeenCalled();
        const [prev, next] = container.querySelectorAll('[data-slot="month-navigator-nav"]');
        expect(prev!.hasAttribute('disabled')).toBe(true);
        expect(next!.hasAttribute('disabled')).toBe(true);
    });

    it('follows a right-to-left reading direction', () => {
        document.documentElement.setAttribute('dir', 'rtl');
        const { container } = draw({ date: '2026-12-09' });
        key(container, '2026-12-09', 'ArrowLeft');
        expect(stop(container)).toEqual(['2026-12-10']);
        key(container, '2026-12-10', 'ArrowRight');
        expect(stop(container)).toEqual(['2026-12-09']);
    });

    it('turns the month with the chevrons, and says the new title', () => {
        const onMonthChange = vi.fn();
        const { container } = draw({ date: '2026-12-09', onMonthChange });
        const [prev, next] = container.querySelectorAll<HTMLElement>(
            '[data-slot="month-navigator-nav"]',
        );
        expect(prev!.getAttribute('aria-label')).toBe('Previous month');
        expect(next!.getAttribute('aria-label')).toBe('Next month');
        expect(container.querySelector('[role="status"]')!.textContent).toBe('');
        fireEvent.click(next!);
        expect(onMonthChange).toHaveBeenCalledWith('2027-01');
        expect(container.querySelector('[role="status"]')!.textContent).toBe('January 2027');
        fireEvent.click(prev!);
        fireEvent.click(prev!);
        expect(onMonthChange).toHaveBeenLastCalledWith('2026-11');
    });

    it('keeps a controlled month, and follows a date that moves', () => {
        function Host() {
            const [date, setDate] = useState('2026-12-09');
            const [month, setMonth] = useState('2026-12');
            return (
                <div>
                    <MonthNavigator
                        date={date}
                        month={month}
                        onMonthChange={setMonth}
                        now={NOW}
                        timeZone="UTC"
                        locale="en-GB"
                    />
                    <button id="move" onClick={() => setDate('2027-03-02')} />
                </div>
            );
        }
        const { container } = render(<Host />);
        expect(title(container)).toBe('December 2026');
        fireEvent.click(container.querySelector('#move')!);
        expect(title(container)).toBe('March 2027');
        cleanup();
        const onMonthChange = vi.fn();
        const fixed = draw({ month: '2026-06', onMonthChange }).container;
        fireEvent.click(
            fixed.querySelectorAll<HTMLElement>('[data-slot="month-navigator-nav"]')[1]!,
        );
        expect(onMonthChange).toHaveBeenCalledWith('2026-07');
        expect(title(fixed)).toBe('June 2026');
    });

    it('writes the language given and decides today in the zone given', () => {
        const { container } = draw({
            locale: 'de-DE',
            now: '2026-12-09T23:30:00Z',
            timeZone: 'Europe/Berlin',
        });
        expect(title(container)).toBe('Dezember 2026');
        expect(day(container, '2026-12-10').getAttribute('aria-current')).toBe('date');
        expect(day(container, '2026-12-10').getAttribute('aria-label')).toBe(
            'Donnerstag, 10. Dezember 2026, today',
        );
        cleanup();
        expect(days(draw({ weekStart: 'sun' }).container)[0]!.getAttribute('data-day')).toBe(
            '2026-11-29',
        );
    });

    it('takes the large size and passes props to the root', () => {
        const { container } = draw({ large: true, className: 'mt-4', id: 'mini' });
        expect(classes(root(container))).toEqual(expect.arrayContaining(['max-w-75', 'mt-4']));
        expect(root(container).id).toBe('mini');
        expect(classes(day(container, '2026-12-09'))).toContain('h-10');
    });
});

describe('MonthNavigator, the fill and the week numbers', () => {
    const filled = (c: HTMLElement) =>
        [...c.querySelectorAll('[aria-selected="true"]')].map((cell) =>
            cell.querySelector('button')!.getAttribute('data-day'),
        );
    const number = (c: HTMLElement, start: string) =>
        c.querySelector<HTMLElement>(`[data-slot="month-navigator-week"][data-week="${start}"]`)!;

    it('asks for a pressed day without a date, and fills nothing', () => {
        const onDateChange = vi.fn();
        const { container } = draw({ onDateChange });
        fireEvent.click(day(container, '2026-12-12'));
        expect(onDateChange).toHaveBeenCalledWith('2026-12-12');
        expect(filled(container)).toEqual([]);
        expect(classes(day(container, '2026-12-12'))).not.toContain('bg-primary');
    });

    it('keeps its own day only when a default date is given', () => {
        const { container } = draw({ defaultDate: '2026-12-09' });
        expect(filled(container)).toEqual(['2026-12-09']);
        fireEvent.click(day(container, '2026-12-12'));
        expect(filled(container)).toEqual(['2026-12-12']);
    });

    it('clears the fill when the parent clears a given date', () => {
        const { container, rerender } = draw({ date: '2026-12-09' });
        expect(filled(container)).toEqual(['2026-12-09']);
        fireEvent.click(day(container, '2026-12-12'));
        // The parent has not answered: the given date is still the fill.
        expect(filled(container)).toEqual(['2026-12-09']);
        rerender(<MonthNavigator now={NOW} timeZone="UTC" locale="en-GB" date={undefined} />);
        expect(filled(container)).toEqual([]);
    });

    it('stops a week number at the first and the last drawn week', () => {
        const { container } = draw({ weekNumbers: true, onWeekSelect: () => {} });
        key(container, '2026-11-30', 'ArrowLeft');
        expect(stop(container)).toEqual(['week 2026-11-30']);
        key(container, 'week 2026-11-30', 'ArrowUp');
        expect(stop(container)).toEqual(['week 2026-11-30']);
        expect(document.activeElement?.getAttribute('data-week')).toBe('2026-11-30');
        for (let n = 0; n < 6; n++) key(container, stop(container)[0]!, 'ArrowDown');
        expect(stop(container)).toEqual(['week 2027-01-04']);
        expect(document.activeElement?.getAttribute('data-week')).toBe('2027-01-04');
    });

    it('takes Enter and Space on a week number whole, and asks once while they are held', () => {
        const picked = vi.fn();
        const { container } = draw({ weekNumbers: true, onWeekSelect: picked });
        const week = number(container, '2026-12-07');
        for (const k of ['Enter', ' ']) {
            // `fireEvent` answers false when the event's default was prevented.
            expect(fireEvent.keyDown(week, { key: k })).toBe(false);
            expect(fireEvent.keyDown(week, { key: k, repeat: true })).toBe(false);
        }
        expect(picked.mock.calls).toEqual([['2026-12-07'], ['2026-12-07']]);
    });

    it('disables the number of a week wholly past min or max, and reaches a cut week', () => {
        const picked = vi.fn();
        const { container } = draw({
            weekNumbers: true,
            onWeekSelect: picked,
            min: '2026-12-03',
            max: '2026-12-27',
        });
        expect(number(container, '2026-11-30').hasAttribute('disabled')).toBe(false);
        expect(number(container, '2026-12-28').hasAttribute('disabled')).toBe(true);
        expect(classes(number(container, '2026-12-28'))).toContain('disabled:opacity-50');
        fireEvent.click(number(container, '2026-12-28'));
        expect(picked).not.toHaveBeenCalled();
        // Back from the first available day of a week that starts before `min` reaches its number.
        key(container, '2026-12-03', 'ArrowLeft');
        expect(stop(container)).toEqual(['week 2026-11-30']);
        // A wholly unavailable week is not reached from the one above it.
        for (const start of ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'])
            key(container, `week ${start}`, 'ArrowDown');
        expect(stop(container)).toEqual(['week 2026-12-21']);
    });

    it('mirrors the chevrons in a right-to-left reading direction', () => {
        const { container } = draw();
        for (const nav of container.querySelectorAll('[data-slot="month-navigator-nav"]')) {
            expect(classes(nav.querySelector('svg')!)).toContain('rtl:-scale-x-100');
        }
    });

    it('reads the clock at once when now stops being given', () => {
        vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
        try {
            vi.setSystemTime(new Date('2027-03-15T12:00:00Z'));
            const { container, rerender } = render(
                <MonthNavigator now={NOW} timeZone="UTC" locale="en-GB" month="2027-03" />,
            );
            expect(container.querySelector('[aria-current="date"]')).toBeNull();
            rerender(<MonthNavigator timeZone="UTC" locale="en-GB" month="2027-03" />);
            expect(container.querySelector('[aria-current="date"]')?.getAttribute('data-day')).toBe(
                '2027-03-15',
            );
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('MonthNavigator, languages, bounds and edges', () => {
    const marks = [
        { day: '2026-12-09', count: 1 },
        { day: '2026-12-10', count: 22 },
    ];

    it('says a count of 1 and 22 in German, Polish, French, Dutch and Romanian', () => {
        const german = draw({ marks, locale: 'de-DE' }, de).container;
        expect(day(german, '2026-12-09').getAttribute('aria-label')).toBe(
            'Mittwoch, 9. Dezember 2026, heute, 1 Termin',
        );
        expect(day(german, '2026-12-10').getAttribute('aria-label')).toContain('Termine: 22');
        cleanup();
        const polish = draw({ marks, locale: 'pl-PL' }, pl).container;
        expect(day(polish, '2026-12-09').getAttribute('aria-label')).toContain('1 wydarzenie');
        expect(day(polish, '2026-12-10').getAttribute('aria-label')).toContain('wydarzenia: 22');
        cleanup();
        const french = draw({ marks, locale: 'fr-FR' }, fr).container;
        expect(day(french, '2026-12-09').getAttribute('aria-label')).toContain('1 événement');
        expect(day(french, '2026-12-10').getAttribute('aria-label')).toContain(
            'événements\u202f: 22',
        );
        cleanup();
        const dutch = draw({ marks, locale: 'nl-NL' }, nl).container;
        expect(day(dutch, '2026-12-09').getAttribute('aria-label')).toContain('1 afspraak');
        expect(day(dutch, '2026-12-10').getAttribute('aria-label')).toContain('afspraken: 22');
        cleanup();
        const romanian = draw({ marks, locale: 'ro-RO' }, ro).container;
        expect(day(romanian, '2026-12-09').getAttribute('aria-label')).toContain('1 eveniment');
        expect(day(romanian, '2026-12-10').getAttribute('aria-label')).toContain('evenimente: 22');
    });

    it("starts the week where the language does with weekStart 'locale'", () => {
        const american = draw({ weekStart: 'locale', locale: 'en-US' }).container;
        expect(days(american)[0]!.getAttribute('data-day')).toBe('2026-11-29');
        cleanup();
        const british = draw({ weekStart: 'locale', locale: 'en-GB' }).container;
        expect(days(british)[0]!.getAttribute('data-day')).toBe('2026-11-30');
    });

    it('fills a given date past min, and rests the tab stop on the first available day', () => {
        const { container } = draw({ date: '2026-12-01', min: '2026-12-10' });
        const chosen = day(container, '2026-12-01');
        expect(chosen.hasAttribute('disabled')).toBe(true);
        expect(chosen.parentElement!.getAttribute('aria-selected')).toBe('true');
        expect(stop(container)).toEqual(['2026-12-10']);
    });

    it('draws the day the clocks change on once, and today in the zone', () => {
        const { container } = draw({
            month: '2026-03',
            now: '2026-03-29T00:30:00Z',
            timeZone: 'Europe/Berlin',
        });
        const drawn = days(container).map((d) => d.getAttribute('data-day'));
        expect(new Set(drawn).size).toBe(42);
        expect(drawn.filter((d) => d === '2026-03-29')).toHaveLength(1);
        expect(day(container, '2026-03-29').getAttribute('aria-current')).toBe('date');
        expect(day(container, '2026-03-30').getAttribute('aria-label')).toBe(
            'Monday, 30 March 2026',
        );
    });

    it('marks a day of the next month the grid draws', () => {
        const { container } = draw({ marks: [{ day: '2027-01-02', tone: 'warning' }] });
        const outside = day(container, '2027-01-02');
        expect(outside.getAttribute('data-outside')).toBe('');
        expect(classes(outside.querySelector('[data-slot="month-navigator-mark"]')!)).toContain(
            'bg-warning',
        );
        expect(outside.getAttribute('aria-label')).toBe('Saturday, 2 January 2027, has events');
    });

    it('leaves the focus on a chevron after a turn, with one tab stop in the new month', () => {
        const { container } = draw({ date: '2026-12-09' });
        const next = container.querySelectorAll<HTMLElement>(
            '[data-slot="month-navigator-nav"]',
        )[1]!;
        act(() => next.focus());
        fireEvent.click(next);
        expect(document.activeElement).toBe(next);
        expect(stop(container)).toEqual(['2027-01-01']);
        // Tab lands on that stop; the keys then move from it.
        act(() => day(container, '2027-01-01').focus());
        key(container, '2027-01-01', 'ArrowRight');
        expect(document.activeElement).toBe(day(container, '2027-01-02'));
    });

    it('keeps a day asked for in another month until a parent draws that month a tick later', async () => {
        function Host() {
            const [month, setMonth] = useState('2026-12');
            return (
                <MonthNavigator
                    date="2026-12-20"
                    month={month}
                    onMonthChange={(m) => setTimeout(() => setMonth(m), 20)}
                    now={NOW}
                    timeZone="UTC"
                    locale="en-GB"
                />
            );
        }
        const { container } = render(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        act(() => day(container, '2026-12-20').focus());
        key(container, '2026-12-20', 'PageDown');
        // The month is not drawn yet: the focus stays where it was.
        expect(document.activeElement).toBe(day(container, '2026-12-20'));
        await act(async () => {
            await new Promise((r) => setTimeout(r, 40));
        });
        expect(title(container)).toBe('January 2027');
        expect(document.activeElement).toBe(day(container, '2027-01-20'));
    });

    it('drops a waiting day once a parent draws another month instead', () => {
        let show: (m: string) => void = () => {};
        function Host() {
            const [month, setMonth] = useState('2026-12');
            show = setMonth;
            return (
                <MonthNavigator
                    date="2026-12-20"
                    month={month}
                    now={NOW}
                    timeZone="UTC"
                    locale="en-GB"
                />
            );
        }
        const { container } = render(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        act(() => day(container, '2026-12-20').focus());
        key(container, '2026-12-20', 'PageDown');
        act(() => show('2026-06'));
        expect(document.activeElement).toBe(document.body);
        act(() => show('2027-01'));
        expect(document.activeElement).toBe(document.body);
    });

    function ignoringHost() {
        let show: (m: string) => void = () => {};
        function Host() {
            const [month, setMonth] = useState('2026-12');
            show = setMonth;
            return (
                <MonthNavigator
                    date="2026-12-20"
                    month={month}
                    now={NOW}
                    timeZone="UTC"
                    locale="en-GB"
                />
            );
        }
        const { container } = render(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        return { container, show: (m: string) => act(() => show(m)) };
    }

    it('takes no focus when a parent never applies the month and a month showing that day arrives later', async () => {
        const { container, show } = ignoringHost();
        key(container, '2026-12-20', 'PageDown');
        // The parent ignores the request; the user moves on and the focus leaves the grid.
        act(() => day(container, '2026-12-20').blur());
        await act(async () => {
            await Promise.resolve();
        });
        show('2026-12');
        show('2027-01');
        expect(title(container)).toBe('January 2027');
        expect(document.activeElement).toBe(document.body);
    });

    it('drops a waiting day when the focus moves to a control outside the grid', async () => {
        const outside = document.createElement('button');
        document.body.append(outside);
        const { container, show } = ignoringHost();
        key(container, '2026-12-20', 'PageDown');
        act(() => outside.focus());
        await act(async () => {
            await Promise.resolve();
        });
        show('2027-01');
        expect(document.activeElement).toBe(outside);
        outside.remove();
    });

    it('drops a waiting day on any later key or press', () => {
        for (const later of ['keydown', 'pointerdown'] as const) {
            const { container, show } = ignoringHost();
            key(container, '2026-12-20', 'PageDown');
            document.body.dispatchEvent(
                later === 'keydown'
                    ? new KeyboardEvent('keydown', { key: 'Shift', bubbles: true })
                    : new Event('pointerdown', { bubbles: true }),
            );
            show('2027-01');
            expect(document.activeElement).toBe(document.body);
            cleanup();
        }
    });

    it('cancels the click a Space keyup makes on a week number, and keeps the pointer click', () => {
        const picked: string[] = [];
        const { container } = draw({ weekNumbers: true, onWeekSelect: (s) => picked.push(s) });
        const week = container.querySelector<HTMLElement>(
            '[data-slot="month-navigator-week"][data-week="2026-12-07"]',
        )!;
        expect(fireEvent.keyUp(week, { key: ' ' })).toBe(false);
        expect(fireEvent.keyUp(week, { key: 'Enter' })).toBe(true);
        expect(fireEvent.keyUp(day(container, '2026-12-09'), { key: ' ' })).toBe(true);
        expect(picked).toEqual([]);
        fireEvent.click(week);
        expect(picked).toEqual(['2026-12-07']);
    });
});
