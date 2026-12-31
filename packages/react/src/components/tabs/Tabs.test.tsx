import { useState } from 'react';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Tabs } from './Tabs';
import type { TabItem } from './tabItem';

installDomShims();
afterEach(cleanup);

const items: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'jobs', label: 'Jobs', count: 4 },
    { value: 'parts', label: 'Parts', count: 0 },
];

const panels: Record<string, ReactNode> = {
    overview: <p data-testid="pane-overview">Overview</p>,
    jobs: <p data-testid="pane-jobs">Jobs</p>,
    parts: <p data-testid="pane-parts">Parts</p>,
};

type TabsProps = Parameters<typeof Tabs>[0];

function mountTabs(overrides: Partial<TabsProps> = {}) {
    return render(
        <Tabs items={items} value="overview" listLabel="Sections" panels={panels} {...overrides} />,
    );
}

const trigger = (container: HTMLElement, value: string): HTMLElement =>
    container.querySelector(`[data-testid="tab-${value}"]`) as HTMLElement;
const query = (container: HTMLElement, id: string): HTMLElement | null =>
    container.querySelector(`[data-testid="${id}"]`);
const list = (container: HTMLElement): HTMLElement =>
    container.querySelector('[role="tablist"]') as HTMLElement;
const tabs = (container: HTMLElement): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>('[role="tab"]'));

/** Focus a trigger the way a user arrives on it. */
function arriveOn(container: HTMLElement, value: string): void {
    act(() => trigger(container, value).focus());
}

