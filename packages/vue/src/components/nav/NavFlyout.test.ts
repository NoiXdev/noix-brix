import { DOMWrapper, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { HoverCardContent } from 'reka-ui';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ref } from 'vue';
import { defineComponent, nextTick, ref } from 'vue';
import * as navClasses from './navClasses';
import { NAV_FLYOUT_CLOSE_DELAY, NAV_FLYOUT_OPEN_DELAY } from './navChain';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import { NAV_COLLAPSED } from './navRegistry';

/** What `get()` hands back: a DOM wrapper without `exists`, which a found element has anyway. */
type Row = Omit<DOMWrapper<Element>, 'exists'>;

const PANEL = '[data-slot="nav-flyout"]';
const TITLE = '[data-slot="nav-flyout-title"]';
const TRIGGER = '[data-slot="nav-group-trigger"]';
const KIDS = '[data-slot="nav-group-kids"]';
const ITEM = '[data-slot="nav-item"]';
const GROUP = '[data-slot="nav-group"]';
const HOLDS = '[data-slot="nav-group-holds"]';

/**
 * WHAT THIS SUITE CANNOT SEE, AND THE LINE THAT MOVED. jsdom computes no layout and every rect is
 * zero, so the panel's DRAWN position, the side it ends up on beside the rail and its flip at the
 * viewport's edge are not assertable here and no assertion below pretends to measure them: an
 * `expect` over a zero rect passes for every input. Those three are read in a browser in Task 7,
 * which owns this family's browser pass.
 *
 * What this note used to conclude from that, and was wrong to: that no positioning test could be
 * written at all. The drawn position is not assertable; the CONFIGURATION the position is
 * computed from is — the side, the alignment, the two offsets, and the engine's own
 * `avoidCollisions` and `sideFlip` as they reach `PopperContent` — and with no assertion over it
 * a one-character edit to `side` shipped green. That is the `hands the engine …` case below. The
 * classes a panel is rendered with are assertable too, and that is `draws the panel at the
 * record's scale`.
 */

// One rail: a group holding a link and a nested group, which is the record's
// Catalog -> Assemblies -> Wheels chain. `current` names the page the menu holds.
const Rail = defineComponent({
    components: { NavGroup, NavItem },
    props: { current: { type: String, default: '' } },
    template: `<NavGroup label="Catalog">
        <template #icon><svg data-testid="catalog-icon" /></template>
        <NavItem to="/manufacturers" :current="current === '/manufacturers'">Manufacturers</NavItem>
        <NavGroup label="Assemblies">
            <template #icon><svg data-testid="assemblies-icon" /></template>
            <NavItem to="/wheels" :current="current === '/wheels'">Wheels</NavItem>
        </NavGroup>
    </NavGroup>`,
});

let wrapper: VueWrapper | undefined;

/**
 * The rail, mounted in the document: a detached tree can neither focus nor be measured. The rail
 * state is a ref the CALLER holds, so a test can widen the column under a mounted group — which
 * is what a consumer's own `toggle` does and what no suite had ever done.
 */
function railWith(collapsed: Ref<boolean>, current = ''): VueWrapper {
    wrapper = mount(Rail, {
        props: { current },
        attachTo: document.body,
        global: { provide: { [NAV_COLLAPSED as symbol]: collapsed } },
    });
    return wrapper;
}

function rail(current = ''): VueWrapper {
    return railWith(ref(true), current);
}

/** The expanded column, for the half of every test that says what a rail does differently. */
function column(current = ''): VueWrapper {
    wrapper = mount(Rail, { props: { current }, attachTo: document.body });
    return wrapper;
}

/** Let the engine settle: the panel appears behind a watcher and a zero-delay timer. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** Every open flyout panel, in the order they were opened. */
const panels = () => [...document.querySelectorAll(PANEL)].map((el) => new DOMWrapper(el));

/** The row that opens the chain, in the rail column itself. */
const railRow = () => wrapper!.get(TRIGGER);

async function hoverOpen(row: Row): Promise<void> {
    row.element.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
    await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY);
    await settle();
}

async function arrowOpen(row: Row): Promise<void> {
    (row.element as HTMLElement).focus();
    row.element.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );
    await settle();
    await settle();
}

function press(key: string): void {
    document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
}

