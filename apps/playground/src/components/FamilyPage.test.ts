import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { FormField } from '@noix-dev/brix-vue';
import { applyThemeName } from '@noix-dev/brix-core';
import {
    type OpenState,
    SETTLE_CUSHION_MS,
    SETTLE_LIMIT_MS,
    SETTLE_WINDOW_MS,
    STATE_DEADLINE_MS,
    readContrast,
    settleDelay,
    stillSettling,
    whyUnread,
} from '../lib/measureContrast';
import { devView } from '../lib/devView';
import { hasDocs } from '../lib/docs';
import { driveOpenStates, setDriveOpenStates } from '../lib/openStates';
import facts from '../facts.generated.json';
import DemoBlock from './DemoBlock.vue';
import FamilyPage from './FamilyPage.vue';

/**
 * Only the readers are replaced. The module's own constants come through untouched, so a
 * test that lines an event up with the end of a watch window lines it up against the number
 * the component is actually using rather than a copy of it.
 */
/** The real family list, with the one answer a case needs to change wrapped so it can be. */
vi.mock('../lib/docs', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../lib/docs')>();
    return { ...actual, hasDocs: vi.fn(actual.hasDocs) };
});

vi.mock('../lib/measureContrast', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../lib/measureContrast')>()),
    readContrast: vi.fn(() => null),
    settleDelay: vi.fn(() => 0),
    // jsdom has no `getAnimations`, so the real one answers `false` here anyway. Mocked so a
    // test can say "still moving" without one.
    stillSettling: vi.fn(() => false),
    // Mocked for the same reason `readContrast` is, and it is not a free choice: jsdom
    // resolves `opacity` to the empty string on an element that never declared one, so the
    // real classifier answers `faded` for **every** element here and the page would file its
    // whole walk as exempt. The real one is covered over an injected reader in
    // `measureContrast.test.ts`; what these cases are about is which sentence the panel puts
    // an answer in.
    whyUnread: vi.fn(() => 'no-ground' as const),
}));

/**
 * What vitest's fake timers give `requestAnimationFrame`, which the walk awaits once per state
 * and once per settle. Named because a sizing argument below counts it.
 */
const FRAME_MS = 16;

const props = {
    family: 'button',
    title: 'Button',
    lead: 'A `Button` lead.',
    crumb: 'Controls · Button',
};
const slots = { variants: 'v', states: 's', form: 'f', usage: 'u' };

/**
 * Every page this file mounts is unmounted after its own case, whatever happened in it.
 *
 * It is not tidiness. A mounted `FamilyPage` holds a live `subscribeAppearance` subscription,
 * and an assertion throws **before** the `page.unmount()` at the end of a case — so one red
 * case left a page subscribed for the rest of the file, and the next
 * `applyThemeName(...)` drove a walk on it as well. Even on a green run **eleven cases** here
 * mount a page and never unmount it (counted, by walking the cases and comparing each one's
 * mounts against its own `unmount` calls), and when three cases went red the surviving pages
 * all re-measured into a later one and broke a fourth that had nothing to do with them. A cascade like that hides the real failure behind
 * three others, in the one suite whose subject is an instrument that must not go quiet.
 *
 * `enableAutoUnmount` is `@vue/test-utils`'s own answer and it tracks every wrapper `mount()`
 * returns, so it needs nothing at the 50 call sites here and cannot be forgotten at a new one.
 * The explicit `page.unmount()` calls stay where they are — a second unmount of the same
 * wrapper is a no-op — because they also mark where a case deliberately stops measuring before
 * it asserts.
 */
enableAutoUnmount(afterEach);

beforeEach(() => {
    vi.mocked(hasDocs).mockReset().mockReturnValue(true);
    // Every case below whose subject is the walk is armed, because the walk is what it is
    // about. The switch itself ships off (`openStates.ts`, and the cases under "the
    // open-state switch" drive it from both sides), so a case that wants the shipped default
    // turns it off by hand — which is also what makes those cases able to fail.
    setDriveOpenStates(true);
    // The same for the dev view, which is what puts the facts bar and the panel on the page at
    // all: off for a visitor (`devView.ts`), on here, and turned back off by hand in the cases
    // under "the dev view" that are about the visitor's half.
    devView.value = true;
    vi.mocked(readContrast).mockReset();
    vi.mocked(readContrast).mockReturnValue(null);
    vi.mocked(settleDelay).mockReset();
    vi.mocked(settleDelay).mockReturnValue(0);
    vi.mocked(stillSettling).mockReset();
    vi.mocked(stillSettling).mockReturnValue(false);
    vi.mocked(whyUnread).mockReset();
    vi.mocked(whyUnread).mockReturnValue('no-ground');
});

describe('the docs link', () => {
    const link = (page: ReturnType<typeof mount>) => page.find('a[data-slot="family-docs-link"]');

    it('sits beside the title and opens the family docs page in a new tab', () => {
        const page = mount(FamilyPage, { props, slots });
        const a = link(page);
        expect(a.exists()).toBe(true);
        expect(a.text()).toBe('Docs');
        expect(a.attributes('href')).toBe('https://docs.noix.dev/brix/components/button/#vue');
        expect(a.attributes('target')).toBe('_blank');
        expect(a.attributes('rel')).toBe('noopener');
        expect(a.element.parentElement).toBe(page.find('h1').element.parentElement);
    });

    it('is absent when the family has no docs page', () => {
        vi.mocked(hasDocs).mockReturnValue(false);
        expect(link(mount(FamilyPage, { props, slots })).exists()).toBe(false);
    });
});

