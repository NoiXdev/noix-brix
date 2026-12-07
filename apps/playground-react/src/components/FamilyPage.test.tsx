import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { applyThemeName } from '@noix-dev/brix-core/appearance';
import {
    type OpenState,
    SETTLE_CUSHION_MS,
    SETTLE_LIMIT_MS,
    SETTLE_WINDOW_MS,
    readContrast,
    settleDelay,
    stillSettling,
    whyUnread,
} from '../../../playground/src/lib/measureContrast';
import { devViewOn } from '../lib/devView';
import { hasDocs } from '../lib/docs';
import { DemoBlock } from './DemoBlock';
import { setDriveOpenStates } from '../../../playground/src/lib/openStatesState';
import { BEFORE_FIRST_WALK } from '../lib/contrastWalk';
import { ContrastPanel, FamilyPage } from './FamilyPage';

/**
 * Only the readers are replaced, as in the Vue suite: the module's own constants come through
 * untouched, so a case that lines an event up with the end of a window lines it up against the
 * number the page actually uses. jsdom paints nothing, so a reading is whatever a case says.
 */
vi.mock('../../../playground/src/lib/measureContrast', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../../playground/src/lib/measureContrast')>()),
    readContrast: vi.fn(() => null),
    settleDelay: vi.fn(() => 0),
    stillSettling: vi.fn(() => false),
    // jsdom resolves `opacity` to the empty string, so the real classifier would file every
    // element as faded; what these cases are about is which sentence an answer lands in.
    whyUnread: vi.fn(() => 'no-ground' as const),
}));

/** The real family list, with the one answer a case needs to change wrapped so it can be. */
vi.mock('../lib/docs', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../lib/docs')>();
    return { ...actual, hasDocs: vi.fn(actual.hasDocs) };
});

vi.mock('../lib/devView', () => ({ devViewOn: vi.fn(() => true) }));

/** The React facts file is empty until a family is ported, so the figures are injected. */
vi.mock('../facts.generated.json', () => ({
    default: {
        keycap: {
            source: 'packages/react/src/components/keycap',
            files: 2,
            lines: 61,
            deps: [],
            roles: 4,
            fixed: 0,
            tests: 1,
            composes: {},
        },
        badge: {
            source: 'packages/react/src/components/badge',
            files: 2,
            lines: 140,
            deps: ['class-variance-authority'],
            roles: 9,
            fixed: 21,
            tests: 1,
            composes: { icon: { files: 3, lines: 80, roles: 1, fixed: 0, deps: ['lucide'] } },
        },
    },
}));

const FRAME_MS = 16;

function page(extra: Partial<Parameters<typeof FamilyPage>[0]> = {}): ReactNode {
    return (
        <FamilyPage
            family="keycap"
            crumb="Display · Keycap"
            title="Keycap"
            lead="A `Keycap` lead."
            variants={<p>variant text</p>}
            states={<p>state text</p>}
            form={<p>form text</p>}
            usage={<p>usage text</p>}
            {...extra}
        />
    );
}

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);
const panel = () => slot('contrast-panel')?.textContent ?? '';

beforeEach(() => {
    vi.mocked(hasDocs).mockReset().mockReturnValue(true);
    vi.mocked(devViewOn).mockReturnValue(true);
    vi.mocked(readContrast).mockReset().mockReturnValue(null);
    vi.mocked(settleDelay).mockReset().mockReturnValue(0);
    vi.mocked(stillSettling).mockReset().mockReturnValue(false);
    vi.mocked(whyUnread).mockReset().mockReturnValue('no-ground');
});

afterEach(() => {
    // Unmounted before the timers are restored: a mounted page holds a live appearance
    // subscription, and a stray one would drive a walk in the next case.
    cleanup();
    vi.useRealTimers();
    document.documentElement.removeAttribute('data-brix-theme');
    window.localStorage.clear();
    setDriveOpenStates(false);
    window.sessionStorage.clear();
});

