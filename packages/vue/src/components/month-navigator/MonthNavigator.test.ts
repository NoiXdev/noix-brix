import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref, type Ref } from 'vue';
import { createUiLabels } from '../../labels';
import MonthNavigator from './MonthNavigator.vue';

const NOW = '2026-12-09T10:40:00Z';

let mounted: VueWrapper[] = [];
afterEach(() => {
    for (const w of mounted) w.unmount();
    mounted = [];
    document.documentElement.removeAttribute('dir');
});

function draw(props: Record<string, unknown> = {}, labels?: Record<string, string>): VueWrapper {
    const w = mount(MonthNavigator, {
        props: { now: NOW, timeZone: 'UTC', locale: 'en-GB', ...props },
        attachTo: document.body,
        global: labels ? { plugins: [createUiLabels(labels)] } : {},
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
    // A key comes from the focused element, and a keyboard move takes the focus only from there.
    (target.element as HTMLElement).focus();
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

    it('draws a selected today ring in the fill ink', () => {
        const today = day(draw({ date: '2026-12-09' }), '2026-12-09');
        expect(today.classes()).toEqual(
            expect.arrayContaining([
                'bg-primary',
                'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]',
            ]),
        );
        expect(today.classes().join(' ')).not.toContain('var(--brand-alt');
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

describe('MonthNavigator, the fill and the week numbers', () => {
    const filled = (w: VueWrapper) =>
        w.findAll('[aria-selected="true"]').map((c) => c.get('button').attributes('data-day'));

    it('asks for a pressed day without a date, and fills nothing', async () => {
        const w = draw();
        await day(w, '2026-12-12').trigger('click');
        expect(w.emitted('update:date')).toEqual([['2026-12-12']]);
        expect(filled(w)).toEqual([]);
        expect(day(w, '2026-12-12').classes()).not.toContain('bg-primary');
    });

    it('clears the fill when the parent clears a given date', async () => {
        const w = draw({ date: '2026-12-09' });
        expect(filled(w)).toEqual(['2026-12-09']);
        await day(w, '2026-12-12').trigger('click');
        // The parent has not answered: the given date is still the fill.
        expect(filled(w)).toEqual(['2026-12-09']);
        await w.setProps({ date: undefined });
        expect(filled(w)).toEqual([]);
    });

    it('stops a week number at the first and the last drawn week', async () => {
        const w = draw({ weekNumbers: true, onWeekSelect: () => {} });
        await key(w, '2026-11-30', 'ArrowLeft');
        expect(stop(w)).toEqual(['week 2026-11-30']);
        await key(w, 'week 2026-11-30', 'ArrowUp');
        expect(stop(w)).toEqual(['week 2026-11-30']);
        expect(document.activeElement?.getAttribute('data-week')).toBe('2026-11-30');
        for (let n = 0; n < 6; n++) {
            const at = stop(w)[0]!;
            await key(w, at, 'ArrowDown');
        }
        expect(stop(w)).toEqual(['week 2027-01-04']);
        expect(document.activeElement?.getAttribute('data-week')).toBe('2027-01-04');
    });

    it('takes Enter and Space on a week number whole, and asks once while they are held', async () => {
        const picked: string[] = [];
        const w = draw({ weekNumbers: true, onWeekSelect: (s: string) => picked.push(s) });
        const week = w.get('[data-slot="month-navigator-week"][data-week="2026-12-07"]');
        for (const k of ['Enter', ' ']) {
            const first = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
            week.element.dispatchEvent(first);
            const held = new KeyboardEvent('keydown', {
                key: k,
                repeat: true,
                bubbles: true,
                cancelable: true,
            });
            week.element.dispatchEvent(held);
            expect(first.defaultPrevented).toBe(true);
            expect(held.defaultPrevented).toBe(true);
        }
        expect(picked).toEqual(['2026-12-07', '2026-12-07']);
    });

    it('disables the number of a week wholly past min or max, and reaches a cut week', async () => {
        const picked: string[] = [];
        const w = draw({
            weekNumbers: true,
            onWeekSelect: (s: string) => picked.push(s),
            min: '2026-12-03',
            max: '2026-12-27',
        });
        const number = (start: string) =>
            w.get(`[data-slot="month-navigator-week"][data-week="${start}"]`);
        expect(number('2026-11-30').attributes('disabled')).toBeUndefined();
        expect(number('2026-12-28').attributes('disabled')).toBeDefined();
        expect(number('2026-12-28').classes()).toContain('disabled:opacity-50');
        await number('2026-12-28').trigger('click');
        expect(picked).toEqual([]);
        // Back from the first available day of a week that starts before `min` reaches its number.
        await key(w, '2026-12-03', 'ArrowLeft');
        expect(stop(w)).toEqual(['week 2026-11-30']);
        // A wholly unavailable week is not reached from the one above it.
        await key(w, 'week 2026-11-30', 'ArrowDown');
        await key(w, 'week 2026-12-07', 'ArrowDown');
        await key(w, 'week 2026-12-14', 'ArrowDown');
        await key(w, 'week 2026-12-21', 'ArrowDown');
        expect(stop(w)).toEqual(['week 2026-12-21']);
    });

    it('mirrors the chevrons in a right-to-left reading direction', () => {
        const w = draw();
        for (const nav of w.findAll('[data-slot="month-navigator-nav"]')) {
            expect(nav.get('svg').classes()).toContain('rtl:-scale-x-100');
        }
    });
});

describe('MonthNavigator, languages, bounds and edges', () => {
    const marks = [
        { day: '2026-12-09', count: 1 },
        { day: '2026-12-10', count: 22 },
    ];

    it('says a count of 1 and 22 in German, Polish, French, Dutch and Romanian', () => {
        const german = draw({ marks, locale: 'de-DE' }, de);
        expect(day(german, '2026-12-09').attributes('aria-label')).toBe(
            'Mittwoch, 9. Dezember 2026, heute, 1 Termin',
        );
        expect(day(german, '2026-12-10').attributes('aria-label')).toContain('Termine: 22');
        const polish = draw({ marks, locale: 'pl-PL' }, pl);
        expect(day(polish, '2026-12-09').attributes('aria-label')).toContain('1 wydarzenie');
        expect(day(polish, '2026-12-10').attributes('aria-label')).toContain('wydarzenia: 22');
        const french = draw({ marks, locale: 'fr-FR' }, fr);
        expect(day(french, '2026-12-09').attributes('aria-label')).toContain('1 événement');
        expect(day(french, '2026-12-10').attributes('aria-label')).toContain(
            'événements\u202f: 22',
        );
        const dutch = draw({ marks, locale: 'nl-NL' }, nl);
        expect(day(dutch, '2026-12-09').attributes('aria-label')).toContain('1 afspraak');
        expect(day(dutch, '2026-12-10').attributes('aria-label')).toContain('afspraken: 22');
        const romanian = draw({ marks, locale: 'ro-RO' }, ro);
        expect(day(romanian, '2026-12-09').attributes('aria-label')).toContain('1 eveniment');
        expect(day(romanian, '2026-12-10').attributes('aria-label')).toContain('evenimente: 22');
    });

    it("starts the week where the language does with weekStart 'locale'", () => {
        const american = draw({ weekStart: 'locale', locale: 'en-US' });
        expect(days(american)[0]!.attributes('data-day')).toBe('2026-11-29');
        const british = draw({ weekStart: 'locale', locale: 'en-GB' });
        expect(days(british)[0]!.attributes('data-day')).toBe('2026-11-30');
    });

    it('fills a given date past min, and rests the tab stop on the first available day', () => {
        const w = draw({ date: '2026-12-01', min: '2026-12-10' });
        const chosen = day(w, '2026-12-01');
        expect(chosen.attributes('disabled')).toBeDefined();
        expect(chosen.element.parentElement!.getAttribute('aria-selected')).toBe('true');
        expect(stop(w)).toEqual(['2026-12-10']);
    });

    it('draws the day the clocks change on once, and today in the zone', () => {
        const w = draw({
            month: '2026-03',
            now: '2026-03-29T00:30:00Z',
            timeZone: 'Europe/Berlin',
        });
        const drawn = days(w).map((d) => d.attributes('data-day'));
        expect(new Set(drawn).size).toBe(42);
        expect(drawn.filter((d) => d === '2026-03-29')).toHaveLength(1);
        expect(day(w, '2026-03-29').attributes('aria-current')).toBe('date');
        expect(day(w, '2026-03-30').attributes('aria-label')).toBe('Monday, 30 March 2026');
    });

    it('marks a day of the next month the grid draws', () => {
        const w = draw({ marks: [{ day: '2027-01-02', tone: 'warning' }] });
        const outside = day(w, '2027-01-02');
        expect(outside.attributes('data-outside')).toBe('');
        expect(outside.get('[data-slot="month-navigator-mark"]').classes()).toContain('bg-warning');
        expect(outside.attributes('aria-label')).toBe('Saturday, 2 January 2027, has events');
    });

    it('leaves the focus on a chevron after a turn, with one tab stop in the new month', async () => {
        const w = draw({ date: '2026-12-09' });
        const next = w.findAll('[data-slot="month-navigator-nav"]')[1]!;
        (next.element as HTMLElement).focus();
        await next.trigger('click');
        expect(document.activeElement).toBe(next.element);
        expect(stop(w)).toEqual(['2027-01-01']);
        // Tab lands on that stop; the keys then move from it.
        (day(w, '2027-01-01').element as HTMLElement).focus();
        await key(w, '2027-01-01', 'ArrowRight');
        expect(document.activeElement).toBe(day(w, '2027-01-02').element);
    });

    it('keeps a day asked for in another month until a parent draws that month a tick later', async () => {
        const month = ref('2026-12');
        const Host = defineComponent(
            () => () =>
                h(MonthNavigator, {
                    date: '2026-12-20',
                    month: month.value,
                    now: NOW,
                    timeZone: 'UTC',
                    locale: 'en-GB',
                    'onUpdate:month': (m: string) => setTimeout(() => (month.value = m), 20),
                }),
        );
        const w = mount(Host, { attachTo: document.body });
        mounted.push(w);
        (day(w, '2026-12-20').element as HTMLElement).focus();
        await key(w, '2026-12-20', 'PageDown');
        // The month is not drawn yet: the focus stays where it was.
        expect(document.activeElement).toBe(day(w, '2026-12-20').element);
        await new Promise((r) => setTimeout(r, 40));
        await w.vm.$nextTick();
        expect(title(w)).toBe('January 2027');
        expect(document.activeElement).toBe(day(w, '2027-01-20').element);
    });

    it('drops a waiting day once a parent draws another month instead', async () => {
        const month = ref('2026-12');
        const Host = defineComponent(
            () => () =>
                h(MonthNavigator, {
                    date: '2026-12-20',
                    month: month.value,
                    now: NOW,
                    timeZone: 'UTC',
                    locale: 'en-GB',
                }),
        );
        const w = mount(Host, { attachTo: document.body });
        mounted.push(w);
        (day(w, '2026-12-20').element as HTMLElement).focus();
        await key(w, '2026-12-20', 'PageDown');
        month.value = '2026-06';
        await w.vm.$nextTick();
        expect(document.activeElement).toBe(document.body);
        month.value = '2027-01';
        await w.vm.$nextTick();
        expect(document.activeElement).toBe(document.body);
    });

    function ignoringHost(month: Ref<string>) {
        return defineComponent(
            () => () =>
                h(MonthNavigator, {
                    date: '2026-12-20',
                    month: month.value,
                    now: NOW,
                    timeZone: 'UTC',
                    locale: 'en-GB',
                }),
        );
    }

    it('takes no focus when a parent never applies the month and a month showing that day arrives later', async () => {
        const month = ref('2026-12');
        const w = mount(ignoringHost(month), { attachTo: document.body });
        mounted.push(w);
        (day(w, '2026-12-20').element as HTMLElement).focus();
        await key(w, '2026-12-20', 'PageDown');
        // The parent ignores the request; the user moves on and the focus leaves the grid.
        (day(w, '2026-12-20').element as HTMLElement).blur();
        await Promise.resolve();
        month.value = '2026-12';
        await w.vm.$nextTick();
        month.value = '2027-01';
        await w.vm.$nextTick();
        expect(title(w)).toBe('January 2027');
        expect(document.activeElement).toBe(document.body);
    });

    it('drops a waiting day when the focus moves to a control outside the grid', async () => {
        const month = ref('2026-12');
        const outside = document.createElement('button');
        document.body.append(outside);
        const w = mount(ignoringHost(month), { attachTo: document.body });
        mounted.push(w);
        (day(w, '2026-12-20').element as HTMLElement).focus();
        await key(w, '2026-12-20', 'PageDown');
        outside.focus();
        await Promise.resolve();
        month.value = '2027-01';
        await w.vm.$nextTick();
        expect(document.activeElement).toBe(outside);
        outside.remove();
    });

    it('drops a waiting day on any later key or press', async () => {
        for (const later of ['keydown', 'pointerdown'] as const) {
            const month = ref('2026-12');
            const w = mount(ignoringHost(month), { attachTo: document.body });
            mounted.push(w);
            (day(w, '2026-12-20').element as HTMLElement).focus();
            await key(w, '2026-12-20', 'PageDown');
            document.body.dispatchEvent(
                later === 'keydown'
                    ? new KeyboardEvent('keydown', { key: 'Shift', bubbles: true })
                    : new Event('pointerdown', { bubbles: true }),
            );
            month.value = '2027-01';
            await w.vm.$nextTick();
            expect(document.activeElement).toBe(document.body);
        }
    });

    it('cancels the click a Space keyup makes on a week number, and keeps the pointer click', async () => {
        const picked: string[] = [];
        const w = draw({ weekNumbers: true, onWeekSelect: (s: string) => picked.push(s) });
        const week = w.get('[data-slot="month-navigator-week"][data-week="2026-12-07"]');
        const up = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true });
        week.element.dispatchEvent(up);
        expect(up.defaultPrevented).toBe(true);
        const enterUp = new KeyboardEvent('keyup', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        week.element.dispatchEvent(enterUp);
        expect(enterUp.defaultPrevented).toBe(false);
        const dayUp = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true });
        day(w, '2026-12-09').element.dispatchEvent(dayUp);
        expect(dayUp.defaultPrevented).toBe(false);
        expect(picked).toEqual([]);
        await week.trigger('click');
        expect(picked).toEqual(['2026-12-07']);
    });
});
