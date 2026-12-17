import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import MonthNavigator from './MonthNavigator.vue';

const NOW = '2026-12-09T10:40:00Z';

let mounted: VueWrapper[] = [];
afterEach(() => {
    for (const w of mounted) w.unmount();
    mounted = [];
    document.documentElement.removeAttribute('dir');
});

function draw(props: Record<string, unknown> = {}): VueWrapper {
    const w = mount(MonthNavigator, {
        props: { now: NOW, timeZone: 'UTC', locale: 'en-GB', ...props },
        attachTo: document.body,
    });
    mounted.push(w);
    return w;
}

const day = (w: VueWrapper, d: string) =>
    w.get(`[data-slot="month-navigator-day"][data-day="${d}"]`);
const days = (w: VueWrapper) => w.findAll('[data-slot="month-navigator-day"]');
const stop = (w: VueWrapper) =>
    w
        .findAll('[tabindex="0"]')
        .map((b) => b.attributes('data-day') ?? `week ${b.attributes('data-week')}`);
const title = (w: VueWrapper) => w.get('[data-slot="month-navigator-title"]').text();

async function key(w: VueWrapper, d: string, k: string, extra: Record<string, unknown> = {}) {
    const target = d.startsWith('week ')
        ? w.get(`[data-slot="month-navigator-week"][data-week="${d.slice(5)}"]`)
        : day(w, d);
    await target.trigger('keydown', { key: k, ...extra });
}