describe('the docs link', () => {
    const link = () => document.querySelector<HTMLAnchorElement>('a[data-slot="family-docs-link"]');

    test('sits beside the title and opens the family docs page in a new tab', () => {
        render(page());
        const a = link();
        expect(a?.textContent).toBe('Docs');
        expect(a?.getAttribute('href')).toBe('https://docs.noix.dev/brix/components/keycap/#react');
        expect(a?.getAttribute('target')).toBe('_blank');
        expect(a?.getAttribute('rel')).toBe('noopener');
        expect(a?.parentElement).toBe(document.querySelector('h1')?.parentElement);
    });

    test('is absent when the family has no docs page', () => {
        vi.mocked(hasDocs).mockReturnValue(false);
        render(page());
        expect(link()).toBeNull();
    });
});

describe('the family page', () => {
    test('refuses a family with no generated facts', () => {
        expect(() => render(page({ family: 'nowhere' }))).toThrow(
            'No generated facts for "nowhere"',
        );
    });

    test('refuses a page with no "In a form" section', () => {
        expect(() => render(page({ form: undefined }))).toThrow(/in a form/i);
    });

    test('lays the sections out in one order, and only those it was given', () => {
        render(page({ states: undefined }));
        expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
            'Variants',
            'In a form',
            'Usage',
        ]);
    });

    test('shows the crumb, the title, the lead with its code run, and a tag only when given', () => {
        const { rerender } = render(page());
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Keycap');
        expect(screen.getByText('Keycap', { selector: 'code' })).toBeTruthy();
        expect(slot('family-tag')).toBeNull();

        rerender(page({ tag: 'to port' }));
        expect(slot('family-tag')?.textContent).toBe('to port');
    });

    test('renders the markup the page-density rules select', () => {
        render(page());
        const shape = document.querySelector('[data-brix-page-shape]');
        expect(shape?.querySelector('[data-slot="form-section"]')?.textContent).toContain(
            'form text',
        );
    });

    test('reads the facts bar from the generated figures', () => {
        render(page());
        const bar = slot('family-facts');
        expect([...(bar?.querySelectorAll('dt') ?? [])].map((dt) => dt.textContent)).toEqual([
            'Source',
            'Size',
            'Depends on',
            'Roles',
            'Tests',
        ]);
        expect(bar?.textContent).toContain('packages/react/src/components/keycap');
        expect(bar?.textContent).toContain('2 files · 61 lines');
        expect(bar?.textContent).toContain('nothing');
        expect(bar?.textContent).toContain('4 utilities · 0 fixed');
        expect(bar?.textContent).toContain('1 suite');
        expect(slot('family-composes')).toBeNull();
    });

    test('lists what a family composes beside its own figures, and where a dependency came from', () => {
        render(page({ family: 'badge' }));
        expect(slot('family-facts')?.textContent).toContain(
            'class-variance-authority, lucide (via icon)',
        );
        expect(slot('family-composes')?.textContent).toContain(
            '+ icon3 files · 80 lines · 1 utility · 0 fixed',
        );
    });
});

describe('the dev view', () => {
    test('without `?dev` there is no facts bar, no panel, and no reading at all', () => {
        vi.useFakeTimers();
        vi.mocked(devViewOn).mockReturnValue(false);
        render(page());

        expect(slot('family-facts')).toBeNull();
        expect(slot('contrast-panel')).toBeNull();
        // Not even after an appearance change: with the panel off nothing would read a reading.
        act(() => {
            applyThemeName('noix', 'brix.theme');
            vi.advanceTimersByTime(SETTLE_WINDOW_MS + 1000);
        });
        expect(readContrast).not.toHaveBeenCalled();
    });
});