/**
 * The rows ONE panel draws: its own links, and the triggers of the groups it holds. Written out
 * structurally rather than by calling the component's own `navFlyoutRows`, so that the test and
 * the code cannot agree on a wrong answer. A nested group keeps its children mounted inside this
 * panel as well, in that group's own hidden kids container — they are not rows of this panel, and
 * a plain `findAll` would count them.
 */
const rowsOf = (panel: Row) =>
    [
        ...panel.element.querySelectorAll<HTMLElement>(
            `:scope > ${ITEM}, :scope > [data-slot="nav-group"] > ${TRIGGER}`,
        ),
    ].map((el) => new DOMWrapper(el));

const labels = (panel: Row) => rowsOf(panel).map((row) => row.text().trim());

const enter = (el: Element) => el.dispatchEvent(new PointerEvent('pointerenter'));
const leave = (el: Element) => el.dispatchEvent(new PointerEvent('pointerleave'));

/**
 * The hand coming to rest on a row inside a panel long enough to open it, and then crossing into
 * the panel that opened. A nested panel is NOT inside the panel whose row opened it — both are
 * children of `body` — so that crossing is a `pointerleave` on the outer panel as well as on the
 * row, and the test sends all three events a browser would send, in the order it sends them.
 */
async function hoverInto(panel: Row): Promise<Row> {
    const row = panel.get(TRIGGER);
    enter(row.element);
    await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY);
    await settle();
    const opened = panels().at(-1)!;
    leave(row.element);
    leave(panel.element);
    enter(opened.element);
    await settle();
    return opened;
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('NavFlyout', () => {
    // Fails if: a rail group stops using the flyout, or an expanded group starts using one.
    it('flies out only in a rail', async () => {
        const open = column();
        await hoverOpen(open.get(TRIGGER));
        expect(panels()).toHaveLength(0);
        // The children stay where the open column draws them, one level in.
        expect(open.get(KIDS).find(`:scope > ${ITEM}`).exists()).toBe(true);
        open.unmount();

        rail();
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        expect(labels(panels()[0]!)).toEqual(['Manufacturers', 'Assemblies']);
        // And they are no longer in the column's own container: the panel holds them.
        expect(wrapper!.get(KIDS).find(`:scope > ${ITEM}`).exists()).toBe(false);
    });

    // Fix wave, C1. Fails if: nothing resets the group's own disclosure when the rail goes away.
    // The panel is taken out by its `v-if` and emits nothing on the way out, so a `flyoutOpen`
    // left standing is read twice: no panel, because `flyout` is false, and no children in the
    // kids container, because `v-if="!flyoutOpen"` is false. The branch is then in NEITHER place,
    // the row's marking and its holds label go with the registrations, and narrowing again opens
    // a panel nobody asked for. The pointer path heals itself when the closing timer fires; the
    // keyboard path this test takes does not, so the loss is permanent and silent.
    it('gives the children back to the column when it is widened under an open flyout', async () => {
        const collapsed = ref(true);
        railWith(collapsed, '/wheels');
        await settle();
        await arrowOpen(railRow());
        expect(panels()).toHaveLength(1);

        collapsed.value = false;
        await nextTick();
        await settle();

        expect(panels()).toHaveLength(0);
        // Back in the column's own container: mounted, as they always are, and hidden only
        // because this group's `open` is the consumer's and nobody has opened it.
        const kids = wrapper!.get(KIDS);
        expect(kids.findAll(`:scope > ${ITEM}`)).toHaveLength(1);
        expect(kids.findAll(`:scope > ${GROUP}`)).toHaveLength(1);
        expect(railRow().attributes('aria-controls')).toBe(kids.attributes('id'));
        // And the group knows again which page it holds, which is what those registrations are.
        expect(railRow().classes()).toContain('bg-sidebar-accent');
        expect(wrapper!.get(HOLDS).text()).toContain('Wheels');

        // Narrowing again opens nothing by itself: no pointer and no key have asked for it.
        collapsed.value = true;
        await nextTick();
        await settle();
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: the flyout's children take menu roles, making every page of an app a command.
    it('holds links, not menu items', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        expect(panel.findAll('[role="menuitem"]')).toEqual([]);
        expect(panel.findAll('[role="menu"]')).toEqual([]);
        expect(panel.get(ITEM).element.tagName).toBe('A');
        // The panel is a named group of links and not a menu of commands.
        expect(panel.attributes('role')).toBe('group');
        expect(panel.attributes('aria-labelledby')).toBe(panel.get(TITLE).attributes('id'));
        expect(panel.get(TITLE).text()).toBe('Catalog');
    });

    // Fails if: the panel's own chrome drifts from the record.
    it('draws the panel at the record’s scale', async () => {
        rail();
        await hoverOpen(railRow());
        expect(panels()[0]!.classes()).toEqual(
            expect.arrayContaining([
                'min-w-[178px]',
                'rounded-lg',
                'p-[5px]',
                'bg-popover',
                'text-popover-foreground',
                'border',
                'border-border',
            ]),
        );
    });

    // THE RADIUS IS A PAIR AND BOTH HALVES ARE PINNED HERE. `--radius-md` is `--radius` less 2px,
    // so panel and row draw 6/8 under graphite, 8/10 under kingfisher and 10/12 under noix — and
    // the record draws its rows at 8px and its panel at 10px, the kingfisher pair, which is the
    // theme it was drawn in. Neither half may drift into the other: a single step for both loses
    // the 2px relationship, and a bracketed figure freezes one theme's instance of it. The
    // assertion above cannot see either, because `arrayContaining` passes while an extra class
    // sits beside the expected one — and `cn()` is tailwind-merge, so an added radius does not
    // sit beside the named one, it REPLACES it.
    // Fails if: the row takes `rounded-lg`, the panel takes `rounded-md`, or either takes a
    // bracketed radius.
    it('draws the panel and its rows as the record’s two radius steps, not one', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        const radiiOf = (classes: string[]) =>
            classes.filter((name) => name.startsWith('rounded-'));

        expect(radiiOf(panel.classes())).toEqual(['rounded-lg']);
        expect(radiiOf(panel.get(ITEM).classes())).toEqual(['rounded-md']);
        // The same pair in the column the panel hangs off, so the rail's own row is covered too.
        expect(radiiOf(railRow().classes())).toEqual(['rounded-md']);
    });

    // Fix wave, I8. Fails if: the configuration the panel is positioned by drifts. The DRAWN
    // position is not assertable here — jsdom computes no layout and every rect is zero — but
    // the CONFIGURATION is, and the suite's own note above conflated the two: a one-character
    // edit to `side` shipped green. Read twice on purpose. What this file hands
    // `HoverCardContent` is the first half; what reaches `PopperContent`, the positioner all of
    // deviation 9's figures were measured on, is the half that decides where the panel lands —
    // and it is where the engine's own `avoidCollisions` and `sideFlip` defaults show up, which
    // the docblock's claim about the chain turning back at the window's edge rests on.
    // `useForwardProps` forwards a prop only when it was assigned or carries a default, so a
    // `false` read on `HoverCardContent` (Vue's casting of an absent boolean) never gets there.
    it('hands the engine the side, the alignment and the two offsets the chain is placed by', async () => {
        rail();
        await hoverOpen(railRow());
        const content = wrapper!.findComponent(HoverCardContent);
        expect(content.exists()).toBe(true);
        expect(content.props('side')).toBe('right');
        expect(content.props('align')).toBe('start');
        expect(content.props('sideOffset')).toBe(4);
        expect(content.props('collisionPadding')).toBe(8);
        // And the panel is anchored to the ROW, not to the column: the one positioning decision
        // of deviation 9, which is why the nested panel overlaps its parent where the record
        // leaves a gap.
        expect(content.props('reference')).toBe(railRow().element);

        const popper = wrapper!.findComponent({ name: 'PopperContent' });
        expect(popper.exists()).toBe(true);
        expect(popper.props('side')).toBe('right');
        expect(popper.props('align')).toBe('start');
        expect(popper.props('sideOffset')).toBe(4);
        expect(popper.props('collisionPadding')).toBe(8);
        expect(popper.props('avoidCollisions')).toBe(true);
        expect(popper.props('sideFlip')).toBe(true);
    });

    // Fix wave, I1. Fails if: the engine's blanket `tabindex="-1"` is left on the panel's rows.
    // `HoverCardContentImpl` sets it on every tabbable node when the panel mounts, because a
    // hover card is a thing you read; this panel is the region a disclosure names and its rows
    // are links, and a region with no tab stop in it is a broken keyboard contract. Within this
    // suite it only meets the cached order of the engine's async import, so the pass that runs
    // after a tick is covered by `NavFlyout.firstopen.test.ts`, whose first open is uncached.
    it('leaves the panel’s rows in the tab order', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        const rows = rowsOf(panel);
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(row.attributes('tabindex'), row.text()).toBeUndefined();
        }
        // The control, and it is a control that can fail: the same two rows drawn in the
        // expanded column carry no tabindex either, so "no attribute" is the state a link and a
        // button are in when nothing has touched them. A probe without it would pass for a
        // family that wrote `tabindex="-1"` on every row of the menu.
        const open = column();
        const inPlace = open.get(KIDS).findAll(`:scope > ${ITEM}, :scope > ${GROUP} > ${TRIGGER}`);
        expect(inPlace).toHaveLength(2);
        for (const row of inPlace) {
            expect(row.attributes('tabindex'), row.text()).toBeUndefined();
        }
    });

    // Fails if: widening the column under an open panel drops focus to `body`. The watch that
    // resets the group's state unmounts the panel, and whatever stood inside it goes with it. A
    // widen is not a dismissal, so it did not inherit the dismissal's `holdsFocus` rule; it asks
    // the same question, and focus moves to the group's own row only if the chain held it.
    describe('when the column is widened under an open panel', () => {
        async function widen(collapsed: Ref<boolean>): Promise<void> {
            collapsed.value = false;
            await nextTick();
            await settle();
        }

        // The assertion about WHERE focus lands is only worth anything if focus was inside the
        // panel to begin with, so each case states that first.
        it('moves focus to the group’s row when it was inside the panel', async () => {
            const collapsed = ref(true);
            railWith(collapsed);
            await arrowOpen(railRow());
            expect(panels()[0]!.element.contains(document.activeElement)).toBe(true);

            await widen(collapsed);

            expect(panels()).toHaveLength(0);
            expect(document.activeElement).toBe(railRow().element);
            expect(document.activeElement).not.toBe(document.body);
        });

        // The chain is a sequence of portalled siblings, and focus is in the innermost one.
        it('moves focus to the root group’s row when it was in a nested panel', async () => {
            const collapsed = ref(true);
            railWith(collapsed);
            await arrowOpen(railRow());
            await arrowOpen(panels()[0]!.get(TRIGGER));
            expect(panels()).toHaveLength(2);
            expect(panels()[1]!.element.contains(document.activeElement)).toBe(true);

            await widen(collapsed);

            expect(panels()).toHaveLength(0);
            expect(document.activeElement).toBe(railRow().element);
        });

        // Fails if: the move is made whatever the user was doing, which would take the caret out
        // of the field being typed in. The control is the case above: the same widen, with focus
        // inside the chain, does move it.
        it('leaves focus in a field outside the chain', async () => {
            const collapsed = ref(true);
            railWith(collapsed);
            const field = document.createElement('input');
            document.body.append(field);
            await hoverOpen(railRow());
            expect(panels()).toHaveLength(1);
            field.focus();
            expect(document.activeElement).toBe(field);

            await widen(collapsed);

            expect(panels()).toHaveLength(0);
            expect(document.activeElement).toBe(field);
            field.remove();
        });
    });

    // Fix wave, I6. Fails if: a dismissal focuses the rail's row whatever the user was doing.
    // `closeAll` routes every dismissal through the root's `close()`, and the engine's layer
    // answers Escape and an outside press wherever focus is — so a hover-opened chain, which
    // asked for no focus at all, pulled the caret out of the field being typed in.
    it('leaves focus where it was when the chain is dismissed from outside it', async () => {
        rail();
        const field = document.createElement('input');
        document.body.append(field);
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        field.focus();
        expect(document.activeElement).toBe(field);

        document.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(field);
        field.remove();
        // The other half is the Escape case above, which keeps the row taking focus back when
        // the chain IS holding it — two links deep, from the innermost panel.
    });

    // Fails if: the panel's look is written out inline instead of taken from navClasses, which is
    // where every colour-bearing string of this family lives.
    it('renders the class strings navClasses exports', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        expect(panel.classes()).toEqual(
            expect.arrayContaining(navClasses.navFlyoutClass.split(' ')),
        );
        expect(panel.get(TITLE).classes()).toEqual(
            expect.arrayContaining(navClasses.navFlyoutTitleClass.split(' ')),
        );
    });

    // Fails if: the panel opens on a bare pointer crossing instead of on intent.
    it('does not open while the pointer only crosses the row', async () => {
        rail();
        const row = railRow();
        row.element.dispatchEvent(new PointerEvent('pointerenter'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY - 1);
        // The first of the two assertions is the one that can fail: without a delay the panel is
        // already here by now. The second alone would pass for a flyout that opened at once and
        // was then closed by the leaving pointer, which is how a run of this measured nothing.
        expect(panels()).toHaveLength(0);
        row.element.dispatchEvent(new PointerEvent('pointerleave'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY * 10);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // The other half of the test above: without this one, a flyout that never opens at all would
    // pass it.
    it('opens once the pointer has rested on the row', async () => {
        rail();
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
    });

    // Fails if: the panel closes the moment the pointer leaves the row, so it cannot be reached.
    it('stays open while the pointer moves from the row onto the panel', async () => {
        rail();
        await hoverOpen(railRow());
        railRow().element.dispatchEvent(new PointerEvent('pointerleave'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_CLOSE_DELAY - 1);
        panels()[0]!.element.dispatchEvent(new PointerEvent('pointerenter'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_CLOSE_DELAY * 10);
        await settle();
        expect(panels()).toHaveLength(1);

        panels()[0]!.element.dispatchEvent(new PointerEvent('pointerleave'));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_CLOSE_DELAY);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Review Focus 4. Fails if: ArrowLeft stops stepping back up the chain.
    it('opens with ArrowRight and steps back with ArrowLeft', async () => {
        rail();
        await arrowOpen(railRow());
        expect(panels()).toHaveLength(1);
        expect((document.activeElement as HTMLElement).textContent).toContain('Manufacturers');

        const nested = panels()[0]!.get(TRIGGER);
        await arrowOpen(nested);
        expect(panels()).toHaveLength(2);
        expect((document.activeElement as HTMLElement).textContent).toContain('Wheels');

        press('ArrowLeft');
        await settle();
        expect(panels()).toHaveLength(1);
        expect(document.activeElement).toBe(nested.element);
        // The patch that closed the inner panel is the one measured to drop a listener forwarded
        // through the engine's layers, so the outer panel's identity is re-read here and not only
        // on a freshly opened panel: its name, role and id have to survive it as its keydown does.
        const outer = panels()[0]!;
        expect(outer.attributes('role')).toBe('group');
        expect(outer.attributes('aria-labelledby')).toBe(outer.get(TITLE).attributes('id'));
        expect(outer.attributes('id')).toBe(railRow().attributes('aria-controls'));

        press('ArrowLeft');
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow().element);
    });

    // Fails if: the press that shuts the chain is read by the engine's layer as a press OUTSIDE
    // it. The layer dismisses on the pointer going down and the row toggles on the click, so one
    // gesture would shut the chain and open it again, and the row could never be pressed shut.
    it('shuts the chain when the row that opened it is pressed', async () => {
        rail();
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        // The engine's layer arms its own outside-press listener one task after it mounts, so a
        // press sent before that reaches nothing and the guard below would never be exercised.
        await vi.advanceTimersByTimeAsync(10);
        railRow().element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await settle();
        expect(panels()).toHaveLength(1);
        await railRow().trigger('click');
        await settle();
        expect(panels()).toHaveLength(0);
    });

    /** Two panels open by hover, the engine's outside-press listeners armed. */
    async function twoDeep(): Promise<void> {
        rail();
        await hoverOpen(railRow());
        await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);
        await vi.advanceTimersByTimeAsync(10);
    }

    const mousePress = (el: Element, init: PointerEventInit = {}) =>
        el.dispatchEvent(
            new PointerEvent('pointerdown', {
                bubbles: true,
                cancelable: true,
                button: 0,
                pointerType: 'mouse',
                ...init,
            }),
        );

    // Fails if: a press on a link of an OUTER panel is read as outside the inner one and shuts the
    // chain at the pointer down, which takes the link out of the document before its click.
    it('follows a link of an outer panel pressed while an inner panel is open', async () => {
        await twoDeep();
        const link = panels()[0]!.get(ITEM).element;
        let connectedAtClick: boolean | undefined;
        link.addEventListener('click', (event) => {
            connectedAtClick = link.isConnected;
            event.preventDefault();
        });
        mousePress(link);
        await settle();
        expect(panels()).toHaveLength(2);
        expect(link.isConnected).toBe(true);
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await settle();
        expect(connectedAtClick).toBe(true);
        expect(panels()).toHaveLength(0);
    });

    // Fails if: a modified or non-primary press of such a link is a dismissal, which would take
    // the link away from a press that opens it in a new tab.
    it('keeps the chain on a modified or middle press of an outer panel link', async () => {
        await twoDeep();
        const link = panels()[0]!.get(ITEM).element;
        mousePress(link, { ctrlKey: true });
        mousePress(link, { button: 1 });
        await settle();
        expect(panels()).toHaveLength(2);
        expect(link.isConnected).toBe(true);
    });

    // Fails if: the link rule widens to the whole outer panel. Its padding is outside the inner
    // panel and still dismisses the chain.
    it('dismisses on a press elsewhere in an outer panel', async () => {
        await twoDeep();
        mousePress(panels()[0]!.get(TITLE).element);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: a press outside every panel stops dismissing.
    it('dismisses the chain on a press outside every panel', async () => {
        await twoDeep();
        mousePress(document.body);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Review round 1, C1. Fails if: pointer intent stops at one link of the chain. A nested panel
    // is portalled to the end of `body`, so it is NOT inside the panel whose row opened it, and
    // the hand crossing into it leaves the outer panel. Without intent travelling up the chain the
    // outer link schedules a close that nothing cancels, and the whole chain goes out from under a
    // resting hand — which makes every child past the first level unreachable by pointer.
    it('keeps the whole chain while the pointer rests in the panel it opened', async () => {
        rail();
        await hoverOpen(railRow());
        const outer = panels()[0]!;
        leave(railRow().element);
        enter(outer.element);
        await settle();

        const inner = await hoverInto(outer);
        expect(panels()).toHaveLength(2);
        // The fact that makes the relay necessary, stated rather than assumed.
        expect(outer.element.contains(inner.element)).toBe(false);

        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_CLOSE_DELAY * 2);
        await settle();
        expect(labels(panels()[0]!)).toEqual(['Manufacturers', 'Assemblies']);
        expect(panels()).toHaveLength(2);
    });

    // The other half: without it, a chain that never closes on a leaving pointer would pass the
    // case above. Leaving the innermost panel takes every link with it, root included.
    it('closes the whole chain once the pointer has left the innermost panel', async () => {
        rail();
        await hoverOpen(railRow());
        leave(railRow().element);
        enter(panels()[0]!.element);
        const inner = await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);

        leave(inner.element);
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_CLOSE_DELAY);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: a resting pointer keeps the links BELOW it as well as the links above it. Walking
    // back out of a panel into the one that opened it has to take that panel with it, and it does
    // so without a rule of its own: the leave schedules a close at this link and at every link
    // above it, and the enter cancels only the ones above. Nothing in the suite would notice a
    // change that made the relay keep the whole chain alive in both directions, which is the kind
    // of property that regresses in silence.
    it('closes only the inner link when the pointer returns to its parent panel', async () => {
        rail();
        await hoverOpen(railRow());
        leave(railRow().element);
        enter(panels()[0]!.element);
        const inner = await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);

        // Back into the parent panel, but not onto the row that owns the inner one: landing on
        // that row is the hand asking for the inner panel again, which is a different crossing.
        leave(inner.element);
        enter(panels()[0]!.element);
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_CLOSE_DELAY * 2);
        await settle();
        expect(panels()).toHaveLength(1);
        expect(panels()[0]!.get(TITLE).text()).toBe('Catalog');
    });

    // Review round 1, I2. Fails if: the press guard asks one link instead of the chain. With two
    // links open the engine's active layer is the INNER panel, whose own trigger is the nested row
    // and does not contain the rail's row, so a press there was read as a press outside: the chain
    // was dismissed and the click that followed opened it again.
    it('shuts the chain when the row that opened it is pressed two links deep', async () => {
        rail();
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.get(TRIGGER));
        expect(panels()).toHaveLength(2);
        await vi.advanceTimersByTimeAsync(10);

        railRow().element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await settle();
        expect(panels()).toHaveLength(2);
        await railRow().trigger('click');
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Review round 1, I3. Fails if: following a link leaves the chain standing. A mouse user is
    // rescued by the closing delay once the hand leaves; a keyboard user is not, and would be left
    // with the panel over the new page and focus inside it. Enter on a link reaches this through
    // the click an anchor makes of it, which jsdom does not synthesise — so the click is what is
    // sent here, and it is the same event in both paths.
    it('closes the whole chain when a link inside it is followed', async () => {
        rail();
        await arrowOpen(railRow());
        const inner = await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);

        const link = inner.get(ITEM).element;
        // jsdom has no navigation to give, and says so on stderr unless the default is taken off.
        // It runs in the target phase, so the panel's own handler still sees the click.
        link.addEventListener('click', (event) => event.preventDefault(), { once: true });
        link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow().element);
    });

    // And a press on a row that has children is NOT following a link: it opens that row's panel.
    it('does not close the chain when a row with children is pressed', async () => {
        rail();
        await arrowOpen(railRow());
        await panels()[0]!.get(TRIGGER).trigger('click');
        await settle();
        await settle();
        expect(panels()).toHaveLength(2);
    });

    // Review round 1, I4. Fails if: the rail's row drops the wash and the bar while its own chain
    // stands open, which is the one cue a 56px column has to the page the whole menu holds. The
    // record draws it the other way: `wave-3-layout.html:999` gives the rail row `--sidebar-accent`
    // with the pointer on a row OF THE FLYOUT, so that ground is not a hover state.
    it('keeps the rail row marked as the current row while its flyout stands open', async () => {
        rail('/wheels');
        await settle();
        expect(railRow().classes()).toContain('bg-sidebar-accent');

        await hoverOpen(railRow());
        await settle();
        expect(panels()).toHaveLength(1);
        expect(railRow().classes()).toContain('bg-sidebar-accent');
        expect(railRow().classes()).toContain('before:bg-accent-base');
        expect(railRow().classes()).not.toContain('text-sidebar-foreground');
    });

    // Fails if: the cascade stops at its second link, which is where a hand-rolled one would.
    it('nests a third link off the second', async () => {
        const Deep = defineComponent({
            components: { NavGroup, NavItem },
            template: `<NavGroup label="Catalog">
                <NavGroup label="Assemblies">
                    <NavGroup label="Wheels">
                        <NavItem to="/rims">Rims</NavItem>
                    </NavGroup>
                </NavGroup>
            </NavGroup>`,
        });
        wrapper = mount(Deep, {
            attachTo: document.body,
            global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
        });
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.get(TRIGGER));
        await arrowOpen(panels()[1]!.get(TRIGGER));
        expect(panels().map((panel) => panel.get(TITLE).text())).toEqual([
            'Catalog',
            'Assemblies',
            'Wheels',
        ]);
        expect((document.activeElement as HTMLElement).textContent).toContain('Rims');
    });

    // Review Focus 4. Fails if: Escape is handled per panel, so it closes one link of the chain.
    it('closes the whole chain on Escape, not one panel', async () => {
        rail();
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.get(TRIGGER));
        expect(panels()).toHaveLength(2);

        press('Escape');
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow().element);
    });

    // Fails if: the arrows wrap inside a panel, or step into the chain's other links.
    it('clamps ArrowDown and ArrowUp inside one panel', async () => {
        rail();
        await arrowOpen(railRow());
        const rows = rowsOf(panels()[0]!);
        expect(rows).toHaveLength(2);

        press('ArrowUp'); // already on the first row
        await settle();
        expect(document.activeElement).toBe(rows[0]!.element);

        press('ArrowDown');
        await settle();
        expect(document.activeElement).toBe(rows[1]!.element);

        press('ArrowDown'); // already on the last row
        await settle();
        expect(document.activeElement).toBe(rows[1]!.element);
    });

    // Fails if: the rail's trigger claims a disclosure over something other than the flyout, or
    // claims one while nothing is open. Task 5 dropped both attributes because the kids were
    // hidden and never opened; the flyout is what makes the claim true again.
    it('points the rail trigger’s disclosure at the panel that opens', async () => {
        rail();
        const row = railRow();
        expect(row.attributes('aria-expanded')).toBe('false');
        expect(row.attributes('aria-controls')).toBeUndefined();

        await hoverOpen(row);
        expect(railRow().attributes('aria-expanded')).toBe('true');
        const id = railRow().attributes('aria-controls');
        expect(id).toBeTruthy();
        expect(panels()[0]!.attributes('id')).toBe(id);
    });

    // Fails if: a rail group's items only exist while its flyout stands open, so the one cue a
    // 56px column has to the page it holds goes out with the panel.
    it('keeps naming the page it holds while the flyout is shut', async () => {
        rail('/wheels');
        await settle();
        expect(railRow().classes()).toContain('bg-sidebar-accent');
    });

    // Review round 2. Fails if: a current row inside a panel keeps the bar. The bar marks the edge
    // of a column, and a panel has none — hung 8px outside a row whose panel pads it by 5px it
    // lands outside the panel altogether. The ink is what says "current" there, and it is the cue
    // the contract gates at 4.5:1. The second assertion is the load-bearing one: `before:content-[""]`
    // has to be GONE and not merely outranked, or stylesheet order would decide what is drawn.
    it('drops the current row’s bar inside a panel and keeps its ink', async () => {
        rail('/manufacturers');
        await hoverOpen(railRow());
        const link = panels()[0]!.get(ITEM);
        expect(link.attributes('aria-current')).toBe('page');
        expect(link.classes()).toContain('text-primary-on-wash');
        expect(link.classes()).toContain('bg-sidebar-accent');
        expect(link.classes()).toContain('before:content-none');
        expect(link.classes()).not.toContain('before:content-[""]');
    });

    // The half that keeps the case above from passing for a family that never draws a bar at all:
    // the same item in a column keeps both cues.
    it('keeps the current row’s bar in the column', async () => {
        const open = column('/manufacturers');
        await settle();
        const link = open.get(`${KIDS} ${ITEM}`);
        expect(link.classes()).toContain('text-primary-on-wash');
        expect(link.classes()).toContain('before:content-[""]');
        expect(link.classes()).not.toContain('before:content-none');
    });

    // Fails if: a group row inside a panel that holds the current page keeps the bar. Same reason,
    // and it is a second place the rule has to be applied rather than a second rule.
    it('drops the bar on a group row inside a panel that holds the current page', async () => {
        rail('/wheels');
        await hoverOpen(railRow());
        await settle();
        const nested = panels()[0]!.get(TRIGGER);
        expect(nested.classes()).toContain('text-primary-on-wash');
        expect(nested.classes()).toContain('before:content-none');
        expect(nested.classes()).not.toContain('before:content-[""]');
        // And the rail's own row, which IS against a column edge, keeps it.
        expect(railRow().classes()).toContain('before:content-[""]');
        expect(railRow().classes()).not.toContain('before:content-none');
    });

    // Fails if: a row inside a panel is drawn as a rail row, which would drop its label.
    it('draws the rows inside a panel with their labels, at the record’s base scale', async () => {
        rail();
        await hoverOpen(railRow());
        const item = panels()[0]!.get(ITEM);
        expect(item.text()).toBe('Manufacturers');
        expect(item.classes()).toContain('h-[31px]');
        expect(item.classes()).not.toContain('w-[38px]');
    });

    // Fails if: NavFlyout.vue or navChain.ts carries a colour utility, inline or inside an
    // arbitrary variant. A descendant rule such as `[&_[data-slot=nav-item]]:text-foreground` on
    // the panel would recolour every row's ink and no class assertion on a row would see it.
    // `(` admits Tailwind 4's `text-(--foo)`; the prefix list is every utility family that carries
    // colour, not only those this component uses. A false hit such as `text-sm` is the safe side.
    // Comments are stripped first; the source is read as written, not as rendered.
    it('carries no colour utility in its own source', () => {
        const dir = dirname(fileURLToPath(import.meta.url));
        for (const file of ['NavFlyout.vue', 'navChain.ts']) {
            const source = readFileSync(join(dir, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
            const hits =
                source.match(
                    /(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|accent|caret|placeholder|shadow|from|via|to)-[\w[#(]\S*/g,
                ) ?? [];
            expect({ file, hits }).toEqual({ file, hits: [] });
        }
    });
});