describe('MonthNavigator', () => {
    it('draws six weeks of the month from Monday, in a grid named by its title', () => {
        const w = draw({ date: '2026-12-09' });
        expect(title(w)).toBe('December 2026');
        const grid = w.get('table');
        expect(grid.attributes('role')).toBe('grid');
        expect(grid.attributes('aria-label')).toBe('December 2026');
        expect(days(w)).toHaveLength(42);
        expect(days(w)[0]!.attributes('data-day')).toBe('2026-11-30');
        expect(w.findAll('thead th').map((th) => th.text())).toEqual([
            'Mon',
            'Tue',
            'Wed',
            'Thu',
            'Fri',
            'Sat',
            'Sun',
        ]);
        expect(w.attributes('data-slot')).toBe('month-navigator');
    });

    it('draws each day state with the panel strings', () => {
        const w = draw({ date: '2026-12-11', min: '2026-12-03' });
        const outside = day(w, '2026-12-31').classes();
        expect(outside).not.toContain('text-muted-foreground/60');
        expect(day(w, '2027-01-04').classes()).toContain('text-muted-foreground/60');
        expect(day(w, '2027-01-04').attributes('data-outside')).toBe('');
        // Today: the ring, and aria-current.
        const today = day(w, '2026-12-09');
        expect(today.classes()).toContain('shadow-[inset_0_0_0_1.5px_var(--brand-alt)]');
        expect(today.attributes('aria-current')).toBe('date');
        expect(day(w, '2026-12-10').attributes('aria-current')).toBeUndefined();
        // Selected: the fill, and aria-selected on its cell.
        const chosen = day(w, '2026-12-11');
        expect(chosen.classes()).toEqual(expect.arrayContaining(['bg-primary', 'font-bold']));
        expect(chosen.element.parentElement!.getAttribute('aria-selected')).toBe('true');
        expect(today.element.parentElement!.getAttribute('aria-selected')).toBe('false');
        // Unavailable: disabled and struck through.
        const before = day(w, '2026-12-02');
        expect(before.attributes('disabled')).toBeDefined();
        expect(before.classes()).toContain('line-through');
        expect(chosen.classes()).toContain('focus-visible:ring-primary-foreground');
    });

    it('selects nothing without a date, and when the date is not a day', async () => {
        const w = draw();
        expect(w.findAll('[aria-selected="true"]')).toHaveLength(0);
        expect(title(w)).toBe('December 2026');
        await w.setProps({ date: '9 December' });
        expect(w.findAll('[aria-selected="true"]')).toHaveLength(0);
        await w.setProps({ date: '2026-02-30' });
        expect(w.findAll('[aria-selected="true"]')).toHaveLength(0);
    });

    it('names a day with its date, today and its mark', () => {
        const w = draw({
            marks: [
                { day: '2026-12-09', count: 4, tone: 'info' },
                { day: '2026-12-10', count: 1, tone: 'warning' },
                { day: '2026-12-14' },
                { day: '2026-12-15', count: 0 },
                { day: '2026-12-21', count: 22 },
            ],
        });
        expect(day(w, '2026-12-09').attributes('aria-label')).toBe(
            'Wednesday, 9 December 2026, today, events: 4',
        );
        expect(day(w, '2026-12-10').attributes('aria-label')).toBe(
            'Thursday, 10 December 2026, 1 event',
        );
        expect(day(w, '2026-12-14').attributes('aria-label')).toBe(
            'Monday, 14 December 2026, has events',
        );
        expect(day(w, '2026-12-15').attributes('aria-label')).toBe('Tuesday, 15 December 2026');
        expect(day(w, '2026-12-21').attributes('aria-label')).toContain('events: 22');
    });

    it('draws one hidden dot per marked day, in its tone', () => {
        const w = draw({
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
        const mark = (d: string) => day(w, d).find('[data-slot="month-navigator-mark"]');
        expect(mark('2026-12-09').classes()).toContain('bg-destructive');
        expect(mark('2026-12-09').attributes('aria-hidden')).toBe('true');
        expect(mark('2026-12-14').classes()).toContain('bg-muted-foreground');
        // On the selected day every tone is the fill's ink.
        expect(mark('2026-12-10').classes()).toContain('bg-primary-foreground');
        expect(mark('2026-12-10').classes()).not.toContain('bg-success');
        // On an unavailable day the dot fades with it.
        expect(mark('2026-12-01').classes()).toEqual(
            expect.arrayContaining(['bg-warning', 'opacity-50']),
        );
        expect(mark('2026-12-11').exists()).toBe(false);
        expect(w.findAll('[data-slot="month-navigator-mark"]')).toHaveLength(4);
    });

    it('draws the shown range as a band, rounded at its ends and at the rows', () => {
        const w = draw({ visible: { start: '2026-12-09', end: '2026-12-16' } });
        const band = days(w)
            .filter((d) => d.classes().includes('bg-muted'))
            .map((d) => d.attributes('data-day'));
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
        expect(day(w, '2026-12-09').classes()).toContain('rounded-s-lg');
        expect(day(w, '2026-12-13').classes()).toContain('rounded-e-lg');
        expect(day(w, '2026-12-14').classes()).toContain('rounded-s-lg');
        expect(day(w, '2026-12-16').classes()).toContain('rounded-e-lg');
        expect(day(w, '2026-12-11').classes()).toContain('rounded-none');
    });

    it('draws no band for a range that covers the month on show', () => {
        const w = draw({ visible: { start: '2026-11-30', end: '2027-01-03' } });
        expect(days(w).filter((d) => d.classes().includes('bg-muted'))).toHaveLength(0);
    });

    it('draws plain week numbers without a listener, named and out of the tab order', () => {
        const w = draw({ weekNumbers: true });
        expect(w.find('[data-slot="month-navigator-week"]').exists()).toBe(false);
        expect(w.find('[data-slot="month-navigator-week-col"]').exists()).toBe(true);
        const heads = w.findAll('tbody th[scope="row"]');
        expect(heads).toHaveLength(6);
        expect(heads[0]!.text()).toContain('Week 49');
        expect(heads.map((th) => th.find('[aria-hidden="true"]').text())).toEqual([
            '49',
            '50',
            '51',
            '52',
            '53',
            '1',
        ]);
        expect(w.get('thead th').text()).toBe('Week');
    });

    it('makes the week numbers buttons when something listens, and says which week', async () => {
        const picked: string[] = [];
        const w = draw({ weekNumbers: true, onWeekSelect: (s: string) => picked.push(s) });
        const week = w.get('[data-slot="month-navigator-week"][data-week="2026-12-07"]');
        expect(week.attributes('aria-label')).toBe('Week 50');
        expect(week.attributes('tabindex')).toBe('-1');
        await week.trigger('click');
        expect(picked).toEqual(['2026-12-07']);
        // ArrowLeft on a week's first day reaches its number, and Enter selects it.
        await key(w, '2026-12-14', 'ArrowLeft');
        expect(stop(w)).toEqual(['week 2026-12-14']);
        expect(document.activeElement?.getAttribute('data-week')).toBe('2026-12-14');
        await key(w, 'week 2026-12-14', 'ArrowUp');
        expect(stop(w)).toEqual(['week 2026-12-07']);
        await key(w, 'week 2026-12-07', 'Enter');
        expect(picked).toEqual(['2026-12-07', '2026-12-07']);
        await key(w, 'week 2026-12-07', 'ArrowRight');
        expect(stop(w)).toEqual(['2026-12-07']);
    });

    it('asks for a day on a press, and not on an unavailable one', async () => {
        const w = draw({ max: '2026-12-20' });
        await day(w, '2026-12-12').trigger('click');
        expect(w.emitted('update:date')).toEqual([['2026-12-12']]);
        await day(w, '2026-12-24').trigger('click');
        expect(w.emitted('update:date')).toEqual([['2026-12-12']]);
    });

    it('rests its one tab stop on the selected day, else today, else the first available day', async () => {
        const w = draw({ date: '2026-12-11' });
        expect(stop(w)).toEqual(['2026-12-11']);
        expect(stop(draw())).toEqual(['2026-12-09']);
        const later = draw({ month: '2027-02', min: '2027-02-03' });
        expect(stop(later)).toEqual(['2027-02-03']);
    });

    it('moves with the arrows, Home and End, and the page keys', async () => {
        const w = draw({ date: '2026-12-09' });
        await key(w, '2026-12-09', 'ArrowRight');
        expect(stop(w)).toEqual(['2026-12-10']);
        expect(document.activeElement).toBe(day(w, '2026-12-10').element);
        await key(w, '2026-12-10', 'ArrowDown');
        expect(stop(w)).toEqual(['2026-12-17']);
        await key(w, '2026-12-17', 'Home');
        expect(stop(w)).toEqual(['2026-12-14']);
        await key(w, '2026-12-14', 'End');
        expect(stop(w)).toEqual(['2026-12-20']);
        await key(w, '2026-12-20', 'ArrowUp');
        expect(stop(w)).toEqual(['2026-12-13']);
        await key(w, '2026-12-13', 'ArrowLeft');
        expect(stop(w)).toEqual(['2026-12-12']);
        await key(w, '2026-12-12', 'PageDown');
        expect(w.emitted('update:month')).toEqual([['2027-01']]);
        expect(title(w)).toBe('January 2027');
        expect(stop(w)).toEqual(['2027-01-12']);
        await key(w, '2027-01-12', 'PageUp', { shiftKey: true });
        expect(w.emitted('update:month')?.at(-1)).toEqual(['2026-01']);
        expect(stop(w)).toEqual(['2026-01-12']);
        // A modified arrow is the browser's.
        await key(w, '2026-01-12', 'ArrowLeft', { altKey: true });
        expect(stop(w)).toEqual(['2026-01-12']);
    });

    it('turns the month when an arrow crosses its edge', async () => {
        const w = draw({ date: '2026-12-31' });
        await key(w, '2026-12-31', 'ArrowRight');
        expect(w.emitted('update:month')).toEqual([['2027-01']]);
        expect(stop(w)).toEqual(['2027-01-01']);
    });

    it('stops at min and max, and stops the chevrons there', async () => {
        const w = draw({ date: '2026-12-04', min: '2026-12-03', max: '2026-12-28' });
        await key(w, '2026-12-04', 'ArrowLeft');
        await key(w, '2026-12-03', 'ArrowLeft');
        expect(stop(w)).toEqual(['2026-12-03']);
        await key(w, '2026-12-03', 'PageDown');
        expect(stop(w)).toEqual(['2026-12-28']);
        expect(w.emitted('update:month')).toBeUndefined();
        const [prev, next] = w.findAll('[data-slot="month-navigator-nav"]');
        expect(prev!.attributes('disabled')).toBeDefined();
        expect(next!.attributes('disabled')).toBeDefined();
    });

    it('follows a right-to-left reading direction', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        const w = draw({ date: '2026-12-09' });
        await key(w, '2026-12-09', 'ArrowLeft');
        expect(stop(w)).toEqual(['2026-12-10']);
        await key(w, '2026-12-10', 'ArrowRight');
        expect(stop(w)).toEqual(['2026-12-09']);
    });

    it('turns the month with the chevrons, and says the new title', async () => {
        const w = draw({ date: '2026-12-09' });
        const [prev, next] = w.findAll('[data-slot="month-navigator-nav"]');
        expect(prev!.attributes('aria-label')).toBe('Previous month');
        expect(next!.attributes('aria-label')).toBe('Next month');
        expect(w.get('[role="status"]').text()).toBe('');
        await next!.trigger('click');
        expect(w.emitted('update:month')).toEqual([['2027-01']]);
        expect(w.get('[role="status"]').text()).toBe('January 2027');
        await prev!.trigger('click');
        await prev!.trigger('click');
        expect(w.emitted('update:month')?.at(-1)).toEqual(['2026-11']);
    });

    it('keeps a controlled month, and follows a date that moves', async () => {
        const Host = defineComponent(() => {
            const date = ref('2026-12-09');
            const month = ref('2026-12');
            return () =>
                h('div', [
                    h(MonthNavigator, {
                        date: date.value,
                        month: month.value,
                        now: NOW,
                        timeZone: 'UTC',
                        locale: 'en-GB',
                        'onUpdate:month': (m: string) => (month.value = m),
                    }),
                    h('button', { id: 'move', onClick: () => (date.value = '2027-03-02') }),
                ]);
        });
        const w = mount(Host, { attachTo: document.body });
        mounted.push(w);
        expect(title(w)).toBe('December 2026');
        await w.get('#move').trigger('click');
        await w.vm.$nextTick();
        expect(title(w)).toBe('March 2027');
        // A month that the parent does not move stays.
        const fixed = draw({ month: '2026-06' });
        await fixed.findAll('[data-slot="month-navigator-nav"]')[1]!.trigger('click');
        expect(fixed.emitted('update:month')).toEqual([['2026-07']]);
        expect(title(fixed)).toBe('June 2026');
    });

    it('writes the language given and decides today in the zone given', () => {
        const w = draw({ locale: 'de-DE', now: '2026-12-09T23:30:00Z', timeZone: 'Europe/Berlin' });
        expect(title(w)).toBe('Dezember 2026');
        expect(day(w, '2026-12-10').attributes('aria-current')).toBe('date');
        expect(day(w, '2026-12-10').attributes('aria-label')).toBe(
            'Donnerstag, 10. Dezember 2026, today',
        );
        const sunday = draw({ weekStart: 'sun' });
        expect(days(sunday)[0]!.attributes('data-day')).toBe('2026-11-29');
    });

    it('takes the large size and passes attributes to the root', () => {
        const w = draw({ large: true, class: 'mt-4', id: 'mini' });
        expect(w.classes()).toEqual(expect.arrayContaining(['max-w-75', 'mt-4']));
        expect(w.attributes('id')).toBe('mini');
        expect(day(w, '2026-12-09').classes()).toContain('h-10');
    });
});