describe('the contrast walk', () => {
    test('says how many readings a clean walk took, and over what', () => {
        vi.mocked(readContrast).mockReturnValue({ ratio: 7, text: '#000', background: '#fff' });
        render(page());

        expect(slot('contrast-measuring')).toBeNull();
        // The four section headings and the four sections' own text: the walked root only.
        expect(slot('contrast-measured')?.textContent).toMatch(
            /^Measured — \d+ readings over the resting page, none below 4\.5\.$/,
        );
        const count = Number(/(\d+) readings/.exec(panel())?.[1]);
        expect(count).toBe(vi.mocked(readContrast).mock.calls.length);
        expect(count).toBeGreaterThan(0);
    });

    test('reads only the page’s sections, never its own header, facts bar or panel', () => {
        vi.mocked(readContrast).mockReturnValue({ ratio: 7, text: '#000', background: '#fff' });
        render(page());
        const read = vi.mocked(readContrast).mock.calls.map(([el]) => el.textContent);
        expect(read).toEqual(
            expect.arrayContaining(['variant text', 'state text', 'form text', 'usage text']),
        );
        expect(read).not.toContain('Keycap');
        expect(read.some((text) => text?.includes('Measured'))).toBe(false);
    });

    test('prints a reading below 4.5 as a finding, counted, and nothing above it', () => {
        vi.mocked(readContrast).mockImplementation((el) =>
            el.textContent === 'variant text' || el.textContent === 'usage text'
                ? { ratio: 3.2, text: '#777777', background: '#ffffff' }
                : { ratio: 9, text: '#000000', background: '#ffffff' },
        );
        render(page());

        const findings = document.querySelectorAll('[data-slot="contrast-finding"]');
        expect(findings).toHaveLength(1);
        expect(findings[0]?.textContent).toBe(
            'Contrast 3.20 — <p> "variant text": #777777 on #ffffff, below 4.5 (×2).',
        );
        expect(slot('contrast-measured')?.textContent).not.toContain('none below');
    });

    test('keeps a refused colour as a visible error, and still measures the rest', () => {
        vi.mocked(readContrast).mockImplementation((el) => {
            if (el.textContent === 'state text') throw new Error('a gradient is not a colour');
            return { ratio: 9, text: '#000', background: '#fff' };
        });
        render(page());

        expect(slot('contrast-error')?.textContent).toBe(
            'Not measured — <p> "state text": a gradient is not a colour',
        );
        expect(slot('contrast-measured')).not.toBeNull();
    });

    test('files a faded element as exempt, and keeps "not a pass" for one nothing read', () => {
        vi.mocked(whyUnread).mockImplementation((el) =>
            el.textContent === 'state text' ? 'faded' : 'hidden',
        );
        vi.mocked(readContrast).mockImplementation((el) =>
            el.textContent === 'state text' || el.textContent === 'usage text'
                ? null
                : { ratio: 9, text: '#000', background: '#fff' },
        );
        render(page());

        expect(slot('contrast-exempt')?.textContent).toMatch(
            /^Exempt — 1 of \d+ readings were of a faded element, .*: <p> "state text"\.$/,
        );
        expect(slot('contrast-unread')?.textContent).toMatch(
            /^No reading — 1 of \d+ readings produced none\. That is not a pass: <p> "usage text" \(hidden\)\.$/,
        );
    });

    test('says a canvas was not read, and that it is measured by hand', () => {
        render(page({ variants: <canvas /> }));
        expect(slot('contrast-canvas')?.textContent).toMatch(
            /^Not read — 1 canvas on this page has no computed style.*Measure it by hand\.$/,
        );
    });

    test('withdraws its figures on an appearance change, and says so until they settle', () => {
        vi.useFakeTimers();
        vi.mocked(readContrast).mockReturnValue({ ratio: 3, text: '#888', background: '#fff' });
        render(page());
        expect(slot('contrast-finding')).not.toBeNull();

        vi.mocked(readContrast).mockReturnValue({ ratio: 8, text: '#111', background: '#fff' });
        vi.mocked(settleDelay).mockReturnValue(150);
        act(() => {
            applyThemeName('kingfisher', 'brix.theme');
        });
        // The previous appearance's finding is gone at once, and nothing claims a pass.
        expect(slot('contrast-finding')).toBeNull();
        expect(slot('contrast-measuring')?.textContent).toBe('Measuring…');
        expect(slot('contrast-measured')).toBeNull();

        // Not read on the frame the switch starts, nor before the floor.
        act(() => {
            vi.advanceTimersByTime(FRAME_MS + 100);
        });
        expect(vi.mocked(readContrast).mock.results.at(-1)?.value).toEqual({
            ratio: 3,
            text: '#888',
            background: '#fff',
        });

        act(() => {
            vi.advanceTimersByTime(SETTLE_WINDOW_MS + SETTLE_CUSHION_MS);
        });
        expect(slot('contrast-measuring')).toBeNull();
        expect(slot('contrast-measured')?.textContent).toMatch(/none below 4\.5\.$/);
    });

    test('lets a transition that ends after the floor correct the figure', () => {
        vi.useFakeTimers();
        vi.mocked(readContrast).mockReturnValue({ ratio: 8, text: '#111', background: '#fff' });
        render(page());
        act(() => {
            applyThemeName('noix', 'brix.theme');
            vi.advanceTimersByTime(FRAME_MS + SETTLE_CUSHION_MS);
        });
        const before = vi.mocked(readContrast).mock.calls.length;

        // A late transition: the figure changes, and the window reads it again.
        vi.mocked(readContrast).mockReturnValue({ ratio: 2, text: '#ccc', background: '#fff' });
        act(() => {
            slot('form-section')?.dispatchEvent(new Event('transitionend', { bubbles: true }));
            vi.advanceTimersByTime(SETTLE_CUSHION_MS);
        });
        expect(vi.mocked(readContrast).mock.calls.length).toBeGreaterThan(before);
        expect(slot('contrast-finding')?.textContent).toContain('Contrast 2.00');
    });

    test('waits while the page says its colours are still moving', () => {
        vi.useFakeTimers();
        vi.mocked(readContrast).mockReturnValue({ ratio: 8, text: '#111', background: '#fff' });
        render(page());
        vi.mocked(stillSettling).mockReturnValue(true);
        act(() => {
            applyThemeName('noix', 'brix.theme');
            vi.advanceTimersByTime(SETTLE_WINDOW_MS + 1000);
        });
        expect(slot('contrast-measuring')).not.toBeNull();

        vi.mocked(stillSettling).mockReturnValue(false);
        act(() => {
            vi.advanceTimersByTime(SETTLE_WINDOW_MS + 1000);
        });
        expect(slot('contrast-measured')).not.toBeNull();
    });

    // CLAUDE.md, "Measuring this system in a browser": an abandoned panel is zero readings,
    // not a clean result, and must say so in words that cannot be read as a pass.
    test('says "Nothing measured" at the ceiling, and claims no reading', () => {
        vi.useFakeTimers();
        vi.mocked(readContrast).mockReturnValue({ ratio: 8, text: '#111', background: '#fff' });
        render(page());
        vi.mocked(stillSettling).mockReturnValue(true);
        act(() => {
            applyThemeName('noix', 'brix.theme');
        });
        act(() => {
            vi.advanceTimersByTime(SETTLE_LIMIT_MS + 1000);
        });

        expect(slot('contrast-abandoned')?.textContent).toBe(
            `Nothing measured — the page: still moving after ${SETTLE_LIMIT_MS}ms: no figure was taken, because one read now would be of the middle of the change`,
        );
        expect(slot('contrast-measuring')).toBeNull();
        expect(slot('contrast-measured')).toBeNull();
        expect(panel()).not.toMatch(/none below/);
    });

    test('stops listening once the page is gone', () => {
        vi.useFakeTimers();
        const { unmount } = render(page());
        unmount();
        vi.mocked(readContrast).mockClear();
        applyThemeName('noix', 'brix.theme');
        vi.advanceTimersByTime(SETTLE_WINDOW_MS + 1000);
        expect(readContrast).not.toHaveBeenCalled();
    });
});

