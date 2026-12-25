import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import CalendarPanel, { resolveWeekStart } from './CalendarPanel.vue';

const mounted: VueWrapper[] = [];

beforeEach(() => {
    // Only Date is faked: reka's focus handling runs on real timers, and the clock keeps moving.
    vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 10, 3, 12));
});

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

function mountPanel(props: Record<string, unknown> = {}) {
    const wrapper = mount(CalendarPanel, {
        props: { selected: '', ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

/** Mounted under a provider whose labels are distinct from the defaults. */
function mountLabelled(props: Record<string, unknown> = {}) {
    const Host = defineComponent({
        setup() {
            provideUiLabels({
                dateCalendar: 'Pick a day',
                datePrevMonth: 'Back one month',
                dateNextMonth: 'Forward one month',
                dateToday: 'Right now',
            });
            return () => h(CalendarPanel, { selected: '', ...props });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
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

describe('CalendarPanel grid', () => {
    it('shows the month of the seeded value', () => {
        mountPanel({ selected: '2026-03-10' });

        expect(select('date-picker-month').value).toBe('3');
        expect(select('date-picker-year').value).toBe('2026');
        expect(day('2026-03-15').hasAttribute('data-outside-view')).toBe(false);
        expect(document.body.querySelector('[data-date="2026-11-15"]')).toBeNull();
    });

    it('opens on today when nothing is selected', () => {
        mountPanel();

        expect(select('date-picker-month').value).toBe('11');
        expect(day('2026-11-03').getAttribute('aria-current')).toBe('date');
    });

    it('keeps aria-current on today when today is also the selected day', () => {
        mountPanel({ selected: '2026-11-03' });

        expect(day('2026-11-03').getAttribute('aria-current')).toBe('date');
        expect(day('2026-11-03').hasAttribute('data-selected')).toBe(true);
    });

    // The contract's today-ring entries rest on this class string, not on the cell's mark.
    it('draws the today ring on today only', () => {
        mountPanel({ selected: '2026-11-10' });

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
        mountPanel({ selected: '2026-11-03' });

        expect(day('2026-11-03').className).toContain(
            'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]',
        );
        expect(day('2026-11-03').className).not.toContain('var(--brand-alt');
        expect(day('2026-11-10').className).not.toContain('var(--primary-foreground)');
    });

    // A range's end is the same fill, so today on it takes the same ring; a today inside the
    // range sits on the bg-primary/20 band and keeps the orange.
    it('draws the fill-ink ring on a range end that is today', () => {
        mountPanel({ range: { from: '2026-11-03', to: '2026-11-06' } });
        expect(day('2026-11-03').className).toContain(
            'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]',
        );
        expect(day('2026-11-03').className).not.toContain('var(--brand-alt');
    });

    it('keeps the orange ring on a today inside a range', () => {
        mountPanel({ range: { from: '2026-11-01', to: '2026-11-05' } });
        expect(day('2026-11-03').className).toContain('bg-primary/20');
        expect(day('2026-11-03').className).toContain(
            'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]',
        );
        expect(day('2026-11-03').className).not.toContain('var(--primary-foreground)');
    });

    // A selected day takes the primary fill, and a ring in --ring over it measured 1.00:1 in
    // five of six theme/mode pairs, so the focus ring on that branch is the fill's own ink.
    it('draws the focus ring of a selected day in the fill ink, and of any other in --ring', () => {
        mountPanel({ selected: '2026-11-10' });

        expect(day('2026-11-10').className).toContain('focus-visible:ring-primary-foreground');
        expect(day('2026-11-11').className).not.toContain('focus-visible:ring-primary-foreground');
        expect(day('2026-11-11').className).toContain('focus-visible:ring-ring');
    });

    it('starts the week on Monday', () => {
        mountPanel({ selected: '2026-11-10' });

        const weekdays = [...document.body.querySelectorAll('th')].map((th) =>
            th.textContent?.trim(),
        );
        expect(weekdays).toHaveLength(7);
        expect(weekdays[0]).toMatch(/^Mo/);
    });

    it('disables a day outside min and max, and a click on it emits nothing', async () => {
        const wrapper = mountPanel({
            selected: '2026-11-10',
            min: '2026-11-05',
            max: '2026-11-20',
        });

        expect(day('2026-11-04').disabled).toBe(true);
        expect(day('2026-11-21').disabled).toBe(true);
        expect(day('2026-11-05').disabled).toBe(false);
        expect(day('2026-11-20').disabled).toBe(false);

        await wrapper.get('[data-date="2026-11-04"]').trigger('click');
        await wrapper.get('[data-date="2026-11-21"]').trigger('click');
        expect(wrapper.emitted('pick')).toBeUndefined();

        await wrapper.get('[data-date="2026-11-12"]').trigger('click');
        expect(wrapper.emitted('pick')).toEqual([['2026-11-12']]);
    });

    it('emits pick with the ISO date, and today / clear from the footer', async () => {
        const wrapper = mountPanel({ selected: '2026-11-10' });

        await wrapper.get('[data-date="2026-11-12"]').trigger('click');
        await wrapper.get('[data-testid="date-picker-today"]').trigger('click');
        await wrapper.get('[data-testid="date-picker-reset"]').trigger('click');

        expect(wrapper.emitted('pick')).toEqual([['2026-11-12']]);
        expect(wrapper.emitted('today')).toEqual([[]]);
        expect(wrapper.emitted('clear')).toEqual([[]]);
    });

    it('re-emits pick for the day that is already selected', async () => {
        const wrapper = mountPanel({ selected: '2026-11-10' });
        await wrapper.get('[data-date="2026-11-10"]').trigger('click');

        expect(wrapper.emitted('pick')).toEqual([['2026-11-10']]);
    });
});

describe('CalendarPanel locale', () => {
    afterEach(() => {
        document.documentElement.lang = '';
        vi.resetModules();
    });

    // The locale is read once, when the module loads, so each case imports a fresh copy.
    async function monthNamesWith(lang: string): Promise<string[]> {
        document.documentElement.lang = lang;
        vi.resetModules();
        const { default: Fresh } = await import('./CalendarPanel.vue');
        const wrapper = mount(Fresh, { props: { selected: '' }, attachTo: document.body });
        mounted.push(wrapper);
        // The document's language is read once the panel has mounted, in the update after it.
        await nextTick();
        return Array.from(select('date-picker-month').options).map((o) => o.textContent!.trim());
    }

    it('names the months after <html lang> when it is set', async () => {
        expect((await monthNamesWith('en'))[2]).toBe('March');
    });

    it('falls back to German month names when <html lang> is empty', async () => {
        expect((await monthNamesWith(''))[2]).toBe('März');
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
        mountPanel({ selected: '2026-11-11' });

        expect(headerCells()[0]).toBe('Mo');
        expect(firstRow()[0]).toBe('2026-10-26');
    });

    it('starts the week on Sunday for weekStart 0', async () => {
        mountPanel({ selected: '2026-11-11', weekStart: 0 });

        expect(headerCells()[0]).toBe('So');
        expect(headerCells()[6]).toBe('Sa');
        expect(firstRow()[0]).toBe('2026-11-01');

        const wednesday = day('2026-11-11');
        wednesday.focus();
        // A real timer first: Vue drops an event stamped no later than its listener. The faked
        // Date only advances in 20 ms steps (`shouldAdvanceTime`), so the clock is moved on too,
        // or a keydown in the same step as the mount is dropped.
        await new Promise((resolve) => setTimeout(resolve, 5));
        vi.advanceTimersByTime(1);
        wednesday.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(document.activeElement?.getAttribute('data-date')).toBe('2026-11-08');
    });

    it('names months in the given locale', () => {
        document.documentElement.lang = 'de';
        mountPanel({ locale: 'en-GB' });

        expect(select('date-picker-month').options[0]!.textContent?.trim()).toBe('January');
    });

    it('does not throw on a refused document tag', () => {
        document.documentElement.lang = 'en_US';
        mountPanel({ selected: '2026-03-10' });

        expect(select('date-picker-month').options[2]!.textContent?.trim()).toBe('März');
    });

    // Two zones on either side of the date line at one instant: whatever the machine's own zone,
    // a panel that ignored the zone would mark the same day in both.
    it('marks today in the given zone', () => {
        vi.setSystemTime(new Date('2026-12-09T23:30:00Z'));
        const tokyo = mountPanel({ timeZone: 'Asia/Tokyo' });

        expect(day('2026-12-10').getAttribute('aria-current')).toBe('date');
        expect(day('2026-12-09').getAttribute('aria-current')).toBeNull();

        tokyo.unmount();
        mounted.splice(mounted.indexOf(tokyo), 1);
        mountPanel({ timeZone: 'America/New_York' });

        expect(day('2026-12-09').getAttribute('aria-current')).toBe('date');
        expect(day('2026-12-10').getAttribute('aria-current')).toBeNull();
    });

    it('takes the browser zone for an unknown zone', () => {
        mountPanel({ timeZone: 'Europe/Berlinn' });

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
        mountLabelled({ selected: '2026-11-10' });

        const grid = document.body.querySelector('table');
        expect(grid?.closest('[aria-label]')?.getAttribute('aria-label')).toMatch(/^Pick a day, /);
    });

    it('names the month buttons after labels.datePrevMonth and dateNextMonth', () => {
        mountLabelled({ selected: '2026-11-10' });

        expect(document.body.querySelector('[aria-label="Back one month"]')).not.toBeNull();
        expect(document.body.querySelector('[aria-label="Forward one month"]')).not.toBeNull();
    });

    it('names the footer button after labels.dateToday', () => {
        mountLabelled({ selected: '2026-11-10' });

        expect(
            document.body.querySelector('[data-testid="date-picker-today"]')?.textContent?.trim(),
        ).toBe('Right now');
    });
});

describe('CalendarPanel paging', () => {
    // Seeded on the 31st: a month later has no 31st (30 days, 28 in February). The panel must
    // show the month the user asked for, and stepping is not a pick.
    it('steps from the 31st to the month asked for and emits no value', async () => {
        const wrapper = mountPanel({ selected: '2026-10-31' });
        expect(select('date-picker-month').value).toBe('10');

        await wrapper.get('[aria-label="Next month"]').trigger('click');
        expect(select('date-picker-month').value).toBe('11');
        expect(select('date-picker-year').value).toBe('2026');

        await wrapper.get('[aria-label="Next month"]').trigger('click');
        expect(select('date-picker-month').value).toBe('12');

        await wrapper.get('[aria-label="Previous month"]').trigger('click');
        await wrapper.get('[aria-label="Previous month"]').trigger('click');
        expect(select('date-picker-month').value).toBe('10');
        expect(wrapper.emitted('pick')).toBeUndefined();
    });

    it('steps from 31 January into February, not March', async () => {
        const wrapper = mountPanel({ selected: '2027-01-31' });

        await wrapper.get('[aria-label="Next month"]').trigger('click');

        expect(select('date-picker-month').value).toBe('2');
        expect(day('2027-02-15').hasAttribute('data-outside-view')).toBe(false);
        expect(wrapper.emitted('pick')).toBeUndefined();
    });
});

describe('CalendarPanel range', () => {
    it('marks both range ends, and only them, as selected, also after a click', async () => {
        const wrapper = mountPanel({ range: { from: '2026-11-10', to: '2026-11-13' } });
        const selected = () => ({
            cells: wrapper
                .findAll('[aria-selected="true"]')
                .map((cell) => cell.get('[data-date]').attributes('data-date')),
            days: wrapper.findAll('[data-selected]').map((cell) => cell.attributes('data-date')),
        });
        const ends = { cells: ['2026-11-10', '2026-11-13'], days: ['2026-11-10', '2026-11-13'] };

        expect(selected()).toEqual(ends);

        // The field owns the range: a click reports the day and leaves the marks to the range.
        await wrapper.get('[data-date="2026-11-20"]').trigger('click');
        expect(wrapper.emitted('pick')).toEqual([['2026-11-20']]);
        expect(selected()).toEqual(ends);
    });

    it('shows a given range: both ends selected, the days between marked', () => {
        const wrapper = mountPanel({ range: { from: '2026-11-10', to: '2026-11-13' } });

        expect(wrapper.get('[data-date="2026-11-10"]').attributes('data-range-start')).toBe('');
        expect(wrapper.get('[data-date="2026-11-13"]').attributes('data-range-end')).toBe('');
        expect(wrapper.get('[data-date="2026-11-11"]').attributes('data-in-range')).toBe('');
        expect(wrapper.get('[data-date="2026-11-14"]').attributes('data-in-range')).toBeUndefined();
    });

    // Stage 3d fix: the muted ink read 4.00 on the 10% primary hover in kingfisher light.
    it("darkens Clear's ink on hover, and leaves Today as it was", () => {
        const wrapper = mountPanel();
        const reset = wrapper.get('[data-testid="date-picker-reset"]').element;
        expect(reset.className).toContain('text-muted-foreground');
        expect(reset.className).toContain('hover:text-foreground');
        const today = wrapper.get('[data-testid="date-picker-today"]').element;
        expect(today.className).not.toContain('hover:text-foreground');
        expect(today.className).toContain('text-primary');
    });
});
