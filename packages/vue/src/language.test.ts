import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    createApp,
    createSSRApp,
    defineComponent,
    h,
    inject,
    nextTick,
    ref,
    type Component,
    type Plugin,
} from 'vue';
import { renderToString } from 'vue/server-renderer';
import CalendarView from './components/calendar-view/CalendarView.vue';
import { CronField } from './components/cron-field';
import { FilterCheckMenu } from './components/filter-check-menu';
import CalendarPanel from './components/date-picker/CalendarPanel.vue';
import { MessageList } from './components/message-list';
import { ConversationList } from './components/chat';
import { MessageHeader } from './components/message-reader';
import { MoneyField } from './components/money-field';
import { RelativeTime } from './components/relative-time';
import { SegmentedBar } from './components/segmented-bar';
import { Meter, MeterList } from './components/meter';
import { Sparkline } from './components/sparkline';
import { TextLimitCounter } from './components/textarea';
import { TimeZoneSelect } from './components/time-zone-select';
import { Timeline } from './components/timeline';
import { createUiLanguage, provideUiLanguage, useUiLanguage } from './language';

const text = (args: unknown[]): string =>
    args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(' ');

afterEach(() => {
    document.documentElement.lang = '';
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('the provided language', () => {
    it('is undefined where nothing provides one', () => {
        let read: string | undefined = 'unset';
        mount(defineComponent(() => () => h('p', (read = useUiLanguage().value) ?? 'none')));
        expect(read).toBeUndefined();
    });

    it('is the plugin’s for the whole application, under the registry key', () => {
        const seen: unknown[] = [];
        const Probe = defineComponent(() => {
            seen.push(useUiLanguage().value);
            seen.push(
                inject<{ value: string } | null>(Symbol.for('noix.brix.ui-language'), null)?.value,
            );
            return () => h('p');
        });
        mount(Probe, { global: { plugins: [createUiLanguage('de-CH')] } });
        expect(seen).toEqual(['de-CH', 'de-CH']);
    });

    it('is a subtree’s own below `provideUiLanguage`, and follows its source', async () => {
        const language = ref('fr');
        const Probe = defineComponent(() => {
            const provided = useUiLanguage();
            return () => h('p', { 'data-probe': '' }, provided.value);
        });
        const Subtree = defineComponent(() => {
            provideUiLanguage(language);
            return () => h(Probe);
        });
        const wrapper = mount(() => h('div', [h(Probe), h(Subtree)]), {
            global: { plugins: [createUiLanguage('de')] },
        });
        const read = () => wrapper.findAll('[data-probe]').map((p) => p.text());
        expect(read()).toEqual(['de', 'fr']);
        language.value = 'en-GB';
        await nextTick();
        expect(read()).toEqual(['de', 'en-GB']);
    });
});

/** The markup a server writes, with the DOM's globals hidden for the render. */
async function serverRender(root: Component, plugins: Plugin[]): Promise<string> {
    vi.stubGlobal('document', undefined);
    vi.stubGlobal('window', undefined);
    try {
        const app = createSSRApp(root);
        for (const plugin of plugins) app.use(plugin);
        return await renderToString(app);
    } finally {
        vi.unstubAllGlobals();
    }
}

interface Hydrated {
    /** What the server's markup shows, read before hydration. */
    server: string;
    /** What the page shows once hydration is done, before the update after mount. */
    first: string;
    /** What it shows after that update. */
    after: string;
    messages: string[];
}

/**
 * Renders on the server, then hydrates that markup under `<html lang="fr">`, collecting every
 * warning and error. `read` takes what the case compares out of the hydrated container.
 */
async function hydrate(
    root: Component,
    plugins: Plugin[],
    read: (container: HTMLElement) => string,
    afterMount?: () => Promise<void>,
): Promise<Hydrated> {
    const messages: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((...args) => void messages.push(text(args)));
    vi.spyOn(console, 'warn').mockImplementation((...args) => void messages.push(text(args)));
    const html = await serverRender(root, plugins);
    document.documentElement.lang = 'fr';
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    const server = read(container);
    const app = createSSRApp(root);
    for (const plugin of plugins) app.use(plugin);
    app.mount(container);
    const first = read(container);
    await nextTick();
    await flushPromises();
    await afterMount?.();
    const after = read(container);
    app.unmount();
    return { server, first, after, messages };
}

interface Family {
    name: string;
    /** The family drawn, with `locale` when the case gives one. */
    draw: (locale?: string) => Component;
    read: (container: HTMLElement) => string;
    /**
     * Where the family writes nothing in a language while it is shut (the time zone select's
     * trigger shows the city alone), the step that opens it after hydration, and the server's
     * markup and the first render are compared for being clean only.
     */
    open?: () => Promise<void>;
    /** What the family writes in German (its default and the provided `de`), French and English. */
    de: RegExp;
    fr: RegExp;
    en: RegExp;
}

const FAMILIES: Family[] = [
    {
        name: 'CalendarPanel',
        draw: (locale) =>
            defineComponent(() => () => h(CalendarPanel, { selected: '2026-03-10', locale })),
        // The month list names every month; March is the one the three languages part on.
        read: (container) => container.textContent ?? '',
        de: /März/,
        fr: /mars/,
        en: /March/,
    },
    {
        name: 'MoneyField',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(MoneyField, {
                        modelValue: 123450,
                        currency: 'EUR',
                        locale,
                        'aria-label': 'Brake pads',
                    }),
            ),
        read: (container) => container.querySelector('input')?.value ?? '',
        de: /^1\.234,50$/,
        fr: /^1\s234,50$/u,
        en: /^1,234\.50$/,
    },
    {
        name: 'TimeZoneSelect',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(TimeZoneSelect, {
                        modelValue: 'Europe/Berlin',
                        zones: ['Europe/Berlin', 'America/New_York'],
                        locale,
                        now: new Date('2026-01-15T12:00:00Z'),
                        'aria-label': 'Workshop time zone',
                    }),
            ),
        // The list is portalled to the body.
        read: () => document.body.textContent ?? '',
        open: async () => {
            document.querySelector<HTMLElement>('[data-testid="search-select-trigger"]')!.click();
            await flushPromises();
        },
        de: /Mitteleuropäische/,
        fr: /Europe centrale/,
        en: /Central European/,
    },
];

