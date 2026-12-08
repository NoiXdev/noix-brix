import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import PopoverPanel from './PopoverPanel.vue';

// The suite mounts the shell the way a family or a consumer does, with a button in `trigger`
// and content in `panel`.

const mounted: VueWrapper[] = [];

function reset(): void {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
}

afterEach(reset);

type TriggerKind = 'element' | 'component';

// A component that forwards what it is given onto its root, the way the families' triggers do.
const Forwarder = defineComponent({
    inheritAttrs: true,
    setup(_props, { slots }) {
        return () => h('button', { type: 'button' }, slots.default?.());
    },
});

function mountShell(
    props: Record<string, unknown> = {},
    triggerAttrs: Record<string, unknown> = {},
    kind: TriggerKind = 'element',
) {
    const open = ref(Boolean(props.open));
    const host = defineComponent({
        setup() {
            return () =>
                h('div', [
                    h(
                        PopoverPanel,
                        {
                            ...props,
                            open: open.value,
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        {
                            trigger: () =>
                                kind === 'component'
                                    ? h(
                                          Forwarder,
                                          { id: 'trigger', ...triggerAttrs },
                                          () => 'Choose a thing',
                                      )
                                    : h(
                                          'button',
                                          { type: 'button', id: 'trigger', ...triggerAttrs },
                                          'Choose a thing',
                                      ),
                            panel: () => [
                                h('div', { id: 'grid', tabindex: 0 }, 'grid'),
                                h('button', { type: 'button', id: 'inside' }, 'inside'),
                            ],
                        },
                    ),
                    h('button', { type: 'button', id: 'after' }, 'after'),
                ]);
        },
    });
    const wrapper = mount(host, { attachTo: document.body });
    mounted.push(wrapper);
    return { wrapper, open };
}

const trigger = () => document.getElementById('trigger') as HTMLButtonElement;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');

describe('PopoverPanel', () => {
    it('opens on the trigger and closes on Escape', async () => {
        const { open } = mountShell();
        expect(panel()).toBeNull();

        trigger().click();
        await flushPromises();
        expect(open.value).toBe(true);
        expect(panel()?.textContent).toContain('grid');

        panel()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        expect(open.value).toBe(false);
        expect(panel()).toBeNull();
    });

    it('returns focus to the trigger when Escape closes it from inside the panel', async () => {
        mountShell();
        trigger().click();
        await flushPromises();
        document.getElementById('inside')?.focus();
        expect(document.activeElement?.id).toBe('inside');

        document
            .getElementById('inside')
            ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('closes on an outside press', async () => {
        const { open } = mountShell();
        trigger().click();
        await flushPromises();
        expect(open.value).toBe(true);

        const after = document.getElementById('after') as HTMLButtonElement;
        after.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
        );
        await flushPromises();
        expect(open.value).toBe(false);
    });

    it('ties the trigger to the panel with aria-controls, and drops it when closed', async () => {
        mountShell();
        // Closed: absent, not a dangling reference.
        expect(trigger().hasAttribute('aria-controls')).toBe(false);

        trigger().click();
        await flushPromises();
        const id = trigger().getAttribute('aria-controls');
        expect(id).toBeTruthy();
        expect(document.getElementById(id as string)).toBe(panel());

        trigger().click();
        await flushPromises();
        expect(panel()).toBeNull();
        expect(trigger().hasAttribute('aria-controls')).toBe(false);
    });

    describe.each<TriggerKind>(['element', 'component'])('a hostile %s trigger', (kind) => {
        const hostile = {
            'aria-expanded': 'false',
            'aria-controls': 'mine',
            'data-state': 'closed',
            'aria-label': 'Mine',
            'data-keep': 'yes',
        };

        it('reports the real state of the panel and keeps the rest of its attributes', async () => {
            mountShell({}, hostile, kind);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');

            trigger().click();
            await flushPromises();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
            expect(trigger().getAttribute('aria-label')).toBe('Mine');
            expect(trigger().getAttribute('data-keep')).toBe('yes');
        });

        it('says closed again after the panel shuts, whatever was passed', async () => {
            mountShell({}, { 'aria-expanded': 'false', 'data-state': 'closed' }, kind);
            trigger().click();
            await flushPromises();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('data-state')).toBe('open');

            trigger().click();
            await flushPromises();
            expect(panel()).toBeNull();
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('data-state')).toBe('closed');
        });
    });

    // The trigger slot closes over something a parent hands down (a scoped-slot prop, a `v-for`
    // item), not over reactive state of its own: when that changes, the trigger must follow.
    describe('a trigger slot that closes over a value its parent hands down', () => {
        const label = (el: HTMLElement | null) => [el?.getAttribute('title'), el?.textContent];

        it('follows a scoped-slot value', async () => {
            const Outer = defineComponent({
                props: { label: { type: String, default: '' } },
                setup(outerProps, { slots }) {
                    return () => slots.default?.({ label: outerProps.label });
                },
            });
            const Host = defineComponent({
                props: { label: { type: String, default: '' } },
                setup(hostProps) {
                    return () =>
                        h(
                            Outer,
                            { label: hostProps.label },
                            {
                                default: ({ label: l }: { label: string }) =>
                                    h(PopoverPanel, null, {
                                        trigger: () => h('button', { id: 'trigger', title: l }, l),
                                        panel: () => h('div', 'panel'),
                                    }),
                            },
                        );
                },
            });
            const wrapper = mount(Host, { props: { label: 'first' }, attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            expect(label(trigger())).toEqual(['first', 'first']);
            await wrapper.setProps({ label: 'second' });
            await flushPromises();
            expect(label(trigger())).toEqual(['second', 'second']);
        });

        it('follows a v-for item', async () => {
            const Host = defineComponent({
                props: { items: { type: Array as () => { name: string }[], required: true } },
                setup(hostProps) {
                    return () =>
                        hostProps.items.map((item, i) =>
                            h(
                                PopoverPanel,
                                { key: i },
                                {
                                    trigger: () =>
                                        h('button', { id: 'trigger', title: item.name }, item.name),
                                    panel: () => h('div', 'panel'),
                                },
                            ),
                        );
                },
            });
            const wrapper = mount(Host, {
                props: { items: [{ name: 'a' }] },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            await flushPromises();
            expect(label(trigger())).toEqual(['a', 'a']);
            await wrapper.setProps({ items: [{ name: 'b' }] });
            await flushPromises();
            expect(label(trigger())).toEqual(['b', 'b']);
        });
    });

    it('adds no tab stop of its own and makes nothing outside inert', async () => {
        mountShell();
        trigger().click();
        await flushPromises();

        // Structure only (jsdom does not move focus on Tab): the panel is a focus target
        // (`-1`), not a stop, and the only stops inside it are the ones the family put there.
        const content = panel() as HTMLElement;
        expect(content.getAttribute('tabindex')).toBe('-1');
        expect(
            [...content.querySelectorAll('*')]
                .filter((el) => el.matches('a[href], button, input, select, textarea, [tabindex]'))
                .map((el) => el.id),
        ).toEqual(['grid', 'inside']);
        expect(
            document.getElementById('after')?.closest('[inert],[aria-hidden="true"]'),
        ).toBeNull();
        expect(document.body.style.pointerEvents).not.toBe('none');
    });

    it('is a non-modal dialog named by its trigger, as the library gives it', async () => {
        mountShell();
        trigger().click();
        await flushPromises();

        const content = panel() as HTMLElement;
        expect(content.getAttribute('role')).toBe('dialog');
        expect(content.hasAttribute('aria-modal')).toBe(false);
        expect(content.getAttribute('aria-labelledby')).toBe('trigger');
        expect(content.hasAttribute('aria-label')).toBe(false);
        expect(
            document.getElementById(content.getAttribute('aria-labelledby') as string)?.textContent,
        ).toBe('Choose a thing');
    });

    // Reddened by dropping the `class` prop and letting the consumer's string ride in on
    // `$attrs` again: Vue then CONCATENATES it with the panel's own, both `p-*` classes are on
    // the element, and which one draws is decided by the order the stylesheet happens to be in.
    // `MenuContent` answers this question with `cn` and a case of its own; two families
    // published in one slice must not answer it two different ways.
    it("takes a consumer's class over its own padding and caps, not beside them", async () => {
        mountShell({ class: 'max-w-none p-0' });
        trigger().click();
        await flushPromises();

        const classes = [...(panel()?.classList ?? [])];
        expect(classes).toContain('p-0');
        expect(classes).not.toContain('p-2');
        expect(classes).toContain('max-w-none');
        expect(classes).not.toContain('max-w-(--reka-popover-content-available-width)');
        // What a consumer class does not take away: the roles are the shell's own.
        expect(classes).toContain('bg-popover');
        expect(classes).toContain('text-popover-foreground');
    });

    // `side` and `align` are DECLARED props, so this case fails the moment one of the two
    // bindings on `PopoverContent` is dropped: a declared prop is not in `$attrs`, so a
    // swallowed `align` leaves the engine on its own default, `center`. Until this slice they
    // were attributes that reached the panel only because `v-bind="$attrs"` sat after the
    // literal `align="start"` — three in-house callers already leaned on that, and a reader of
    // the docblock would have concluded an end-aligned panel was impossible.
    it('aligns to the start of its trigger, and takes a side and an alignment from the caller', async () => {
        mountShell();
        trigger().click();
        await flushPromises();
        expect(panel()?.getAttribute('data-align')).toBe('start');
        expect(panel()?.getAttribute('data-side')).toBe('bottom');
        reset();

        mountShell({ align: 'end', side: 'right' });
        trigger().click();
        await flushPromises();
        expect(panel()?.getAttribute('data-align')).toBe('end');
        expect(panel()?.getAttribute('data-side')).toBe('right');
    });

    // The other half of the surface: what the shell does NOT declare still reaches the engine,
    // which is what `v-bind="$attrs"` buys and what two in-house callers spend it on —
    // `FilterCheckMenu` and `ColumnMenu` both take the first focus themselves through
    // `@open-auto-focus`. Reddened by removing that `v-bind`: the listener never reaches reka,
    // the shell's engine focuses the panel's first tabbable element instead, and a plain
    // attribute never lands on the panel.
    it('passes what it does not declare on to the panel, listeners included', async () => {
        const focused: string[] = [];
        mountShell({
            'aria-describedby': 'note',
            onOpenAutoFocus: (event: Event) => {
                event.preventDefault();
                focused.push('mine');
                document.getElementById('inside')?.focus();
            },
        });
        trigger().click();
        await flushPromises();

        expect(panel()?.getAttribute('aria-describedby')).toBe('note');
        expect(focused).toEqual(['mine']);
        expect(document.activeElement?.id).toBe('inside');
    });

    describe("a consumer's click handler on the trigger", () => {
        const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
        const press = () =>
            trigger().dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
            );

        it.each(['element', 'component'] as const)(
            'runs before the panel is asked to open, on an %s trigger, once',
            async (kind) => {
                const seen: boolean[] = [];
                const { open } = mountShell({}, { onClick: () => seen.push(open.value) }, kind);
                await flushPromises();
                await wait();
                press();
                expect(seen).toEqual([false]);
                expect(open.value).toBe(true);
                await flushPromises();
                expect(panel()).not.toBeNull();
            },
        );

        it('does not keep the panel shut with preventDefault: the engine reads no veto there', async () => {
            const { open } = mountShell({}, { onClick: (event: Event) => event.preventDefault() });
            await flushPromises();
            await wait();
            press();
            await flushPromises();
            expect(open.value).toBe(true);
            expect(panel()).not.toBeNull();
        });
    });

    it('marks a disabled trigger that is not a form control with aria-disabled, as the engine did', async () => {
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(
                        PopoverPanel,
                        { disabled: true },
                        {
                            trigger: () => h('div', { id: 'trigger', tabindex: 0 }, 'Choose'),
                            panel: () => 'Panel',
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        const el = document.getElementById('trigger')!;
        expect(el.getAttribute('aria-disabled')).toBe('true');
        expect(el.hasAttribute('disabled')).toBe(true);
    });

    it('does not open while disabled', async () => {
        const { open } = mountShell({ disabled: true });
        trigger().click();
        await flushPromises();
        expect(open.value).toBe(false);
        expect(panel()).toBeNull();
    });

    it('stays shut when the open state is driven on while disabled', async () => {
        mountShell({ disabled: true, open: true });
        await flushPromises();
        expect(panel()).toBeNull();
    });

    it('positions the panel against the trigger it is given, four pixels below its start edge', async () => {
        // Red if the shell anchored to anything but the element in its `trigger` slot: the
        // wrapper's offset follows the rect of the consumer's own button. jsdom has no layout,
        // so the rect is given; the panel's own size stays zero, which keeps the sum plain.
        //
        // The second row is the `side-offset` prop, and it is the only one of the three
        // declared props whose effect is a number rather than an attribute. A caller's 12
        // moves the panel from the trigger's bottom + 4 to its bottom + 12; drop the
        // `:side-offset` binding and the prop is swallowed — declared, so not in `$attrs`
        // either — and the second row reads the first row's 74.
        const rect = {
            x: 120,
            y: 40,
            left: 120,
            top: 40,
            right: 220,
            bottom: 70,
            width: 100,
            height: 30,
            toJSON: () => ({}),
        } as DOMRect;
        // The positioning engine observes its anchor; jsdom has neither observer.
        class Observer {
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        vi.stubGlobal('IntersectionObserver', Observer);
        vi.stubGlobal('ResizeObserver', Observer);
        // jsdom's viewport is 0 by 0, which makes the panel flip above the trigger.
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
        const original = HTMLElement.prototype.getBoundingClientRect;
        HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
            return this.id === 'trigger' ? rect : original.call(this);
        };
        try {
            for (const [props, y] of [
                [{}, 74],
                [{ sideOffset: 12 }, 82],
            ] as const) {
                mountShell(props);
                trigger().click();
                await flushPromises();
                await new Promise((resolve) => setTimeout(resolve, 50));

                const wrapper = panel()?.parentElement as HTMLElement;
                expect(wrapper.hasAttribute('data-reka-popper-content-wrapper')).toBe(true);
                expect(wrapper.style.transform, `side-offset ${y - 70}`).toBe(
                    `translate(120px, ${y}px)`,
                );
                reset();
            }
        } finally {
            HTMLElement.prototype.getBoundingClientRect = original;
            vi.unstubAllGlobals();
            vi.restoreAllMocks();
        }
    });
});