describe('a demo block inside the page', () => {
    test('is a level below the page’s own sections', () => {
        render(page({ variants: <DemoBlock title="Every tone">x</DemoBlock> }));
        expect(screen.getByRole('heading', { name: 'Every tone' }).tagName).toBe('H3');
    });
});

/**
 * No ported family declares an open state yet, so these cases use a page of their own: a button
 * that mounts a panel, which is the smallest thing that has the shape of one. The panel is a
 * `listbox` with text in it, so a reading taken while it is open has something to read, and the
 * mock for `readContrast` can tell the two situations apart by looking for it.
 */
const PANEL = '[data-testid="bench-panel"]';
const panelOpen = (): boolean => document.querySelector(PANEL) !== null;

function Bench() {
    const [shown, setShown] = useState(false);

    return (
        <div>
            <button id="bench-trigger" type="button" onClick={() => setShown((on) => !on)}>
                trigger text
            </button>
            {shown ? (
                <div role="listbox" data-testid="bench-panel">
                    <p>panel text</p>
                </div>
            ) : null}
        </div>
    );
}

const trigger = (): HTMLElement => {
    const el = document.getElementById('bench-trigger');
    if (!el) throw new Error('the bench trigger is absent');

    return el;
};

function benchState(name: string, log: string[], extra: Partial<OpenState> = {}): OpenState {
    return {
        name,
        open: () => {
            log.push(`open ${name}`);
            trigger().click();
        },
        close: () => {
            log.push(`close ${name}`);
            if (panelOpen()) trigger().click();
        },
        ...extra,
    };
}

