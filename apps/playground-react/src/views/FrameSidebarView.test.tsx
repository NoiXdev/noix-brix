import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { repairJobs, spareParts } from '../../../playground/src/fixtures/workshop';
import { routes } from '../routes';
import { FrameSidebarView } from './FrameSidebarView';

afterEach(cleanup);

const BAR = '[data-slot="frame-bar"]';
const NAV = '[data-slot="frame-nav"]';
const CONTENT = '[data-slot="frame-content"]';
const FOOTER = '[data-slot="frame-footer"]';

const toggle = (container: HTMLElement, id: string) => {
    act(() => {
        fireEvent.click(container.querySelector(`#${id}`)!);
    });
};

describe('the frame sidebar page', () => {
    it('draws the real frame in a host that takes the remainder under the shell', () => {
        const { container } = render(<FrameSidebarView />);
        const host = container.querySelector<HTMLElement>('[data-testid="frame-host"]')!;

        expect(host.className).toContain('min-h-0');
        expect(host.className).toContain('flex-1');
        expect(host.querySelector('[data-slot="frame-sidebar"]')).not.toBeNull();
        expect(container.querySelector('[data-testid="frame-bar-content"]')).not.toBeNull();
    });

    it('fills the content region with every job and every part, and ends it with a last line', () => {
        const { container } = render(<FrameSidebarView />);
        const content = container.querySelector(CONTENT)!;

        expect(content.querySelectorAll('[data-testid="job-row"]')).toHaveLength(repairJobs.length);
        expect(content.querySelectorAll('[data-testid="part-row"]')).toHaveLength(
            spareParts.length,
        );
        expect(content.querySelector('[data-testid="last-line"]')).not.toBeNull();
    });

    it('puts the bar over the content column and the brand at the head of the column', () => {
        const { container } = render(<FrameSidebarView />);
        const root = () => container.querySelector('[data-slot="frame-sidebar"]')!;
        expect(root().hasAttribute('data-bar')).toBe(false);
        expect(container.querySelector('[data-slot="nav-sidebar-head"]')).toBeNull();
        toggle(container, 'bar-over-content');
        expect(root().getAttribute('data-bar')).toBe('content');
        const column = container.querySelector('[data-slot="frame-column"]')!;
        expect(column.querySelector(BAR)).not.toBeNull();
        expect(column.querySelector(FOOTER)).not.toBeNull();
        expect(container.querySelector('[data-slot="nav-sidebar-head"]')!.textContent).toContain(
            'Spoke & Chain',
        );
        toggle(container, 'bar-over-content');
        expect(root().hasAttribute('data-bar')).toBe(false);
    });

    it('draws the navigation as two sections of links, the current page marked', () => {
        const { container } = render(<FrameSidebarView />);
        const nav = container.querySelector(NAV)!;

        expect(nav.querySelectorAll('[data-slot="nav-section"]')).toHaveLength(2);
        const labels = Array.from(nav.querySelectorAll('a')).map((link) => link.textContent);
        expect(labels).toEqual([
            'Jobs table',
            'Job record',
            'Frames',
            'Frame sidebar',
            'Frame centred',
            'Navigation',
        ]);
        const hrefs = Array.from(nav.querySelectorAll('a')).map((link) =>
            link.getAttribute('href'),
        );
        // Every row goes to a page of the playground, and the two frames are routes of this one.
        for (const path of ['/frame-sidebar', '/frame-centred', '/frames']) {
            expect(hrefs).toContain(path);
        }
        for (const path of ['/frame-sidebar', '/frame-centred']) {
            expect(routes.map((route) => route.path)).toContain(path);
        }
        expect(nav.querySelector('[data-slot="nav-sidebar"]')).not.toBeNull();
        // The page names itself current: its row, and only its row, takes the current wash.
        const current = Array.from(nav.querySelectorAll('a')).filter((link) =>
            link.classList.contains('bg-sidebar-accent'),
        );
        expect(current.map((link) => link.textContent)).toEqual(['Frame sidebar']);
    });

    it('draws the three switches in the content region, all on', () => {
        const { container } = render(<FrameSidebarView />);

        for (const id of ['show-bar', 'show-nav', 'show-footer']) {
            const control = container.querySelector(CONTENT)!.querySelector(`#${id}`)!;
            expect(control.getAttribute('aria-checked')).toBe('true');
        }
    });

    it.each([
        ['show-bar', BAR],
        ['show-nav', NAV],
        ['show-footer', FOOTER],
    ])('leaves no element behind when %s is switched off, and brings it back', (id, region) => {
        // Review Focus 2, on a page: a region given `null` draws neither the region nor the
        // column, and the switch that turned it off is still on the page.
        const { container } = render(<FrameSidebarView />);

        toggle(container, id);
        expect(container.querySelector(region)).toBeNull();
        expect(container.querySelector(CONTENT)!.querySelector(`#${id}`)).not.toBeNull();
        // The other two regions are untouched.
        for (const other of [BAR, NAV, FOOTER].filter((selector) => selector !== region)) {
            expect(container.querySelector(other), other).not.toBeNull();
        }

        toggle(container, id);
        expect(container.querySelector(region)).not.toBeNull();
    });

    it('writes the base path into every row and the current page under a non-root base, and routes without it', async () => {
        // A row's `href` is its `to` verbatim. The stand-in this page drew before the family
        // landed used the playground's `Link`, which based its `href`; the family does not, so the
        // page has to. Reddened by: a bare `to` in `items`, a bare `current`, or a `followRow`
        // that does not take the base off again.
        vi.stubEnv('BASE_URL', '/react/');
        window.history.replaceState({}, '', '/react/frame-sidebar');
        vi.resetModules();
        try {
            const { FrameSidebarView: Based } = await import('./FrameSidebarView');
            const { container } = render(<Based />);
            const links = [...container.querySelector(NAV)!.querySelectorAll('a')];

            expect(links.map((link) => link.getAttribute('href'))).toEqual([
                '/react/jobs',
                '/react/jobs/w-1042',
                '/react/frames',
                '/react/frame-sidebar',
                '/react/frame-centred',
                '/react/nav',
            ]);
            expect(
                links
                    .filter((link) => link.getAttribute('aria-current') === 'page')
                    .map((link) => link.textContent),
            ).toEqual(['Frame sidebar']);

            act(() => {
                links[2]!.dispatchEvent(
                    new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
                );
            });
            expect(window.location.pathname).toBe('/react/frames');
        } finally {
            vi.unstubAllEnvs();
            window.history.replaceState({}, '', '/');
        }
    });

    it('switches the frame to document scroll and boxes the content', () => {
        const { container } = render(<FrameSidebarView />);
        const root = () => container.querySelector('[data-slot="frame-sidebar"]')!;

        expect(root().hasAttribute('data-scroll')).toBe(false);
        toggle(container, 'document-scroll');
        expect(root().getAttribute('data-scroll')).toBe('document');
        expect(container.querySelector(BAR)!.className).toContain('sticky');
        toggle(container, 'document-scroll');
        expect(root().hasAttribute('data-scroll')).toBe(false);

        expect(container.querySelector('[data-slot="frame-content-box"]')).toBeNull();
        // Read afresh each time: moving into or out of the box remounts the region's content.
        const option = (label: string) =>
            Array.from(
                container
                    .querySelector('[role="radiogroup"][aria-label="Content width"]')!
                    .querySelectorAll<HTMLElement>('[role="radio"]'),
            ).find((radio) => radio.textContent === label)!;
        act(() => {
            fireEvent.click(option('page'));
        });
        const box = () => container.querySelector('[data-slot="frame-content-box"]');
        expect(box()!.className).toContain('max-w-[1024px]');
        act(() => {
            fireEvent.click(option('boxed'));
        });
        expect(box()!.className).toContain('max-w-[1152px]');
        act(() => {
            fireEvent.click(option('full'));
        });
        expect(box()).toBeNull();
    });

    it("follows the reader's width when the frame is given preference", () => {
        const { container } = render(<FrameSidebarView />);
        const option = (group: string, label: string) =>
            Array.from(
                container
                    .querySelector(`[role="radiogroup"][aria-label="${group}"]`)!
                    .querySelectorAll<HTMLElement>('[role="radio"]'),
            ).find((radio) => radio.textContent === label)!;
        const box = () => container.querySelector('[data-slot="frame-content-box"]');
        act(() => {
            fireEvent.click(option('Content width', 'preference'));
        });
        // One box that follows the root in CSS: a flip changes the root, not the frame.
        const first = box()!;
        expect(first.className).toContain('in-data-[brix-content-width=boxed]:max-w-[1152px]');
        act(() => {
            fireEvent.click(option("Reader's width", 'boxed'));
        });
        expect(document.documentElement.dataset.brixContentWidth).toBe('boxed');
        act(() => {
            fireEvent.click(option("Reader's width", 'full'));
        });
        expect(document.documentElement.hasAttribute('data-brix-content-width')).toBe(false);
        expect(box()).toBe(first);
        localStorage.clear();
    });
});
