import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../../index';
import { Dialog } from '../dialog';
import { PopoverPanel } from '../popover-panel';
import { TimeZoneSelect, type TimeZoneSelectProps } from './TimeZoneSelect';

process.env.TZ = 'Europe/Berlin';

const ZONES = [
    'Europe/Berlin',
    'Europe/Lisbon',
    'Europe/London',
    'Europe/Helsinki',
    'America/New_York',
];
const JAN = new Date('2026-01-15T12:00:00Z');

beforeEach(() => {
    document.documentElement.lang = 'en';
});
afterEach(() => {
    cleanup();
    document.documentElement.lang = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const trigger = () => screen.getByTestId('search-select-trigger');
const search = () => screen.getByTestId<HTMLInputElement>('search-select-search');
const rows = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const headings = () =>
    [...document.querySelectorAll<HTMLElement>('[role="group"]')].map((g) =>
        document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(),
    );
const described = (el: Element) =>
    (el.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent?.trim())
        .filter(Boolean)
        .join(', ');

function setup(props: Partial<TimeZoneSelectProps> = {}) {
    const onValueChange = vi.fn();
    const view = render(
        <TimeZoneSelect zones={ZONES} now={JAN} onValueChange={onValueChange} {...props} />,
    );
    return { ...view, onValueChange };
}

async function open() {
    fireEvent.click(trigger());
    await settle();
}

describe('TimeZoneSelect', () => {
    it('is in the barrel', () => {
        expect(barrel.TimeZoneSelect).toBe(TimeZoneSelect);
    });

    it('heads the list with the device zone and does not repeat it under its region', async () => {
        setup();
        await open();
        expect(headings()).toEqual(['On this device', 'Europe', 'America']);
        expect(rows().filter((r) => r.textContent?.includes('Berlin'))).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Berlin');
    });

    it('describes each option by its generic name and its offset now', async () => {
        setup();
        await open();
        expect(described(rows()[0]!)).toBe('Central European Time, currently UTC+01:00');
    });

    it("starts the search with a key typed on the closed trigger, as the search select's does", async () => {
        setup();
        trigger().focus();
        fireEvent.keyDown(trigger(), { key: 'L' });
        await settle();
        expect(search().value).toBe('L');
        expect(document.activeElement).toBe(search());
    });

    it('narrows to the zones of an offset typed', async () => {
        setup();
        await open();
        fireEvent.change(search(), { target: { value: '+2' } });
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
        expect(rows()).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Helsinki');
    });

    it('shows the city and the offset in the trigger, and reports the id on a pick', async () => {
        const { onValueChange } = setup({ defaultValue: 'Europe/Berlin' });
        expect(trigger().textContent).toContain('Berlin');
        expect(trigger().textContent).toContain('UTC+01:00');
        await open();
        fireEvent.click(rows().find((r) => r.textContent?.includes('Lisbon'))!);
        expect(onValueChange).toHaveBeenCalledWith('Europe/Lisbon');
        expect(trigger().textContent).toContain('Lisbon');
    });

    it('reads the offset for the date it is given', () => {
        setup({ value: 'Europe/Berlin', now: new Date('2026-07-15T12:00:00Z') });
        expect(trigger().textContent).toContain('UTC+02:00');
    });

    it('shows an unknown stored zone as unavailable, never replaced', () => {
        const { onValueChange } = setup({ value: 'Mars/Olympus' });
        expect(trigger().textContent).toContain('Mars/Olympus');
        expect(trigger().querySelector('[data-slot="search-select-unavailable"]')).not.toBeNull();
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('names its fields from the contract, and its zones in the document language', async () => {
        document.documentElement.lang = 'de';
        setup();
        expect(trigger().textContent).toContain('Choose a time zone');
        await open();
        expect(search().placeholder).toBe('Search a city or an offset');
        expect(rows().at(-1)!.textContent).toContain('Nordamerikanische');
    });

    it('takes its language from the prop over the document', async () => {
        document.documentElement.lang = 'de';
        setup({ locale: 'en' });
        await open();
        expect(rows().at(-1)!.textContent).toContain('Eastern Time');
    });

    it("keeps a consumer's ref: an object, a function, and one that returns a cleanup", () => {
        const object = createRef<HTMLButtonElement>();
        const first = setup({ ref: object });
        expect(object.current).toBe(trigger());
        first.unmount();
        expect(object.current).toBeNull();
        const fn = vi.fn();
        const second = setup({ ref: fn });
        expect(fn).toHaveBeenLastCalledWith(trigger());
        second.unmount();
        expect(fn).toHaveBeenLastCalledWith(null);
        const cleanupFn = vi.fn();
        const withCleanup = vi.fn(() => cleanupFn);
        const third = setup({ ref: withCleanup });
        expect(withCleanup).toHaveBeenCalledWith(trigger());
        third.unmount();
        expect(cleanupFn).toHaveBeenCalledTimes(1);
    });

    it('closes one layer per Escape inside a dialog and a popover panel', async () => {
        const asked: boolean[] = [];
        function InDialog() {
            const [isOpen, setOpen] = useState(true);
            return (
                <Dialog
                    open={isOpen}
                    onOpenChange={(next) => {
                        asked.push(next);
                        setOpen(next);
                    }}
                    title="Pick-up"
                >
                    <TimeZoneSelect zones={ZONES} now={JAN} />
                </Dialog>
            );
        }
        const escape = async (target: HTMLElement) => {
            target.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await settle();
        };
        const first = render(<InDialog />);
        await settle();
        await open();
        await escape(search());
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(asked).toEqual([]);
        await escape(trigger());
        expect(asked).toEqual([false]);
        first.unmount();

        asked.length = 0;
        function InPanel() {
            const [isOpen, setOpen] = useState(true);
            return (
                <PopoverPanel
                    open={isOpen}
                    onOpenChange={(next) => {
                        asked.push(next);
                        setOpen(next);
                    }}
                    trigger={<button type="button">Zone</button>}
                    panel={<TimeZoneSelect zones={ZONES} now={JAN} />}
                />
            );
        }
        render(<InPanel />);
        await settle();
        await open();
        await escape(search());
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(asked).toEqual([]);
        await escape(trigger());
        expect(asked).toEqual([false]);
    });
});

/** The runtime's own list, as an engine gives it. */
function runtimeList(zones: string[]): void {
    vi.stubGlobal('Intl', Object.create(Intl, { supportedValuesOf: { value: () => zones } }));
}

/** Counts `Intl.DateTimeFormat` constructions from here on, with every cache of core's cold. */
function countFormatters(): () => number {
    let made = 0;
    const Real = Intl.DateTimeFormat;
    const Counting = function (...args: ConstructorParameters<typeof Real>) {
        made += 1;
        return new Real(...args);
    } as unknown as typeof Intl.DateTimeFormat;
    vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: Counting } }));
    return () => made;
}