const benchPage = (openStates: OpenState[]): ReactNode => page({ form: <Bench />, openStates });

/** Everything a walk of a few states needs, run out under fake timers inside `act`. */
async function run(ms = 3000): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

describe('the declared open states', () => {
    test('are left closed by default, and the panel names each one it did not measure', async () => {
        vi.useFakeTimers();
        const log: string[] = [];
        const seen: boolean[] = [];
        vi.mocked(readContrast).mockImplementation(() => {
            seen.push(panelOpen());
            return { ratio: 9, text: '#000', background: '#fff' };
        });
        render(benchPage([benchState('list open', log), benchState('row highlighted', log)]));
        await run();

        expect(log).toEqual([]);
        expect(seen.some(Boolean)).toBe(false);
        expect(slot('contrast-unarmed')?.textContent).toBe(
            'Left closed — 2 declared states the walk did not drive, so nothing here is a reading of them: list open, row highlighted.',
        );
        // The count and its scope say the resting page only: a panel may claim what it walked.
        expect(slot('contrast-measured')?.textContent).toMatch(/over the resting page, none below/);
    });

    test('a page with no states has no switch and no "Left closed" line', () => {
        render(page());
        expect(slot('contrast-unarmed')).toBeNull();
        expect(slot('contrast-arming')).toBeNull();
    });

    test('the panel carries a visible switch that arms them, kept under the Vue key', async () => {
        vi.useFakeTimers();
        const log: string[] = [];
        render(benchPage([benchState('list open', log)]));
        await run();
        expect(log).toEqual([]);

        const button = screen.getByRole('button', { name: 'Measure 1 declared state' });
        expect(slot('contrast-arming')?.contains(button)).toBe(true);
        fireEvent.click(button);
        expect(window.sessionStorage.getItem('brix-playground:drive-open-states')).toBe('on');
        await run();

        expect(log).toEqual(['open list open', 'close list open']);
        expect(screen.getByRole('button', { name: 'Leave the states closed' })).toBeTruthy();
        expect(slot('contrast-unarmed')).toBeNull();
    });

    test('are opened, read and closed in order when armed, and the count covers them', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        vi.mocked(readContrast).mockImplementation((el) => {
            if (panelOpen()) log.push(`read ${el.textContent}`);
            return { ratio: 9, text: '#000', background: '#fff' };
        });
        render(benchPage([benchState('first', log), benchState('second', log)]));
        await run();

        const panelReads = log.filter((entry) => entry.startsWith('read'));
        expect(panelReads.length).toBeGreaterThan(0);
        expect(log.filter((entry) => !entry.startsWith('read'))).toEqual([
            'open first',
            'close first',
            'open second',
            'close second',
        ]);
        // Open, then read, then close: no read of the panel happens outside its own state.
        expect(log.indexOf('open first')).toBeLessThan(log.indexOf('read panel text'));
        expect(log.indexOf('read panel text')).toBeLessThan(log.indexOf('close first'));
        expect(panelOpen()).toBe(false);

        const count = Number(
            /(\d+) readings/.exec(slot('contrast-measured')?.textContent ?? '')?.[1],
        );
        expect(count).toBe(vi.mocked(readContrast).mock.calls.length);
        expect(slot('contrast-measured')?.textContent).toMatch(
            /over the resting page and 2 declared states, none below 4\.5\.$/,
        );
        expect(slot('contrast-unarmed')).toBeNull();
    });

    test('names a finding taken under a state by that state', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        vi.mocked(readContrast).mockImplementation((el) =>
            el.textContent === 'panel text'
                ? { ratio: 2.5, text: '#aaa', background: '#fff' }
                : { ratio: 9, text: '#000', background: '#fff' },
        );
        render(benchPage([benchState('list open', [])]));
        await run();

        expect(slot('contrast-finding')?.textContent).toBe(
            'Contrast 2.50 — list open · <p> "panel text": #aaa on #fff, below 4.5.',
        );
    });

    test('a state whose open throws is reported by name as not read, never as clean', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        const broken: OpenState = {
            name: 'the broken list',
            open: () => {
                throw new Error('no element with the id #bench-missing');
            },
            close: () => {
                log.push('close broken');
            },
        };
        render(benchPage([broken]));
        await run();

        expect(slot('contrast-error')?.textContent).toBe(
            'Not measured — the broken list · the state itself: not opened: no element with the id #bench-missing',
        );
        // It was still closed, and nothing was read under it.
        expect(log).toEqual(['close broken']);
        expect(
            vi.mocked(readContrast).mock.calls.some(([el]) => el.textContent === 'panel text'),
        ).toBe(false);
    });

    test('a state that opened nothing is refused, unless it carries the flag that exempts it', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const idle = (name: string, extra: Partial<OpenState> = {}): OpenState => ({
            name,
            open: () => undefined,
            close: () => undefined,
            ...extra,
        });
        const { unmount } = render(benchPage([idle('the quiet state')]));
        await run();
        expect(slot('contrast-error')?.textContent).toBe(
            'Not measured — the quiet state · the state itself: opened nothing: not one element the page did not already have',
        );
        unmount();

        render(benchPage([idle('a recolour', { addsNoElement: true })]));
        await run();
        expect(slot('contrast-error')).toBeNull();
    });

    test('a state whose close throws says so, by name', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const stuck: OpenState = {
            name: 'the stuck list',
            open: () => trigger().click(),
            close: () => {
                throw new Error('the escape key did nothing');
            },
        };
        render(benchPage([stuck]));
        await run();
        expect(slot('contrast-error')?.textContent).toBe(
            'Not measured — the stuck list · the state itself: not closed: the escape key did nothing',
        );
    });

    test('a walk overtaken by an appearance change reports nothing, and closes what it opened', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        let release: () => void = () => undefined;
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        const slow: OpenState = {
            name: 'the slow list',
            open: async () => {
                log.push('open slow');
                trigger().click();
                await gate;
            },
            close: () => {
                log.push('close slow');
                if (panelOpen()) trigger().click();
            },
        };
        // Every reading is a finding, so anything the overtaken walk published would show.
        vi.mocked(readContrast).mockReturnValue({ ratio: 2, text: '#ccc', background: '#fff' });
        render(benchPage([slow]));
        await run(50);
        expect(log).toEqual(['open slow']);

        act(() => {
            applyThemeName('kingfisher', 'brix.theme');
        });
        // The figures it had are withdrawn at once.
        expect(slot('contrast-finding')).toBeNull();

        vi.mocked(readContrast).mockClear();
        act(() => {
            release();
        });
        // The overtaken walk's own settle is one frame plus the cushion after its open resolves;
        // by then it has closed the state, and it must not have read it. (The walk the switch
        // handed the window to starts only after this one lets go, so nothing else reads yet.)
        await run(FRAME_MS + SETTLE_CUSHION_MS + 4);
        expect(log).toContain('close slow');
        expect(readContrast).not.toHaveBeenCalled();
        expect(slot('contrast-measuring')).not.toBeNull();
        expect(slot('contrast-finding')).toBeNull();
        expect(slot('contrast-measured')).toBeNull();

        // The window then runs out and the new appearance is read afresh, by a walk that owns it.
        await run(SETTLE_WINDOW_MS + 5000);
        expect(slot('contrast-measuring')).toBeNull();
        expect(slot('contrast-finding')).not.toBeNull();
    });

    test('a walk overtaken by an unmount closes what it opened and publishes nothing', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        let release: () => void = () => undefined;
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        const slow: OpenState = {
            name: 'the slow list',
            open: async () => {
                log.push('open slow');
                trigger().click();
                await gate;
            },
            close: () => {
                log.push('close slow');
            },
        };
        const { unmount } = render(benchPage([slow]));
        await run(50);
        unmount();
        vi.mocked(readContrast).mockClear();
        act(() => {
            release();
        });
        await run(500);

        expect(log).toEqual(['open slow', 'close slow']);
        expect(readContrast).not.toHaveBeenCalled();
    });

    test('a state that never finishes opening is given up on, by name', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        const hung: OpenState = {
            name: 'the hung list',
            open: () => new Promise<void>(() => undefined),
            close: () => {
                log.push('close hung');
            },
        };
        render(benchPage([hung]));
        await run(5000);
        expect(slot('contrast-error')?.textContent).toMatch(
            /^Not measured — the hung list · the state itself: not opened: open\(\) did not finish within 2000ms$/,
        );
        expect(log).toEqual(['close hung']);
        expect(slot('contrast-measuring')).toBeNull();
    });
});