describe.each(FAMILIES)('$name and the language', ({ draw, read, open, de, fr, en }) => {
    /** The server's markup and the first render, where the family shows its language shut. */
    const shut = (result: Hydrated, expected: RegExp) => {
        if (open !== undefined) return;
        expect(result.server).toMatch(expected);
        expect(result.first).toMatch(expected);
    };

    it('writes the provided language on the server and hydrates without a warning', async () => {
        const result = await hydrate(draw(), [createUiLanguage('en-GB')], read, open);
        expect(result.messages[0]).toBeUndefined();
        shut(result, en);
        // The provided language wins over the document's after mount too.
        expect(result.after).toMatch(en);
    });

    it('writes `de` when that is provided, over the document’s `fr`', async () => {
        const result = await hydrate(draw(), [createUiLanguage('de')], read, open);
        expect(result.messages[0]).toBeUndefined();
        shut(result, de);
        expect(result.after).toMatch(de);
    });

    it('without one, writes the default first and the document’s after mount', async () => {
        const result = await hydrate(draw(), [], read, open);
        expect(result.messages[0]).toBeUndefined();
        shut(result, de);
        expect(result.after).toMatch(fr);
    });

    it('takes its own `locale` over the provided and the document’s', async () => {
        const result = await hydrate(draw('en-GB'), [createUiLanguage('de')], read, open);
        expect(result.messages[0]).toBeUndefined();
        shut(result, en);
        expect(result.after).toMatch(en);
    });
});

/**
 * The families whose default is the runtime's own language (`useLanguageOrRuntime`), and the
 * sparkline, whose default is German: each takes the provided language on the server, and the
 * document's only after mount. `fallback` is what each writes with neither.
 */
