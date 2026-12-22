import { useEffect, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Tabs } from './Tabs';
import type { TabItem, TabsChange } from './tabItem';

installDomShims();

const jobTabs: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'checks', label: 'Checks', count: 12, countTone: 'info' },
    { value: 'alerts', label: 'Alerts', count: 3, countTone: 'danger' },
    { value: 'waiting', label: 'Waiting', count: 2, countTone: 'warning' },
    { value: 'history', label: 'History', count: 120, countTone: 'neutral' },
];
const untoned: TabItem[] = jobTabs.map((item) => ({ ...item, countTone: undefined }));

const panels = {
    work: <p data-testid="pane-work">Work</p>,
    alerts: <p data-testid="pane-alerts">Alerts</p>,
};

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

/** A stand-in for window.matchMedia that answers every query with `matches`. */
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

const list = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('[data-slot="tabs-list"]');
const menuButton = () => document.body.querySelector<HTMLElement>('[data-testid="tabs-menu"]');
const row = (value: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="tabs-menu-${value}"]`);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const openMenu = async () => {
    fireEvent.pointerDown(menuButton()!, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
};

describe('Tabs, toned counts', () => {
    it("keeps today's count without countTone", () => {
        const { container } = render(
            <Tabs items={untoned} value="work" listLabel="Job sections" countCap={99} />,
        );
        expect(list(container)!.outerHTML).toMatchInlineSnapshot(
            `"<div role="tablist" aria-orientation="horizontal" data-slot="tabs-list" data-variant="underline" aria-label="Job sections" class="no-scrollbar scroll-px-1 flex gap-0.5 -my-1 overflow-x-auto px-2.5 py-1" tabindex="0" data-orientation="horizontal" style="outline: none;"><button type="button" role="tab" aria-selected="true" aria-controls="radix-_r_0_-content-work" data-state="active" id="radix-_r_0_-trigger-work" data-slot="tabs-trigger" data-testid="tab-work" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Work</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_0_-content-checks" data-state="inactive" id="radix-_r_0_-trigger-checks" data-slot="tabs-trigger" data-testid="tab-checks" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Checks</span><span data-testid="tab-count-checks" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">12</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_0_-content-alerts" data-state="inactive" id="radix-_r_0_-trigger-alerts" data-slot="tabs-trigger" data-testid="tab-alerts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Alerts</span><span data-testid="tab-count-alerts" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">3</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_0_-content-waiting" data-state="inactive" id="radix-_r_0_-trigger-waiting" data-slot="tabs-trigger" data-testid="tab-waiting" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Waiting</span><span data-testid="tab-count-waiting" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">2</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_0_-content-history" data-state="inactive" id="radix-_r_0_-trigger-history" data-slot="tabs-trigger" data-testid="tab-history" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>History</span><span data-testid="tab-count-history" aria-hidden="true" class="bg-accent-tint text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">99+</span><span data-slot="tabs-count-label" class="sr-only">120</span></button></div>"`,
        );
        cleanup();
        const pill = render(
            <Tabs items={untoned} value="work" listLabel="Job sections" variant="pill" />,
        );
        expect(list(pill.container)!.outerHTML).toMatchInlineSnapshot(
            `"<div role="tablist" aria-orientation="horizontal" data-slot="tabs-list" data-variant="pill" aria-label="Job sections" class="flex flex-wrap gap-1" tabindex="0" data-orientation="horizontal" style="outline: none;"><button type="button" role="tab" aria-selected="true" aria-controls="radix-_r_6_-content-work" data-state="active" id="radix-_r_6_-trigger-work" data-slot="tabs-trigger" data-testid="tab-work" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Work</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_6_-content-checks" data-state="inactive" id="radix-_r_6_-trigger-checks" data-slot="tabs-trigger" data-testid="tab-checks" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Checks</span><span data-testid="tab-count-checks" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">12</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_6_-content-alerts" data-state="inactive" id="radix-_r_6_-trigger-alerts" data-slot="tabs-trigger" data-testid="tab-alerts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Alerts</span><span data-testid="tab-count-alerts" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">3</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_6_-content-waiting" data-state="inactive" id="radix-_r_6_-trigger-waiting" data-slot="tabs-trigger" data-testid="tab-waiting" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>Waiting</span><span data-testid="tab-count-waiting" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">2</span></button><button type="button" role="tab" aria-selected="false" aria-controls="radix-_r_6_-content-history" data-state="inactive" id="radix-_r_6_-trigger-history" data-slot="tabs-trigger" data-testid="tab-history" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap border-border text-muted-foreground hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-accent-tint data-[state=active]:text-primary-on-wash rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=inactive]:border-border/50 aria-disabled:data-[state=active]:border-primary/50 aria-disabled:data-[state=active]:bg-accent-tint/50" tabindex="-1" data-orientation="horizontal" data-radix-collection-item=""><span>History</span><span data-testid="tab-count-history" class="bg-background text-primary-on-wash rounded-full px-1.5 text-[10px] leading-4 font-extrabold">120</span></button></div>"`,
        );
    });

    it('draws a toned count on an opaque ground', () => {
        const { container } = render(
            <Tabs items={jobTabs} value="work" listLabel="Job sections" countCap={99} />,
        );
        const count = container.querySelector<HTMLElement>('[data-testid="tab-count-alerts"]')!;
        expect(count.className.split(' ')).toEqual(
            expect.arrayContaining(['bg-background', 'rounded-full']),
        );
        const inner = count.querySelector('span')!;
        expect(inner.className.split(' ')).toEqual(
            expect.arrayContaining([
                'bg-destructive/10',
                'text-destructive-on-wash',
                'tabular-nums',
            ]),
        );
        expect(inner.textContent).toBe('3');
        expect(container.querySelector('[data-testid="tab-count-history"]')!.textContent).toBe(
            '99+',
        );
        expect(container.querySelector('[data-testid="tab-history"] .sr-only')!.textContent).toBe(
            '120',
        );
    });
});

describe('Tabs, overflow', () => {
    it('wraps instead of scrolling', () => {
        const { container } = render(
            <Tabs items={jobTabs} value="work" listLabel="Job sections" overflow="wrap" />,
        );
        const classes = list(container)!.className.split(' ');
        expect(classes).toContain('flex-wrap');
        for (const gone of ['no-scrollbar', 'overflow-x-auto', '-my-1', 'py-1']) {
            expect(classes).not.toContain(gone);
        }
    });

    it('renders one branch below menuBelow', () => {
        stubMatchMedia(false);
        const narrow = render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                panels={panels}
            />,
        );
        expect(list(narrow.container)).toBeNull();
        expect(menuButton()!.getAttribute('aria-haspopup')).toBe('menu');
        expect(narrow.container.querySelector('[data-testid="pane-work"]')).not.toBeNull();
        cleanup();

        stubMatchMedia(true);
        const wide = render(
            <Tabs items={jobTabs} value="work" listLabel="Job sections" overflow="menu" />,
        );
        expect(list(wide.container)).not.toBeNull();
        expect(menuButton()).toBeNull();
    });

    it('selects from the menu and returns focus to the button', async () => {
        stubMatchMedia(false);
        const changes: [string, TabsChange][] = [];
        function Host() {
            const [value, setValue] = useState('work');
            return (
                <Tabs
                    items={jobTabs}
                    value={value}
                    onValueChange={(next, change) => {
                        changes.push([next, change]);
                        setValue(next);
                    }}
                    listLabel="Job sections"
                    overflow="menu"
                    panels={panels}
                />
            );
        }
        render(<Host />);
        await openMenu();
        expect(row('work')!.getAttribute('aria-checked')).toBe('true');
        fireEvent.click(row('alerts')!);
        await settle();
        expect(changes.at(-1)).toEqual(['alerts', { source: 'pointer' }]);
        expect(document.activeElement).toBe(menuButton());

        await openMenu();
        fireEvent.keyDown(row('waiting')!, { key: 'Enter' });
        await settle();
        expect(changes.at(-1)).toEqual(['waiting', { source: 'keyboard' }]);
    });

    it("reads a capped count in full in the menu button's name", async () => {
        stubMatchMedia(false);
        render(
            <Tabs
                items={jobTabs}
                value="history"
                listLabel="Job sections"
                overflow="menu"
                countCap={99}
            />,
        );
        const button = menuButton()!;
        expect(button.getAttribute('aria-label')).toBe('History, 120');
        expect(button.textContent).toContain('99+');
        await openMenu();
        expect(row('checks')!.textContent).toContain('12');
    });
});

/** A matchMedia stand-in whose answer the test flips, firing `change` like a resize. */
function stubResizableMatchMedia(initial: boolean) {
    let matches = initial;
    const listeners = new Set<() => void>();
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            get matches() {
                return matches;
            },
            media,
            onchange: null,
            addEventListener: (_: string, fn: () => void) => listeners.add(fn),
            removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
    return (next: boolean) =>
        act(() => {
            matches = next;
            listeners.forEach((fn) => fn());
        });
}

const linkTabs: TabItem[] = [
    { value: 'work', label: 'Work', to: '/jobs/7/work' },
    { value: 'alerts', label: 'Alerts', to: '/jobs/7/alerts', count: 3 },
    { value: 'history', label: 'History', to: '/jobs/7/history', count: 120 },
];

describe('Tabs, the menu across the breakpoint', () => {
    const mounts = { work: 0 };
    function Field() {
        useEffect(() => {
            mounts.work += 1;
        }, []);
        return <input data-testid="field" aria-label="Note" />;
    }
    const fieldPanels = { work: <Field /> };
    afterEach(() => {
        mounts.work = 0;
    });

    it('mounts the active panel once on a phone', () => {
        stubMatchMedia(false);
        render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                panels={fieldPanels}
            />,
        );
        expect(menuButton()).not.toBeNull();
        expect(mounts.work).toBe(1);
    });

    it('keeps a typed value and its focus when the breakpoint is crossed, both ways', () => {
        const resize = stubResizableMatchMedia(true);
        const { container } = render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                panels={fieldPanels}
            />,
        );
        const field = container.querySelector<HTMLInputElement>('[data-testid="field"]')!;
        field.value = 'Brake pads';
        field.focus();
        resize(false);
        expect(menuButton()).not.toBeNull();
        expect(container.querySelector('[data-testid="field"]')).toBe(field);
        expect(field.value).toBe('Brake pads');
        expect(document.activeElement).toBe(field);
        resize(true);
        expect(menuButton()).toBeNull();
        expect(container.querySelector('[data-testid="field"]')).toBe(field);
        expect(document.activeElement).toBe(field);
        expect(mounts.work).toBe(1);
    });

    it('keeps the panels tab panels, named by the menu button', () => {
        stubMatchMedia(false);
        const { container } = render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                panels={fieldPanels}
            />,
        );
        const panel = container.querySelector('[data-testid="tabpanel-work"]')!;
        expect(panel.getAttribute('role')).toBe('tabpanel');
        const button = menuButton()!;
        expect(button.id).not.toBe('');
        expect(panel.getAttribute('aria-labelledby')).toBe(button.id);
    });

    it('leaves the panel named by its tab while the bar is drawn', () => {
        stubMatchMedia(true);
        const { container } = render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                panels={fieldPanels}
            />,
        );
        const panel = container.querySelector('[data-testid="tabpanel-work"]')!;
        const tab = container.querySelector('[data-testid="tab-work"]')!;
        expect(menuButton()).toBeNull();
        expect(tab.id).not.toBe('');
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
    });

    it('takes the full width, the count beside the label', () => {
        stubMatchMedia(false);
        render(<Tabs items={jobTabs} value="alerts" listLabel="Job sections" overflow="menu" />);
        const classes = menuButton()!.className.split(' ');
        expect(classes).toEqual(expect.arrayContaining(['w-full', 'justify-between']));
        expect(classes).not.toContain('self-start');
    });

    it('shows the capped figure in a row, the full number read', async () => {
        stubMatchMedia(false);
        render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                countCap={99}
            />,
        );
        await openMenu();
        const history = row('history')!;
        expect(history.querySelector('[aria-hidden="true"]')!.textContent).toBe('99+');
        expect(history.querySelector('.sr-only')!.textContent).toBe('120');
        expect(row('checks')!.querySelector('.sr-only')).toBeNull();
    });

    it('draws a link menu: anchors, the current one ticked, and a choice closes it', async () => {
        stubMatchMedia(false);
        const routed: string[] = [];
        render(
            <Tabs
                items={linkTabs}
                kind="links"
                value="alerts"
                listLabel="Job sections"
                overflow="menu"
                onNavigate={(to, event) => {
                    event.preventDefault();
                    routed.push(to);
                }}
            />,
        );
        expect(menuButton()!.getAttribute('aria-label')).toBe('Alerts, 3');
        await openMenu();
        const current = row('alerts')!;
        expect(current.tagName).toBe('A');
        expect(current.getAttribute('href')).toBe('/jobs/7/alerts');
        expect(current.getAttribute('aria-current')).toBe('page');
        expect(current.querySelector('svg')).not.toBeNull();
        expect(row('work')!.querySelector('svg')).toBeNull();
        expect(row('work')!.hasAttribute('aria-current')).toBe(false);
        fireEvent.click(row('history')!, { button: 0 });
        await settle();
        expect(routed).toEqual(['/jobs/7/history']);
        expect(row('history')).toBeNull();
        expect(menuButton()!.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(menuButton());
    });
});

describe('Tabs, the bar hook', () => {
    const bar = (container: HTMLElement) =>
        container.querySelector<HTMLElement>('[data-slot="tabs-bar"]');
    const classes = (element: HTMLElement | null) =>
        (element?.getAttribute('class') ?? '').split(' ').filter(Boolean);

    it('names the bar in both variants, around the tab list', () => {
        const underline = render(<Tabs items={jobTabs} value="work" listLabel="Job sections" />);
        expect(bar(underline.container)).not.toBeNull();
        expect(bar(underline.container)!.querySelector('[data-slot="tabs-list"]')).not.toBeNull();
        expect(classes(bar(underline.container))).toEqual(['border-border', 'border-b']);
        cleanup();
        const pill = render(
            <Tabs items={jobTabs} value="work" listLabel="Job sections" variant="pill" />,
        );
        expect(bar(pill.container)).not.toBeNull();
        expect(classes(bar(pill.container))).toEqual([]);
    });

    it('merges barClass after its own classes', () => {
        const underline = render(
            <Tabs items={jobTabs} value="work" listLabel="Job sections" barClass="mb-3" />,
        );
        expect(classes(bar(underline.container))).toEqual(['border-border', 'border-b', 'mb-3']);
        cleanup();
        const pill = render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                variant="pill"
                barClass="mb-3"
            />,
        );
        expect(classes(bar(pill.container))).toEqual(['mb-3']);
    });

    it('lets a consumer class replace the rule', () => {
        const { container } = render(
            <Tabs items={jobTabs} value="work" listLabel="Job sections" barClass="border-b-0" />,
        );
        expect(classes(bar(container))).toEqual(['border-border', 'border-b-0']);
    });

    it('draws no bar and applies no class in the menu', () => {
        stubMatchMedia(false);
        const { container } = render(
            <Tabs
                items={jobTabs}
                value="work"
                listLabel="Job sections"
                overflow="menu"
                barClass="mb-3"
            />,
        );
        expect(bar(container)).toBeNull();
        expect(document.body.querySelector('.mb-3')).toBeNull();
    });
});
