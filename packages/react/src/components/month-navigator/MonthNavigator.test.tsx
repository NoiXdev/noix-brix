import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MonthNavigator, type MonthNavigatorProps } from './MonthNavigator';

afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute('dir');
});

const NOW = '2026-12-09T10:40:00Z';

function draw(props: Partial<MonthNavigatorProps> = {}) {
    return render(
        <StrictMode>
            <MonthNavigator now={NOW} timeZone="UTC" locale="en-GB" {...props} />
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