const MORE: (Omit<Family, 'open' | 'de'> & { de: RegExp; fallback: RegExp })[] = [
    {
        name: 'RelativeTime',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(RelativeTime, {
                        datetime: '2026-12-11T09:00:00Z',
                        now: '2026-12-11T12:00:00Z',
                        locale,
                    }),
            ),
        read: (container) => container.textContent ?? '',
        de: /vor 3 Std/,
        fr: /il y a 3/,
        en: /3 hr/,
        fallback: /3 hr/,
    },
    {
        name: 'MessageList',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(MessageList, {
                        label: 'Workshop',
                        messages: [
                            {
                                key: 'm1',
                                sender: 'Mara Linden',
                                subject: 'Chain still skipping',
                                date: '2026-12-05T10:00:00Z',
                            },
                        ],
                        now: '2026-12-11T12:00:00Z',
                        timeZone: 'UTC',
                        locale,
                    }),
            ),
        read: (container) =>
            container.querySelector('[data-slot="message-list-date"]')?.textContent ?? '',
        de: /Dez/,
        fr: /déc/,
        en: /Dec/,
        fallback: /Dec/,
    },
    {
        name: 'ConversationList',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(ConversationList, {
                        label: 'Chats',
                        conversations: [
                            {
                                key: 'c1',
                                name: 'Workshop team',
                                kind: 'room',
                                last: { text: 'Chain ordered', date: '2026-11-05T10:00:00Z' },
                            },
                        ],
                        now: '2026-12-11T12:00:00Z',
                        timeZone: 'UTC',
                        locale,
                    }),
            ),
        read: (container) =>
            container.querySelector('[data-slot="conversation-list-time"]')?.textContent ?? '',
        de: /5\. Nov/,
        fr: /5 nov/,
        en: /Nov/,
        fallback: /Nov/,
    },
    {
        name: 'MessageHeader',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(MessageHeader, {
                        subject: 'Chain still skipping',
                        from: { name: 'Mara Linden', address: 'mara@spokeworks.example' },
                        date: '2026-12-05T10:00:00Z',
                        now: '2026-12-11T12:00:00Z',
                        timeZone: 'UTC',
                        locale,
                    }),
            ),
        read: (container) =>
            container.querySelector('[data-slot="message-header"] time')?.textContent ?? '',
        de: /Dez/,
        fr: /déc/,
        en: /Dec/,
        fallback: /Dec/,
    },
    {
        name: 'Timeline',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(Timeline, {
                        items: [{ id: 1, at: '2026-12-05T10:00:00Z', text: 'received a hub' }],
                        now: '2026-12-11T12:00:00Z',
                        timeZone: 'UTC',
                        locale,
                    }),
            ),
        read: (container) =>
            container.querySelector('[data-slot="timeline-day"]')?.textContent ?? '',
        de: /Samstag/,
        fr: /samedi/,
        en: /Saturday/,
        fallback: /Saturday/,
    },
    {
        name: 'CronField',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(CronField, {
                        modelValue: '30 7 * * 1',
                        describe: true,
                        timeZone: 'UTC',
                        locale,
                        'aria-label': 'Reminders',
                    }),
            ),
        read: (container) => container.innerHTML,
        de: /Montag/,
        // The description starts with the weekday, so it is capitalised.
        fr: /Lundi/,
        en: /Monday/,
        fallback: /Monday/,
    },
    {
        name: 'CalendarView',
        draw: (locale) =>
            defineComponent(
                () => () => h(CalendarView, { date: '2026-12-09', events: [], locale }),
            ),
        read: (container) =>
            container.querySelector('[data-slot="calendar-view-title"]')?.textContent ?? '',
        de: /Dezember 2026/,
        fr: /décembre 2026/,
        en: /December 2026/,
        fallback: /December 2026/,
    },
    {
        name: 'Sparkline',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(Sparkline, { label: 'Bench hours', values: [1.5, 2.25], locale } as never),
            ),
        read: (container) => container.innerHTML,
        de: /1,5/,
        fr: /1,5/,
        en: /1\.5/,
        fallback: /1,5/,
    },
];

describe.each(MORE)('$name and the language', ({ draw, read, de, fr, en, fallback }) => {
    it('writes the provided language on the server and hydrates without a warning', async () => {
        const result = await hydrate(draw(), [createUiLanguage('en-GB')], read);
        expect(result.messages[0]).toBeUndefined();
        expect(result.server).toMatch(en);
        expect(result.first).toMatch(en);
        expect(result.after).toMatch(en);
    });

    it('without one, writes its default first and the document’s after mount', async () => {
        const result = await hydrate(draw(), [], read);
        expect(result.messages[0]).toBeUndefined();
        expect(result.server).toMatch(fallback);
        expect(result.first).toMatch(fallback);
        expect(result.after).toMatch(fr);
    });

    it('writes `de` when that is provided', async () => {
        const result = await hydrate(draw(), [createUiLanguage('de')], read);
        expect(result.messages[0]).toBeUndefined();
        expect(result.after).toMatch(de);
    });
});

/** 12345 grouped in `locale`, the runtime's own when it is `undefined`. */
const grouped = (n: number, locale?: string) => new Intl.NumberFormat(locale).format(n);

/**
 * The families that group numbers with the runtime's own locale as their default: they take the
 * provided language, and without one keep the runtime's, never the document's `lang`, so nothing
 * changes for an application that provides nothing. `written` is every text a family writes in
 * `locale`; `open`, where the numbers are drawn in a panel only after mount.
 */