describe('the family page', () => {
    it('lays the four sections out in one order on every page', () => {
        const headings = mount(FamilyPage, { props, slots })
            .findAll('section > h2')
            .map((h) => h.text());
        expect(headings).toEqual(['Variants', 'States', 'In a form', 'Usage']);
    });

    it('refuses a page with no "In a form" section', () => {
        expect(() => mount(FamilyPage, { props, slots: { variants: 'x' } })).toThrow(/in a form/i);
    });

    it('reads the facts bar from the generated figures', () => {
        const bar = mount(FamilyPage, { props: { ...props, family: 'button' }, slots }).find('dl');
        expect(bar.text()).toContain('reka-ui');
        expect(bar.findAll('dt').map((t) => t.text())).toEqual([
            'Source',
            'Size',
            'Depends on',
            'Roles',
            'Tests',
        ]);
        // Built from the generated figures, so a regeneration cannot break this test.
        const button = facts.button;
        expect(bar.text()).toContain(`${button.files} files · ${button.lines} lines`);
        expect(bar.text()).toContain(`${button.roles} utilities · ${button.fixed} fixed`);
        expect(bar.text()).toContain(button.deps.join(', '));
    });

    it('says so on its own page when fixed colours are left', () => {
        const bar = mount(FamilyPage, { props: { ...props, family: 'badge' }, slots }).find('dl');
        // `fixed` is reported on the page, whatever the figure is today.
        expect(bar.text()).toContain(`${facts.badge.roles} utilities · ${facts.badge.fixed} fixed`);
    });

    // The facts are per family directory, and `icon/` is an internal directory no family owns.
    // A bar that said "0 utilities" beside a themed panel was a false statement on the page, so
    // a composed directory is its own entry, never folded into the family's count.
    it('lists what a family composes beside its own figures, and never inside them', () => {
        const page = mount(FamilyPage, { props: { ...props, family: 'split-button' }, slots });
        const own = facts['split-button'];
        // The literal, which is the only thing keeping this case honest about the phenomenon it
        // demonstrates: split-button's own directory binds no role, because its panel is the
        // menu's. Read against `own.roles` alone, the case would go on passing over a family
        // that had grown roles of its own and would no longer show anything.
        expect(own.roles).toBe(0);
        expect(page.find('dl').text()).toContain(`${own.roles} utilities · ${own.fixed} fixed`);
        expect(page.find('dl').text()).toContain(`${own.lines} lines`);

        const composed = page.find('[data-slot="family-composes"]');
        expect(composed.exists()).toBe(true);
        expect(composed.findAll('dt').map((t) => t.text())).toEqual(['+ icon']);
        const icon = own.composes.icon;
        expect(icon.lines).toBeGreaterThan(own.lines);
        expect(composed.text()).toContain(
            `${icon.files} files · ${icon.lines} lines · ${icon.roles} utilities · ${icon.fixed} fixed`,
        );
        // Folded in, the family's own line count would be the sum of the two.
        expect(page.find('dl').text()).not.toContain(`${own.lines + icon.lines} lines`);
    });

    // The list answers "what do I have to install". A dependency a family reaches only through
    // an internal directory is a real one, and omitting it is the same lie as omitting roles.
    // The one internal directory left (`icon/`) has no dependencies, so the real facts cannot
    // show this: the page is mounted over facts in which a family composes a directory that has.
    it('names a dependency reached through a composed directory, and where from', async () => {
        vi.resetModules();
        const base = facts.pagination;
        vi.doMock('../facts.generated.json', () => ({
            default: {
                ...facts,
                pagination: {
                    ...base,
                    deps: ['@noix-dev/brix-core', 'reka-ui'],
                    composes: {
                        widget: {
                            deps: ['@vueuse/core', 'reka-ui'],
                            files: 1,
                            fixed: 0,
                            lines: 10,
                            roles: 1,
                            tests: 1,
                        },
                    },
                },
            },
        }));
        // The registry was reset, so the page and the switch that arms its facts bar are both new.
        const fresh = await import('../lib/devView');
        fresh.devView.value = true;
        const { default: Page } = await import('./FamilyPage.vue');
        const page = mount(Page, { props: { ...props, family: 'pagination' }, slots });
        const cell = page
            .findAll('dl > div')
            .find((c) => c.find('dt').text() === 'Depends on')!
            .find('dd')
            .text();
        vi.doUnmock('../facts.generated.json');
        expect(cell).toContain('@noix-dev/brix-core');
        expect(cell).toContain('@vueuse/core (via widget)');
        // Imported directly as well as through the directory: named once, plainly.
        expect(cell).toContain('reka-ui');
        expect(cell).not.toContain('reka-ui (via');
    });

    it('shows no composed row for a family that composes nothing', () => {
        const page = mount(FamilyPage, { props: { ...props, family: 'button' }, slots });
        expect(page.find('[data-slot="family-composes"]').exists()).toBe(false);
    });

    it('refuses a family with no generated facts', () => {
        expect(() => mount(FamilyPage, { props: { ...props, family: 'nope' }, slots })).toThrow(
            /nope/,
        );
    });

    it('shows the crumb, and a tag only when one is given', () => {
        const plain = mount(FamilyPage, { props, slots });
        expect(plain.text()).toContain('Controls · Button');
        expect(plain.find('[data-slot="family-tag"]').exists()).toBe(false);
        const tagged = mount(FamilyPage, { props: { ...props, tag: 'to port' }, slots });
        expect(tagged.find('[data-slot="family-tag"]').text()).toBe('to port');
    });

    it('prints a reading below 4.5 as a finding, and nothing above it', async () => {
        vi.mocked(readContrast).mockReturnValue({
            ratio: 3.21,
            text: '#888888',
            background: '#999999',
        });
        const low = mount(FamilyPage, { props, slots, attachTo: document.body });
        await flushPromises();
        expect(low.find('[data-slot="contrast-finding"]').text()).toMatch(
            /3\.21.*#888888.*#999999/,
        );
        low.unmount();

        vi.mocked(readContrast).mockReturnValue({
            ratio: 7,
            text: '#000000',
            background: '#ffffff',
        });
        const high = mount(FamilyPage, { props, slots, attachTo: document.body });
        await flushPromises();
        expect(high.find('[data-slot="contrast-finding"]').exists()).toBe(false);
        high.unmount();
    });

    it('says how many canvases it could not read, and that they are measured by hand', async () => {
        const page = mount(FamilyPage, {
            props,
            slots: { ...slots, states: '<canvas></canvas><canvas></canvas><canvas></canvas>' },
            attachTo: document.body,
        });
        await flushPromises();
        const line = page.find('[data-slot="contrast-canvas"]');
        expect(line.exists()).toBe(true);
        expect(line.text()).toMatch(/3 canvases/);
        expect(line.text()).toMatch(/no computed style/);
        expect(line.text()).toMatch(/by hand/);
        expect(line.classes()).toContain('text-foreground');
        page.unmount();
    });

    it('counts only the canvases inside the walked root, and says nothing without one', async () => {
        const stray = document.createElement('canvas');
        document.body.append(stray);
        const page = mount(FamilyPage, { props, slots, attachTo: document.body });
        await flushPromises();
        expect(page.find('[data-slot="contrast-canvas"]').exists()).toBe(false);
        page.unmount();
        stray.remove();
    });

    it('keeps one refused colour as one visible error, and still measures the rest', async () => {
        let calls = 0;
        vi.mocked(readContrast).mockImplementation(() => {
            calls += 1;
            if (calls === 1) throw new Error('cannot parse color(display-p3 1 0 0)');
            return { ratio: 2, text: '#111111', background: '#222222' };
        });
        const page = mount(FamilyPage, {
            props,
            slots: { ...slots, states: '<p>a</p><p>b</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(page.find('[data-slot="contrast-error"]').text()).toContain('display-p3');
        expect(page.findAll('[data-slot="contrast-finding"]').length).toBeGreaterThan(0);
        page.unmount();
    });

    it('counts the same refusal once, with how many elements it covers', async () => {
        vi.mocked(readContrast).mockImplementation(() => {
            throw new Error('cannot measure oklab(0.5 0.1 0.1 / 0.1)');
        });
        const page = mount(FamilyPage, {
            props,
            slots: { ...slots, states: '<p>a</p><p>b</p><p>c</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        const errors = page.findAll('[data-slot="contrast-error"]');
        expect(errors).toHaveLength(1);
        expect(errors[0]?.text()).toContain('oklab');
        expect(errors[0]?.text()).toMatch(/×\d+ elements/);
        page.unmount();
    });

    it('counts an element with no reading, so that it cannot pass as a pass', async () => {
        vi.mocked(readContrast).mockReturnValue(null);
        const page = mount(FamilyPage, {
            props,
            slots: { ...slots, states: '<p>a</p><p>b</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        const line = page.find('[data-slot="contrast-unread"]');
        expect(line.exists()).toBe(true);
        expect(line.text()).toMatch(/\d+ of \d+ readings/);
        expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);
        page.unmount();
    });

    /**
     * Almost everything an overlay family draws exists only after an interaction, and three of
     * them teleport their surface to `document.body`. Measured as the page rests, eight
     * families would ship unread while the panel reported a clean page — so a page may declare
     * the states it wants measured, and the walk drives them.
     */
    describe('a page-declared open state', () => {
        /** A panel the state puts on the page, with one element the instrument can fail. */
        function makePanel(text: string): HTMLElement {
            const panel = document.createElement('div');
            panel.innerHTML = `<p>${text}</p>`;

            return panel;
        }

        it('measures a surface that only exists while a state is open', async () => {
            vi.useFakeTimers();
            try {
                const panel = makePanel('Create “Spoke 31”');
                vi.mocked(readContrast).mockImplementation((el) =>
                    el === panel.firstElementChild
                        ? { ratio: 2.1, text: '#777777', background: '#888888' }
                        : null,
                );
                const openStates = [
                    {
                        name: 'list open',
                        // Inside the walked root. The host is found when the state is driven,
                        // not when it is declared: the first walk runs during `onMounted`,
                        // so `open()` is called before `mount()` has returned.
                        open: () =>
                            void document.querySelector('[data-testid="home"]')?.append(panel),
                        close: () => void panel.remove(),
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots: { ...slots, variants: '<div data-testid="home">v</div>' },
                    attachTo: document.body,
                });

                // The walk is not finished, and the panel says so rather than reporting clean.
                await vi.advanceTimersByTimeAsync(0);
                expect(page.text()).toContain('Measuring');

                await vi.advanceTimersByTimeAsync(400);
                const finding = page.find('[data-slot="contrast-finding"]');
                expect(finding.exists()).toBe(true);
                expect(finding.text()).toContain('list open');
                expect(finding.text()).toContain('2.10');
                expect(finding.text()).toContain('Spoke 31');
                // The flag survives the new awaits: only the closing window clears it.
                expect(page.text()).not.toContain('Measuring');
                expect(panel.isConnected).toBe(false);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        it('measures a surface portaled outside the page root', async () => {
            vi.useFakeTimers();
            try {
                const panel = makePanel('Teleported row');
                vi.mocked(readContrast).mockImplementation((el) =>
                    el === panel.firstElementChild
                        ? { ratio: 3.4, text: '#666666', background: '#777777' }
                        : null,
                );
                const openStates = [
                    {
                        name: 'dropdown open',
                        open: () => void document.body.append(panel),
                        close: () => void panel.remove(),
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                const finding = page.find('[data-slot="contrast-finding"]');
                expect(finding.exists()).toBe(true);
                expect(finding.text()).toContain('dropdown open');
                expect(finding.text()).toContain('3.40');
                expect(panel.isConnected).toBe(false);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * Measured on the running playground: walking the whole body took in the catalogue nav
         * and the appearance picker, which put **339 of 849** elements in the "No reading" count
         * and reported the picker's own `4.35` under three of the search select's state names.
         * Neither is evidence about the family, and a count that size is no signal at all. The
         * walk therefore takes the page itself plus the body subtrees that do **not** contain
         * it — which is what a portaled surface is — and leaves the application around it alone.
         */
        it('leaves the application shell around the page out of the walk', async () => {
            vi.useFakeTimers();
            try {
                const shell = document.createElement('div');
                shell.innerHTML = '<nav>Catalogue</nav>';
                document.body.append(shell);
                const host = document.createElement('div');
                shell.append(host);
                const portal = makePanel('Teleported row');
                // Only the shell's nav and the portal read badly, and they read differently, so
                // neither can hide inside the other's count.
                vi.mocked(readContrast).mockImplementation((el) => {
                    if (el.tagName === 'NAV') {
                        return { ratio: 2.2, text: '#111111', background: '#222222' };
                    }

                    return el === portal.firstElementChild
                        ? { ratio: 3.3, text: '#333333', background: '#444444' }
                        : null;
                });
                const openStates = [
                    {
                        name: 'list open',
                        open: () => void document.body.append(portal),
                        close: () => void portal.remove(),
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: host,
                });

                await vi.advanceTimersByTimeAsync(400);
                // The portal beside the page is read; the nav wrapped around it is not.
                const text = page.findAll('[data-slot="contrast-finding"]').map((f) => f.text());
                expect(text.some((t) => t.includes('3.30'))).toBe(true);
                expect(text.some((t) => t.includes('Catalogue') || t.includes('2.20'))).toBe(false);
                page.unmount();
                shell.remove();
            } finally {
                vi.useRealTimers();
            }
        });

        it('closes every state it opened, even when a reading throws', async () => {
            vi.useFakeTimers();
            try {
                const refused = makePanel('one');
                vi.mocked(readContrast).mockImplementation((el) => {
                    if (el === refused.firstElementChild) {
                        throw new Error('cannot parse color(display-p3 1 0 0)');
                    }

                    return null;
                });
                const closed: string[] = [];
                const openStates = [
                    {
                        name: 'refusing open',
                        open: () => void document.body.append(refused),
                        close: () => {
                            closed.push('refusing open');
                            refused.remove();
                        },
                    },
                    {
                        name: 'broken open',
                        open: () => {
                            throw new Error('the trigger has gone');
                        },
                        close: () => void closed.push('broken open'),
                    },
                    {
                        name: 'last open',
                        open: () => undefined,
                        close: () => void closed.push('last open'),
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(800);
                // Every state closed, in order, and the sequence ran past the broken one.
                expect(closed).toEqual(['refusing open', 'broken open', 'last open']);
                expect(refused.isConnected).toBe(false);
                const errors = page.findAll('[data-slot="contrast-error"]').map((e) => e.text());
                expect(
                    errors.some((t) => t.includes('refusing open') && t.includes('display-p3')),
                ).toBe(true);
                expect(
                    errors.some(
                        (t) => t.includes('broken open') && t.includes('the trigger has gone'),
                    ),
                ).toBe(true);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * Measured on the running playground, with two appearance changes 200ms apart: the
         * panel published `#e6eef0 on #ffffff` at **1.18** for a control whose ink was neither
         * of those themes'. Driving a state moves focus and restarts `transition-colors` on
         * the control it touched, so the walk perturbs the page it is about to read — and the
         * read that follows a re-arm starts with the resting page, on the frame the closing
         * transition started. The published figure was therefore always the one taken right
         * after the walk's own last `close()`.
         */
        it('lets a scroll a close started land before it opens the next state', async () => {
            vi.useFakeTimers();
            try {
                const opened: string[] = [];
                const openStates: OpenState[] = [
                    { name: 'first', open: () => void opened.push('first'), close: () => {} },
                    { name: 'second', open: () => void opened.push('second'), close: () => {} },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                // The first state opens in the mount's synchronous prefix, is read a frame and
                // a cushion later, and is closed there. The second may not follow in that same
                // tick: a close hands focus back to its trigger, an off-screen trigger is
                // scrolled into view, and the scroll **event** lands a frame later — on top of
                // whatever the next state has opened by then, which reka dismisses.
                await vi.advanceTimersByTimeAsync(FRAME_MS + SETTLE_CUSHION_MS + 8);
                expect(opened).toEqual(['first']);

                await vi.advanceTimersByTimeAsync(FRAME_MS);

                expect(opened).toEqual(['first', 'second']);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        it('settles after its own closing before it reads the resting page again', async () => {
            vi.useFakeTimers();
            try {
                const SETTLED = { ratio: 9, text: '#000000', background: '#ffffff' };
                const MIDWAY = { ratio: 1.18, text: '#e6eef0', background: '#ffffff' };
                let painted = SETTLED;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(150);
                const openStates = [
                    {
                        name: 'first open',
                        open: () => undefined,
                        // Closing restarts a transition, and its end re-arms the window while
                        // the walk is still in the middle of the next state. The heading is
                        // found in the document, because the first walk is already under way
                        // by the time `mount()` has returned a wrapper to ask.
                        close: () =>
                            void document
                                .querySelector('h2')
                                ?.dispatchEvent(new Event('transitionend', { bubbles: true })),
                    },
                    {
                        name: 'second open',
                        open: () => undefined,
                        close: () => {
                            painted = MIDWAY;
                            setTimeout(() => {
                                painted = SETTLED;
                            }, 150);
                        },
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });
                // The mount walk is over and nothing is transitioning any more.
                await vi.advanceTimersByTimeAsync(2000);
                expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);

                applyThemeName('graphite', 'brix.theme');
                await vi.advanceTimersByTimeAsync(6000);

                // The re-read waited for the closing transition instead of reading through it.
                expect(page.html()).not.toContain('1.18');
                expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * `remeasure()` runs synchronously inside the appearance event, and everything that
         * re-arms the read — `readable`, `watchUntil`, `arm()` — is set in an animation frame
         * **after** it. A walk whose tail falls in that gap called `closeWindow()`, whose
         * `stopSettling()` cancelled that very frame and removed the listeners it had just
         * attached. `arm()` is reachable only from the cancelled callback or from a listener
         * that is gone, so the switch was dropped whole: the previous appearance's figures
         * stood, with no placeholder and no further read. The mount walk always takes this
         * branch, because `onMounted` leaves `watchUntil` at 0.
         */
        it('does not drop an appearance change that lands in a walk’s tail', async () => {
            vi.useFakeTimers();
            try {
                const BEFORE = { ratio: 9, text: '#000000', background: '#ffffff' };
                const AFTER = { ratio: 3.9, text: '#888888', background: '#999999' };
                let painted = BEFORE;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(0);
                let switched = false;
                const openStates = [
                    {
                        name: 'list open',
                        open: () => undefined,
                        // The last thing the walk does before its tail, so the switch lands in
                        // the gap between `remeasure()` and the frame that arms it.
                        close: () => {
                            if (switched) return;
                            switched = true;
                            painted = AFTER;
                            applyThemeName('graphite', 'brix.theme');
                        },
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(8000);
                expect(page.find('[data-slot="contrast-finding"]').text()).toContain('3.90');
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The count alone said "9 of 150 … That is not a pass" and named nothing, so the one
         * thing a reader needs — whether a surface of the *family* went unread — could not be
         * got out of it. It is the disabled form: `readContrast` refuses any element with
         * `opacity !== 1` above it, and a disabled option row exists only while a state is
         * open, which makes it a family surface this walk reaches and cannot read.
         */
        it('names the elements that produced no reading, with the state that reached them', async () => {
            vi.useFakeTimers();
            try {
                const panel = makePanel('Lena Fischer');
                vi.mocked(readContrast).mockImplementation((el) =>
                    el === panel.firstElementChild
                        ? null
                        : { ratio: 9, text: '#000000', background: '#ffffff' },
                );
                const openStates = [
                    {
                        name: 'list open',
                        open: () => void document.body.append(panel),
                        close: () => void panel.remove(),
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                const line = page.find('[data-slot="contrast-unread"]').text();
                expect(line).toMatch(/\d+ of \d+ readings/);
                expect(line).toContain('list open');
                expect(line).toContain('Lena Fischer');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * Found by reading the named unread line on `/select`: reka injects a `<style>` into
         * the portal it teleports to the body, and a `<style>` holds a text node, so the walk
         * counted it as an element that paints text and could not be read. Nothing in a
         * `<style>` is painted, and a line about one is noise in the one place that has to
         * stay readable.
         */
        it('does not count an element whose text is never painted', async () => {
            vi.useFakeTimers();
            try {
                const portal = document.createElement('div');
                portal.innerHTML = '<style>.x { color: red }</style><p>A row</p>';
                vi.mocked(readContrast).mockReturnValue(null);
                const openStates = [
                    {
                        name: 'list open',
                        open: () => void document.body.append(portal),
                        close: () => void portal.remove(),
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                const line = page.find('[data-slot="contrast-unread"]').text();
                expect(line).toContain('A row');
                expect(line).not.toContain('style');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * An `open()` that silently does nothing — a trigger whose id has moved, a panel that
         * refuses to mount — leaves the walk reading the resting page, labelling what it finds
         * with that state's name and publishing clean. Six later tasks hand-write this contract
         * against components they have just ported, so the instrument says so itself rather
         * than trusting each of them to throw.
         */
        it('refuses a state that opened nothing', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                const openStates = [
                    { name: 'list open', open: () => undefined, close: () => undefined },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                const error = page.find('[data-slot="contrast-error"]');
                expect(error.exists()).toBe(true);
                expect(error.text()).toContain('list open');
                expect(error.text()).toMatch(/opened nothing/);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        it('takes the readings of a state that declares it adds no element, with no refusal', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                const openStates = [
                    {
                        name: 'drag accent',
                        open: () => undefined,
                        close: () => undefined,
                        addsNoElement: true,
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                expect(page.find('[data-slot="contrast-error"]').exists()).toBe(false);
                expect(page.find('[data-slot="contrast-measured"]').text()).toContain(
                    '1 declared state',
                );
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * `measuring` can be cleared only by `closeWindow()`, which the walk reaches at its
         * tail — so anything that keeps the walk from its tail sticks the panel on
         * "Measuring…" for good. An `open()` whose promise settles on a user's answer is the
         * natural shape for a confirm prompt, and it never settles at all.
         */
        it('gives up on a state that never opens, instead of measuring for ever', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                const openStates = [
                    {
                        name: 'prompt open',
                        open: () => new Promise<void>(() => {}),
                        close: () => undefined,
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(30000);
                expect(page.text()).not.toContain('Measuring');
                const error = page.find('[data-slot="contrast-error"]');
                expect(error.text()).toContain('prompt open');
                expect(error.text()).toMatch(/not opened/);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The same page with **two** hanging states, which is what makes the generation check
         * load-bearing rather than a second belt. A walk is not bounded by the watch window:
         * two deadlines are 4000ms against a window of 3000, so the tail runs **past**
         * `watchUntil`, takes `left <= 0` and calls `closeWindow()` directly — no timer for
         * the new `remeasure()`'s `stopSettling()` to have cleared, the newer generation's
         * listeners stripped and its frame cancelled, and the pending `stale` already
         * discarded by the loop's own condition. Only the generation check stops it.
         *
         * The switch is made after an `await` rather than before the never-settling promise:
         * the first walk's `open()` is called synchronously inside `onMounted`, which is
         * before `subscribeAppearance` has been registered, so a switch made there notifies
         * nobody and the re-measure under test never happens at all.
         */
        it('hands the window over when two hanging states outlast it', async () => {
            vi.useFakeTimers();
            try {
                const BEFORE = { ratio: 9, text: '#000000', background: '#ffffff' };
                const AFTER = { ratio: 3.9, text: '#888888', background: '#999999' };
                let painted = BEFORE;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(0);
                let switched = false;
                const hang = () => new Promise<void>(() => {});
                const openStates = [
                    {
                        name: 'first prompt',
                        open: async () => {
                            await Promise.resolve();
                            if (!switched) {
                                switched = true;
                                painted = AFTER;
                                applyThemeName('graphite', 'brix.theme');
                            }

                            return hang();
                        },
                        close: () => undefined,
                    },
                    { name: 'second prompt', open: hang, close: () => undefined },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(30000);
                // The appearance that arrived mid-walk was read, not closed out from under.
                expect(page.find('[data-slot="contrast-finding"]').text()).toContain('3.90');
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * `settle` carried two meanings — the armed read and the pending close — and the tail
         * assigned the close into it without clearing what was there. The displaced timer kept
         * running untracked, so `stopSettling()` could no longer reach it: a later appearance
         * change cleared the slot, attached its listeners and scheduled its frame, and then the
         * orphan fired, withdrew `measuring` and cancelled that frame and those listeners.
         * Nothing re-armed, and because the re-measure had just emptied the three lists the
         * panel's own `v-if` went false — the instrument went silent on a page it never read.
         */
        it('cancels its close timer instead of leaving one running untracked', async () => {
            vi.useFakeTimers();
            try {
                const BEFORE = { ratio: 9, text: '#000000', background: '#ffffff' };
                const AFTER = { ratio: 3.9, text: '#888888', background: '#999999' };
                let painted = BEFORE;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(0);
                let closes = 0;
                const openStates = [
                    {
                        name: 'list open',
                        open: () => undefined,
                        // One `transitionend` inside the first window arms a read that the tail
                        // then displaces in the slot. A real close does this by itself: it
                        // moves focus back to the trigger and restarts its `transition-colors`.
                        close: () => {
                            closes += 1;
                            if (closes === 2) {
                                document
                                    .querySelector('h2')
                                    ?.dispatchEvent(new Event('transitionend', { bubbles: true }));
                            }
                        },
                    },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });
                await vi.advanceTimersByTimeAsync(500);

                // Window one: two walks reach their tail inside it, so two close timers exist.
                applyThemeName('graphite', 'brix.theme');
                // Taken from the component's own constant, not from a copy of it: hard-coded,
                // this alignment was silently right at one value of the window and a false
                // green either side of it.
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS - 10);

                // Window two, opened ten milliseconds before window one ends — inside the frame
                // the orphan fires in, which is the variant that takes the panel away.
                painted = AFTER;
                applyThemeName('kingfisher', 'brix.theme');
                await vi.advanceTimersByTimeAsync(20000);

                expect(page.find('[data-slot="contrast-panel"]').exists()).toBe(true);
                expect(page.find('[data-slot="contrast-finding"]').text()).toContain('3.90');
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The "opened nothing" guard compared a host-only resting set against a walk that also
         * takes the body, so one text element beside the page — an app-level portal target that
         * is always mounted, a dev overlay — made it vacuous for every state in the pass.
         */
        it('refuses a state that opened nothing even with text already beside the page', async () => {
            vi.useFakeTimers();
            const squatter = document.createElement('div');
            squatter.innerHTML = '<p>An always-mounted portal target</p>';
            document.body.append(squatter);
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                const openStates = [
                    { name: 'list open', open: () => undefined, close: () => undefined },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                const error = page.find('[data-slot="contrast-error"]');
                expect(error.exists()).toBe(true);
                expect(error.text()).toContain('list open');
                expect(error.text()).toMatch(/opened nothing/);
                page.unmount();
            } finally {
                squatter.remove();
                vi.useRealTimers();
            }
        });

        /** And the worst case: the baseline went vacuous exactly when something was wrong. */
        it('refuses a later state that opened nothing after an earlier one failed to close', async () => {
            vi.useFakeTimers();
            // Outside the `try`, and taken away in the `finally`: a body-level element that
            // paints text joins the per-state baseline of every test after this one, so left
            // behind by one failing assertion it would cascade "opened nothing" through the file.
            const stuck = makePanel('Left open');
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                const openStates = [
                    {
                        name: 'first open',
                        open: () => void document.body.append(stuck),
                        // Opens a surface and never takes it away again.
                        close: () => undefined,
                    },
                    { name: 'second open', open: () => undefined, close: () => undefined },
                ];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(600);
                const errors = page.findAll('[data-slot="contrast-error"]').map((e) => e.text());
                expect(
                    errors.some((t) => t.includes('second open') && /opened nothing/.test(t)),
                ).toBe(true);
                page.unmount();
            } finally {
                stuck.remove();
                vi.useRealTimers();
            }
        });

        /**
         * Measured on the running playground, on a page whose trigger is an `outline` button:
         * a dark-to-light switch published **`Contrast 1.04 — #fafafa on #ffffff (×5)`** and
         * left it standing — the previous appearance's ink against the new appearance's ground,
         * a pairing neither theme ships. It reproduced in one switch of five, and in two of six
         * for the confirm-dialog port.
         *
         * The cause is not the floor's element set, which is right: `settleDelay` walks
         * `parentElement` to `<html>`, the same chain `backgroundUnder` walks for the ground.
         * It is that **the floor is wall-clock and the transition is not.** In a backgrounded
         * pane a declared 150ms transition took **2061ms**, with frames at ~64ms and timers
         * throttled to about a second, so the walk itself outlived the 3000ms window — and the
         * correction the late `transitionend` had asked for was then discarded by the loop's own
         * `Date.now() < watchUntil`, with the tail closing the window over the transient figure.
         *
         * So a late transition now extends the window it exists to be caught by.
         */
        it('does not leave a transient figure standing when the walk outlasts the window', async () => {
            vi.useFakeTimers();
            try {
                const TRANSIENT = { ratio: 1.04, text: '#fafafa', background: '#ffffff' };
                const FINAL = { ratio: 9, text: '#0a0a0a', background: '#ffffff' };
                let painted = FINAL;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(150);
                // The walk has to end **after** the window and **before** the deadline the
                // extension buys. Both ends are load-bearing, and the inequality is the thing
                // to keep true when a constant moves:
                //
                //     SETTLE_WINDOW_MS < states x (hold + settle) <= (1 + EXTEND_AT) x SETTLE_WINDOW_MS
                //     hold  <=  STATE_DEADLINE_MS x 0.9
                //
                // `settle` is in there because the walk spends one per state — a frame plus
                // `settleDelay` plus the cushion — and `states x hold` alone is **necessary but
                // not sufficient**. At today's constants the margin absorbs it (4,146 against
                // 4,800), so the omission costs nothing today and would cost a round the first
                // time `STATE_DEADLINE_MS` shrinks enough for the deadline to bind hard. Both
                // bounds are asserted below rather than trusted, so a constant that invalidates
                // the construction fails on the inequality and not on the behaviour.
                //
                // Short of the lower bound the window never runs out and there is nothing for
                // the fix to rescue; past the upper one the walk outlives the *extended*
                // deadline too, and the case goes red **with the fix present**. The second
                // line is separate: a state that is given up on stops holding the walk open at
                // all, so a hold at or above the deadline tests nothing.
                //
                // `ceil(window / hold)` over a `hold` fixed to the deadline satisfied only the
                // first line — it overshoots the window by up to `hold - 1` and nothing
                // measured that against what the extension buys, so at SETTLE_WINDOW_MS = 2000
                // it failed the fixed page. This is the fourth time that shape has cost a
                // round in this file, and the cost is always the same: the next person to move
                // a constant meets a red test and re-sizes the states instead of suspecting
                // production. So `hold` is derived from the window as well as the deadline —
                // `floor + 1` is strictly past the window, and two thirds of `EXTEND_AT` keeps
                // the overshoot (and the one settle per state the walk also spends, 182ms
                // here) inside what the event buys.
                //
                //   window | hold | states | the walk | bounds
                //   ------ | ---- | ------ | -------- | -------------
                //     2000 |  800 |      3 |     2946 | 2000 .. 3200
                //     3000 | 1200 |      3 |     4146 | 3000 .. 4800
                //     6000 | 1800 |      4 |     7928 | 6000 .. 9600
                const EXTEND_AT = 0.6;
                const hold = Math.min(
                    STATE_DEADLINE_MS * 0.9,
                    SETTLE_WINDOW_MS * EXTEND_AT * (2 / 3),
                );
                const slow = () =>
                    new Promise<void>((resolve) => {
                        setTimeout(resolve, hold);
                    });
                const states = Math.floor(SETTLE_WINDOW_MS / hold) + 1;
                // What the walk spends per state besides the hold: one animation frame, what
                // `settleDelay` is mocked to above, and the cushion. The frame is in the
                // arithmetic and not only in this sentence — leaving it in the prose alone
                // would be the same shape as the omission this sizing exists to fix, one order
                // smaller: at today's window it adds 48ms to 4,146 against an upper bound of
                // 4,800.
                const settle = FRAME_MS + 150 + SETTLE_CUSHION_MS;
                expect(states * (hold + settle)).toBeGreaterThan(SETTLE_WINDOW_MS);
                expect(states * (hold + settle)).toBeLessThanOrEqual(
                    SETTLE_WINDOW_MS * (1 + EXTEND_AT),
                );
                const openStates = Array.from({ length: states }, (_, i) => ({
                    name: `state ${i}`,
                    open: slow,
                    close: () => undefined,
                }));
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS * 3);

                // The switch. The ground is final at once — the page's own background declares
                // no transition — while the ink does not move until its transition ends, which
                // on a throttled page is long after the computed floor.
                painted = TRANSIENT;
                // Inside the window, which is the whole point: this is the event the window
                // exists to be extended by.
                setTimeout(
                    () => {
                        painted = FINAL;
                        document
                            .querySelector('h2')
                            ?.dispatchEvent(new Event('transitionend', { bubbles: true }));
                    },
                    Math.round(SETTLE_WINDOW_MS * EXTEND_AT),
                );
                applyThemeName('graphite', 'brix.theme');

                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS * 3);
                expect(page.html()).not.toContain('1.04');
                expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The case the window extension above cannot reach, and the one that actually
         * reproduced: measured in a backgrounded pane, every one of the 45 `transitionend`
         * events arrived at **3140ms** — *after* a 3000ms window had already closed — so there
         * was no late event inside the window to extend it with. A wall-clock estimate of when
         * a throttled page has settled is wrong by twenty times, in both directions at once,
         * and no arithmetic over declared durations fixes that. The page is asked instead.
         */
        it('waits for the page to say its colours have stopped moving', async () => {
            vi.useFakeTimers();
            try {
                const TRANSIENT = { ratio: 1.47, text: '#e9ecee', background: '#c3c4c6' };
                const FINAL = { ratio: 9, text: '#161a1c', background: '#ffffff' };
                let painted = FINAL;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(150);
                const page = mount(FamilyPage, {
                    props,
                    slots,
                    attachTo: document.body,
                });
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS * 2);

                // The switch, and a transition that runs on far past the window — with no event
                // inside it, which is what the measured page did.
                painted = TRANSIENT;
                vi.mocked(stillSettling).mockReturnValue(true);
                setTimeout(() => {
                    painted = FINAL;
                    vi.mocked(stillSettling).mockReturnValue(false);
                }, SETTLE_WINDOW_MS * 3);
                applyThemeName('graphite', 'brix.theme');

                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS * 2);
                expect(page.html()).not.toContain('1.47');
                expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The close timer the window extension cannot reach. A tail that finds the page quiet
         * arms `closing` for the rest of the window; a `transitionend` then extends the window
         * and arms a read; that read finds the page moving again and only postpones, so no walk
         * runs and no tail clears the armed timer. It fires at the **old** deadline, takes the
         * placeholder down and strips the listeners, and the figure read before that transition
         * had finished stands as final. When that figure passes and the settled page would not,
         * it is a false all-clear — which is why this asserts the settled figure, not just that
         * the window stayed open.
         */
        it('does not let an armed close fire inside a window that has been extended', async () => {
            vi.useFakeTimers();
            try {
                const EARLY = { ratio: 9, text: '#000000', background: '#ffffff' };
                const SETTLED = { ratio: 3.2, text: '#8a8a8a', background: '#ffffff' };
                let painted = EARLY;
                vi.mocked(readContrast).mockImplementation(() => painted);
                vi.mocked(settleDelay).mockReturnValue(150);
                const page = mount(FamilyPage, { props, slots, attachTo: document.body });
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS * 2);

                // The first read finds the page quiet, so its tail arms a close for the rest
                // of the window. Then a transition ends inside that window and the page starts
                // moving again — the read it arms can only postpone.
                setTimeout(
                    () => {
                        painted = SETTLED;
                        vi.mocked(stillSettling).mockReturnValue(true);
                        document
                            .querySelector('h2')
                            ?.dispatchEvent(new Event('transitionend', { bubbles: true }));
                    },
                    Math.round(SETTLE_WINDOW_MS / 3),
                );
                // Quiet again only after the armed close was due to fire.
                setTimeout(() => {
                    vi.mocked(stillSettling).mockReturnValue(false);
                }, SETTLE_WINDOW_MS * 2);
                applyThemeName('graphite', 'brix.theme');

                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS * 3);
                // The page was read after it stopped moving, not before.
                expect(page.find('[data-slot="contrast-finding"]').text()).toContain('3.20');
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /** And the ceiling, so that waiting for quiet can never become waiting for ever. */
        it('stops waiting at the limit when the colours never stop moving', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                vi.mocked(settleDelay).mockReturnValue(150);
                const page = mount(FamilyPage, { props, slots, attachTo: document.body });
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS * 2);

                // Never goes quiet: a looping colour, or a browser that never finishes.
                vi.mocked(stillSettling).mockReturnValue(true);
                applyThemeName('graphite', 'brix.theme');

                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS - SETTLE_WINDOW_MS);
                expect(page.text()).toContain('Measuring');

                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS);
                expect(page.text()).not.toContain('Measuring');
                // And what stands in its place is a refusal, not a figure read mid-animation:
                // an instrument whose claim is that its number can be believed has to be able
                // to say it did not get one.
                // `contrast-abandoned`, not `contrast-error`: the ceiling means *no figure was
                // taken at all*, where a `contrast-error` is one element of a standing walk. The
                // two shared a slot and a heading, and this one renders as "the page".
                const error = page.find('[data-slot="contrast-abandoned"]');
                expect(error.exists()).toBe(true);
                expect(error.text()).toMatch(/still moving/i);
                expect(page.find('[data-slot="contrast-error"]').exists()).toBe(false);
                expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The ceiling test above is the one shape where the defect below cannot be seen: it
         * makes the page move from the **first** poll, so `due()` never reaches `walk()`, no
         * tail ever runs, and no close is ever armed. These two drive the other shape — a
         * first read on a quiet page, so a close *is* armed, and only then the colours start
         * moving and never stop.
         *
         * `closeWindow` consulted `watchUntil` and nothing else. Both writers clamp it to
         * `watchLimit`, so at the ceiling `left` is exactly 0: the armed close fired, took
         * `measuring` down over the figure read **before** the transitions started, and
         * `stopSettling()` cancelled the 32ms poll that is the only route to the refusal. With
         * a clean early figure that is a false all-clear of the worst kind — a page that never
         * stopped moving reporting "none below 4.5".
         */
        it('refuses at the ceiling rather than closing over the figure read before it', async () => {
            vi.useFakeTimers();
            try {
                // Clean, and read before anything moved: exactly the figure that must not be
                // allowed to stand as this window's answer.
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                vi.mocked(settleDelay).mockReturnValue(150);
                const page = mount(FamilyPage, { props, slots, attachTo: document.body });
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS * 2);

                applyThemeName('graphite', 'brix.theme');
                // The first read lands on a quiet page, so this walk's tail arms a close for
                // the rest of the window — the timer the defect lives in.
                await vi.advanceTimersByTimeAsync(Math.round(SETTLE_WINDOW_MS / 3));
                expect(page.text()).toContain('Measuring');

                // Only now do the colours start moving, and they never stop.
                vi.mocked(stillSettling).mockReturnValue(true);
                document
                    .querySelector('h2')
                    ?.dispatchEvent(new Event('transitionend', { bubbles: true }));

                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS * 2);
                const error = page.find('[data-slot="contrast-abandoned"]');
                expect(error.exists()).toBe(true);
                expect(error.text()).toMatch(/still moving/i);
                // And the clean reading is not presented as the answer.
                expect(page.find('[data-slot="contrast-measured"]').exists()).toBe(false);
                expect(page.text()).not.toContain('Measuring');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The same ceiling, reached while a walk is in flight. `walk()` holds a lock and
         * `waitForQuiet()` did not look at it, so the refusal could fire from the poll
         * mid-walk: it empties the lists, withdraws `measuring` and strips the listeners, and
         * then the walk's next `publish()` writes straight over it — which breaks the
         * invariant that only the walk which did the walking closes the window. What the
         * reader sees is the placeholder coming down while the walk is still walking, which is
         * the false all-clear this panel has already had once by another route.
         *
         * The sample in the middle is the whole test: at the end both answers agree, because
         * the walk's own tail asks again with `walking` false and refuses there.
         */
        it('does not let the ceiling refuse a window out from under a running walk', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                vi.mocked(settleDelay).mockReturnValue(150);
                // Each state holds for as long as it can without being given up on, and there
                // are enough of them that the walk is still walking well past the ceiling:
                // states x hold > SETTLE_LIMIT_MS, by half a ceiling's worth of margin.
                const hold = STATE_DEADLINE_MS * 0.9;
                const panel = document.createElement('div');
                panel.innerHTML = '<p>A row</p>';
                const openStates = Array.from(
                    { length: Math.ceil((SETTLE_LIMIT_MS * 1.5) / hold) },
                    (_, i) => ({
                        name: `state ${i}`,
                        open: () =>
                            new Promise<void>((resolve) => {
                                document.body.append(panel);
                                setTimeout(resolve, hold);
                            }),
                        close: () => void panel.remove(),
                    }),
                );
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });
                // The mount walk is long; let it finish before the switch under test.
                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS * 3);
                expect(page.text()).not.toContain('Measuring');

                applyThemeName('graphite', 'brix.theme');
                // Quiet at the first read, so the walk starts; moving from then on, so the
                // poll runs for the whole length of the walk and reaches the ceiling inside it.
                await vi.advanceTimersByTimeAsync(Math.round(SETTLE_WINDOW_MS / 3));
                vi.mocked(stillSettling).mockReturnValue(true);
                document
                    .querySelector('h2')
                    ?.dispatchEvent(new Event('transitionend', { bubbles: true }));

                // Past the ceiling, with the walk still walking.
                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS);
                expect(page.text()).toContain('Measuring');
                expect(
                    page
                        .findAll('[data-slot="contrast-abandoned"]')
                        .some((e) => /still moving/i.test(e.text())),
                ).toBe(false);

                // And the walk's own tail refuses, which is where that answer belongs.
                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS * 4);
                expect(page.text()).not.toContain('Measuring');
                expect(
                    page
                        .findAll('[data-slot="contrast-abandoned"]')
                        .some((e) => /still moving/i.test(e.text())),
                ).toBe(true);
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /**
         * The twelfth defect, and the asymmetry that produced it: the `walking` guard above was
         * added so a **refusal** cannot be published mid-walk, and the panel's "Measured —"
         * line was added in the same change so a **pass** can be.
         *
         * `closeWindow` lands mid-walk by design and `measuring` is the only flag it clears, so
         * the panel could announce a reading count taken before the walk had opened any of its
         * states — under a scope naming every state the page declares, with "none below 4.5"
         * after it. The route needs no refusal and no ceiling: a short walk's tail arms the
         * close with time left, a `transitionend` then arms a read that starts a **long** walk,
         * and the armed close chases the extended deadline to its end and fires there, on a
         * page that is perfectly quiet, with that walk still walking.
         *
         * Self-correcting at that walk's tail, as the refusal is: at the end both answers agree
         * and the count is whole. The sample in the middle is the test.
         */
        it('does not announce a pass while the walk that would justify it is still walking', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                vi.mocked(settleDelay).mockReturnValue(0);
                // The mount walk and the first walk after the switch are quick, so that first
                // walk's tail arms a close with most of the window still to run. Everything
                // after that holds for as long as a state can without being given up on, which
                // is what makes the next walk outlive the deadline the close is chasing.
                const hold = STATE_DEADLINE_MS * 0.9;
                let opens = 0;
                const panel = document.createElement('div');
                panel.innerHTML = '<p>A row</p>';
                const openStates = ['first', 'second'].map((name) => ({
                    name: `${name} open`,
                    open: () =>
                        new Promise<void>((resolve) => {
                            opens += 1;
                            document.body.append(panel);
                            setTimeout(resolve, opens <= 4 ? 100 : hold);
                        }),
                    close: () => void panel.remove(),
                }));
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });
                await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS);
                expect(page.text()).not.toContain('Measuring');

                // One transition, a third of the way into the window: it extends the deadline
                // and arms the read that starts the long walk, and it does not touch the close
                // the first walk's tail has already armed.
                const event = Math.round(SETTLE_WINDOW_MS / 3);
                setTimeout(() => {
                    document
                        .querySelector('h2')
                        ?.dispatchEvent(new Event('transitionend', { bubbles: true }));
                }, event);
                applyThemeName('graphite', 'brix.theme');

                // Where the two moments fall, measured from the switch, and the inequality the
                // sample depends on. The armed close chases the extended deadline and fires
                // there; the walk the event armed starts a cushion later and runs a settle plus
                // one hold-and-settle per state. The sample has to land between them, so the
                // long walk must outlive the deadline — asserted rather than assumed, because
                // this is the fifth shape in this file to be sized against a moving constant:
                //
                //     settle + states x (hold + settle)  >  SETTLE_WINDOW_MS - settle
                const settle = SETTLE_CUSHION_MS;
                const closes = event + SETTLE_WINDOW_MS;
                const walkEnds = event + settle + openStates.length * (hold + settle);
                expect(walkEnds).toBeGreaterThan(closes);
                await vi.advanceTimersByTimeAsync(Math.round((closes + walkEnds) / 2));
                expect(page.find('[data-slot="contrast-measured"]').exists()).toBe(false);
                expect(page.text()).toContain('Measuring');

                // And the walk's own tail does publish, with the whole count under it.
                await vi.advanceTimersByTimeAsync(SETTLE_LIMIT_MS);
                const measured = page.find('[data-slot="contrast-measured"]').text();
                expect(measured).toContain('2 declared states');
                expect(measured).toContain('none below 4.5');
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });

        /** The same stranding, by the other route: a throw past the per-state guards. */
        it('closes the window when the walk itself throws', async () => {
            vi.useFakeTimers();
            try {
                vi.mocked(readContrast).mockReturnValue({
                    ratio: 9,
                    text: '#000000',
                    background: '#ffffff',
                });
                // The only throw that reaches the walk's own tail is one from outside the
                // per-state `try`, which is what driving the list of states is.
                const openStates = {
                    [Symbol.iterator]() {
                        throw new Error('the state list is broken');
                    },
                } as unknown as OpenState[];
                const page = mount(FamilyPage, {
                    props: { ...props, openStates },
                    slots,
                    attachTo: document.body,
                });

                await vi.advanceTimersByTimeAsync(400);
                expect(page.text()).not.toContain('Measuring');
                expect(page.find('[data-slot="contrast-error"]').text()).toContain(
                    'the state list is broken',
                );
                page.unmount();
            } finally {
                vi.useRealTimers();
            }
        });
    });

    /**
     * The defect this pins, which a re-measure one animation frame after the switch had:
     * the page re-read the colours about 16ms in, mid-interpolation, and published the
     * result. On the running playground that meant kingfisher's 4.11 shown under graphite,
     * and the same real 4.11 hidden on the way back into kingfisher.
     *
     * The transition is simulated rather than run: jsdom interpolates nothing, so the
     * painted colours here change on a timer of the same length the stylesheet declares.
     */
    it('re-measures once the transitions have finished, not mid-switch', async () => {
        vi.useFakeTimers();
        try {
            const BEFORE = { ratio: 4.11, text: '#e30117', background: '#fce6e8' };
            const AFTER = { ratio: 4.3, text: '#b3261e', background: '#f6e7e7' };
            let painted = BEFORE;
            vi.mocked(readContrast).mockImplementation(() => painted);
            // What `transition-colors`/`transition-all` declare: Tailwind's default 150ms.
            vi.mocked(settleDelay).mockReturnValue(150);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);
            expect(page.find('[data-slot="contrast-finding"]').text()).toContain('#e30117');

            // The switch: the root's attributes change now, the colours arrive 150ms later.
            setTimeout(() => {
                painted = AFTER;
            }, 150);
            applyThemeName('graphite', 'brix.theme');

            await vi.advanceTimersByTimeAsync(1000);
            const finding = page.find('[data-slot="contrast-finding"]');
            expect(finding.exists()).toBe(true);
            expect(finding.text()).toContain('#b3261e');
            expect(page.html()).not.toContain('#e30117');
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    /**
     * The other half: a transition that is still running when the computed floor expires.
     * A browser throttling a page's rendering advances its animations in bursts, and the
     * colours of a 150ms transition were still the previous theme's 800ms after the switch
     * in a backgrounded preview pane. The event, not the clock, is what ends it there.
     */
    it('lets a transition that ends after the floor correct the figure', async () => {
        vi.useFakeTimers();
        try {
            const BEFORE = { ratio: 4.11, text: '#e30117', background: '#fce6e8' };
            const AFTER = { ratio: 4.3, text: '#b3261e', background: '#f6e7e7' };
            let painted = BEFORE;
            vi.mocked(readContrast).mockImplementation(() => painted);
            // Nothing declares a transition, so the floor is the cushion alone.
            vi.mocked(settleDelay).mockReturnValue(0);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);

            // The colours arrive long after the floor, announced by the event that ends them.
            setTimeout(() => {
                painted = AFTER;
                page.find('h2').element.dispatchEvent(
                    new Event('transitionend', { bubbles: true }),
                );
            }, 800);
            applyThemeName('graphite', 'brix.theme');

            await vi.advanceTimersByTimeAsync(2000);
            expect(page.find('[data-slot="contrast-finding"]').text()).toContain('#b3261e');
            expect(page.html()).not.toContain('#e30117');
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    /**
     * Between an appearance change and the end of the settle, the panel used to keep the
     * previous appearance's figures with nothing marking them provisional. It says so instead.
     */
    it('says it is measuring rather than showing the previous appearance figures', async () => {
        vi.useFakeTimers();
        try {
            const BEFORE = { ratio: 4.11, text: '#e30117', background: '#fce6e8' };
            vi.mocked(readContrast).mockImplementation(() => BEFORE);
            vi.mocked(settleDelay).mockReturnValue(150);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);
            expect(page.text()).toContain('4.11');

            applyThemeName('graphite', 'brix.theme');
            await vi.advanceTimersByTimeAsync(50);

            expect(page.text()).toContain('Measuring');
            expect(page.text()).not.toContain('4.11');
            expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('publishes the new figures once the colours have settled', async () => {
        vi.useFakeTimers();
        try {
            const BEFORE = { ratio: 4.11, text: '#e30117', background: '#fce6e8' };
            const AFTER = { ratio: 4.3, text: '#b3261e', background: '#f6e7e7' };
            let painted = BEFORE;
            vi.mocked(readContrast).mockImplementation(() => painted);
            vi.mocked(settleDelay).mockReturnValue(150);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);
            setTimeout(() => {
                painted = AFTER;
            }, 150);
            applyThemeName('graphite', 'brix.theme');
            await vi.advanceTimersByTimeAsync(4000);

            expect(page.text()).not.toContain('Measuring');
            expect(page.find('[data-slot="contrast-finding"]').text()).toContain('#b3261e');
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    /**
     * The panel used to be `v-if`-gated on having something to print, so a clean re-measure
     * rendered **no panel at all** and a reader could not tell "measured, and clean" from
     * "never measured". That is the instrument's own central failure one level up: a silence
     * is not a pass. A finished walk now says how many readings it took and over what.
     */
    it('says what a clean re-measure read, instead of rendering no panel at all', async () => {
        vi.useFakeTimers();
        try {
            let painted: { ratio: number; text: string; background: string } | null = {
                ratio: 4.11,
                text: '#e30117',
                background: '#fce6e8',
            };
            vi.mocked(readContrast).mockImplementation(() => painted);
            vi.mocked(settleDelay).mockReturnValue(150);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);
            painted = { ratio: 9, text: '#000', background: '#fff' };
            applyThemeName('kingfisher', 'brix.theme');
            await vi.advanceTimersByTimeAsync(4000);

            expect(page.text()).not.toContain('Measuring');
            expect(page.text()).not.toContain('Contrast');
            expect(page.text()).not.toContain('No reading');
            // And the pass is announced, with what it covered and the floor it cleared.
            const measured = page.find('[data-slot="contrast-measured"]');
            expect(measured.exists()).toBe(true);
            expect(measured.text()).toMatch(/Measured — \d+ readings over the resting page/);
            expect(measured.text()).toContain('none below 4.5');
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    /**
     * A read taken inside the watch window is provisional: the page keeps listening because a
     * late transition may still correct it. Presenting that read as finished showed a clean
     * panel on a page with a 4.11 for seconds.
     */
    it('does not present a settled state between a first read and a late correction', async () => {
        vi.useFakeTimers();
        try {
            const BEFORE = { ratio: 9, text: '#000', background: '#fff' };
            const AFTER = { ratio: 4.11, text: '#e30117', background: '#fce6e8' };
            let painted = BEFORE;
            vi.mocked(readContrast).mockImplementation(() => painted);
            vi.mocked(settleDelay).mockReturnValue(0);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);
            setTimeout(() => {
                painted = AFTER;
                page.find('h2').element.dispatchEvent(
                    new Event('transitionend', { bubbles: true }),
                );
            }, 1500);
            applyThemeName('graphite', 'brix.theme');

            // The first read has long been taken (floor is 32ms); the correction is not here.
            await vi.advanceTimersByTimeAsync(1000);
            expect(page.text()).toContain('Measuring');
            expect(page.find('[data-slot="contrast-finding"]').exists()).toBe(false);

            await vi.advanceTimersByTimeAsync(4000);
            expect(page.text()).not.toContain('Measuring');
            expect(page.find('[data-slot="contrast-finding"]').text()).toContain('4.11');
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('keeps the placeholder until the watch window closes, then says what it read', async () => {
        vi.useFakeTimers();
        try {
            vi.mocked(readContrast).mockReturnValue({ ratio: 9, text: '#000', background: '#fff' });
            vi.mocked(settleDelay).mockReturnValue(150);

            const page = mount(FamilyPage, { props, slots, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(0);
            applyThemeName('graphite', 'brix.theme');

            await vi.advanceTimersByTimeAsync(2500);
            expect(page.text()).toContain('Measuring');

            await vi.advanceTimersByTimeAsync(1000);
            expect(page.text()).not.toContain('Measuring');
            expect(page.text()).not.toContain('Contrast');
            expect(page.find('[data-slot="contrast-measured"]').exists()).toBe(true);
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    /**
     * The mount walk's own version of the same thing, and the one a reader meets on 26 pages:
     * nothing to report is not nothing to say. The state count comes from the page's declared
     * states, and the reading count from the walk, because the resting page is read again
     * under every state and the two numbers are not the same number.
     */
    it('says what it measured when every element was fine', async () => {
        vi.useFakeTimers();
        try {
            const panel = document.createElement('div');
            panel.innerHTML = '<p>A row</p>';
            vi.mocked(readContrast).mockReturnValue({
                ratio: 9,
                text: '#000000',
                background: '#ffffff',
            });
            const openStates = [
                {
                    name: 'the list open',
                    open: () => void document.body.append(panel),
                    close: () => void panel.remove(),
                },
            ];
            const page = mount(FamilyPage, {
                props: { ...props, openStates },
                slots,
                attachTo: document.body,
            });

            await vi.advanceTimersByTimeAsync(400);
            expect(page.find('[data-slot="contrast-unread"]').exists()).toBe(false);
            expect(page.find('[data-slot="contrast-exempt"]').exists()).toBe(false);
            expect(page.find('[data-slot="contrast-error"]').exists()).toBe(false);
            const measured = page.find('[data-slot="contrast-measured"]').text();
            expect(measured).toMatch(
                /Measured — \d+ readings over the resting page and 1 declared state/,
            );
            expect(measured).toContain('none below 4.5');
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    /**
     * The other half of Step 2a's split. A disabled control is refused because `opacity !== 1`,
     * and WCAG 1.4.3 exempts inactive components — so the refusal is correct and filing it
     * under "That is not a pass" reads as a gap. On one page of this slice **one** real signal
     * sat among eight exempt controls, and that denominator grows with every family.
     */
    it('files a faded element as exempt and keeps the unread line for the rest', async () => {
        vi.useFakeTimers();
        try {
            const faded = document.createElement('p');
            faded.textContent = 'Not available';
            const hidden = document.createElement('p');
            hidden.textContent = 'Behind a closed panel';
            vi.mocked(readContrast).mockImplementation((el) =>
                el === faded || el === hidden
                    ? null
                    : { ratio: 9, text: '#000000', background: '#ffffff' },
            );
            vi.mocked(whyUnread).mockImplementation((el) => (el === faded ? 'faded' : 'hidden'));
            const openStates = [
                {
                    name: 'the list open',
                    open: () => void document.body.append(faded, hidden),
                    close: () => {
                        faded.remove();
                        hidden.remove();
                    },
                },
            ];
            const page = mount(FamilyPage, {
                props: { ...props, openStates },
                slots,
                attachTo: document.body,
            });

            await vi.advanceTimersByTimeAsync(400);
            const exempt = page.find('[data-slot="contrast-exempt"]');
            expect(exempt.exists()).toBe(true);
            expect(exempt.text()).toContain('Not available');
            expect(exempt.text()).toMatch(/1 of \d+ readings were of a faded element/);
            expect(exempt.text()).toContain('1.4.3');
            // The one entry that is not exempt keeps the sentence that asks for work, and
            // says which refusal it was.
            const unread = page.find('[data-slot="contrast-unread"]');
            expect(unread.text()).toContain('Behind a closed panel');
            expect(unread.text()).toContain('hidden');
            expect(unread.text()).not.toContain('Not available');
            expect(unread.text()).toMatch(/1 of \d+ readings produced none/);
            page.unmount();
        } finally {
            vi.useRealTimers();
        }
    });
});

/**
 * The page-density rules in the token package match on markup, not on class names: the page's
 * one card carries `data-brix-page-shape`, the form is a `form-section` inside it, and each
 * label-and-control pair is a `form-field` with a `label`. If this section stops carrying
 * them the dense axis silently stops being visible here, so the selectors are tried on the
 * rendered page and the same hooks are checked against the stylesheet.
 */
describe('the "In a form" section and the page-density axis', () => {
    const fieldSlots = {
        ...slots,
        form: () =>
            h(
                FormField,
                { label: 'Bike' },
                { default: ({ id }: { id: string }) => h('input', { id, 'data-slot': 'input' }) },
            ),
    };

    it('renders the markup the density rules select', () => {
        const page = mount(FamilyPage, { props, slots: fieldSlots, attachTo: document.body });
        document.documentElement.dataset.brixPageDensity = 'dense';
        const hit = (selector: string) => document.querySelector(selector);
        expect(
            hit(
                "[data-brix-page-density='dense'] [data-brix-page-shape] [data-slot='form-section']",
            ),
        ).not.toBeNull();
        expect(hit("[data-brix-page-shape] [data-slot='form-section'] > h2")?.textContent).toMatch(
            /in a form/i,
        );
        expect(
            hit(
                "[data-brix-page-shape] [data-slot='form-section'] [data-slot='form-field'] > [data-slot='label']",
            ),
        ).not.toBeNull();
        expect(
            hit(
                "[data-brix-page-shape] [data-slot='form-section'] [data-slot='form-field']:has(> [data-slot='input'])",
            ),
        ).not.toBeNull();
        delete document.documentElement.dataset.brixPageDensity;
        page.unmount();
    });

    it('ties the label to its control', () => {
        const page = mount(FamilyPage, { props, slots: fieldSlots });
        const label = page.find('label');
        expect(page.find(`[id="${label.attributes('for') ?? ''}"]`).exists()).toBe(true);
    });

    it('uses hooks the stylesheet still keys on', () => {
        const css = readFileSync(
            resolve(import.meta.dirname, '../../../../packages/tokens/src/density.css'),
            'utf8',
        );
        for (const hook of [
            '[data-brix-page-shape]',
            "[data-slot='form-section']",
            "[data-slot='form-field']",
            "[data-slot='label']",
        ]) {
            expect(css, hook).toContain(hook);
        }
    });

    it('gives each page the heading level below its own sections', () => {
        const under = mount(FamilyPage, {
            props,
            slots: { ...slots, variants: () => h(DemoBlock, { title: 'One' }) },
        });
        expect(under.find('h3').text()).toBe('One');
        const alone = mount(DemoBlock, { props: { title: 'Alone' } });
        expect(alone.find('h2').text()).toBe('Alone');
    });
});

/**
 * The switch that decides whether a page drives its declared states, from the page's side.
 * `openStates.test.ts` owns the switch's own behaviour — the shipped default and what it
 * remembers; these cases are about what the page does under it, and above all about the one
 * thing the panel may never do: let a state nobody opened pass for a state that was measured
 * and found clean.
 */
describe('the open-state switch', () => {
    /** A panel a state puts on the page, with one element the instrument can fail. */
    function failing(): HTMLElement {
        const panel = document.createElement('div');
        panel.innerHTML = '<p>Create \u201cSpoke 31\u201d</p>';
        vi.mocked(readContrast).mockImplementation((el) =>
            el === panel.firstElementChild
                ? { ratio: 2.1, text: '#777777', background: '#888888' }
                : null,
        );

        return panel;
    }

    function page(openStates: OpenState[]) {
        return mount(FamilyPage, {
            props: { ...props, openStates },
            slots: { ...slots, variants: '<div data-testid="home">v</div>' },
            attachTo: document.body,
        });
    }

    it('leaves a declared state closed, and names the one it left', async () => {
        vi.useFakeTimers();
        try {
            setDriveOpenStates(false);
            const open = vi.fn();
            const view = page([{ name: 'list open', open, close: vi.fn() }]);

            await vi.advanceTimersByTimeAsync(400);

            expect(open).not.toHaveBeenCalled();
            const left = view.find('[data-slot="contrast-unarmed"]');
            expect(left.exists()).toBe(true);
            expect(left.text()).toContain('1 declared state');
            expect(left.text()).toContain('list open');
            // Its own lead, because "Not measured" already means a state the walk drove and
            // could not read, and "Nothing measured" an abandoned page. Three answers, three
            // sentences — found by reading the armed row-actions panel, where a real refusal
            // and this line sat under one heading.
            expect(left.text()).toContain('Left closed');
            expect(left.text()).not.toContain('Not measured');
            // The scope line is the claim this case is really about: it may not count a state
            // the walk never drove.
            const measured = view.find('[data-slot="contrast-measured"]');
            expect(measured.text()).toContain('over the resting page');
            expect(measured.text()).not.toContain('declared state');
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('says nothing about states on a page that declares none', async () => {
        vi.useFakeTimers();
        try {
            setDriveOpenStates(false);
            const view = mount(FamilyPage, { props, slots, attachTo: document.body });

            await vi.advanceTimersByTimeAsync(400);

            expect(view.find('[data-slot="contrast-unarmed"]').exists()).toBe(false);
            expect(view.find('[data-slot="contrast-arming"]').exists()).toBe(false);
            expect(view.find('[data-slot="contrast-measured"]').text()).toContain(
                'over the resting page',
            );
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('drives the states as soon as the switch is turned on, with no reload', async () => {
        vi.useFakeTimers();
        try {
            setDriveOpenStates(false);
            const panel = failing();
            const view = page([
                {
                    name: 'list open',
                    open: () => void document.querySelector('[data-testid="home"]')?.append(panel),
                    close: () => void panel.remove(),
                },
            ]);

            await vi.advanceTimersByTimeAsync(400);
            expect(view.find('[data-slot="contrast-finding"]').exists()).toBe(false);

            setDriveOpenStates(true);
            await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS + 400);

            const finding = view.find('[data-slot="contrast-finding"]');
            expect(finding.exists()).toBe(true);
            expect(finding.text()).toContain('list open');
            expect(finding.text()).toContain('2.10');
            expect(view.find('[data-slot="contrast-unarmed"]').exists()).toBe(false);
            expect(view.find('[data-slot="contrast-measured"]').text()).toContain(
                '1 declared state',
            );
            expect(panel.isConnected).toBe(false);
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('withdraws what it took from a state once the switch goes off', async () => {
        vi.useFakeTimers();
        try {
            const panel = failing();
            const view = page([
                {
                    name: 'list open',
                    open: () => void document.querySelector('[data-testid="home"]')?.append(panel),
                    close: () => void panel.remove(),
                },
            ]);

            await vi.advanceTimersByTimeAsync(400);
            expect(view.find('[data-slot="contrast-finding"]').exists()).toBe(true);

            setDriveOpenStates(false);
            await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS + 400);

            // A finding taken under a state the page is no longer driving is a figure about a
            // scope the panel is no longer claiming: it goes, and the state is named as unread.
            expect(view.find('[data-slot="contrast-finding"]').exists()).toBe(false);
            expect(view.find('[data-slot="contrast-unarmed"]').text()).toContain('list open');
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('arms the walk from the panel\u2019s own control', async () => {
        vi.useFakeTimers();
        try {
            setDriveOpenStates(false);
            const open = vi.fn();
            const view = page([{ name: 'list open', open, close: vi.fn() }]);
            await vi.advanceTimersByTimeAsync(400);

            const control = view.find('[data-slot="contrast-arming"] button');
            expect(control.exists()).toBe(true);
            expect(control.text()).toContain('1 declared state');

            await control.trigger('click');
            await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS + 400);

            expect(open).toHaveBeenCalled();
            expect(driveOpenStates.value).toBe(true);
            expect(view.find('[data-slot="contrast-arming"] button').text()).toContain(
                'Leave the states closed',
            );
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });
});

/**
 * The visitor's half of `devView.ts`: someone who opened this site to see what a family looks
 * like. Every case above arms the switch, because the instrument is what they are about —
 * these are the only ones that assert what the page does without it.
 *
 * The second and third are the ones worth having. A page could perfectly well hide the panel
 * and go on measuring into it, which costs a reader a full walk of every text element on
 * arrival and after every appearance change, for a report nothing renders.
 */
describe('the dev view', () => {
    function page(openStates: OpenState[] = []) {
        return mount(FamilyPage, {
            props: { ...props, openStates },
            slots,
            attachTo: document.body,
        });
    }

    it('keeps the facts bar and the contrast panel off the page, and brings both back', () => {
        devView.value = false;
        const plain = page();
        expect(plain.find('[data-slot="family-facts"]').exists()).toBe(false);
        expect(plain.find('[data-slot="contrast-panel"]').exists()).toBe(false);
        plain.unmount();

        devView.value = true;
        const armed = page();
        expect(armed.find('[data-slot="family-facts"]').exists()).toBe(true);
        expect(armed.find('[data-slot="contrast-panel"]').exists()).toBe(true);
        armed.unmount();
    });

    it('takes no reading at all, not even of the resting page', async () => {
        vi.useFakeTimers();
        try {
            devView.value = false;
            const view = page();

            await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS + 400);

            expect(vi.mocked(readContrast)).not.toHaveBeenCalled();
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('takes none when the open-state switch is flipped under it either', async () => {
        vi.useFakeTimers();
        try {
            devView.value = false;
            const open = vi.fn();
            const view = page([{ name: 'list open', open, close: vi.fn() }]);
            await vi.advanceTimersByTimeAsync(400);

            // Both edges, because the page watches this switch and either one would arrive as
            // a change. The arming control is behind the panel, so this is the only way it can
            // move while the dev view is off — one tab's switch holding across a navigation is
            // exactly how it happens.
            setDriveOpenStates(false);
            await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS + 400);
            setDriveOpenStates(true);
            await vi.advanceTimersByTimeAsync(SETTLE_WINDOW_MS + 400);

            expect(vi.mocked(readContrast)).not.toHaveBeenCalled();
            expect(open).not.toHaveBeenCalled();
            view.unmount();
        } finally {
            vi.useRealTimers();
        }
    });
});
