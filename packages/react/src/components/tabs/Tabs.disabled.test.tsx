import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkDoorProvider, type LinkDoor } from '../../linkDoor';
import { PortalTargetProvider } from '../../portalTarget';
import { installDomShims } from '../../test/dom';
import { Tabs } from './Tabs';
import type { TabItem, TabsChange } from './tabItem';

installDomShims();
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

const REASON = 'Only the workshop lead can see the invoice.';

const items: TabItem[] = [
    { value: 'jobs', label: 'Jobs', count: 4 },
    { value: 'parts', label: 'Parts', disabled: true, count: 2 },
    { value: 'invoice', label: 'Invoice', disabledReason: REASON },
    { value: 'history', label: 'History' },
];

const panels: Record<string, ReactNode> = {
    jobs: <p data-testid="pane-jobs">Three bikes on the bench.</p>,
    parts: <p data-testid="pane-parts">Chains and tyres.</p>,
};

type TabsProps = Parameters<typeof Tabs>[0];

function mountTabs(overrides: Partial<TabsProps> = {}) {
    const changes: [string, TabsChange][] = [];
    const view = render(
        <Tabs
            items={items}
            value="jobs"
            onValueChange={(next, change) => changes.push([next, change])}
            listLabel="Repair job"
            panels={panels}
            {...overrides}
        />,
    );
    return { ...view, changes, values: () => changes.map(([value]) => value) };
}

