import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import Tabs from './Tabs.vue';
import type { TabItem } from './tabItem';

const items: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'jobs', label: 'Jobs', count: 4 },
    { value: 'parts', label: 'Parts', count: 0 },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
});

function mountTabs(
    overrides: { modelValue?: string; items?: TabItem[]; forceMount?: boolean } = {},
) {
    const wrapper = mount(Tabs, {
        props: {
            items: overrides.items ?? items,
            modelValue: overrides.modelValue ?? 'overview',
            listLabel: 'Sections',
            forceMount: overrides.forceMount,
        },
        slots: {
            overview: () => h('p', { 'data-testid': 'pane-overview' }, 'Overview'),
            jobs: () => h('p', { 'data-testid': 'pane-jobs' }, 'Jobs'),
            parts: () => h('p', { 'data-testid': 'pane-parts' }, 'Parts'),
        },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const trigger = (wrapper: VueWrapper, value: string) => wrapper.get(`[data-testid="tab-${value}"]`);
const emitted = (wrapper: VueWrapper) => wrapper.emitted<[string]>('update:modelValue')!.at(-1)![0];

/**
 * reka-ui reveals a panel through its Presence component, which settles on an
 * animation frame rather than on the Vue tick. Without this the panel carries
 * the right state and still renders nothing.
 */
const settled = async (): Promise<void> => {
    await nextTick();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    await nextTick();
};

describe('Tabs', () => {
    it('marks its list and triggers so the page-density styles can find them', () => {
        const wrapper = mountTabs();

        const list = wrapper.get('[role="tablist"]');
        expect(list.attributes('data-slot')).toBe('tabs-list');
        expect(list.attributes('data-variant')).toBe('underline');
        const triggers = wrapper.findAll('[role="tab"]');
        expect(triggers).toHaveLength(3);
        for (const tab of triggers) {
            expect(tab.attributes('data-slot')).toBe('tabs-trigger');
        }
    });

    it('tells the pill bar from the underline bar', () => {
        const wrapper = mount(Tabs, {
            props: { items, modelValue: 'overview', listLabel: 'Kinds', variant: 'pill' },
            attachTo: document.body,
        });
        mounted.push(wrapper);

        expect(wrapper.get('[role="tablist"]').attributes('data-variant')).toBe('pill');
    });

    it('renders one trigger per item, labelled', () => {
        const wrapper = mountTabs();

        // The label's own span: a trigger's text() would run the count into it,
        // since the gap beside a count is layout rather than whitespace.
        const labels = wrapper.findAll('[role="tab"]').map((tab) => tab.get('span').text());

        expect(labels).toEqual(['Overview', 'Jobs', 'Parts']);
    });

    // A zero is noise on a tab — "Parts 0" says nothing "Parts" does not.
    it('shows a count only when there is something to count', () => {
        const wrapper = mountTabs();

        expect(wrapper.get('[data-testid="tab-count-jobs"]').text()).toBe('4');
        expect(wrapper.find('[data-testid="tab-count-parts"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="tab-count-overview"]').exists()).toBe(false);
    });

    it('puts a tag before the label when the item has one', () => {
        const wrapper = mountTabs({
            items: [...items, { value: 'reviews', label: 'Reviews', tag: 'NEW' }],
        });

        const trigger = wrapper.get('[data-testid="tab-reviews"]');
        const tag = trigger.get('[data-testid="tab-tag-reviews"]');
        expect(tag.text()).toBe('NEW');
        expect(trigger.text()).toBe('NEWReviews');
        expect(wrapper.find('[data-testid="tab-tag-overview"]').exists()).toBe(false);
    });

    // reka sets `hidden` on a panel that is not present, and a panel it keeps in the DOM
    // is focusable (tabindex 0). A `hidden` key passed as `undefined` replaces reka's own
    // and leaves every inactive panel unhidden, which makes each an empty tab stop that
    // draws a focus ring around nothing. What would catch it: that very `:hidden="undefined"`.
    it('hides every panel that is not selected, so none of them is a tab stop', async () => {
        const wrapper = mountTabs({ modelValue: 'jobs' });
        await settled();

        const hidden = wrapper
            .findAll('[role="tabpanel"]')
            .filter((panel) => panel.attributes('hidden') !== undefined)
            .map((panel) => panel.attributes('data-testid'));
        expect(hidden).toEqual(['tabpanel-overview', 'tabpanel-parts']);
    });

    it('renders only the selected panel', () => {
        const wrapper = mountTabs({ modelValue: 'jobs' });

        expect(wrapper.find('[data-testid="pane-jobs"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="pane-overview"]').exists()).toBe(false);
    });

    it('marks the selected trigger and leaves the others unselected', () => {
        const wrapper = mountTabs({ modelValue: 'jobs' });

        expect(trigger(wrapper, 'jobs').attributes('aria-selected')).toBe('true');
        expect(trigger(wrapper, 'overview').attributes('aria-selected')).toBe('false');
    });

    // Pointer activation happens on mousedown, not click — a tab must not wait
    // for the button to come back up before it responds.
    it('asks for the pressed tab instead of selecting it itself', async () => {
        const wrapper = mountTabs();

        await trigger(wrapper, 'parts').trigger('mousedown');

        expect(emitted(wrapper)).toBe('parts');
        // Still showing the old panel: the caller owns the value.
        expect(wrapper.find('[data-testid="pane-overview"]').exists()).toBe(true);
    });

    it('follows the value it is given', async () => {
        const wrapper = mountTabs();
        await wrapper.setProps({ modelValue: 'parts' });
        await settled();

        expect(wrapper.find('[data-testid="pane-parts"]').exists()).toBe(true);
        expect(wrapper.find('[data-testid="pane-overview"]').exists()).toBe(false);
        expect(trigger(wrapper, 'parts').attributes('aria-selected')).toBe('true');
    });

    /**
     * Pins a mistake this component already made once: setting our own panel ids
     * left every trigger's aria-controls pointing at an element that did not
     * exist, which a screen reader follows into nothing. The wiring is reka's,
     * and the test is that it reaches something real.
     */
    it('points each trigger at a panel that exists', async () => {
        const wrapper = mountTabs({ modelValue: 'jobs' });
        await settled();

        const controls = trigger(wrapper, 'jobs').attributes('aria-controls');

        expect(controls).toBeTruthy();
        expect(wrapper.get('[data-testid="tabpanel-jobs"]').attributes('id')).toBe(controls);
    });

    it('gives two tab bars on one page their own panel ids', async () => {
        // Both inside one app, which is the situation that matters: ids come from
        // a per-app counter, so two separate mounts would each restart at zero and
        // collide for reasons no real page ever meets.
        const page = mount(
            {
                render: () =>
                    h('div', [
                        h(
                            Tabs,
                            { items, modelValue: 'overview', listLabel: 'Left' },
                            {
                                overview: () => h('p'),
                            },
                        ),
                        h(
                            Tabs,
                            { items, modelValue: 'overview', listLabel: 'Right' },
                            {
                                overview: () => h('p'),
                            },
                        ),
                    ]),
            },
            { attachTo: document.body },
        );
        mounted.push(page);
        await settled();

        const ids = page
            .findAll('[data-testid="tabpanel-overview"]')
            .map((panel) => panel.attributes('id'));

        expect(ids).toHaveLength(2);
        expect(new Set(ids).size).toBe(2);
    });

    /**
     * A page whose panels fetch on mount would otherwise re-fetch — and flash a
     * loading state — every time someone switched back to a tab they had
     * already read.
     */
    describe('with forceMount', () => {
        it('keeps every panel mounted', () => {
            const wrapper = mountTabs({ forceMount: true });

            expect(wrapper.find('[data-testid="pane-overview"]').exists()).toBe(true);
            expect(wrapper.find('[data-testid="pane-parts"]').exists()).toBe(true);
        });

        it('still hides the panels that are not selected', () => {
            const wrapper = mountTabs({ forceMount: true });

            expect(wrapper.get('[data-testid="tabpanel-overview"]').attributes('hidden')).toBe(
                undefined,
            );
            expect(wrapper.get('[data-testid="tabpanel-parts"]').attributes('hidden')).toBe('');
        });

        it('does not unmount a panel when its slot content stays put across a switch', async () => {
            const wrapper = mountTabs({ forceMount: true });
            const before = wrapper.get('[data-testid="pane-parts"]').element;

            await wrapper.setProps({ modelValue: 'parts' });
            await settled();

            expect(wrapper.get('[data-testid="pane-parts"]').element).toBe(before);
        });
    });

    /**
     * Two underlined bars on one screen read as one bar that has lost its place,
     * so a nested set has to differ in kind, not just in position.
     */
    describe('the pill variant', () => {
        it('drops the underline bar for a pill row', () => {
            const underline = mountTabs();
            const pills = mount(Tabs, {
                props: { items, modelValue: 'overview', listLabel: 'Kinds', variant: 'pill' },
                slots: { overview: () => h('p') },
                attachTo: document.body,
            });
            mounted.push(pills);

            expect(underline.get('[role="tablist"]').element.parentElement?.classList).toContain(
                'border-b',
            );
            expect(pills.get('[role="tablist"]').element.parentElement?.classList).not.toContain(
                'border-b',
            );
            expect(pills.get('[data-testid="tab-overview"]').classes()).toContain('rounded-full');
        });

        it('keeps the same selection behaviour', async () => {
            const wrapper = mount(Tabs, {
                props: { items, modelValue: 'overview', listLabel: 'Kinds', variant: 'pill' },
                slots: { parts: () => h('p', { 'data-testid': 'pane-parts' }) },
                attachTo: document.body,
            });
            mounted.push(wrapper);

            await wrapper.get('[data-testid="tab-parts"]').trigger('mousedown');

            expect(wrapper.emitted<[string]>('update:modelValue')!.at(-1)![0]).toBe('parts');
        });
    });

    it('names the tab list, so a page with two of them is not two unnamed lists', () => {
        const wrapper = mountTabs();
        expect(wrapper.get('[role="tablist"]').attributes('aria-label')).toBe('Sections');
    });

    // Arrow-key navigation is the whole reason this wraps a primitive rather than
    // being a row of buttons.
    it('moves the selection with the arrow keys', async () => {
        const wrapper = mountTabs();
        (trigger(wrapper, 'overview').element as HTMLElement).focus();
        // reka registers the focused trigger as the current tab stop on the tick
        // after the focus event; without this the arrow key has nothing to move from.
        await nextTick();

        await trigger(wrapper, 'overview').trigger('keydown', { key: 'ArrowRight' });
        await settled();

        expect(emitted(wrapper)).toBe('jobs');
        expect(document.activeElement).toBe(trigger(wrapper, 'jobs').element);
    });

    it('renders no panel content for a value no item describes, rather than guessing', async () => {
        const wrapper = mountTabs({ modelValue: 'nope' });
        await settled();

        // The panel wrappers always exist; what must stay empty is their content.
        expect(wrapper.findAll('[data-testid^="pane-"]')).toHaveLength(0);
        expect(wrapper.findAll('[role="tab"]')).toHaveLength(3);
    });

    /**
     * The keyboard, driven. Every case below presses a key on a mounted component and reads
     * what happened, because reka's roving focus is a promise only a keypress can check.
     *
     * The pattern is the ARIA tabs one, which for a tab list is the radio-group shape and not
     * the listbox shape (CLAUDE.md, "Keyboard ends"): selection follows focus, and the arrows
     * WRAP at the ends. A tab bar is a row of peers you step round, not a list you run out of.
     */
    describe('the keyboard', () => {
        /** Focus a trigger the way a user arrives on it, then give reka the tick it needs. */
        async function arriveOn(wrapper: VueWrapper, value: string): Promise<void> {
            (trigger(wrapper, value).element as HTMLElement).focus();
            // reka registers the focused trigger as the current tab stop on the tick after
            // the focus event; without this the arrow key has nothing to move from.
            await nextTick();
        }

        const press = async (wrapper: VueWrapper, from: string, key: string): Promise<void> => {
            await trigger(wrapper, from).trigger('keydown', { key });
            await settled();
        };

        const onList = (wrapper: VueWrapper): void => {
            (wrapper.get('[role="tablist"]').element as HTMLElement).focus();
        };

        // reka's tabs pattern is not "the selected trigger has tabindex 0". The tab list is
        // the one tab stop and hands focus to the selected trigger when it receives it; every
        // trigger is tabindex -1. For a keyboard user the result is the same (one Tab stop,
        // on the selected tab), and this asserts both halves of it. What would catch it: a
        // row of plain buttons, which makes a keyboard user Tab through every tab to leave.
        it('is one tab stop, and Tab lands on the selected trigger', async () => {
            const wrapper = mountTabs({ modelValue: 'jobs' });
            await settled();

            const stops = wrapper
                .findAll('[tabindex]')
                .filter(
                    (el) =>
                        Number(el.attributes('tabindex')) >= 0 && !el.element.closest('[hidden]'),
                );
            // The one visible panel is a stop of its own (reka makes a panel focusable, so a
            // keyboard user can reach content that has no focusable child); the bar is one.
            expect(stops.map((el) => el.attributes('role'))).toEqual(['tablist', 'tabpanel']);
            expect(
                wrapper.findAll('[role="tab"]').map((tab) => tab.attributes('tabindex')),
            ).toEqual(['-1', '-1', '-1']);

            onList(wrapper);
            await nextTick();
            expect(document.activeElement).toBe(trigger(wrapper, 'jobs').element);
        });

        // The other half of the contract, which the at-rest case cannot see: once a trigger has
        // been focused reka records it as the current tab stop and it carries tabindex 0.
        it('gives the focused trigger the tab stop once it has focus', async () => {
            const wrapper = mountTabs({ modelValue: 'overview' });
            await arriveOn(wrapper, 'overview');
            await press(wrapper, 'overview', 'ArrowRight');

            expect(
                wrapper.findAll('[role="tab"]').map((tab) => tab.attributes('tabindex')),
            ).toEqual(['-1', '0', '-1']);
        });

        // What would catch it: a tab stop fixed at render on the tab the page started with, so
        // Tab lands on a tab that is no longer the selected one.
        it('hands focus to whichever trigger is selected now', async () => {
            const wrapper = mountTabs({ modelValue: 'overview' });
            await wrapper.setProps({ modelValue: 'parts' });
            await settled();

            onList(wrapper);
            await nextTick();

            expect(document.activeElement).toBe(trigger(wrapper, 'parts').element);
        });

        // What would catch it: a value that names no item. With no selected trigger the bar
        // must still be reachable, or a keyboard user cannot get into it at all.
        it('still lets Tab into the bar when the value names no item', async () => {
            const wrapper = mountTabs({ modelValue: 'nope' });
            await settled();

            expect(wrapper.get('[role="tablist"]').attributes('tabindex')).toBe('0');
            onList(wrapper);
            await nextTick();
            expect(wrapper.findAll('[role="tab"]').map((tab) => tab.element)).toContain(
                document.activeElement,
            );
        });

        it('steps back with the left arrow, selecting and focusing the previous tab', async () => {
            const wrapper = mountTabs({ modelValue: 'jobs' });
            await arriveOn(wrapper, 'jobs');

            await press(wrapper, 'jobs', 'ArrowLeft');

            expect(emitted(wrapper)).toBe('overview');
            expect(document.activeElement).toBe(trigger(wrapper, 'overview').element);
        });

        // The decision, stated: wrap, as the tabs pattern and CLAUDE.md's radio-group shape
        // both say. What would catch it: a clamp (the listbox pattern) at the last tab.
        it('wraps from the last tab to the first on the right arrow', async () => {
            const wrapper = mountTabs({ modelValue: 'parts' });
            await arriveOn(wrapper, 'parts');

            await press(wrapper, 'parts', 'ArrowRight');

            expect(emitted(wrapper)).toBe('overview');
            expect(document.activeElement).toBe(trigger(wrapper, 'overview').element);
        });

        it('wraps from the first tab to the last on the left arrow', async () => {
            const wrapper = mountTabs({ modelValue: 'overview' });
            await arriveOn(wrapper, 'overview');

            await press(wrapper, 'overview', 'ArrowLeft');

            expect(emitted(wrapper)).toBe('parts');
            expect(document.activeElement).toBe(trigger(wrapper, 'parts').element);
        });

        it('jumps to the first and last tab with Home and End', async () => {
            const wrapper = mountTabs({ modelValue: 'jobs' });
            await arriveOn(wrapper, 'jobs');

            await press(wrapper, 'jobs', 'End');
            expect(emitted(wrapper)).toBe('parts');
            expect(document.activeElement).toBe(trigger(wrapper, 'parts').element);

            await press(wrapper, 'parts', 'Home');
            expect(emitted(wrapper)).toBe('overview');
            expect(document.activeElement).toBe(trigger(wrapper, 'overview').element);
        });

        // A horizontal bar answers the horizontal arrows. What would catch it: a bar that
        // also eats the vertical arrows, which a page scroll then loses while focus is on it.
        it('leaves the vertical arrows alone', async () => {
            const wrapper = mountTabs({ modelValue: 'overview' });
            await arriveOn(wrapper, 'overview');

            await press(wrapper, 'overview', 'ArrowDown');

            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(document.activeElement).toBe(trigger(wrapper, 'overview').element);
        });

        // The caller owns the value and may refuse a change, so the arrow asks and the
        // selection stays where it was until the value changes. What would catch it: a bar
        // that selects itself on the arrow.
        it('asks for the next tab and does not show it until the caller takes it', async () => {
            const wrapper = mountTabs({ modelValue: 'overview' });
            await arriveOn(wrapper, 'overview');

            await press(wrapper, 'overview', 'ArrowRight');

            expect(emitted(wrapper)).toBe('jobs');
            expect(trigger(wrapper, 'overview').attributes('aria-selected')).toBe('true');
            expect(wrapper.find('[data-testid="pane-overview"]').exists()).toBe(true);
        });

        it('works the same on the pill bar', async () => {
            const wrapper = mount(Tabs, {
                props: { items, modelValue: 'parts', listLabel: 'Kinds', variant: 'pill' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await arriveOn(wrapper, 'parts');

            await press(wrapper, 'parts', 'ArrowRight');

            expect(emitted(wrapper)).toBe('overview');
        });
    });

    /**
     * The focus ring is this family's whole colour story, so it is pinned here as well as in
     * `portability.test.ts`. `--ring` and `--primary` are one colour in five of six theme/mode
     * pairs: a ring with no gap, drawn against the filled edge of an active pill, measures
     * 1.00. Full strength, 2px wide, and a gap of `--background`, on the trigger and on the
     * panel, in both variants.
     */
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
                const wrapper = mount(Tabs, {
                    props: { items, modelValue: 'overview', listLabel: 'Kinds', variant },
                    attachTo: document.body,
                });
                mounted.push(wrapper);

                for (const tab of wrapper.findAll('[role="tab"]')) {
                    expect(tab.classes()).toEqual(expect.arrayContaining(recipe));
                    expect(tab.classes().some((c) => /^focus[\w-]*:ring-ring\//.test(c))).toBe(
                        false,
                    );
                }
            },
        );

        it('gives the panel the same ring, since reka makes it focusable', () => {
            const wrapper = mountTabs();

            expect(wrapper.get('[data-testid="tabpanel-overview"]').classes()).toEqual(
                expect.arrayContaining(recipe),
            );
        });

        // The underline bar scrolls sideways (`overflow-x-auto`), and an overflow axis other
        // than `visible` clips the other axis too, so a ring 4px outside a trigger is cut off
        // above and below unless the scroller extends past the triggers. It does: it carries
        // 4px of padding offset by an equal negative margin, so its box reaches 4px past the
        // triggers without moving them. The 1px rule is therefore NOT the scroller's border
        // (a border sits outside the clip) but its non-scrolling parent's, and the active
        // underline, drawn on the trigger, meets it. jsdom has no layout: this pins the
        // structure, and the browser check in the task report is the evidence for the pixels.
        it('keeps the rule on a parent of the scroller, so the underline meets it and the ring is not clipped', () => {
            const wrapper = mountTabs();

            const list = wrapper.get('[role="tablist"]');
            expect(list.classes()).toEqual(
                expect.arrayContaining(['overflow-x-auto', 'py-1', '-my-1']),
            );
            expect(list.classes()).not.toContain('border-b');
            expect(list.element.parentElement?.classList.contains('border-b')).toBe(true);
            expect(list.element.parentElement?.classList.contains('overflow-x-auto')).toBe(false);
        });

        // `no-scrollbar` looks like a cosmetic utility and is load-bearing. A space-taking
        // horizontal scrollbar sits in the scroller's padding box below the triggers, where the
        // ring's 4px of room is, and pushes the visual bottom down: an overflowing list then
        // floats the underline above the rule by the scrollbar's height (15px measured at 375px
        // wide, in the "More tabs than fit" demo). With no scrollbar there is nothing to
        // compete for the band. Do not tidy it off the class list.
        it("hides the scroller's scrollbar, which would push the underline off the rule", () => {
            const wrapper = mountTabs();

            expect(wrapper.get('[role="tablist"]').classes()).toContain('no-scrollbar');
        });

        it('draws no rule under the pill bar', () => {
            const wrapper = mount(Tabs, {
                props: { items, modelValue: 'overview', listLabel: 'Kinds', variant: 'pill' },
                attachTo: document.body,
            });
            mounted.push(wrapper);

            const list = wrapper.get('[role="tablist"]');
            expect(list.element.parentElement?.classList.contains('border-b')).toBe(false);
        });

        it('draws the selected state with the role, never with a ramp rung or a halved edge', () => {
            const html = mountTabs().html();

            expect(html).toContain('data-[state=active]:border-b-primary');
            expect(html).toContain('data-[state=active]:text-primary-on-wash');
            expect(html).not.toMatch(/\b(?:teal|purple|emerald|red|blue|green|gray)-\d/);
            expect(html).not.toContain('area-tint');
        });

        it('names the pill wash with the contract role', () => {
            const wrapper = mount(Tabs, {
                props: { items, modelValue: 'overview', listLabel: 'Kinds', variant: 'pill' },
                attachTo: document.body,
            });
            mounted.push(wrapper);

            const classes = wrapper.get('[data-testid="tab-overview"]').classes();
            expect(classes).toContain('data-[state=active]:bg-accent-tint');
            expect(classes).toContain('data-[state=active]:border-primary');
        });

        // The marker used to be the purple badge tone, a fixed palette hue that has no role
        // behind it. The role pair that exists, measured, is what the tag takes now.
        it('gives the tag the gated role tone and not a swatch', () => {
            const wrapper = mountTabs({
                items: [...items, { value: 'reviews', label: 'Reviews', tag: 'NEW' }],
            });

            expect(wrapper.get('[data-testid="tab-tag-reviews"]').attributes('data-tone')).toBe(
                'teal',
            );
        });
    });
    describe('links, activation mode, the change and the count', () => {
        const pointer = async (wrapper: VueWrapper, value: string): Promise<void> => {
            const el = trigger(wrapper, value).element;
            el.dispatchEvent(new Event('pointerdown', { bubbles: true }));
            await trigger(wrapper, value).trigger('mousedown');
        };
        const arrive = async (wrapper: VueWrapper, value: string): Promise<void> => {
            (trigger(wrapper, value).element as HTMLElement).focus();
            await nextTick();
        };
        const key = async (wrapper: VueWrapper, from: string, name: string): Promise<void> => {
            await trigger(wrapper, from).trigger('keydown', { key: name });
            await settled();
        };
        /**
         * The parts of a tab's accessible name, in order: the text of each child that is not
         * hidden from assistive technology. A browser lays each child of the `inline-flex`
         * trigger out as a block, so it reads the parts with a space between them.
         */
        const nameParts = (tab: Element): string[] =>
            Array.from(tab.children)
                .filter((child) => child.getAttribute('aria-hidden') !== 'true')
                .map((child) => child.textContent ?? '');
        const lastChange = (wrapper: VueWrapper) =>
            wrapper.emitted<[string, { source: string }]>('update:modelValue')!.at(-1);

        it("keeps today's tab bar without the new props", async () => {
            const wrapper = mountTabs();
            expect(wrapper.find('[role="tablist"]').exists()).toBe(true);
            expect(wrapper.findAll('[role="tab"]')).toHaveLength(3);
            expect(wrapper.find('nav').exists()).toBe(false);
            expect(wrapper.get('[role="tablist"]').attributes('data-kind')).toBeUndefined();
            expect(wrapper.find('[data-slot="tabs-count-label"]').exists()).toBe(false);
            expect(
                trigger(wrapper, 'jobs').get('[data-testid="tab-count-jobs"]').attributes(),
            ).not.toHaveProperty('aria-hidden');
            await pointer(wrapper, 'parts');
            expect(lastChange(wrapper)![0]).toBe('parts');
        });

        it('says how the change came', async () => {
            const wrapper = mountTabs();
            await arrive(wrapper, 'overview');
            await key(wrapper, 'overview', 'ArrowRight');
            expect(lastChange(wrapper)).toEqual(['jobs', { source: 'keyboard' }]);
            await pointer(wrapper, 'parts');
            expect(lastChange(wrapper)).toEqual(['parts', { source: 'pointer' }]);
            // A key that changes nothing leaves no flag behind for the next press.
            await key(wrapper, 'overview', 'ArrowUp');
            await pointer(wrapper, 'jobs');
            expect(lastChange(wrapper)).toEqual(['jobs', { source: 'pointer' }]);
        });

        it('selects nothing on an arrow in manual mode', async () => {
            // The engine reads the mode once, as it mounts, so it is given from the start.
            const wrapper = mount(Tabs, {
                props: {
                    items,
                    modelValue: 'overview',
                    listLabel: 'Sections',
                    activationMode: 'manual',
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await arrive(wrapper, 'overview');
            await key(wrapper, 'overview', 'ArrowRight');
            expect(document.activeElement).toBe(trigger(wrapper, 'jobs').element);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            await key(wrapper, 'jobs', 'Enter');
            expect(lastChange(wrapper)).toEqual(['jobs', { source: 'keyboard' }]);
        });

        // A change that opens a question moves the focus to it at once, and an uncancelled key
        // would then press whatever took the focus.
        describe('the key that chooses a tab', () => {
            const send = (wrapper: VueWrapper, value: string, name: string): KeyboardEvent => {
                const event = new KeyboardEvent('keydown', {
                    key: name,
                    bubbles: true,
                    cancelable: true,
                });
                trigger(wrapper, value).element.dispatchEvent(event);
                return event;
            };
            const mountWith = (attrs: Record<string, unknown>) => {
                const wrapper = mount(Tabs, {
                    props: { items, modelValue: 'overview', listLabel: 'Sections', ...attrs },
                    attachTo: document.body,
                });
                mounted.push(wrapper);
                return wrapper;
            };

            it('cancels the Enter and the Space, and no other key', () => {
                const wrapper = mountTabs();
                expect(send(wrapper, 'jobs', 'Enter').defaultPrevented).toBe(true);
                expect(send(wrapper, 'jobs', ' ').defaultPrevented).toBe(true);
                expect(send(wrapper, 'jobs', 'ArrowDown').defaultPrevented).toBe(false);
                expect(send(wrapper, 'jobs', 'a').defaultPrevented).toBe(false);
            });

            it('leaves the Enter on a disabled tab and on a link alone', () => {
                const off = mountWith({
                    items: [items[0], { value: 'jobs', label: 'Jobs', disabled: true }],
                });
                expect(send(off, 'jobs', 'Enter').defaultPrevented).toBe(false);
                const links = mountWith({
                    kind: 'links',
                    items: items.map((item) => ({ ...item, to: `/jobs/${item.value}` })),
                });
                expect(send(links, 'jobs', 'Enter').defaultPrevented).toBe(false);
            });

            it('asks before a consumer keydown on the root, which sees it spent', () => {
                const order: string[] = [];
                const wrapper = mountWith({
                    'onUpdate:modelValue': () => order.push('change'),
                    onKeydown: (event: KeyboardEvent) =>
                        order.push(`root ${event.defaultPrevented}`),
                });
                send(wrapper, 'jobs', 'Enter');
                expect(order).toEqual(['change', 'root true']);
            });

            it('chooses nothing when a consumer cancels the key on its way down', () => {
                const change = vi.fn();
                const wrapper = mountWith({
                    'onUpdate:modelValue': change,
                    onKeydownCapture: (event: KeyboardEvent) => event.preventDefault(),
                });
                send(wrapper, 'jobs', 'Enter');
                expect(change).not.toHaveBeenCalled();
            });
        });

        it('clears a key press once focus leaves the list', async () => {
            const wrapper = mountTabs();
            const after = document.createElement('button');
            document.body.append(after);
            try {
                await arrive(wrapper, 'overview');
                // Tab leaves the bar: a key on the list that changes nothing.
                await trigger(wrapper, 'overview').trigger('keydown', { key: 'Tab' });
                trigger(wrapper, 'overview').element.dispatchEvent(
                    new FocusEvent('focusout', { bubbles: true, relatedTarget: after }),
                );
                // Later, a change that starts with no pointer press on the list: focus put on a tab.
                await arrive(wrapper, 'parts');
                expect(lastChange(wrapper)).toEqual(['parts', { source: 'pointer' }]);
            } finally {
                after.remove();
            }
        });

        it('clears a key press on a mouse press that comes with no pointer event', async () => {
            const wrapper = mount(Tabs, {
                props: {
                    items,
                    modelValue: 'overview',
                    listLabel: 'Sections',
                    activationMode: 'manual',
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await arrive(wrapper, 'overview');
            await key(wrapper, 'overview', 'ArrowRight');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            // An assistive technology's default action: a simulated mouse press, no pointerdown.
            await trigger(wrapper, 'parts').trigger('mousedown');
            expect(lastChange(wrapper)).toEqual(['parts', { source: 'pointer' }]);
        });

        const linkItems: TabItem[] = [
            { value: 'overview', label: 'Overview', to: '/jobs/1042' },
            { value: 'parts', label: 'Parts', to: '/jobs/1042/parts', count: 3 },
            { value: 'history', label: 'History', to: '/jobs/1042/history' },
        ];
        const RouterLink = defineComponent({
            props: { to: { type: String, required: true } },
            setup(props, { slots }) {
                return () => h('a', { href: props.to, 'data-router-link': '' }, slots.default?.());
            },
        });
        function mountLinks(routed: boolean, items: TabItem[] = linkItems) {
            const wrapper = mount(Tabs, {
                props: { items, modelValue: 'parts', listLabel: 'Repair job', kind: 'links' },
                global: routed ? { components: { RouterLink } } : {},
                attachTo: document.body,
            });
            mounted.push(wrapper);
            return wrapper;
        }

        it('marks no link current when the value names no item', () => {
            const wrapper = mount(Tabs, {
                props: { items: linkItems, modelValue: '', listLabel: 'Repair job', kind: 'links' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            expect(wrapper.find('[aria-current]').exists()).toBe(false);
            expect(wrapper.find('[data-state="active"]').exists()).toBe(false);
        });

        it('draws a link bar', () => {
            const wrapper = mountLinks(false);
            const nav = wrapper.get('nav');
            expect(nav.attributes('aria-label')).toBe('Repair job');
            expect(nav.attributes('data-slot')).toBe('tabs-list');
            expect(nav.attributes('data-kind')).toBe('links');
            const anchors = nav.findAll('a');
            expect(anchors.map((a) => a.attributes('href'))).toEqual([
                '/jobs/1042',
                '/jobs/1042/parts',
                '/jobs/1042/history',
            ]);
            expect(wrapper.find('[role="tab"]').exists()).toBe(false);
            expect(wrapper.find('[role="tablist"]').exists()).toBe(false);
            expect(wrapper.find('[role="tabpanel"]').exists()).toBe(false);
            expect(anchors.map((a) => a.attributes('aria-current'))).toEqual([
                undefined,
                'page',
                undefined,
            ]);
            expect(anchors[1]!.attributes('data-state')).toBe('active');
            expect(anchors[0]!.attributes('data-state')).toBe('inactive');
            const tab = mountTabs({ modelValue: 'jobs' });
            expect(anchors[1]!.attributes('class')).toBe(trigger(tab, 'jobs').attributes('class'));
        });

        it('routes a link press through the door', async () => {
            const wrapper = mountLinks(true);
            const routed = wrapper.findAllComponents(RouterLink);
            expect(routed.map((link) => link.props('to'))).toEqual([
                '/jobs/1042',
                '/jobs/1042/parts',
                '/jobs/1042/history',
            ]);
            expect(routed[1]!.attributes('aria-current')).toBe('page');
            await routed[2]!.trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('draws a link item without to as text', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mountLinks(false, [
                ...linkItems,
                { value: 'invoice', label: 'Invoice' },
            ]);
            const text = trigger(wrapper, 'invoice');
            expect(text.element.tagName).toBe('SPAN');
            expect(text.attributes('data-state')).toBe('inactive');
            expect(text.attributes('href')).toBeUndefined();
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('"invoice" has no `to`'));
            warn.mockRestore();
        });

        it('names the count with countLabel', () => {
            const wrapper = mountTabs({
                items: [{ value: 'alerts', label: 'Alerts', count: 3, countLabel: '3 open' }],
                modelValue: 'alerts',
            });
            const tab = trigger(wrapper, 'alerts');
            expect(tab.get('[data-testid="tab-count-alerts"]').attributes('aria-hidden')).toBe(
                'true',
            );
            const read = tab.get('[data-slot="tabs-count-label"]');
            expect(read.text()).toBe('3 open');
            expect(read.classes()).toEqual(['sr-only']);
            // The name, not the text: what is not hidden from assistive technology, in order.
            expect(nameParts(tab.element)).toEqual(['Alerts', '3 open']);
        });

        it('caps the count', async () => {
            const wrapper = mountTabs({
                items: [{ value: 'alerts', label: 'Alerts', count: 140 }],
                modelValue: 'alerts',
            });
            await wrapper.setProps({ countCap: 99 });
            const tab = trigger(wrapper, 'alerts');
            expect(tab.get('[data-testid="tab-count-alerts"]').text()).toBe('99+');
            expect(tab.get('[data-testid="tab-count-alerts"]').attributes('aria-hidden')).toBe(
                'true',
            );
            expect(tab.get('[data-slot="tabs-count-label"]').text()).toBe('140');
            expect(nameParts(tab.element)).toEqual(['Alerts', '140']);
            await wrapper.setProps({ countCap: 200 });
            expect(tab.get('[data-testid="tab-count-alerts"]').text()).toBe('140');
            expect(tab.find('[data-slot="tabs-count-label"]').exists()).toBe(false);
        });

        it('ignores a countCap that is not a positive integer', async () => {
            const wrapper = mountTabs({
                items: [{ value: 'alerts', label: 'Alerts', count: 140 }],
                modelValue: 'alerts',
            });
            for (const countCap of [0, -5, 2.5, Number.NaN]) {
                await wrapper.setProps({ countCap });
                expect(
                    trigger(wrapper, 'alerts').get('[data-testid="tab-count-alerts"]').text(),
                ).toBe('140');
                expect(wrapper.find('[data-slot="tabs-count-label"]').exists()).toBe(false);
            }
        });
    });
});
