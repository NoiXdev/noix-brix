import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
});