const tab = (value: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="tab-${value}"]`)!;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
function arrive(value: string): void {
    act(() => tab(value).focus());
}
async function key(value: string, name: string): Promise<void> {
    fireEvent.keyDown(tab(value), { key: name });
    await settle();
}
function press(value: string): void {
    fireEvent.pointerDown(tab(value));
    fireEvent.mouseDown(tab(value));
}

describe('Tabs, a disabled tab', () => {
    it('marks a disabled tab and leaves the others unmarked', () => {
        mountTabs();
        expect(tab('parts').getAttribute('aria-disabled')).toBe('true');
        expect(tab('invoice').getAttribute('aria-disabled')).toBe('true');
        expect(tab('jobs').hasAttribute('aria-disabled')).toBe(false);
        expect(tab('history').hasAttribute('aria-disabled')).toBe(false);
        // Never native: a native `disabled` would take it out of the focus and the arrows.
        expect(tab('parts').hasAttribute('disabled')).toBe(false);
        expect(tab('parts').hasAttribute('data-disabled')).toBe(false);
    });

    it('draws without change when no item is disabled', () => {
        const { container } = mountTabs({ items: [{ value: 'jobs', label: 'Jobs' }] });
        expect(container.querySelector('[aria-disabled]')).toBeNull();
        expect(container.querySelector('[data-slot="tabs-reason-text"]')).toBeNull();
        expect(container.querySelector('[aria-describedby]')).toBeNull();
    });

    it('treats an empty or blank reason as no reason', () => {
        mountTabs({
            items: [
                { value: 'jobs', label: 'Jobs' },
                { value: 'parts', label: 'Parts', disabledReason: '  ' },
            ],
        });
        expect(tab('parts').hasAttribute('aria-disabled')).toBe(false);
        expect(document.querySelector('[data-slot="tabs-reason-text"]')).toBeNull();
    });

    it('refuses a pointer press', () => {
        const { values } = mountTabs();
        press('parts');
        press('invoice');
        expect(values()).toEqual([]);
        press('history');
        // The library may ask twice for one press (the press and the focus it gives); both ask
        // for the tab that is not disabled.
        expect(values().length).toBeGreaterThan(0);
        expect(new Set(values())).toEqual(new Set(['history']));
    });

    it('refuses a press while it keeps its own value', () => {
        const changes: string[] = [];
        render(
            <Tabs
                items={items}
                defaultValue="jobs"
                onValueChange={(next) => changes.push(next)}
                listLabel="Repair job"
                panels={panels}
            />,
        );
        press('parts');
        expect(changes).toEqual([]);
        expect(tab('jobs').getAttribute('aria-selected')).toBe('true');
        expect(tab('parts').getAttribute('aria-selected')).toBe('false');
    });

    it('focuses a disabled tab with the arrows and does not select it', async () => {
        const { values, changes } = mountTabs();
        arrive('jobs');
        await key('jobs', 'ArrowRight');
        await waitFor(() => expect(document.activeElement).toBe(tab('parts')));
        expect(values()).toEqual([]);
        await key('parts', 'ArrowRight');
        await waitFor(() => expect(document.activeElement).toBe(tab('invoice')));
        expect(values()).toEqual([]);
        await key('invoice', 'ArrowRight');
        await waitFor(() => expect(document.activeElement).toBe(tab('history')));
        expect(values()).toEqual(['history']);
        expect(changes[0]![1]).toEqual({ source: 'keyboard' });
    });

    it('refuses Enter and Space on a disabled tab in manual mode', async () => {
        const { values } = mountTabs({ activationMode: 'manual' });
        arrive('jobs');
        await key('jobs', 'ArrowRight');
        await waitFor(() => expect(document.activeElement).toBe(tab('parts')));
        await key('parts', 'Enter');
        await key('parts', ' ');
        expect(values()).toEqual([]);
        await key('parts', 'ArrowRight');
        await key('invoice', 'Enter');
        expect(values()).toEqual([]);
        await key('invoice', 'ArrowRight');
        await key('history', 'Enter');
        expect(values()).toEqual(['history']);
    });

    it('lands Home and End on the first and last tab, disabled or not', async () => {
        const { values } = mountTabs({
            items: [
                { value: 'parts', label: 'Parts', disabled: true },
                { value: 'jobs', label: 'Jobs' },
                { value: 'invoice', label: 'Invoice', disabledReason: REASON },
            ],
        });
        arrive('jobs');
        await key('jobs', 'End');
        await waitFor(() => expect(document.activeElement).toBe(tab('invoice')));
        await key('invoice', 'Home');
        await waitFor(() => expect(document.activeElement).toBe(tab('parts')));
        expect(values()).toEqual([]);
    });

    it('keeps a disabled active tab active, with its panel', () => {
        mountTabs({ value: 'parts' });
        expect(tab('parts').getAttribute('aria-selected')).toBe('true');
        expect(tab('parts').getAttribute('data-state')).toBe('active');
        expect(document.querySelector('[data-testid="pane-parts"]')).not.toBeNull();
    });

    it('fades the children and the edge, never the tab, so the focus ring stays whole', () => {
        for (const variant of ['underline', 'pill'] as const) {
            const { unmount } = mountTabs({ variant });
            const classes = tab('parts').className.split(' ');
            expect(classes).toContain('aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50');
            expect(classes).toContain('aria-disabled:cursor-not-allowed');
            expect(classes).not.toContain('opacity-50');
            expect(classes).not.toContain('aria-disabled:opacity-50');
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain(
                variant === 'pill'
                    ? 'aria-disabled:data-[state=active]:bg-accent-tint/50'
                    : 'aria-disabled:data-[state=active]:border-b-primary/50',
            );
            // The same string on every tab: the look is keyed on `aria-disabled`.
            expect(tab('jobs').className).toBe(tab('parts').className);
            unmount();
        }
    });

    it('reads the reason as the description and shows it on keyboard focus', async () => {
        mountTabs();
        const reason = document.querySelector<HTMLElement>('[data-slot="tabs-reason-text"]')!;
        expect(reason.textContent).toBe(REASON);
        expect(reason.hidden).toBe(true);
        expect(tab('invoice').contains(reason)).toBe(true);
        expect(tab('invoice').getAttribute('aria-describedby')).toBe(reason.id);
        expect(tab('parts').hasAttribute('aria-describedby')).toBe(false);
        act(() => tab('invoice').focus());
        await settle();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(REASON);
        // The reason is read once: the open tooltip is not added to the description.
        expect(tab('invoice').getAttribute('aria-describedby')).toBe(reason.id);
    });

    it('keeps the tab mounted when a reason arrives or leaves', () => {
        const plain: TabItem[] = [
            { value: 'jobs', label: 'Jobs' },
            { value: 'history', label: 'History' },
        ];
        const { rerender } = render(
            <Tabs items={plain} value="jobs" listLabel="Repair job" panels={panels} />,
        );
        const before = tab('history');
        rerender(
            <Tabs
                items={[plain[0]!, { ...plain[1]!, disabledReason: REASON }]}
                value="jobs"
                listLabel="Repair job"
                panels={panels}
            />,
        );
        expect(tab('history')).toBe(before);
        expect(tab('history').getAttribute('aria-disabled')).toBe('true');
        expect(tab('history').hasAttribute('aria-describedby')).toBe(true);
        rerender(<Tabs items={plain} value="jobs" listLabel="Repair job" panels={panels} />);
        expect(tab('history')).toBe(before);
        expect(tab('history').hasAttribute('aria-describedby')).toBe(false);
    });
});

describe('Tabs, a disabled link item', () => {
    const linkItems: TabItem[] = [
        { value: 'jobs', label: 'Jobs', to: '/jobs/1042' },
        { value: 'parts', label: 'Parts', to: '/jobs/1042/parts', disabled: true },
        { value: 'invoice', label: 'Invoice', to: '/jobs/1042/invoice', disabledReason: REASON },
    ];

    it('is no link: a tab stop that navigates nowhere', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const onNavigate = vi.fn();
        mountTabs({ kind: 'links', items: linkItems, value: 'parts', onNavigate });
        const parts = tab('parts');
        expect(parts.tagName).toBe('SPAN');
        expect(parts.hasAttribute('href')).toBe(false);
        expect(parts.getAttribute('role')).toBe('link');
        expect(parts.getAttribute('aria-disabled')).toBe('true');
        expect(parts.tabIndex).toBe(0);
        // The current page may be disabled: it is still the current one.
        expect(parts.getAttribute('aria-current')).toBe('page');
        expect(parts.getAttribute('data-state')).toBe('active');
        fireEvent.click(parts);
        expect(onNavigate).not.toHaveBeenCalled();
        const invoice = tab('invoice');
        expect(invoice.tagName).toBe('SPAN');
        expect(invoice.getAttribute('aria-describedby')).toBe(
            document.querySelector('[data-slot="tabs-reason-text"]')!.id,
        );
        expect(tab('jobs').tagName).toBe('A');
        // A disabled item without `to` is not warned about: it draws no link anyway.
        expect(warn).not.toHaveBeenCalled();
    });

    it('navigates nowhere through a link door, on a press or Enter', () => {
        const navigate = vi.fn();
        const door: LinkDoor = { navigate, href: (to) => String(to) };
        render(
            <LinkDoorProvider door={door}>
                <Tabs kind="links" items={linkItems} value="jobs" listLabel="Repair job" />
            </LinkDoorProvider>,
        );
        for (const value of ['parts', 'invoice']) {
            fireEvent.click(tab(value));
            fireEvent.keyDown(tab(value), { key: 'Enter' });
        }
        expect(navigate).not.toHaveBeenCalled();
        // The door is live: the enabled link next to them routes through it.
        fireEvent.click(tab('jobs'));
        expect(navigate).toHaveBeenCalledTimes(1);
    });
});

describe('Tabs, a reason under a portal target of null', () => {
    it('draws the tooltip in the tab, outside the fade and outside the name', async () => {
        render(
            <PortalTargetProvider target={null}>
                <Tabs items={items} value="jobs" listLabel="Repair job" panels={panels} />
            </PortalTargetProvider>,
        );
        act(() => tab('invoice').focus());
        await settle();
        const tip = document.querySelector<HTMLElement>('[data-slot="tooltip"]')!;
        expect(tip.textContent).toContain(REASON);
        // In place: inside the tab, never at the end of the body.
        expect(tab('invoice').contains(tip)).toBe(true);
        // The tab's own child that holds it is the reason's box, which the fade leaves out
        // (`*:not-data-[slot=tabs-reason]`) and which is hidden from assistive technology.
        const box = Array.from(tab('invoice').children).find((child) => child.contains(tip))!;
        expect(box.getAttribute('data-slot')).toBe('tabs-reason');
        expect(box.getAttribute('aria-hidden')).toBe('true');
        expect(box.classList.contains('contents')).toBe(true);
        expect(tab('invoice').className).toContain(
            'aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50',
        );
        const label = Array.from(tab('invoice').children).find((c) => c.textContent === 'Invoice');
        expect(label?.getAttribute('data-slot')).not.toBe('tabs-reason');
    });
});

describe('Tabs, a disabled row in the overflow menu', () => {
    function stubMatchMedia(matches: boolean) {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches,
                media,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            })),
        );
    }
    const row = (value: string) =>
        document.body.querySelector<HTMLElement>(`[data-testid="tabs-menu-${value}"]`)!;
    const openMenu = async () => {
        const button = document.body.querySelector<HTMLElement>('[data-testid="tabs-menu"]')!;
        fireEvent.pointerDown(button, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();
    };

    it('is a disabled row that cannot be chosen', async () => {
        stubMatchMedia(false);
        const { values } = mountTabs({ overflow: 'menu' });
        await openMenu();
        for (const value of ['parts', 'invoice']) {
            expect(row(value).hasAttribute('data-disabled')).toBe(true);
            expect(row(value).getAttribute('aria-disabled')).toBe('true');
            fireEvent.click(row(value));
            fireEvent.keyDown(row(value), { key: 'Enter' });
        }
        await settle();
        expect(values()).toEqual([]);
        // The reason is the row's second line, in the menu's hint look.
        const reason = row('invoice').querySelector('[data-slot="tabs-menu-reason"]')!;
        expect(reason.textContent).toBe(REASON);
        expect(reason.className).toContain('text-[11px]');
        expect(reason.parentElement!.className).toBe('flex flex-col');
        expect(row('parts').querySelector('[data-slot="tabs-menu-reason"]')).toBeNull();
        expect(row('history').hasAttribute('data-disabled')).toBe(false);
        fireEvent.click(row('history'));
        await settle();
        expect(values()).toEqual(['history']);
    });

    it('draws a disabled link row as no link', async () => {
        stubMatchMedia(false);
        mountTabs({
            overflow: 'menu',
            kind: 'links',
            items: [
                { value: 'jobs', label: 'Jobs', to: '/jobs/1042' },
                { value: 'parts', label: 'Parts', to: '/jobs/1042/parts', disabled: true },
            ],
        });
        await openMenu();
        expect(row('parts').tagName).toBe('SPAN');
        expect(row('parts').hasAttribute('href')).toBe(false);
        expect(row('parts').getAttribute('role')).toBe('menuitem');
        expect(row('parts').getAttribute('aria-disabled')).toBe('true');
        expect(row('jobs').tagName).toBe('A');
    });
});
