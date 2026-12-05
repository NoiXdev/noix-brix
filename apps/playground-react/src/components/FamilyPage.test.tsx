import { act, cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { applyThemeName } from '@noix-dev/brix-core/appearance';
import {
    SETTLE_CUSHION_MS,
    SETTLE_LIMIT_MS,
    SETTLE_WINDOW_MS,
    readContrast,
    settleDelay,
    stillSettling,
    whyUnread,
} from '../../../playground/src/lib/measureContrast';
import { applyAccent } from '../lib/appearance';
import { devViewOn } from '../lib/devView';
import { DemoBlock } from './DemoBlock';
import { FamilyPage } from './FamilyPage';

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
    document.documentElement.removeAttribute('data-brix-accent');
    window.localStorage.clear();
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

    test('re-measures on an accent change as well, which no `apply*` call announces', () => {
        vi.useFakeTimers();
        render(page());
        act(() => {
            applyAccent('amber');
        });
        expect(slot('contrast-measuring')).not.toBeNull();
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