const LEGACY = ['Asia/Calcutta', 'Europe/Kiev', 'Europe/Berlin', 'America/New_York'];
const MODERN = ['Asia/Kolkata', 'Europe/Kyiv', 'Europe/Berlin', 'America/New_York', 'UTC'];
const unavailableTag = () => trigger().querySelector('[data-slot="search-select-unavailable"]');
const escapeOn = (target: Element) =>
    act(() => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
    });
async function typeSearch(text: string) {
    fireEvent.change(search(), { target: { value: text } });
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
}

describe('TimeZoneSelect, one zone under two spellings', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows a stored modern id as the listed legacy option, chosen', async () => {
        runtimeList(LEGACY);
        const { onValueChange } = setup({ zones: undefined, value: 'Asia/Kolkata' });
        expect(trigger().textContent).toContain('Calcutta');
        expect(unavailableTag()).toBeNull();
        await open();
        const chosen = rows().find((r) => r.getAttribute('aria-selected') === 'true');
        expect(chosen?.textContent).toContain('Calcutta');
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('shows a stored legacy id as the listed modern option, chosen', () => {
        runtimeList(MODERN);
        setup({ zones: undefined, value: 'Europe/Kiev' });
        expect(trigger().textContent).toContain('Kyiv');
        expect(unavailableTag()).toBeNull();
    });

    it('reports the listed id on a new choice, and nothing on the stored zone chosen again', async () => {
        runtimeList(LEGACY);
        const { onValueChange } = setup({ zones: undefined, value: 'Asia/Kolkata' });
        await open();
        fireEvent.click(rows().find((r) => r.getAttribute('aria-selected') === 'true')!);
        await settle();
        expect(onValueChange).not.toHaveBeenCalled();
        await open();
        fireEvent.click(rows().find((r) => r.textContent?.includes('Kiev'))!);
        expect(onValueChange).toHaveBeenCalledWith('Europe/Kiev');
    });

    it('offers UTC where the runtime lists none, and finds it by "utc"', async () => {
        runtimeList(LEGACY);
        setup({ zones: undefined });
        await open();
        await typeSearch('utc');
        expect(rows().map((r) => r.getAttribute('data-testid'))).toContain(
            'search-select-option-UTC',
        );
        expect(headings()).toContain('Other');
    });

    it('finds a zone by the other spelling of its city', async () => {
        runtimeList(LEGACY);
        setup({ zones: undefined });
        await open();
        await typeSearch('kolkata');
        expect(rows()).toHaveLength(1);
        expect(rows()[0]!.textContent).toContain('Calcutta');
    });
});

