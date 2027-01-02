import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KeepAlive, createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import NavItem from './NavItem.vue';
import * as navClasses from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH, NAV_DRAWER, NAV_GROUP } from './navRegistry';
import type { NavEntry, NavGroupApi } from './navRegistry';

// Restored here and not at the end of each case, so a case that fails part-way does not leave a
// spy on `console.warn` or fake timers behind to redden the cases after it.
afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
});

describe('NavItem', () => {
    // Fails if: the fallback is dropped and an unresolved RouterLink renders as <routerlink>.
    it('renders a real anchor when the consumer has registered no RouterLink', () => {
        const wrapper = mount(NavItem, {
            props: { to: '/customers' },
            slots: { default: 'Customers' },
        });
        const row = wrapper.get('[data-slot="nav-item"]');
        expect(row.element.tagName).toBe('A');
        expect(row.attributes('href')).toBe('/customers');
    });

    // Fails if: the component stops preferring a registered RouterLink, or passes `href` to it.
    it('renders the consumer’s RouterLink where one is registered, and hands it `to`', () => {
        const RouterLink = defineComponent({
            props: { to: { type: String, required: true } },
            template: '<a data-testid="router-link" :href="to"><slot /></a>',
        });
        const wrapper = mount(NavItem, {
            props: { to: '/customers' },
            slots: { default: 'Customers' },
            global: { components: { RouterLink } },
        });
        const link = wrapper.get('[data-testid="router-link"]');
        expect(link.attributes('href')).toBe('/customers');
        expect(link.attributes('data-slot')).toBe('nav-item');
    });

    // Fails if: an item with no destination still renders a link (a dead anchor takes a tab stop).
    it('renders a non-interactive element when there is no destination', () => {
        const wrapper = mount(NavItem, { slots: { default: 'Customers' } });
        const row = wrapper.get('[data-slot="nav-item"]');
        expect(row.element.tagName).toBe('DIV');
        expect(row.attributes('href')).toBeUndefined();
        expect(row.attributes('tabindex')).toBeUndefined();
    });

    // Fails if: `current` stops reaching the element assistive technology reads it from.
    it('marks the current row with aria-current="page" and nothing else marks it', () => {
        expect(
            mount(NavItem, { props: { to: '/a', current: true } })
                .get('[data-slot="nav-item"]')
                .attributes('aria-current'),
        ).toBe('page');
        expect(
            mount(NavItem, { props: { to: '/a' } })
                .get('[data-slot="nav-item"]')
                .attributes('aria-current'),
        ).toBeUndefined();
    });

    // Fails if: a collapsed row drops its label without leaving a name behind.
    it('names an icon-only row for a screen reader and for a pointer', () => {
        const wrapper = mount(NavItem, {
            props: { to: '/a', label: 'Customers' },
            global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
        });
        const row = wrapper.get('[data-slot="nav-item"]');
        expect(row.attributes('aria-label')).toBe('Customers');
        expect(row.attributes('title')).toBe('Customers');
        expect(row.text()).not.toContain('Customers');
    });

    // Fails if: the label is only read from the `label` prop, so a slot-labelled collapsed row is nameless.
    it('names a collapsed row from its slot text when no label is given', () => {
        const wrapper = mount(NavItem, {
            props: { to: '/a' },
            slots: { default: 'Customers' },
            global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
        });
        expect(wrapper.get('[data-slot="nav-item"]').attributes('aria-label')).toBe('Customers');
    });

    // Fails if: an expanded row carries a redundant aria-label or tooltip.
    it('leaves an expanded row to its visible text', () => {
        const row = mount(NavItem, { props: { to: '/a' }, slots: { default: 'Customers' } }).get(
            '[data-slot="nav-item"]',
        );
        expect(row.attributes('aria-label')).toBeUndefined();
        expect(row.attributes('title')).toBeUndefined();
    });

    // Fails if: the icon's opacity moves onto the row, taking the label with it.
    it('keeps element opacity on the icon and off the text', () => {
        const wrapper = mount(NavItem, {
            props: { to: '/a' },
            slots: { default: 'Customers', icon: '<svg data-testid="i" />' },
        });
        expect(
            wrapper
                .get('[data-slot="nav-item"]')
                .classes()
                .some((c) => /^opacity-/.test(c)),
        ).toBe(false);
        const icon = wrapper.get('[data-testid="i"]').element.parentElement!;
        expect(icon.className).toContain('opacity-[0.72]');
        // Element opacity anywhere but the icon wrapper is ink no contrast gate measures.
        const outside = [wrapper.element, ...wrapper.element.querySelectorAll('*')].filter(
            (el) => el !== icon && !icon.contains(el),
        );
        for (const el of outside) {
            expect(el.getAttribute('class') ?? '', el.outerHTML).not.toMatch(/(^|\s)opacity-/);
        }
    });

    // Fails if: the current row's icon stays dimmed, or the current row itself takes an opacity.
    it('draws the current row’s icon opaque', () => {
        const wrapper = mount(NavItem, {
            props: { to: '/a', current: true },
            slots: { default: 'Customers', icon: '<svg data-testid="i" />' },
        });
        const cls = wrapper.get('[data-testid="i"]').element.parentElement!.className;
        expect(cls).toContain('opacity-100');
        expect(cls).not.toContain('opacity-[0.72]');
        expect(
            wrapper
                .get('[data-slot="nav-item"]')
                .classes()
                .some((c) => /^opacity-/.test(c)),
        ).toBe(false);
    });

    // Fails if: an item stops announcing itself, so a shut group cannot name the page it holds.
    it('announces its label and its current state to an enclosing group', () => {
        const seen: NavEntry[] = [];
        const api: NavGroupApi = {
            register: (entry) => {
                seen.push(entry.value);
                return () => {};
            },
        };
        mount(NavItem, {
            props: { to: '/a', current: true },
            slots: { default: 'Customers' },
            global: { provide: { [NAV_GROUP as symbol]: api } },
        });
        expect(seen).toEqual([{ label: 'Customers', current: true }]);
    });

    // Fails if: an unmounted item stays registered, so a group names a page that is gone.
    it('withdraws its announcement when it unmounts', () => {
        let withdrawn = 0;
        const api: NavGroupApi = {
            register: () => () => {
                withdrawn += 1;
            },
        };
        const wrapper = mount(NavItem, {
            props: { to: '/a' },
            global: { provide: { [NAV_GROUP as symbol]: api } },
        });
        wrapper.unmount();
        expect(withdrawn).toBe(1);
    });

    // Fails if: the row height or ink stops following the record's three depth steps.
    it('takes its height and size from its depth', () => {
        const at = (depth: number) =>
            mount(NavItem, {
                props: { to: '/a' },
                global: { provide: { [NAV_DEPTH as symbol]: ref(depth) } },
            })
                .get('[data-slot="nav-item"]')
                .classes();
        expect(at(0)).toEqual(expect.arrayContaining(['h-[31px]', 'text-[13px]']));
        expect(at(1)).toEqual(expect.arrayContaining(['h-[28px]', 'text-[12.5px]']));
        expect(at(2)).toEqual(expect.arrayContaining(['h-[27px]', 'text-[12px]']));
        expect(at(4)).toEqual(expect.arrayContaining(['h-[27px]', 'text-[12px]']));
    });

    // Fails if: a bare row outside any section throws for want of a depth.
    it('renders at the first level with no depth provided', () => {
        const classes = mount(NavItem, { props: { to: '/a' } })
            .get('[data-slot="nav-item"]')
            .classes();
        expect(classes).toContain('h-[31px]');
    });

    // Fails if: the current row stops swapping its resting ink for the current ink.
    it('draws the sidebar roles for resting and current ink', () => {
        const rest = mount(NavItem, { props: { to: '/a' } }).get('[data-slot="nav-item"]');
        expect(rest.classes()).toContain('text-sidebar-foreground');
        const cur = mount(NavItem, { props: { to: '/a', current: true } }).get(
            '[data-slot="nav-item"]',
        );
        expect(cur.classes()).toEqual(
            expect.arrayContaining(['bg-sidebar-accent', 'text-primary-on-wash', 'font-[650]']),
        );
        expect(cur.classes()).not.toContain('text-sidebar-foreground');
    });

    // Fails if: any exported class string of the family names a fixed-palette colour. The hue
    // list is read from scripts/family-facts.mjs, which `facts:check` uses, so the two cannot drift.
    it('draws no fixed-palette colour anywhere in navClasses', () => {
        const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../..');
        const facts = readFileSync(join(root, 'scripts/family-facts.mjs'), 'utf8');
        const hues = /const HUES =\s*'([^']+)'/.exec(facts)?.[1];
        expect(hues, 'the HUES list is still in family-facts.mjs').toBeTruthy();
        const fixed = new RegExp(`^(?:white|black|(?:${hues})(?:-\\d+)?)$`);
        const prefixes = [
            'ring-offset',
            'bg',
            'text',
            'border',
            'ring',
            'outline',
            'fill',
            'stroke',
            'divide',
            'from',
            'via',
            'to',
            'decoration',
            'accent',
            'caret',
            'shadow',
            'placeholder',
        ];
        const strings: string[] = [];
        for (const value of Object.values(navClasses)) {
            if (typeof value === 'string') strings.push(value);
            if (typeof value === 'function') strings.push(value(0), value(1), value(2));
        }
        expect(strings.length).toBeGreaterThan(5);
        const hits: string[] = [];
        for (const word of strings.join(' ').split(/\s+/)) {
            const token = word
                .split(':')
                .pop()!
                .replace(/^!/, '')
                .replace(/\/[\w.[\]%]+$/, '');
            const prefix = prefixes.find((p) => token.startsWith(`${p}-`));
            if (prefix && fixed.test(token.slice(prefix.length + 1))) hits.push(word);
        }
        expect(hits).toEqual([]);
    });

    // Fails if: a consumer class cannot override the row's own (class is not merged last).
    it('lets a consumer class win over the row’s own', () => {
        const row = mount(NavItem, { props: { to: '/a', class: 'h-10' } }).get(
            '[data-slot="nav-item"]',
        );
        expect(row.classes()).toContain('h-10');
        expect(row.classes()).not.toContain('h-[31px]');
    });

    // Fails if: a collapsed row with no destination is left with no name a screen reader reaches.
    it('names a collapsed row that has no destination without a prohibited aria-label', () => {
        const wrapper = mount(NavItem, {
            props: { label: 'Customers' },
            global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
        });
        const row = wrapper.get('[data-slot="nav-item"]');
        expect(row.element.tagName).toBe('DIV');
        expect(row.attributes('aria-label')).toBeUndefined();
        expect(row.get('.sr-only').text()).toBe('Customers');
    });

    // Fails if: the collapsed current row's bar stays 8px out (-start-2) in a 6px gutter.
    //
    // AND, the second half: that there IS a bar. An offset is not a bar, and the two claims read
    // as one until something takes the bar away and this case stays green — which is what happened
    // when the rule that drops it inside a flyout panel was tried as "a rail is a panel too". The
    // rail IS a column and has the edge the bar marks; only a popover has not. The claim now names
    // the pseudo-element and not only where it would sit (see `navRowBarlessClass`).
    it('hangs the collapsed current row’s bar 6px out, not 8px, and still draws one', () => {
        const classes = mount(NavItem, {
            props: { to: '/a', current: true },
            global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
        })
            .get('[data-slot="nav-item"]')
            .classes();
        expect(classes).toContain('before:-start-1.5');
        expect(classes).not.toContain('before:-start-2');
        expect(classes).toContain('before:content-[""]');
        expect(classes).not.toContain('before:content-none');
        const open = mount(NavItem, { props: { to: '/a', current: true } })
            .get('[data-slot="nav-item"]')
            .classes();
        expect(open).toContain('before:-start-2');
        expect(open).toContain('before:content-[""]');
    });

    // Fails if: a pointer cursor is withheld from a link, or handed to a row that goes nowhere.
    it('takes the pointer cursor only when it can be pressed', () => {
        const link = mount(NavItem, { props: { to: '/a' } }).get('[data-slot="nav-item"]');
        expect(link.classes()).toContain('cursor-pointer');
        const bare = mount(NavItem).get('[data-slot="nav-item"]');
        expect(bare.classes()).not.toContain('cursor-pointer');
    });

    // Fails if: the unresolved-RouterLink lookup warns, which prints once per row.
    it('does not warn when no RouterLink is registered', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mount(NavItem, { props: { to: '/a' } });
        expect(warn).not.toHaveBeenCalled();
    });

    /**
     * Fix wave, I2. The one case where this component can draw a row no screen reader can read:
     * a rail drops the label from view, and `textOf` finds nothing in a slot whose child is a
     * COMPONENT — which is the ordinary i18n idiom. The docblock used to state the name as a
     * guarantee ("a link keeps its name as `aria-label`"), so the hole was worse than none.
     *
     * The grace period is `Dialog`'s, for `Dialog`'s reason: a label that arrives from an API
     * after the first render must not provoke a warning. So each case advances the timers.
     */
    describe('a rail row that can derive no name', () => {
        const GRACE = 1500;
        const Trans = defineComponent({ template: '<span>Kunden</span>' });
        const nameWarnings = (spy: { mock: { calls: unknown[][] } }) =>
            spy.mock.calls.filter((args) => String(args[0]).includes('no accessible name'));

        const railRow = (props: Record<string, unknown>, slots = {}) =>
            mount(NavItem, {
                props,
                slots,
                global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
            });

        // Fails if: nothing warns about the row whose name silently went missing.
        it('warns once, after the grace period', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = railRow({ to: '/a' }, { default: () => h(Trans) });
            const row = wrapper.get('[data-slot="nav-item"]');
            // What the warning is about, measured rather than asserted from the message: the row
            // is drawn, and it carries no name by any of the three routes.
            expect(row.attributes('aria-label')).toBeUndefined();
            expect(row.attributes('title')).toBeUndefined();
            expect(row.text()).toBe('');

            expect(nameWarnings(warn)).toHaveLength(0);
            await vi.advanceTimersByTimeAsync(GRACE);
            expect(nameWarnings(warn)).toHaveLength(1);
            expect(String(nameWarnings(warn)[0]?.[0])).toContain('label');
            await vi.advanceTimersByTimeAsync(GRACE * 3);
            expect(nameWarnings(warn)).toHaveLength(1);
            wrapper.unmount();
        });

        // The control, and it can fail: the same row with `label` is named, so nothing warns.
        // Without this half the case above would pass for a component that warned about every
        // row in every rail.
        it('says nothing when `label` closes the hole', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = railRow({ to: '/a', label: 'Kunden' }, { default: () => h(Trans) });
            expect(wrapper.get('[data-slot="nav-item"]').attributes('aria-label')).toBe('Kunden');
            await vi.advanceTimersByTimeAsync(GRACE * 3);
            expect(nameWarnings(warn)).toHaveLength(0);
            wrapper.unmount();
        });

        // Fails if: the timer is scheduled during a server render. `onBeforeUnmount` never runs
        // there, so the timer is never cleared: one per nameless rail row per request. The
        // document is removed for the render, which is what makes `typeof document` the server's
        // answer; the control below shows that the same render under a document does schedule it.
        it('schedules nothing during a server render', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const app = createSSRApp({
                render: () => h(NavItem, { to: '/a' }, { default: () => h(Trans) }),
            });
            app.provide(NAV_COLLAPSED as symbol, ref(true));

            vi.stubGlobal('document', undefined);
            try {
                await renderToString(app);
                expect(vi.getTimerCount()).toBe(0);
                await vi.advanceTimersByTimeAsync(GRACE * 3);
                expect(nameWarnings(warn)).toHaveLength(0);
            } finally {
                vi.unstubAllGlobals();
            }

            // The control: the very same render with a document in place does arm the timer, so
            // a zero above is the guard and not a render that never reached the watch.
            const again = createSSRApp({
                render: () => h(NavItem, { to: '/a' }, { default: () => h(Trans) }),
            });
            again.provide(NAV_COLLAPSED as symbol, ref(true));
            await renderToString(again);
            expect(vi.getTimerCount()).toBe(1);
            vi.clearAllTimers();
        });

        // Fails if: the message never says the consumer's own attribute was dropped. A consumer
        // who passed `aria-label` is told the row has no name and nothing about why.
        it.each(['aria-label', 'title'])('says a passed `%s` was discarded', async (name) => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mount(NavItem, {
                props: { to: '/a' },
                attrs: { [name]: 'Kunden' },
                slots: { default: () => h(Trans) },
                global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } },
            });
            // The premise, measured: the attribute the consumer passed is not on the row.
            expect(wrapper.get('[data-slot="nav-item"]').attributes(name)).toBeUndefined();
            await vi.advanceTimersByTimeAsync(GRACE);
            expect(nameWarnings(warn)).toHaveLength(1);
            const message = String(nameWarnings(warn)[0]?.[0]);
            expect(message).toContain(`\`${name}\``);
            expect(message).toContain('discards');
            wrapper.unmount();
        });

        // The control, and it can fail: a row the consumer passed no attribute to is not told
        // that one was discarded.
        it('does not claim a discarded attribute when none was passed', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = railRow({ to: '/a' }, { default: () => h(Trans) });
            await vi.advanceTimersByTimeAsync(GRACE);
            expect(nameWarnings(warn)).toHaveLength(1);
            expect(String(nameWarnings(warn)[0]?.[0])).not.toContain('discards');
            wrapper.unmount();
        });

        // Fails if: the warning is widened to the expanded column, where the slot draws its own
        // text on screen and the row has a name whatever `textOf` could make of the vnodes.
        it('says nothing about the same row in the expanded column', async () => {
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const wrapper = mount(NavItem, {
                props: { to: '/a' },
                slots: { default: () => h(Trans) },
            });
            expect(wrapper.get('[data-slot="nav-item"]').text()).toBe('Kunden');
            await vi.advanceTimersByTimeAsync(GRACE * 3);
            expect(nameWarnings(warn)).toHaveLength(0);
            wrapper.unmount();
        });
    });

    // Fails if: a deactivated (KeepAlive) item keeps naming a page for its group.
    it('withdraws while deactivated and announces again on reactivation', async () => {
        let live = 0;
        const api: NavGroupApi = {
            register: () => {
                live += 1;
                return () => {
                    live -= 1;
                };
            },
        };
        const show = ref(true);
        const Host = defineComponent({
            setup: () => () => h(KeepAlive, null, show.value ? [h(NavItem, { to: '/a' })] : []),
        });
        const wrapper = mount(Host, { global: { provide: { [NAV_GROUP as symbol]: api } } });
        expect(live).toBe(1);
        show.value = false;
        await nextTick();
        expect(live).toBe(0);
        show.value = true;
        await nextTick();
        expect(live).toBe(1);
        wrapper.unmount();
        expect(live).toBe(0);
    });
});