describe('what a finished walk says', () => {
    test('a walk that found no text says so, and does not read as a pass', () => {
        render(<ContrastPanel walk={{ ...BEFORE_FIRST_WALK, measuring: false }} />);
        expect(slot('contrast-empty')?.textContent).toBe(
            'No readings — the walk found no text on this page: 0 readings, so nothing here was measured.',
        );
        expect(slot('contrast-measured')).toBeNull();
    });

    test('giving up resets the canvas count, which a walk of nothing cannot stand behind', () => {
        vi.useFakeTimers();
        render(page({ variants: <canvas /> }));
        expect(slot('contrast-canvas')).not.toBeNull();

        vi.mocked(stillSettling).mockReturnValue(true);
        act(() => {
            applyThemeName('noix', 'brix.theme');
        });
        act(() => {
            vi.advanceTimersByTime(SETTLE_LIMIT_MS + 1000);
        });
        expect(slot('contrast-abandoned')).not.toBeNull();
        expect(slot('contrast-canvas')).toBeNull();
        expect(slot('contrast-empty')).toBeNull();
    });
});

describe('driving under the development double-mount', () => {
    /**
     * `main.tsx` wraps the application in `StrictMode`, which mounts, unmounts and mounts a page
     * again. A walk that had already called `open()` in the first mount would interleave with the
     * second: a toggle-style `open()` closes the surface on its second call, and the first
     * instance's `close()` lands one timer ahead of the second's read.
     */
    const strict = (openStates: OpenState[]): ReactNode => (
        <StrictMode>{benchPage(openStates)}</StrictMode>
    );

    test('opens and closes a toggle-style state exactly once, and reads it open', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        const readOpen: boolean[] = [];
        vi.mocked(readContrast).mockImplementation((el) => {
            if (el.textContent === 'panel text') readOpen.push(panelOpen());
            return { ratio: 9, text: '#000', background: '#fff' };
        });
        render(strict([benchState('list open', log)]));
        await run();

        expect(log).toEqual(['open list open', 'close list open']);
        expect(readOpen.length).toBeGreaterThan(0);
        expect(readOpen.every(Boolean)).toBe(true);
        expect(slot('contrast-error')).toBeNull();
    });

    test('a state that adds no element is not published clean from a reverted page', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const log: string[] = [];
        const readOpen: boolean[] = [];
        vi.mocked(readContrast).mockImplementation((el) => {
            if (el.textContent === 'panel text') readOpen.push(panelOpen());
            return { ratio: 9, text: '#000', background: '#fff' };
        });
        const exempt = benchState('a recolour', log, {
            addsNoElement: true,
            // The assertion that earns the flag: the change must be there, or this throws.
            open: () => {
                log.push('open a recolour');
                flushSync(() => trigger().click());
                if (!panelOpen()) throw new Error('the panel did not open');
            },
        });
        render(strict([exempt]));
        await run();

        expect(log).toEqual(['open a recolour', 'close a recolour']);
        expect(slot('contrast-error')).toBeNull();
        expect(readOpen.length).toBeGreaterThan(0);
        expect(readOpen.every(Boolean)).toBe(true);
    });
});