describe('TimeZoneSelect, the fix wave', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('builds at most four formatters for a closed field, and none on a second opening', async () => {
        const count = countFormatters();
        setup({ zones: undefined, value: 'Europe/Berlin', locale: 'it' });
        expect(count()).toBeLessThanOrEqual(4);
        await open();
        escapeOn(search());
        await settle();
        const opened = count();
        await open();
        expect(count()).toBe(opened);
    });

    it('treats an empty value as none, not as an unavailable zone', () => {
        setup({ value: '' });
        expect(trigger().textContent).toContain('Choose a time zone');
        expect(unavailableTag()).toBeNull();
    });

    it('reads an unreadable now as now', () => {
        setup({ value: 'Europe/Berlin', now: new Date(Number.NaN) });
        expect(trigger().textContent).toMatch(/UTC\+0[12]:00/);
    });

    it('reads the offsets again when the list opens', async () => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
        setup({ value: 'Europe/Berlin', now: undefined });
        expect(trigger().textContent).toContain('UTC+01:00');
        vi.setSystemTime(new Date('2026-07-15T12:00:00Z'));
        await open();
        const berlin = rows().find((r) => r.textContent?.includes('Berlin'))!;
        expect(berlin.textContent).toContain('UTC+02:00');
    });

    it('drops an abandoned search: the trigger keeps its offset and the next opening its place', async () => {
        setup({ defaultValue: 'Europe/Lisbon' });
        await open();
        await typeSearch('hel');
        escapeOn(search());
        await settle();
        expect(trigger().textContent).toContain('UTC+00:00');
        await open();
        const active = search().getAttribute('aria-activedescendant');
        expect(active).toBeTruthy();
        expect(document.getElementById(active!)?.textContent).toContain('Lisbon');
    });

    it("names zones in the date families' language when the document gives none it can use", async () => {
        document.documentElement.lang = 'en_US';
        setup();
        await open();
        expect(rows()[0]!.textContent).toContain('Mitteleuropäische');
    });

    it('passes its open state on to a consumer', async () => {
        const onOpenChange = vi.fn();
        setup({ onOpenChange });
        await open();
        escapeOn(search());
        await settle();
        expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    });
});
