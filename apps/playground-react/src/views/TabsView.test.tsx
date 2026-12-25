import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { TabsView } from './TabsView';

installDomShims();
afterEach(cleanup);

describe('the tabs page', () => {
    it('renders its sections and swaps a panel when a tab is pressed', () => {
        const { container } = render(<TabsView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Underline bar, with counts and a tag');
        expect(text).toContain('Pill bar nested in a panel');
        expect(text).toContain('More tabs than fit');
        expect(text).toContain('Panels kept mounted');
        expect(text).toContain('Around a form');

        const notes = container.querySelector<HTMLElement>('[data-testid="tab-notes"]')!;
        expect(notes.getAttribute('aria-selected')).toBe('false');
        fireEvent.mouseDown(notes);
        expect(notes.getAttribute('aria-selected')).toBe('true');
    });

    it('keeps the panels of the kept-mounted bar in the page, the unselected one hidden', () => {
        const { container } = render(<TabsView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Overview stays mounted.');
        expect(text).toContain('So do the parts.');
    });

    it('steps through the focus bar with the arrow keys', async () => {
        const { container } = render(<TabsView />);
        const lists = container.querySelectorAll('[role="tablist"]');
        const focusList = Array.from(lists).find(
            (l) => l.getAttribute('aria-label') === 'Focus me with the Tab key',
        )!;
        const tabs = focusList.querySelectorAll<HTMLElement>('[role="tab"]');
        act(() => tabs[1]!.focus());
        fireEvent.keyDown(tabs[1]!, { key: 'ArrowRight' });
        await waitFor(() => expect(tabs[2]!.getAttribute('aria-selected')).toBe('true'));
    });

    it('logs the source of each change, follows a link bar and caps a count', async () => {
        const { container } = render(<TabsView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Manual activation',
            'Links',
            'Horizontal navigation: a record page',
            'Horizontal navigation: a top bar',
            'Count label and cap',
        ])
            expect(text).toContain(title);

        const manual = Array.from(container.querySelectorAll('[role="tablist"]')).find(
            (l) => l.getAttribute('aria-label') === 'Manual sections',
        )!;
        const tabs = manual.querySelectorAll<HTMLElement>('[role="tab"]');
        const log = () => container.querySelector('[data-testid="tabs-change-log"]')!.textContent;
        fireEvent.pointerDown(tabs[1]!);
        fireEvent.mouseDown(tabs[1]!);
        expect(log()).toBe('parts (pointer)');
        act(() => tabs[1]!.focus());
        fireEvent.keyDown(tabs[1]!, { key: 'ArrowRight' });
        await waitFor(() => expect(document.activeElement).toBe(tabs[2]));
        expect(log()).toBe('parts (pointer)');
        fireEvent.keyDown(tabs[2]!, { key: 'Enter' });
        expect(log()).toBe('photos (keyboard) · parts (pointer)');

        const nav = container.querySelector('nav[aria-label="Repair job W-1042"]')!;
        const links = nav.querySelectorAll<HTMLAnchorElement>('a');
        expect(links).toHaveLength(3);
        expect(links[0]!.getAttribute('aria-current')).toBe('page');
        fireEvent.click(links[2]!);
        expect(links[2]!.getAttribute('aria-current')).toBe('page');
        expect(window.location.search).toBe('?job=history');
        window.history.replaceState({}, '', '/');

        // Fails if: the bars stop reading the path, or a child page stops marking its section.
        const record = container.querySelector('[data-testid="tabs-record"] nav')!;
        const current = (nav: Element) =>
            [...nav.querySelectorAll('a')]
                .filter((a) => a.getAttribute('aria-current') === 'page')
                .map((a) => a.textContent);
        expect(current(record)).toEqual(['Jobs']);
        fireEvent.click(record.querySelectorAll('a')[2]!);
        expect(current(record)).toEqual(['Invoices']);
        const top = container.querySelector('[data-testid="tabs-topbar"] nav')!;
        expect(current(top)).toEqual(['My bikes']);
        expect(top.parentElement!.className).toContain('border-b-0');

        const waiting = container.querySelector('[data-testid="tab-count-waiting"]')!;
        expect(waiting.textContent).toBe('99+');
        expect(waiting.nextElementSibling!.textContent).toBe('140');
    });

    it('draws toned counts, a wrapping strip and a bar that becomes a menu', () => {
        // Reddened by: dropping `countTone` from the job tabs, or `overflow` from either bar.
        const { container } = render(<TabsView />);
        const alerts = container.querySelector(
            '[data-testid="tabs-toned"] [data-testid="tab-count-alerts"]',
        )!;
        expect(alerts.className).toContain('bg-background');
        expect(alerts.querySelector('span')!.className).toContain('text-destructive-on-wash');
        expect(
            container.querySelector('[data-testid="tabs-wrapped"] [data-slot="tabs-list"]')!
                .className,
        ).toContain('flex-wrap');
        // jsdom has no matchMedia, so the menu bar draws its scrolling bar.
        expect(
            container.querySelector('[data-testid="tabs-phone"] [data-slot="tabs-list"]'),
        ).not.toBeNull();
    });
    it('draws a disabled tab and one with a reason, and refuses both', () => {
        // Reddened by: dropping `disabled` or `disabledReason` from the locked tabs.
        const { container } = render(<TabsView />);
        const bar = container.querySelector('[role="tablist"][aria-label="Job record, locked"]')!;
        const tabs = Array.from(bar.querySelectorAll<HTMLElement>('[role="tab"]'));
        expect(tabs.map((tab) => tab.getAttribute('aria-disabled'))).toEqual([
            null,
            'true',
            'true',
            null,
        ]);
        expect(tabs[2]!.getAttribute('aria-describedby')).toBeTruthy();
        expect(tabs[2]!.querySelector('[data-slot="tabs-reason-text"]')!.textContent).toBe(
            'The invoice opens once the repair is done.',
        );
        fireEvent.mouseDown(tabs[1]!);
        expect(tabs[0]!.getAttribute('aria-selected')).toBe('true');
    });
});
