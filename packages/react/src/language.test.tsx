import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarView } from './components/calendar-view';
import { CronField } from './components/cron-field';
import { DatePicker } from './components/date-picker';
import { CalendarPanel } from './components/date-picker/CalendarPanel';
import { DateRangePicker } from './components/date-range-picker';
import { DateTimePicker } from './components/date-time-picker';
import { FilterCheckMenu } from './components/filter-check-menu';
import { MoneyField } from './components/money-field';
import { RelativeTime } from './components/relative-time';
import { SegmentedBar } from './components/segmented-bar';
import { Meter, MeterList } from './components/meter';
import { Sparkline } from './components/sparkline';
import { TextLimitCounter } from './components/textarea';
import { TimeZoneSelect } from './components/time-zone-select';
import { Timeline } from './components/timeline';
import { TimerChip } from './components/timer-chip';
import { UiLanguageProvider, useUiLanguage } from './language';

afterEach(() => {
    cleanup();
    document.documentElement.lang = '';
});

describe('the provided language', () => {
    it('is undefined where nothing provides one', () => {
        const { result } = renderHook(() => useUiLanguage());
        expect(result.current).toBeUndefined();
    });

    it('is undefined without a provider even under `<html lang>`', () => {
        document.documentElement.lang = 'fr';
        const { result } = renderHook(() => useUiLanguage());
        expect(result.current).toBeUndefined();
    });

    it('is the provider’s below it', () => {
        const wrapper = ({ children }: { children: ReactNode }) => (
            <UiLanguageProvider language="de-CH">{children}</UiLanguageProvider>
        );
        const { result } = renderHook(() => useUiLanguage(), { wrapper });
        expect(result.current).toBe('de-CH');
    });

    it('a nested provider wins over an outer one', () => {
        function Probe() {
            return <p data-probe="">{useUiLanguage()}</p>;
        }
        const { container } = render(
            <UiLanguageProvider language="de">
                <Probe />
                <UiLanguageProvider language="fr">
                    <Probe />
                </UiLanguageProvider>
            </UiLanguageProvider>,
        );
        const read = [...container.querySelectorAll('[data-probe]')].map((p) => p.textContent);
        expect(read).toEqual(['de', 'fr']);
    });

    it('follows a provider that re-renders with another language', () => {
        function Probe() {
            return <p>{useUiLanguage()}</p>;
        }
        const { container, rerender } = render(
            <UiLanguageProvider language="de">
                <Probe />
            </UiLanguageProvider>,
        );
        expect(container.textContent).toBe('de');
        rerender(
            <UiLanguageProvider language="en-GB">
                <Probe />
            </UiLanguageProvider>,
        );
        expect(container.textContent).toBe('en-GB');
    });

    it('keeps one context on globalThis under a registry symbol', async () => {
        const key = Symbol.for('noix.brix.ui-language.react');
        expect((globalThis as Record<symbol, unknown>)[key]).toBeDefined();

        // A second copy of the module, as a duplicated install would load it.
        vi.resetModules();
        const second = await import('./language');
        expect(second.useUiLanguage).not.toBe(useUiLanguage);

        function Reader() {
            return <p>{second.useUiLanguage()}</p>;
        }
        const { container } = render(
            <UiLanguageProvider language="de-CH">
                <Reader />
            </UiLanguageProvider>,
        );

        expect(container.textContent).toBe('de-CH');
    });
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** The English tag every case uses: it parts from German and French in every family. */
const EN = 'en-US';

interface Family {
    name: string;
    /** The family drawn, with `locale` when the case gives one. */
    draw: (locale?: string) => ReactElement;
    /** Whether the family takes a `locale` prop of its own (the sparkline and the timer chip do not). */
    ownLocale: boolean;
    read: (container: HTMLElement) => string;
    /** Where the family writes nothing in a language while it is shut, the step that opens it. */
    open?: () => Promise<void>;
    /** What the family writes in German, French and English. */
    de: RegExp;
    fr: RegExp;
    en: RegExp;
    /**
     * What it writes with no provider under `<html lang="fr">`: French where the family reads the
     * document, the runtime's own grouping where it never does.
     */
    before: RegExp;
}

/** 12345 grouped in `locale`, the runtime's own when it is `undefined`. */
const grouped = (n: number, locale?: string) => new Intl.NumberFormat(locale).format(n);
/** A value of 12345 and its share of 20000 (61.7%), as a meter's readout writes them, side by side. */
const meterRead = (locale?: string) =>
    literal(
        `${grouped(12345, locale)}${new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(0.617)}`,
    );
const literal = (text: string) => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const inputValue = (container: HTMLElement) => container.querySelector('input')?.value ?? '';

const FAMILIES: Family[] = [
    {
        name: 'CalendarPanel',
        draw: (locale) => <CalendarPanel selected="2026-03-10" locale={locale} />,
        ownLocale: true,
        // The month list names every month; March is the one the three languages part on.
        read: (container) => container.textContent ?? '',
        de: /März/,
        fr: /mars/,
        en: /March/,
        before: /mars/,
    },
    {
        name: 'DatePicker',
        draw: (locale) => <DatePicker defaultValue="2026-03-05" format="locale" locale={locale} />,
        ownLocale: true,
        read: inputValue,
        de: /^05\.03\.2026$/,
        fr: /^05\/03\/2026$/,
        en: /^03\/05\/2026$/,
        before: /^05\/03\/2026$/,
    },
    {
        name: 'DateRangePicker',
        draw: (locale) => (
            <DateRangePicker
                defaultFrom="2026-03-05"
                defaultTo="2026-03-09"
                format="locale"
                locale={locale}
            />
        ),
        ownLocale: true,
        read: inputValue,
        de: /05\.03\.2026/,
        fr: /05\/03\/2026/,
        en: /03\/05\/2026/,
        before: /05\/03\/2026/,
    },
    {
        name: 'DateTimePicker',
        draw: (locale) => (
            <DateTimePicker
                defaultValue="2026-03-05T12:00:00.000Z"
                timeZone="UTC"
                format="locale"
                locale={locale}
            />
        ),
        ownLocale: true,
        read: inputValue,
        de: /05\.03\.2026/,
        fr: /05\/03\/2026/,
        en: /03\/05\/2026/,
        before: /05\/03\/2026/,
    },
    {
        name: 'CalendarView',
        draw: (locale) => <CalendarView date="2026-12-09" events={[]} locale={locale} />,
        ownLocale: true,
        read: (container) =>
            container.querySelector('[data-slot="calendar-view-title"]')?.textContent ?? '',
        de: /Dezember 2026/,
        fr: /décembre 2026/,
        en: /December 2026/,
        before: /décembre 2026/,
    },
    {
        name: 'MoneyField',
        draw: (locale) => (
            <MoneyField value={123450} currency="EUR" locale={locale} aria-label="Brake pads" />
        ),
        ownLocale: true,
        read: inputValue,
        de: /^1\.234,50$/,
        fr: /^1\s234,50$/u,
        en: /^1,234\.50$/,
        before: /^1\s234,50$/u,
    },
    {
        name: 'TimeZoneSelect',
        draw: (locale) => (
            <TimeZoneSelect
                value="Europe/Berlin"
                zones={['Europe/Berlin', 'America/New_York']}
                now={new Date('2026-01-15T12:00:00Z')}
                locale={locale}
                aria-label="Workshop time zone"
            />
        ),
        ownLocale: true,
        // The list is portalled to the body.
        read: () => document.body.textContent ?? '',
        open: async () => {
            fireEvent.click(document.querySelector('[data-testid="search-select-trigger"]')!);
            await settle();
        },
        de: /Mitteleuropäische/,
        fr: /Europe centrale/,
        en: /Central European/,
        before: /Europe centrale/,
    },
    {
        name: 'Sparkline',
        draw: () => <Sparkline label="Bench hours" values={[1.5, 2.25]} />,
        ownLocale: false,
        read: (container) => container.querySelector('svg')?.getAttribute('aria-label') ?? '',
        de: /1,5 to 2,25/,
        fr: /1,5 to 2,25/,
        en: /1\.5 to 2\.25/,
        before: /1,5 to 2,25/,
    },
    {
        name: 'TimerChip',
        draw: () => (
            <TimerChip
                state="running"
                startedAt={Date.parse('2026-12-09T09:00:00Z')}
                label="Job #1042"
            />
        ),
        ownLocale: false,
        read: (container) =>
            container.querySelector('[role="timer"]')?.getAttribute('aria-label') ?? '',
        de: /since \d\d:\d\d$/,
        fr: /since \d\d:\d\d$/,
        en: /since \d\d:\d\d\s[AP]M$/u,
        before: /since \d\d:\d\d$/,
    },
    {
        name: 'RelativeTime',
        draw: (locale) => (
            <RelativeTime
                datetime="2026-12-11T09:00:00Z"
                now="2026-12-11T12:00:00Z"
                locale={locale}
            />
        ),
        ownLocale: true,
        read: (container) => container.textContent ?? '',
        de: /vor 3 Std/,
        fr: /il y a 3/,
        en: /3 hr/,
        before: /il y a 3/,
    },
    {
        name: 'CronField',
        draw: (locale) => (
            <CronField
                value="30 7 * * 1"
                describe
                timeZone="UTC"
                locale={locale}
                aria-label="Reminders"
            />
        ),
        ownLocale: true,
        read: (container) => container.innerHTML,
        de: /Montag/,
        // The description starts with the weekday, so it is capitalised.
        fr: /Lundi/,
        en: /Monday/,
        before: /Lundi/,
    },
    {
        name: 'Timeline',
        draw: (locale) => (
            <Timeline
                items={[{ id: 1, at: '2026-12-05T10:00:00Z', text: 'received a hub' }]}
                now="2026-12-11T12:00:00Z"
                timeZone="UTC"
                locale={locale}
            />
        ),
        ownLocale: true,
        read: (container) =>
            container.querySelector('[data-slot="timeline-day"]')?.textContent ?? '',
        de: /Samstag/,
        fr: /samedi/,
        en: /Saturday/,
        before: /samedi/,
    },
    {
        name: 'TextLimitCounter',
        draw: (locale) => <TextLimitCounter count={12345} limit={10000} locale={locale} />,
        ownLocale: true,
        read: (container) => container.textContent ?? '',
        de: literal(`${grouped(12345, 'de')} / ${grouped(10000, 'de')}`),
        fr: literal(`${grouped(12345, 'fr')} / ${grouped(10000, 'fr')}`),
        en: literal(`${grouped(12345, EN)} / ${grouped(10000, EN)}`),
        // The runtime's own, never the document's.
        before: literal(`${grouped(12345)} / ${grouped(10000)}`),
    },
    {
        name: 'SegmentedBar',
        draw: (locale) => (
            <SegmentedBar
                segments={[
                    { id: 'brakes', label: 'Brakes', value: 12345 },
                    { id: 'tyres', label: 'Tyres', value: 7655 },
                ]}
                locale={locale}
            />
        ),
        ownLocale: true,
        // The legend writes each value.
        read: (container) => container.textContent ?? '',
        de: literal(grouped(12345, 'de')),
        fr: literal(grouped(12345, 'fr')),
        en: literal(grouped(12345, EN)),
        before: literal(grouped(12345)),
    },
    {
        name: 'Meter',
        draw: (locale) => <Meter value={12345} max={20000} label="Spokes" locale={locale} />,
        ownLocale: true,
        // The readout writes the value and its share.
        read: (container) => container.textContent ?? '',
        de: meterRead('de'),
        fr: meterRead('fr'),
        en: meterRead(EN),
        before: meterRead(),
    },
    {
        name: 'MeterList',
        draw: (locale) => (
            <MeterList
                items={[
                    { id: 'service', label: 'Service', value: 12345 },
                    { id: 'tyres', label: 'Tyre change', value: 7655 },
                ]}
                locale={locale}
            />
        ),
        ownLocale: true,
        // Each item's readout writes its count and its share.
        read: (container) => container.textContent ?? '',
        de: meterRead('de'),
        fr: meterRead('fr'),
        en: meterRead(EN),
        before: meterRead(),
    },
    {
        name: 'FilterCheckMenu',
        draw: (locale) => (
            <FilterCheckMenu
                label="Stage"
                value={[]}
                options={[{ key: 'intake', label: 'Taken in', values: ['intake'], count: 12345 }]}
                locale={locale}
            />
        ),
        ownLocale: true,
        // The counts are in the panel, which is portalled to the body once it opens.
        read: () => document.body.textContent ?? '',
        open: async () => {
            fireEvent.click(document.querySelector('[data-testid="filter-check-trigger"]')!);
            await settle();
        },
        de: literal(grouped(12345, 'de')),
        fr: literal(grouped(12345, 'fr')),
        en: literal(grouped(12345, EN)),
        before: literal(grouped(12345)),
    },
];

describe.each(FAMILIES)('$name and the language', (family) => {
    const { draw, ownLocale, read, open, de, en, before } = family;

    async function shown(element: ReactElement): Promise<string> {
        const { container } = render(element);
        await open?.();
        return read(container);
    }

    // German, not English: a runtime-locale family under an English runtime writes English with
    // no provider at all, so an English expectation here could not fail.
    it('formats in the provided language', async () => {
        expect(
            await shown(<UiLanguageProvider language="de">{draw()}</UiLanguageProvider>),
        ).toMatch(de);
    });

    // The sparkline and the timer chip take no `locale`: the provider is their only setting.
    if (ownLocale) {
        it('a locale prop wins over the provider', async () => {
            expect(
                await shown(<UiLanguageProvider language="de">{draw(EN)}</UiLanguageProvider>),
            ).toMatch(en);
        });
    }

    it('the provider wins over `<html lang>`', async () => {
        document.documentElement.lang = 'fr';
        expect(
            await shown(<UiLanguageProvider language="de">{draw()}</UiLanguageProvider>),
        ).toMatch(de);
    });

    it('a nested provider wins', async () => {
        expect(
            await shown(
                <UiLanguageProvider language="fr">
                    <UiLanguageProvider language="de">{draw()}</UiLanguageProvider>
                </UiLanguageProvider>,
            ),
        ).toMatch(de);
    });

    it('without a provider renders what it rendered before', async () => {
        document.documentElement.lang = 'fr';
        expect(await shown(draw())).toMatch(before);
    });
});

describe('the families that format', () => {
    it('are seventeen, the Vue package’s list', () => {
        expect(FAMILIES.map((family) => family.name)).toHaveLength(17);
    });
});