describe('NavItem types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no title, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof NavItem>['$props']>[] = [
            // @ts-expect-error — the row writes its own `title`, its text while the column is collapsed and none otherwise
            { title: 'Front wheel' },
        ];
        expect(written).toHaveLength(1);
    });
});

describe('NavItem button keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no key of a button, which does nothing on its link or its div', () => {
        const written: Partial<InstanceType<typeof NavItem>['$props']>[] = [
            // @ts-expect-error — the row is a link or a `div`, where `disabled` does nothing
            { disabled: true },
            // @ts-expect-error — `name` is a button's, and the row is never one
            { name: 'jobs' },
            // @ts-expect-error — `value` is a button's, and the row is never one
            { value: 'jobs' },
            // @ts-expect-error — `form` is a button's, and the row is never one
            { form: 'filters' },
        ];
        expect(written).toHaveLength(4);
    });
});

describe('NavItem as a drop target', () => {
    /** A drag event jsdom can carry: an Event with a `dataTransfer` defined on it. */
    async function drag(type: string, el: Element): Promise<Event> {
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'dataTransfer', { value: { dropEffect: 'move', types: [] } });
        el.dispatchEvent(event);
        await nextTick();
        return event;
    }
    const isMarked = (el: Element) =>
        el.hasAttribute('data-drop-target') &&
        navClasses.navRowDropClass.split(' ').every((name) => el.classList.contains(name));

    // Fails if: the row is not marked while it takes a drag, keeps the mark, or drops what it refused.
    it('marks the row while it takes a drag, and hands on only the drop it took', async () => {
        const onDrop = vi.fn();
        let takes = true;
        const row = mount(NavItem, {
            props: { to: '/trash', canDrop: () => takes },
            attrs: { onDrop },
            slots: { default: 'Trash' },
            attachTo: document.body,
        }).get('[data-slot="nav-item"]').element;
        expect((await drag('dragenter', row)).defaultPrevented).toBe(true);
        expect(isMarked(row)).toBe(true);
        await drag('dragenter', row.firstElementChild!);
        await drag('dragleave', row);
        expect(isMarked(row)).toBe(true);
        expect((await drag('drop', row)).defaultPrevented).toBe(true);
        expect(onDrop).toHaveBeenCalledTimes(1);
        expect(isMarked(row)).toBe(false);

        takes = false;
        const over = await drag('dragover', row);
        expect(over.defaultPrevented).toBe(false);
        expect((over as DragEvent).dataTransfer!.dropEffect).toBe('none');
        expect(isMarked(row)).toBe(false);
        await drag('drop', row);
        expect(onDrop).toHaveBeenCalledTimes(1);

        takes = true;
        await drag('dragenter', row);
        await drag('dragend', document.body);
        expect(isMarked(row)).toBe(false);
    });

    it('is no target in a drawer, disabled or without canDrop, and is one in the rail', async () => {
        const canDrop = vi.fn(() => true);
        const mountWith = (props: object, attrs: object = {}, provided: object = {}) =>
            mount(NavItem, {
                props: { label: 'Trash', ...props },
                attrs: attrs as never,
                global: { provide: provided as never },
            }).get('[data-slot="nav-item"]').element;
        for (const row of [
            mountWith({ canDrop }, {}, { [NAV_DRAWER as symbol]: ref(true) }),
            mountWith({ canDrop }, { 'aria-disabled': 'true' }),
            mountWith({}),
        ]) {
            expect((await drag('dragenter', row)).defaultPrevented).toBe(false);
            expect(isMarked(row)).toBe(false);
        }
        expect(canDrop).not.toHaveBeenCalled();
        const rail = mountWith({ canDrop }, {}, { [NAV_COLLAPSED as symbol]: ref(true) });
        await drag('dragenter', rail);
        expect(isMarked(rail)).toBe(true);
    });
});