describe('what the headline claims it read', () => {
    test('counts only the states it read, and says how many it did not', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const broken: OpenState = {
            name: 'the broken list',
            open: () => {
                throw new Error('absent');
            },
            close: () => undefined,
        };
        render(benchPage([broken, benchState('a good list', [])]));
        await run();

        expect(slot('contrast-measured')?.textContent).toMatch(
            /over the resting page and 1 declared state, 1 not read, none below 4\.5\.$/,
        );
    });

    test('a surface a throwing close left up is not read again under the next state', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const leftover = document.createElement('p');
        leftover.textContent = 'leftover text';
        // Only the leftover is a finding, so which state it was read under is printed.
        vi.mocked(readContrast).mockImplementation((el) =>
            el.textContent === 'leftover text'
                ? { ratio: 2, text: '#aaa', background: '#fff' }
                : { ratio: 9, text: '#000', background: '#fff' },
        );
        const first: OpenState = {
            name: 'first',
            open: () => {
                document.body.append(leftover);
            },
            close: () => {
                throw new Error('the escape key did nothing');
            },
        };
        const second: OpenState = {
            name: 'second',
            open: () => undefined,
            close: () => undefined,
        };
        render(benchPage([first, second]));
        await run();
        leftover.remove();

        const findings = [...document.querySelectorAll('[data-slot="contrast-finding"]')].map(
            (el) => el.textContent ?? '',
        );
        expect(findings.some((text) => text.includes('first · <p> "leftover text"'))).toBe(true);
        expect(
            findings.some((text) => text.includes('second ·') && text.includes('leftover')),
        ).toBe(false);
        // And the second state, which added nothing, is refused rather than read.
        expect(panel()).toContain('second · the state itself: opened nothing');
    });
});