describe('Tabs', () => {
    it('marks its list and triggers so the page-density styles can find them', () => {
        const { container } = mountTabs();
        expect(list(container).getAttribute('data-slot')).toBe('tabs-list');
        expect(list(container).getAttribute('data-variant')).toBe('underline');
        expect(tabs(container)).toHaveLength(3);
        for (const tab of tabs(container))
            expect(tab.getAttribute('data-slot')).toBe('tabs-trigger');
    });

    it('tells the pill bar from the underline bar', () => {
        const { container } = mountTabs({ variant: 'pill', listLabel: 'Kinds' });
        expect(list(container).getAttribute('data-variant')).toBe('pill');
    });

    it('renders one trigger per item, labelled', () => {
        const { container } = mountTabs();
        // The label's own span: a trigger's text would run the count into it.
        const labels = tabs(container).map((tab) => tab.querySelector('span')!.textContent);
        expect(labels).toEqual(['Overview', 'Jobs', 'Parts']);
    });

    // A zero is noise on a tab — "Parts 0" says nothing "Parts" does not.
    it('shows a count only when there is something to count', () => {
        const { container } = mountTabs();
        expect(query(container, 'tab-count-jobs')!.textContent).toBe('4');
        expect(query(container, 'tab-count-parts')).toBeNull();
        expect(query(container, 'tab-count-overview')).toBeNull();
    });

    it('puts a tag before the label when the item has one', () => {
        const { container } = mountTabs({
            items: [...items, { value: 'reviews', label: 'Reviews', tag: 'NEW' }],
        });
        const tab = trigger(container, 'reviews');
        const tag = tab.querySelector('[data-testid="tab-tag-reviews"]')!;
        expect(tag.textContent).toBe('NEW');
        expect(tab.textContent).toBe('NEWReviews');
        expect(query(container, 'tab-tag-overview')).toBeNull();
    });

    // The library removes an inactive panel altogether; the Vue family keeps a hidden element
    // and every trigger's `aria-controls` names it. This component keeps the Vue DOM, and a
    // panel that is not shown must be hidden, or each is an empty tab stop that draws a focus
    // ring around nothing.
    it('hides every panel that is not selected, so none of them is a tab stop', () => {
        const { container } = mountTabs({ value: 'jobs' });
        const hidden = Array.from(container.querySelectorAll('[role="tabpanel"]'))
            .filter((panel) => panel.hasAttribute('hidden'))
            .map((panel) => panel.getAttribute('data-testid'));
        expect(hidden).toEqual(['tabpanel-overview', 'tabpanel-parts']);
    });

    it('renders only the selected panel', () => {
        const { container } = mountTabs({ value: 'jobs' });
        expect(query(container, 'pane-jobs')).not.toBeNull();
        expect(query(container, 'pane-overview')).toBeNull();
    });

    it('marks the selected trigger and leaves the others unselected', () => {
        const { container } = mountTabs({ value: 'jobs' });
        expect(trigger(container, 'jobs').getAttribute('aria-selected')).toBe('true');
        expect(trigger(container, 'jobs').getAttribute('data-state')).toBe('active');
        expect(trigger(container, 'overview').getAttribute('aria-selected')).toBe('false');
        expect(trigger(container, 'overview').getAttribute('data-state')).toBe('inactive');
    });

    // Pointer activation happens on mousedown, not click — a tab must not wait
    // for the button to come back up before it responds.
    it('asks for the pressed tab instead of selecting it itself', () => {
        const onValueChange = vi.fn();
        const { container } = mountTabs({ onValueChange });
        fireEvent.mouseDown(trigger(container, 'parts'));
        expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'pointer' });
        // Still showing the old panel: the caller owns the value.
        expect(query(container, 'pane-overview')).not.toBeNull();
    });

    it('follows the value it is given', () => {
        const { container, rerender } = mountTabs();
        rerender(<Tabs items={items} value="parts" listLabel="Sections" panels={panels} />);
        expect(query(container, 'pane-parts')).not.toBeNull();
        expect(query(container, 'pane-overview')).toBeNull();
        expect(trigger(container, 'parts').getAttribute('aria-selected')).toBe('true');
    });

    it('follows the parent when it accepts the change', () => {
        function Parent() {
            const [tab, setTab] = useState('overview');
            return (
                <Tabs
                    items={items}
                    value={tab}
                    onValueChange={setTab}
                    listLabel="Sections"
                    panels={panels}
                />
            );
        }
        const { container } = render(<Parent />);
        fireEvent.mouseDown(trigger(container, 'jobs'));
        expect(query(container, 'pane-jobs')).not.toBeNull();
        expect(trigger(container, 'jobs').getAttribute('aria-selected')).toBe('true');
    });

    // The Vue family is controlled only; the translation rule adds `defaultValue`, and with
    // none given the bar starts on the first item rather than on nothing.
    it('keeps its own value when uncontrolled, starting on the first item', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Tabs
                items={items}
                listLabel="Sections"
                panels={panels}
                onValueChange={onValueChange}
            />,
        );
        expect(trigger(container, 'overview').getAttribute('aria-selected')).toBe('true');
        fireEvent.mouseDown(trigger(container, 'jobs'));
        expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'pointer' });
        expect(query(container, 'pane-jobs')).not.toBeNull();
    });

    // RECORDED, NOT INTENDED (docs/residuals.md). The uncontrolled bar takes its starting value
    // once, on the first render, from the first item; items that arrive later (a fetch) find it
    // on the empty value, so no tab is selected and no panel is drawn until one is pressed. The
    // Vue family is controlled only and has no such case.
    it('selects nothing when uncontrolled and its items arrive after the first render', () => {
        const { container, rerender } = render(
            <Tabs items={[]} listLabel="Sections" panels={panels} />,
        );
        rerender(<Tabs items={items} listLabel="Sections" panels={panels} />);
        expect(tabs(container)).toHaveLength(3);
        for (const tab of tabs(container)) expect(tab.getAttribute('aria-selected')).toBe('false');
        expect(container.querySelectorAll('[role="tabpanel"]:not([hidden])')).toHaveLength(0);
        expect(query(container, 'pane-overview')).toBeNull();
    });

    it('starts on defaultValue when uncontrolled', () => {
        const { container } = render(
            <Tabs items={items} defaultValue="parts" listLabel="Sections" panels={panels} />,
        );
        expect(query(container, 'pane-parts')).not.toBeNull();
    });

    // Pins a mistake the Vue family made once: own panel ids left every trigger's
    // aria-controls pointing at an element that did not exist.
    it('points each trigger at a panel that exists', () => {
        const { container } = mountTabs({ value: 'jobs' });
        for (const value of ['overview', 'jobs', 'parts']) {
            const controls = trigger(container, value).getAttribute('aria-controls');
            expect(controls).toBeTruthy();
            expect(query(container, `tabpanel-${value}`)!.getAttribute('id')).toBe(controls);
        }
    });

    it('gives two tab bars on one page their own panel ids', () => {
        const { container } = render(
            <div>
                <Tabs items={items} value="overview" listLabel="Left" panels={panels} />
                <Tabs items={items} value="overview" listLabel="Right" panels={panels} />
            </div>,
        );
        const ids = Array.from(container.querySelectorAll('[data-testid="tabpanel-overview"]')).map(
            (panel) => panel.getAttribute('id'),
        );
        expect(ids).toHaveLength(2);
        expect(new Set(ids).size).toBe(2);
    });

    // A page whose panels fetch on mount would otherwise re-fetch — and flash a loading
    // state — every time someone switched back to a tab they had already read.
    describe('with forceMount', () => {
        it('keeps every panel mounted', () => {
            const { container } = mountTabs({ forceMount: true });
            expect(query(container, 'pane-overview')).not.toBeNull();
            expect(query(container, 'pane-parts')).not.toBeNull();
        });

        it('still hides the panels that are not selected', () => {
            const { container } = mountTabs({ forceMount: true });
            expect(query(container, 'tabpanel-overview')!.hasAttribute('hidden')).toBe(false);
            expect(query(container, 'tabpanel-parts')!.getAttribute('hidden')).toBe('');
        });

        it('does not unmount a panel across a switch', () => {
            const { container, rerender } = mountTabs({ forceMount: true });
            const before = query(container, 'pane-parts');
            rerender(
                <Tabs
                    items={items}
                    value="parts"
                    listLabel="Sections"
                    panels={panels}
                    forceMount
                />,
            );
            expect(query(container, 'pane-parts')).toBe(before);
            expect(query(container, 'tabpanel-parts')!.hasAttribute('hidden')).toBe(false);
        });
    });

    // Two underlined bars on one screen read as one bar that has lost its place, so a nested
    // set has to differ in kind, not just in position.
    describe('the pill variant', () => {
        it('drops the underline bar for a pill row', () => {
            const underline = mountTabs();
            expect(list(underline.container).parentElement!.classList).toContain('border-b');
            cleanup();
            const pills = mountTabs({ variant: 'pill', listLabel: 'Kinds' });
            expect(list(pills.container).parentElement!.classList).not.toContain('border-b');
            expect(trigger(pills.container, 'overview').classList).toContain('rounded-full');
        });

        it('keeps the same selection behaviour', () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ variant: 'pill', listLabel: 'Kinds', onValueChange });
            fireEvent.mouseDown(trigger(container, 'parts'));
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'pointer' });
        });
    });

    it('names the tab list, so a page with two of them is not two unnamed lists', () => {
        const { container } = mountTabs();
        expect(list(container).getAttribute('aria-label')).toBe('Sections');
    });

    it('renders no panel content for a value no item describes, rather than guessing', () => {
        const { container } = mountTabs({ value: 'nope' });
        expect(container.querySelectorAll('[data-testid^="pane-"]')).toHaveLength(0);
        expect(tabs(container)).toHaveLength(3);
    });

    it('renders an empty panel for an item that has no entry in `panels`', () => {
        const { container } = mountTabs({ value: 'jobs', panels: { overview: panels.overview } });
        expect(query(container, 'tabpanel-jobs')!.childElementCount).toBe(0);
        expect(query(container, 'tabpanel-jobs')!.hasAttribute('hidden')).toBe(false);
    });

    it('renders an empty bar without throwing when there are no items', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Tabs items={[]} listLabel="Sections" onValueChange={onValueChange} />,
        );
        expect(list(container).getAttribute('aria-label')).toBe('Sections');
        expect(tabs(container)).toHaveLength(0);
        expect(container.querySelectorAll('[role="tabpanel"]')).toHaveLength(0);
        expect(onValueChange).not.toHaveBeenCalled();
    });

    // The bar does not pick a replacement when the active item goes: the value stays the one
    // that names nothing, as for any value no item describes, until the caller sets another.
    // It reports nothing, and the item coming back is selected again.
    it('keeps the value of an active item that is removed, and selects it again when it returns', () => {
        const onValueChange = vi.fn();
        const { container, rerender } = render(
            <Tabs
                items={items}
                defaultValue="jobs"
                listLabel="Sections"
                panels={panels}
                onValueChange={onValueChange}
            />,
        );
        const without = items.filter((item) => item.value !== 'jobs');
        rerender(
            <Tabs
                items={without}
                defaultValue="jobs"
                listLabel="Sections"
                panels={panels}
                onValueChange={onValueChange}
            />,
        );
        expect(tabs(container)).toHaveLength(2);
        expect(tabs(container).map((tab) => tab.getAttribute('aria-selected'))).toEqual([
            'false',
            'false',
        ]);
        expect(container.querySelectorAll('[data-testid^="pane-"]')).toHaveLength(0);
        expect(onValueChange).not.toHaveBeenCalled();

        rerender(
            <Tabs
                items={items}
                defaultValue="jobs"
                listLabel="Sections"
                panels={panels}
                onValueChange={onValueChange}
            />,
        );
        expect(trigger(container, 'jobs').getAttribute('aria-selected')).toBe('true');
        expect(query(container, 'pane-jobs')).not.toBeNull();
    });

    // The keyboard, driven. Every case presses a key on a mounted component and reads what
    // happened, because roving focus is a promise only a keypress can check. The pattern is
    // the ARIA tabs one: selection follows focus, and the arrows WRAP at the ends. The library
    // moves focus on a timer after the keydown, hence `waitFor`.
    describe('the keyboard', () => {
        const press = (container: HTMLElement, from: string, key: string): void => {
            fireEvent.keyDown(trigger(container, from), { key });
        };

        // The same shape as reka's roving group: the list is `tabindex=0` and the one tab
        // stop, every trigger starts at `-1`, and the list hands focus to the selected
        // trigger when it receives it. Do not "fix" either half.
        it('is one tab stop, and Tab lands on the selected trigger', async () => {
            const { container } = mountTabs({ value: 'jobs' });
            expect(tabs(container).map((tab) => tab.getAttribute('tabindex'))).toEqual([
                '-1',
                '-1',
                '-1',
            ]);
            const stops = Array.from(container.querySelectorAll('[tabindex]')).filter(
                (el) => Number(el.getAttribute('tabindex')) >= 0 && !el.closest('[hidden]'),
            );
            // The one visible panel is a stop of its own (the library makes a panel focusable);
            // the bar is one.
            expect(stops.map((el) => el.getAttribute('role'))).toEqual(['tablist', 'tabpanel']);

            act(() => list(container).focus());
            await waitFor(() => expect(document.activeElement).toBe(trigger(container, 'jobs')));
        });

        it('gives the focused trigger the tab stop once it has focus', async () => {
            const { container } = render(
                <Tabs items={items} defaultValue="overview" listLabel="Sections" panels={panels} />,
            );
            arriveOn(container, 'overview');
            press(container, 'overview', 'ArrowRight');
            await waitFor(() =>
                expect(tabs(container).map((tab) => tab.getAttribute('tabindex'))).toEqual([
                    '-1',
                    '0',
                    '-1',
                ]),
            );
        });

        // What would catch it: a tab stop fixed at render on the tab the page started with.
        it('hands focus to whichever trigger is selected now', async () => {
            const { container, rerender } = mountTabs({ value: 'overview' });
            rerender(<Tabs items={items} value="parts" listLabel="Sections" panels={panels} />);
            act(() => list(container).focus());
            await waitFor(() => expect(document.activeElement).toBe(trigger(container, 'parts')));
        });

        // With no selected trigger the bar must still be reachable, or a keyboard user cannot
        // get into it at all. Radix leaves the list at tabindex 0 here too.
        it('still lets Tab into the bar when the value names no item', async () => {
            const { container } = mountTabs({ value: 'nope' });
            expect(list(container).getAttribute('tabindex')).toBe('0');
            act(() => list(container).focus());
            await waitFor(() => expect(tabs(container)).toContain(document.activeElement));
        });

        it('steps back with the left arrow, selecting and focusing the previous tab', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ value: 'jobs', onValueChange });
            arriveOn(container, 'jobs');
            press(container, 'jobs', 'ArrowLeft');
            await waitFor(() =>
                expect(document.activeElement).toBe(trigger(container, 'overview')),
            );
            expect(onValueChange).toHaveBeenLastCalledWith('overview', { source: 'keyboard' });
        });

        // Wrap, as the tabs pattern and CLAUDE.md's radio-group shape both say. What would
        // catch it: a clamp (the listbox pattern) at the last tab.
        it('wraps from the last tab to the first on the right arrow', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ value: 'parts', onValueChange });
            arriveOn(container, 'parts');
            press(container, 'parts', 'ArrowRight');
            await waitFor(() =>
                expect(document.activeElement).toBe(trigger(container, 'overview')),
            );
            expect(onValueChange).toHaveBeenLastCalledWith('overview', { source: 'keyboard' });
        });

        it('wraps from the first tab to the last on the left arrow', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ value: 'overview', onValueChange });
            arriveOn(container, 'overview');
            press(container, 'overview', 'ArrowLeft');
            await waitFor(() => expect(document.activeElement).toBe(trigger(container, 'parts')));
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'keyboard' });
        });

        it('jumps to the first and last tab with Home and End', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ value: 'jobs', onValueChange });
            arriveOn(container, 'jobs');
            press(container, 'jobs', 'End');
            await waitFor(() => expect(document.activeElement).toBe(trigger(container, 'parts')));
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'keyboard' });
            press(container, 'parts', 'Home');
            await waitFor(() =>
                expect(document.activeElement).toBe(trigger(container, 'overview')),
            );
            expect(onValueChange).toHaveBeenLastCalledWith('overview', { source: 'keyboard' });
        });

        // A horizontal bar answers the horizontal arrows. What would catch it: a bar that
        // also eats the vertical arrows, which a page scroll then loses while focus is on it.
        it('leaves the vertical arrows alone', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ value: 'overview', onValueChange });
            arriveOn(container, 'overview');
            const notPrevented = fireEvent.keyDown(trigger(container, 'overview'), {
                key: 'ArrowDown',
            });
            await new Promise((resolve) => setTimeout(resolve, 20));
            expect(notPrevented).toBe(true);
            expect(onValueChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(trigger(container, 'overview'));
        });

        // The caller owns the value and may refuse a change, so the arrow asks and the
        // selection stays where it was until the value changes.
        it('asks for the next tab and does not show it until the caller takes it', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ value: 'overview', onValueChange });
            arriveOn(container, 'overview');
            press(container, 'overview', 'ArrowRight');
            await waitFor(() =>
                expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'keyboard' }),
            );
            expect(trigger(container, 'overview').getAttribute('aria-selected')).toBe('true');
            expect(query(container, 'pane-overview')).not.toBeNull();
        });

        // Selection follows focus (the library's default activation mode), as in Vue.
        it('selects on focus, not only on Enter', () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onValueChange });
            arriveOn(container, 'parts');
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'pointer' });
        });

        it('selects on Enter and Space', () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onValueChange });
            fireEvent.keyDown(trigger(container, 'jobs'), { key: 'Enter' });
            expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'keyboard' });
            fireEvent.keyDown(trigger(container, 'parts'), { key: ' ' });
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'keyboard' });
        });

        // A change that opens a question moves the focus to it at once, and an uncancelled key
        // would then press whatever took the focus.
        it('cancels the Enter and the Space that choose a tab, and no other key', () => {
            const { container } = mountTabs({ value: 'overview', onValueChange: vi.fn() });
            const press_ = (value: string, key: string) =>
                fireEvent.keyDown(trigger(container, value), { key });
            expect(press_('jobs', 'Enter')).toBe(false);
            expect(press_('jobs', ' ')).toBe(false);
            // The current tab asks for nothing, and an arrow that is not the bar's neither.
            expect(press_('overview', 'Enter')).toBe(true);
            expect(press_('jobs', 'ArrowDown')).toBe(true);
            expect(press_('jobs', 'a')).toBe(true);
        });

        it('leaves the Enter on a disabled tab alone', () => {
            const { container } = mountTabs({
                value: 'overview',
                items: [
                    { value: 'overview', label: 'Overview' },
                    { value: 'jobs', label: 'Jobs', disabled: true },
                ],
            });
            expect(fireEvent.keyDown(trigger(container, 'jobs'), { key: 'Enter' })).toBe(true);
        });

        it('asks for the change before a consumer keydown on the root, which sees it spent', () => {
            const order: string[] = [];
            const { container } = mountTabs({
                value: 'overview',
                onValueChange: () => order.push('change'),
                onKeyDown: (event) => order.push(`root ${event.defaultPrevented}`),
            });
            fireEvent.keyDown(trigger(container, 'jobs'), { key: 'Enter' });
            expect(order).toEqual(['change', 'root true']);
        });

        it('chooses nothing when a consumer cancels the key on its way down', () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({
                value: 'overview',
                onValueChange,
                onKeyDownCapture: (event) => event.preventDefault(),
            });
            fireEvent.keyDown(trigger(container, 'jobs'), { key: 'Enter' });
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('works the same on the pill bar', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({
                value: 'parts',
                variant: 'pill',
                listLabel: 'Kinds',
                onValueChange,
            });
            arriveOn(container, 'parts');
            press(container, 'parts', 'ArrowRight');
            await waitFor(() =>
                expect(onValueChange).toHaveBeenLastCalledWith('overview', { source: 'keyboard' }),
            );
        });
    });

    // The focus ring is this family's whole colour story, so it is pinned here as well as in
    // `portability.test.ts`. `--ring` and `--primary` are one colour in five of six theme/mode
    // pairs: a ring with no gap, drawn against the filled edge of an active pill, measures 1.00.
    describe('the control-state recipe', () => {
        const recipe = [
            'focus-visible:ring-2',
            'focus-visible:ring-ring',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
            'outline-none',
        ];

        it.each(['underline', 'pill'] as const)(
            'gives the %s trigger the whole ring',
            (variant) => {
                const { container } = mountTabs({ variant, listLabel: 'Kinds' });
                for (const tab of tabs(container)) {
                    const classes = Array.from(tab.classList);
                    expect(classes).toEqual(expect.arrayContaining(recipe));
                    expect(classes.some((c) => /^focus[\w-]*:ring-ring\//.test(c))).toBe(false);
                }
            },
        );

        it('gives the panel the same ring, since the library makes it focusable', () => {
            const { container } = mountTabs();
            expect(Array.from(query(container, 'tabpanel-overview')!.classList)).toEqual(
                expect.arrayContaining(recipe),
            );
        });

        // The underline bar scrolls sideways, and an overflow axis other than `visible` clips
        // the other axis too, so the scroller reaches 4px past the triggers with `py-1 -my-1`.
        // The 1px rule is therefore its non-scrolling parent's border. jsdom has no layout:
        // this pins the structure.
        it('keeps the rule on a parent of the scroller, so the underline meets it and the ring is not clipped', () => {
            const { container } = mountTabs();
            const el = list(container);
            expect(Array.from(el.classList)).toEqual(
                expect.arrayContaining(['overflow-x-auto', 'py-1', '-my-1']),
            );
            expect(el.classList).not.toContain('border-b');
            expect(el.parentElement!.classList.contains('border-b')).toBe(true);
            expect(el.parentElement!.classList.contains('overflow-x-auto')).toBe(false);
        });

        // `no-scrollbar` looks cosmetic and is load-bearing: a space-taking scrollbar floats
        // the underline off the rule by its height (15px measured).
        it("hides the scroller's scrollbar, which would push the underline off the rule", () => {
            const { container } = mountTabs();
            expect(list(container).classList).toContain('no-scrollbar');
        });

        it('draws no rule under the pill bar', () => {
            const { container } = mountTabs({ variant: 'pill', listLabel: 'Kinds' });
            expect(list(container).parentElement!.classList.contains('border-b')).toBe(false);
        });

        it('draws the selected state with the role, never with a ramp rung or a halved edge', () => {
            const html = mountTabs().container.innerHTML;
            expect(html).toContain('data-[state=active]:border-b-primary');
            expect(html).toContain('data-[state=active]:text-primary-on-wash');
            expect(html).not.toMatch(/\b(?:teal|purple|emerald|red|blue|green|gray)-\d/);
            expect(html).not.toContain('area-tint');
        });

        it('names the pill wash with the contract role', () => {
            const { container } = mountTabs({ variant: 'pill', listLabel: 'Kinds' });
            const classes = Array.from(trigger(container, 'overview').classList);
            expect(classes).toContain('data-[state=active]:bg-accent-tint');
            expect(classes).toContain('data-[state=active]:border-primary');
        });

        it('gives the count the same role ink on its own ground in each variant', () => {
            const underline = mountTabs();
            expect(Array.from(query(underline.container, 'tab-count-jobs')!.classList)).toEqual(
                expect.arrayContaining(['bg-accent-tint', 'text-primary-on-wash']),
            );
            cleanup();
            const pill = mountTabs({ variant: 'pill', listLabel: 'Kinds' });
            expect(Array.from(query(pill.container, 'tab-count-jobs')!.classList)).toEqual(
                expect.arrayContaining(['bg-background', 'text-primary-on-wash']),
            );
        });

        // The marker used to be the purple badge tone, a fixed palette hue with no role behind
        // it. The role pair that exists, measured, is what the tag takes now.
        it('gives the tag the gated role tone and not a swatch', () => {
            const { container } = mountTabs({
                items: [...items, { value: 'reviews', label: 'Reviews', tag: 'NEW' }],
            });
            expect(query(container, 'tab-tag-reviews')!.getAttribute('data-tone')).toBe('teal');
        });
    });

    describe('what a consumer can and cannot change', () => {
        it('lets a caller class win and lands data attributes on the root', () => {
            const { container } = mountTabs({
                className: 'max-w-xl flex-row',
                'data-x': '1',
            } as Partial<TabsProps>);
            const root = container.firstElementChild as HTMLElement;
            expect(root.classList.contains('max-w-xl')).toBe(true);
            expect(root.classList.contains('flex-row')).toBe(true);
            expect(root.classList.contains('flex-col')).toBe(false);
            expect(root.getAttribute('data-x')).toBe('1');
            // The root carries no `data-slot` of its own, as in Vue; a caller's lands there.
            expect(root.contains(list(container))).toBe(true);
        });

        it('keeps the slots of the list and triggers whatever a caller passes to the root', () => {
            const { container } = mountTabs({ 'data-slot': 'mine' } as Partial<TabsProps>);
            expect((container.firstElementChild as HTMLElement).getAttribute('data-slot')).toBe(
                'mine',
            );
            expect(list(container).getAttribute('data-slot')).toBe('tabs-list');
            for (const tab of tabs(container)) {
                expect(tab.getAttribute('data-slot')).toBe('tabs-trigger');
            }
        });

        it('cannot have its state attributes overwritten by a consumer', () => {
            const hostile = {
                'data-state': 'inactive',
                'data-orientation': 'vertical',
                dir: 'rtl',
            };
            const { container } = mountTabs({ value: 'jobs', ...(hostile as object) });
            const root = container.firstElementChild as HTMLElement;
            expect(root.getAttribute('data-orientation')).toBe('horizontal');
            expect(root.hasAttribute('data-state')).toBe(false);
            expect(root.getAttribute('dir')).toBe('ltr');
        });

        // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value
        // is `undefined` still overrides in a spread: the root's names must survive one.
        it('keeps its state attributes when a consumer passes them as undefined', () => {
            const props = { 'data-orientation': undefined, dir: undefined };
            const { container } = mountTabs({ value: 'jobs', ...(props as object) });
            const root = container.firstElementChild as HTMLElement;
            expect(root.getAttribute('data-orientation')).toBe('horizontal');
            expect(root.getAttribute('dir')).toBe('ltr');
        });

        // The root takes the consumer's handlers and the parts below it own the library's. A
        // press on a tab bubbles up through the tab's own handler first, so the component acts
        // and the consumer's handler on the root runs after it; a consumer cannot veto from
        // there, because the activation has already been requested.
        it('runs the tab own handler before a consumer handler on the root, with no veto', () => {
            const order: string[] = [];
            const { container } = mountTabs({
                onMouseDown: (e) => {
                    order.push('root');
                    e.preventDefault();
                },
                onValueChange: () => order.push('change'),
            });
            fireEvent.mouseDown(trigger(container, 'parts'));
            // A mouse press also focuses the tab, and a focused tab asks again: the refused
            // change is requested twice, both times before the root's handler.
            expect(document.activeElement).toBe(trigger(container, 'parts'));
            expect(order).toEqual(['change', 'change', 'root']);
        });

        it('still activates a tab when a consumer handler on the root does nothing', () => {
            const onKeyDown = vi.fn();
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onKeyDown, onValueChange });
            fireEvent.keyDown(trigger(container, 'jobs'), { key: 'Enter' });
            expect(onKeyDown).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'keyboard' });
        });
    });
    describe('links, activation mode, the change and the count', () => {
        /**
         * The tab whose accessible name is `name`. jsdom lays nothing out, and a browser makes
         * every child of the `inline-flex` trigger a block, which is what puts a space between
         * the parts of the name; the style stands in for that, for the length of one query.
         */
        const nameAsLaidOut = (container: HTMLElement, name: string): HTMLElement => {
            const style = document.createElement('style');
            style.textContent = '[data-slot="tabs-trigger"] > * { display: block; }';
            document.head.append(style);
            try {
                return within(container).getByRole('tab', { name });
            } finally {
                style.remove();
            }
        };

        const pointer = (container: HTMLElement, value: string): void => {
            fireEvent.pointerDown(trigger(container, value));
            fireEvent.mouseDown(trigger(container, value));
        };

        it("keeps today's tab bar without the new props", () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onValueChange });
            expect(list(container)).not.toBeNull();
            expect(tabs(container)).toHaveLength(3);
            expect(container.querySelector('nav')).toBeNull();
            expect(list(container).hasAttribute('data-kind')).toBe(false);
            expect(container.querySelector('[data-slot="tabs-count-label"]')).toBeNull();
            expect(query(container, 'tab-count-jobs')!.hasAttribute('aria-hidden')).toBe(false);
            pointer(container, 'parts');
            expect(onValueChange.mock.lastCall![0]).toBe('parts');
        });

        it('says how the change came', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onValueChange });
            arriveOn(container, 'overview');
            fireEvent.keyDown(trigger(container, 'overview'), { key: 'ArrowRight' });
            await waitFor(() =>
                expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'keyboard' }),
            );
            pointer(container, 'parts');
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'pointer' });
            // A key that changes nothing leaves no flag behind for the next press.
            fireEvent.keyDown(trigger(container, 'overview'), { key: 'ArrowUp' });
            pointer(container, 'jobs');
            expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'pointer' });
        });

        it('selects nothing on an arrow in manual mode', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onValueChange, activationMode: 'manual' });
            arriveOn(container, 'overview');
            fireEvent.keyDown(trigger(container, 'overview'), { key: 'ArrowRight' });
            await waitFor(() => expect(document.activeElement).toBe(trigger(container, 'jobs')));
            expect(onValueChange).not.toHaveBeenCalled();
            fireEvent.keyDown(trigger(container, 'jobs'), { key: 'Enter' });
            expect(onValueChange).toHaveBeenLastCalledWith('jobs', { source: 'keyboard' });
        });

        it('clears a key press once focus leaves the list', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <>
                    <Tabs
                        items={items}
                        value="overview"
                        listLabel="Sections"
                        panels={panels}
                        onValueChange={onValueChange}
                    />
                    <button type="button">After</button>
                </>,
            );
            arriveOn(container, 'overview');
            // Tab leaves the bar: a key on the list that changes nothing.
            fireEvent.keyDown(trigger(container, 'overview'), { key: 'Tab' });
            fireEvent.focusOut(trigger(container, 'overview'), {
                relatedTarget: container.querySelector('button:not([role])'),
            });
            // Later, a change that starts with no pointer press on the list: focus put on a tab.
            act(() => trigger(container, 'parts').focus());
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'pointer' });
        });

        it('clears a key press on a mouse press that comes with no pointer event', async () => {
            const onValueChange = vi.fn();
            const { container } = mountTabs({ onValueChange, activationMode: 'manual' });
            arriveOn(container, 'overview');
            fireEvent.keyDown(trigger(container, 'overview'), { key: 'ArrowRight' });
            await waitFor(() => expect(document.activeElement).toBe(trigger(container, 'jobs')));
            expect(onValueChange).not.toHaveBeenCalled();
            // An assistive technology's default action: a simulated mouse press, no pointerdown.
            fireEvent.mouseDown(trigger(container, 'parts'));
            expect(onValueChange).toHaveBeenLastCalledWith('parts', { source: 'pointer' });
        });

        const linkItems: TabItem[] = [
            { value: 'overview', label: 'Overview', to: '/jobs/1042' },
            { value: 'parts', label: 'Parts', to: '/jobs/1042/parts', count: 3 },
            { value: 'history', label: 'History', to: '/jobs/1042/history' },
        ];
        const mountLinks = (overrides: Partial<TabsProps> = {}) =>
            render(
                <Tabs
                    items={linkItems}
                    value="parts"
                    listLabel="Repair job"
                    kind="links"
                    {...overrides}
                />,
            );

        it('marks no link current when the bar is given no value', () => {
            const { container } = render(
                <Tabs items={linkItems} listLabel="Repair job" kind="links" />,
            );
            expect(container.querySelector('[aria-current]')).toBeNull();
            expect(container.querySelector('[data-state="active"]')).toBeNull();
        });

        it('marks the link defaultValue names when the bar is given no value', () => {
            const { container } = render(
                <Tabs
                    items={linkItems}
                    defaultValue="history"
                    listLabel="Repair job"
                    kind="links"
                />,
            );
            expect(trigger(container, 'history').getAttribute('aria-current')).toBe('page');
            expect(container.querySelectorAll('[aria-current]')).toHaveLength(1);
        });

        it('draws a link bar', () => {
            const { container } = mountLinks();
            const nav = container.querySelector('nav')!;
            expect(nav.getAttribute('aria-label')).toBe('Repair job');
            expect(nav.getAttribute('data-slot')).toBe('tabs-list');
            expect(nav.getAttribute('data-kind')).toBe('links');
            const anchors = Array.from(nav.querySelectorAll('a'));
            expect(anchors.map((a) => a.getAttribute('href'))).toEqual([
                '/jobs/1042',
                '/jobs/1042/parts',
                '/jobs/1042/history',
            ]);
            expect(container.querySelector('[role="tab"]')).toBeNull();
            expect(container.querySelector('[role="tablist"]')).toBeNull();
            expect(container.querySelector('[role="tabpanel"]')).toBeNull();
            expect(anchors.map((a) => a.getAttribute('aria-current'))).toEqual([
                null,
                'page',
                null,
            ]);
            expect(anchors[1]!.getAttribute('data-state')).toBe('active');
            expect(anchors[0]!.getAttribute('data-state')).toBe('inactive');
            const { container: tab } = mountTabs({ value: 'jobs' });
            expect(anchors[1]!.className).toBe(trigger(tab, 'jobs').className);
        });

        it('leaves Enter to the link, which follows it', () => {
            const { container } = mountLinks();
            expect(fireEvent.keyDown(trigger(container, 'parts'), { key: 'Enter' })).toBe(true);
        });

        it('routes a link press through the door', () => {
            const onNavigate = vi.fn(
                (_to: string, event: { type: string; preventDefault(): void }) =>
                    event.preventDefault(),
            );
            const onValueChange = vi.fn();
            const { container } = mountLinks({ onNavigate, onValueChange });
            const link = trigger(container, 'parts');
            fireEvent.click(link);
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.lastCall![0]).toBe('/jobs/1042/parts');
            expect(onNavigate.mock.lastCall![1].type).toBe('click');
            fireEvent.click(link, { ctrlKey: true });
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('draws a link item without to as text', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container } = mountLinks({
                items: [...linkItems, { value: 'invoice', label: 'Invoice' }],
            });
            const text = trigger(container, 'invoice');
            expect(text.tagName).toBe('SPAN');
            expect(text.getAttribute('data-state')).toBe('inactive');
            expect(text.hasAttribute('href')).toBe(false);
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('"invoice" has no `to`'));
            warn.mockRestore();
        });

        it('names the count with countLabel', () => {
            const { container } = mountTabs({
                items: [{ value: 'alerts', label: 'Alerts', count: 3, countLabel: '3 open' }],
                value: 'alerts',
            });
            const tab = trigger(container, 'alerts');
            expect(query(container, 'tab-count-alerts')!.getAttribute('aria-hidden')).toBe('true');
            const read = tab.querySelector('[data-slot="tabs-count-label"]')!;
            expect(read.textContent).toBe('3 open');
            expect(read.className).toBe('sr-only');
            // The name, not the text: the visible count is hidden and the label stands for it.
            expect(nameAsLaidOut(container, 'Alerts 3 open')).toBe(tab);
        });

        it('caps the count', () => {
            const alerts: TabItem[] = [{ value: 'alerts', label: 'Alerts', count: 140 }];
            const { container, rerender } = mountTabs({
                items: alerts,
                value: 'alerts',
                countCap: 99,
            });
            const count = () => query(container, 'tab-count-alerts')!;
            expect(count().textContent).toBe('99+');
            expect(count().getAttribute('aria-hidden')).toBe('true');
            expect(container.querySelector('[data-slot="tabs-count-label"]')!.textContent).toBe(
                '140',
            );
            expect(nameAsLaidOut(container, 'Alerts 140')).toBe(
                container.querySelector('[data-testid="tab-alerts"]'),
            );
            rerender(<Tabs items={alerts} value="alerts" listLabel="Sections" countCap={200} />);
            expect(count().textContent).toBe('140');
            expect(container.querySelector('[data-slot="tabs-count-label"]')).toBeNull();
        });

        it('ignores a countCap that is not a positive integer', () => {
            const alerts: TabItem[] = [{ value: 'alerts', label: 'Alerts', count: 140 }];
            for (const countCap of [0, -5, 2.5, Number.NaN]) {
                const { container, unmount } = mountTabs({
                    items: alerts,
                    value: 'alerts',
                    countCap,
                });
                expect(query(container, 'tab-count-alerts')!.textContent).toBe('140');
                expect(container.querySelector('[data-slot="tabs-count-label"]')).toBeNull();
                unmount();
            }
        });
    });
});