const GROUPED: {
    name: string;
    draw: (locale?: string) => Component;
    read: (container: HTMLElement) => string;
    open?: () => Promise<void>;
    written: (locale?: string) => string[];
}[] = [
    {
        name: 'SegmentedBar',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(SegmentedBar, {
                        segments: [
                            { id: 'brakes', label: 'Brakes', value: 12345 },
                            { id: 'tyres', label: 'Tyres', value: 7655 },
                        ],
                        locale,
                    }),
            ),
        // The legend writes each value and its share.
        read: (container) => container.textContent ?? '',
        written: (locale) => [
            grouped(12345, locale),
            new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(
                0.617,
            ),
        ],
    },
    {
        name: 'Meter',
        draw: (locale) =>
            defineComponent(
                () => () => h(Meter, { value: 12345, max: 20000, label: 'Spokes', locale }),
            ),
        // The readout writes the value and its share.
        read: (container) => container.textContent ?? '',
        written: (locale) => [
            grouped(12345, locale),
            new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(
                0.617,
            ),
        ],
    },
    {
        name: 'MeterList',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(MeterList, {
                        items: [
                            { id: 'service', label: 'Service', value: 12345 },
                            { id: 'tyres', label: 'Tyre change', value: 7655 },
                        ],
                        locale,
                    }),
            ),
        // Each item's readout writes its count and its share.
        read: (container) => container.textContent ?? '',
        written: (locale) => [
            grouped(12345, locale),
            new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(
                0.617,
            ),
        ],
    },
    {
        name: 'TextLimitCounter',
        draw: (locale) =>
            defineComponent(
                () => () => h(TextLimitCounter, { count: 12345, limit: 10000, locale }),
            ),
        read: (container) => container.textContent ?? '',
        written: (locale) => [
            `${grouped(12345, locale)} / ${grouped(10000, locale)}`,
            grouped(2345, locale),
        ],
    },
    {
        name: 'FilterCheckMenu',
        draw: (locale) =>
            defineComponent(
                () => () =>
                    h(FilterCheckMenu, {
                        label: 'Stage',
                        modelValue: [],
                        options: [
                            { key: 'intake', label: 'Taken in', values: ['intake'], count: 12345 },
                        ],
                        locale,
                    }),
            ),
        // The counts are in the panel, which is portalled to the body once it opens.
        read: () => document.body.textContent ?? '',
        open: async () => {
            document.querySelector<HTMLElement>('[data-testid="filter-check-trigger"]')!.click();
            await flushPromises();
        },
        written: (locale) => [grouped(12345, locale)],
    },
];

describe.each(GROUPED)('$name and the language', ({ draw, read, open, written }) => {
    const expectWritten = (shown: string, locale?: string) => {
        for (const part of written(locale)) expect(shown).toContain(part);
    };

    it('groups in the provided language on the server and hydrates without a warning', async () => {
        expect(grouped(12345, 'de')).toBe('12.345');
        const result = await hydrate(draw(), [createUiLanguage('de')], read, open);
        expect(result.messages[0]).toBeUndefined();
        if (open === undefined) {
            expectWritten(result.server, 'de');
            expectWritten(result.first, 'de');
        }
        expectWritten(result.after, 'de');
    });

    it('without one, keeps the runtime’s own locale and never takes the document’s', async () => {
        expect(grouped(12345)).not.toBe(grouped(12345, 'fr'));
        const result = await hydrate(draw(), [], read, open);
        expect(result.messages[0]).toBeUndefined();
        if (open === undefined) {
            expectWritten(result.server);
            expectWritten(result.first);
        }
        expectWritten(result.after);
        expect(result.after).not.toContain(grouped(12345, 'fr'));
    });

    it('takes its own `locale` over the provided one', async () => {
        const result = await hydrate(draw('en-GB'), [createUiLanguage('de')], read, open);
        expect(result.messages[0]).toBeUndefined();
        expectWritten(result.after, 'en-GB');
        expect(result.after).not.toContain(grouped(12345, 'de'));
    });
});

describe('a client-only application', () => {
    it('with `<html lang="fr">` and no provider still ends in French after mount', async () => {
        document.documentElement.lang = 'fr';
        const container = document.createElement('div');
        document.body.append(container);
        const app = createApp(FAMILIES[0]!.draw());
        app.mount(container);
        await nextTick();
        expect(container.textContent).toMatch(/mars/);
        expect(container.textContent).not.toMatch(/März/);
        app.unmount();
    });
});