describe('a switch change landing mid-walk', () => {
    test('never shows a finished reading while the walk is still going', async () => {
        vi.useFakeTimers();
        setDriveOpenStates(true);
        const slowly = (ms: number) =>
            new Promise<void>((resolve) => {
                setTimeout(resolve, ms);
            });
        // Each step takes just under the deadline, so the walk outlives the window it is in.
        const slow: OpenState = {
            name: 'the slow list',
            open: async () => {
                trigger().click();
                await slowly(1900);
            },
            close: async () => {
                if (panelOpen()) trigger().click();
                await slowly(1900);
            },
        };
        render(benchPage([slow]));
        await run(100);
        act(() => {
            setDriveOpenStates(false);
        });
        // Past the end of the window the switch change opened (3000ms), with the walk still
        // closing its state.
        await run(3200);
        expect(slot('contrast-measuring')?.textContent).toBe('Measuring…');
        expect(slot('contrast-measured')).toBeNull();

        await run(5000);
        expect(slot('contrast-measuring')).toBeNull();
        expect(slot('contrast-measured')?.textContent).toMatch(/over the resting page, none below/);
    });
});

describe('a pane that never paints a frame', () => {
    test('an appearance change still settles, because nothing waits on a frame', () => {
        vi.useFakeTimers();
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0);
        render(page());
        act(() => {
            applyThemeName('noix', 'brix.theme');
        });
        expect(slot('contrast-measuring')).not.toBeNull();
        act(() => {
            vi.advanceTimersByTime(SETTLE_WINDOW_MS + 1000);
        });
        expect(slot('contrast-measuring')).toBeNull();
        expect(slot('contrast-measured')).not.toBeNull();
        vi.restoreAllMocks();
    });
});
