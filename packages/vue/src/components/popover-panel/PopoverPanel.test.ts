import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import PopoverPanel from './PopoverPanel.vue';
import Tooltip from '../tooltip/Tooltip.vue';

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

/**
 * The panel's six events, each fired through to a consumer's listener given to the shell, which
 * passes them on to the engine's content. Written before the panel was drawn over an element of
 * brix's own, to hold that none of them is lost on the way.
 */
describe("the panel's events a consumer listens to", () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const after = () => document.getElementById('after') as HTMLButtonElement;
    const pressOutside = async () =>
        void after().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    const EMITS: [string, (open: { value: boolean }) => Promise<void> | void][] = [
        ['openAutoFocus', () => {}],
        ['closeAutoFocus', (open) => void (open.value = false)],
        [
            'escapeKeyDown',
            () =>
                void panel()?.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
                ),
        ],
        ['pointerDownOutside', pressOutside],
        ['interactOutside', pressOutside],
        // Non-modal: nothing takes the focus back, so a real move is the honest cause.
        ['focusOutside', () => after().focus()],
    ];

    it.each(EMITS)("fires %s to a consumer's listener", async (emit, cause) => {
        const heard: string[] = [];
        const key = `on${emit[0]!.toUpperCase()}${emit.slice(1)}`;
        const { open } = mountShell({ [key]: () => heard.push(emit) });
        await flushPromises();
        await wait();
        trigger().click();
        await flushPromises();
        await wait();
        await cause(open);
        await flushPromises();
        await wait();
        expect(heard).toEqual([emit]);
    });
});

/**
 * The four events of the layers the panel passes its attributes down through: the focus scope's
 * `mountAutoFocus` and `unmountAutoFocus`, the dismissable layer's `dismiss` and the popper
 * layer's `placed`. A consumer's listener reached them by fallthrough before the panel was drawn
 * over brix's element, and lost them after it until `splitForContent` kept them on the engine's
 * route.
 */
describe("the panel's inner layers' events a consumer listens to", () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const EMITS: [string, (open: { value: boolean }) => Promise<void> | void][] = [
        ['mountAutoFocus', () => {}],
        ['unmountAutoFocus', (open) => void (open.value = false)],
        ['placed', () => {}],
        [
            'dismiss',
            () =>
                void panel()?.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
                ),
        ],
    ];

    it.each(EMITS)("fires %s to a consumer's listener", async (emit, cause) => {
        const heard: string[] = [];
        const key = `on${emit[0]!.toUpperCase()}${emit.slice(1)}`;
        const { open } = mountShell({ [key]: () => heard.push(emit) });
        await flushPromises();
        await wait();
        trigger().click();
        await flushPromises();
        await wait();
        await cause(open);
        await flushPromises();
        await wait();
        expect(heard).toEqual([emit]);
    });
});

/**
 * A parent's compiled template hands its slots over marked stable, so a change to the attributes
 * alone re-renders the panel's shell but not the engine's layers that forward those slots: the
 * panel only follows it when what it reads from the split is tracked. The listener is bound as a
 * prop (`:onKeydown`), which a compiled template does not cache.
 */
describe('the panel, given stable slots', () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    it('follows a change to its attributes alone while open', async () => {
        const heard: string[] = [];
        const name = ref('First');
        const listener = ref<(event: Event) => void>(() => heard.push('first'));
        const Parent = defineComponent({
            components: { PopoverPanel },
            setup: () => ({ name, listener }),
            template: `
                <PopoverPanel open :aria-label="name" :onKeydown="listener">
                    <template #trigger><button type="button" id="trigger">Open</button></template>
                    <template #panel><button type="button" id="inside">inside</button></template>
                </PopoverPanel>`,
        });
        mounted.push(mount(Parent, { attachTo: document.body }));
        await flushPromises();
        await wait();
        const press = () =>
            document
                .getElementById('inside')!
                .dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        expect(panel()!.getAttribute('aria-label')).toBe('First');
        // The listener alone first, then the attribute alone: each a change of one kind.
        listener.value = () => heard.push('second');
        await flushPromises();
        await wait();
        press();
        expect(heard).toEqual(['second']);
        name.value = 'Second';
        await flushPromises();
        await wait();
        expect(panel()!.getAttribute('aria-label')).toBe('Second');
    });
});

/**
 * A consumer's listeners on the panel, which is drawn `as-child` over brix's own element so that
 * the consumer's keydown runs before the engine's focus scope on the same element. The order
 * cases were written before the change and failed on it (the scope ran first).
 */
describe("a consumer's listeners on the panel", () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    async function openWith(props: Record<string, unknown>) {
        const shell = mountShell(props);
        await flushPromises();
        await wait();
        trigger().click();
        await flushPromises();
        await wait();
        return shell;
    }
    const inside = () => document.getElementById('inside') as HTMLButtonElement;
    const tab = (from: Element): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        from.dispatchEvent(event);
        return event;
    };

    it("runs a consumer's keydown before the focus loop, which still loops after a veto", async () => {
        const seen: string[] = [];
        await openWith({
            onKeydown: (event: KeyboardEvent) => {
                seen.push(document.activeElement === inside() ? 'last' : 'moved');
                event.preventDefault();
            },
        });
        inside().focus();
        tab(inside());
        expect(seen).toEqual(['last']);
        expect(document.activeElement?.id).toBe('grid');
    });

    it('skips the loop when the consumer stops the event immediately', async () => {
        await openWith({ onKeydown: (event: Event) => event.stopImmediatePropagation() });
        inside().focus();
        const made = tab(inside());
        expect(made.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(inside());
    });

    it("still lets a consumer's preventDefault on Escape keep the panel open", async () => {
        const { open } = await openWith({ onKeydown: (event: Event) => event.preventDefault() });
        inside().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(open.value).toBe(true);
        expect(panel()).not.toBeNull();
    });

    // Measured before the change: the engine wins the panel's role, name, state and position; the
    // consumer wins the rest, its style first and the engine's after it. It stays so.
    it('lets the same side win each attribute on the panel as before', async () => {
        await openWith({
            id: 'mine',
            role: 'region',
            'aria-labelledby': 'lab',
            'data-state': 'mine',
            'data-side': 'mine',
            'data-align': 'mine',
            'data-slot': 'mine',
            tabindex: '3',
            'data-dismissable-layer': 'mine',
            style: 'color: red',
        });
        const el = document.querySelector<HTMLElement>('[data-slot="mine"]')!;
        expect(el.id).toBe('mine');
        expect(el.getAttribute('role')).toBe('dialog');
        expect(el.getAttribute('aria-labelledby')).not.toBe('lab');
        expect(el.getAttribute('data-state')).toBe('open');
        expect(el.getAttribute('data-side')).toBe('bottom');
        expect(el.getAttribute('data-align')).toBe('start');
        expect(el.getAttribute('tabindex')).toBe('3');
        expect(el.getAttribute('data-dismissable-layer')).toBe('mine');
        expect(el.getAttribute('style')?.startsWith('color: red; --reka-popover')).toBe(true);
    });
});

// A trigger component that declares its click and emits it with no event: the composed handler
// must still run the engine's toggle after the consumer's.
describe('a trigger component that emits its own click', () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    it.each([[undefined], ['chain'], [{ id: 'chain' }]])(
        'opens the panel after the consumer heard the emit, with payload %o',
        async (payload) => {
            const heard: unknown[][] = [];
            const open = ref(false);
            const Host = defineComponent({
                setup() {
                    const Emitting = defineComponent({
                        emits: ['click'],
                        setup(_props, { emit }) {
                            return () =>
                                h(
                                    'button',
                                    {
                                        type: 'button',
                                        onClick: () =>
                                            payload === undefined
                                                ? emit('click')
                                                : emit('click', payload),
                                    },
                                    'Open',
                                );
                        },
                    });
                    return () =>
                        h(
                            PopoverPanel,
                            {
                                open: open.value,
                                'onUpdate:open': (value: boolean) => (open.value = value),
                            },
                            {
                                trigger: () =>
                                    h(Emitting, {
                                        onClick: (...args: unknown[]) => heard.push(args),
                                    }),
                                panel: () => 'Panel',
                            },
                        );
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            await wait();
            // The engine's trigger id lands on the button over the component's own.
            document.querySelector<HTMLElement>('[aria-haspopup="dialog"]')!.click();
            await flushPromises();
            expect(heard).toEqual([payload === undefined ? [] : [payload]]);
            if (payload !== null && typeof payload === 'object') {
                expect(Object.keys(payload)).toEqual(['id']);
            }
            expect(open.value).toBe(true);
        },
    );
});

describe('PopoverPanel types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no role, which the engine writes over a consumer value', () => {
        const written: Partial<InstanceType<typeof PopoverPanel>['$props']>[] = [
            { id: 'filters' },
            // @ts-expect-error — the engine writes `role="dialog"` on the panel
            { role: 'region' },
        ];
        expect(written).toHaveLength(2);
    });
});

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips
 * a cancelled key. The engine closes the panel from the window, after the document, and cancels
 * nothing, so the panel claims the key on its own element and closes itself.
 */
describe('an Escape inside the open panel, under a container that listens on the document', () => {
    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const inside = () => document.getElementById('inside') as HTMLButtonElement;
    const escape = (from: Element, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
            ...init,
        });
        from.dispatchEvent(event);
        return event;
    };
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };

    async function openShell(props: Record<string, unknown> = {}) {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const shell = mountShell(props);
        trigger().click();
        await flushPromises();
        await wait();
        inside().focus();
        return shell;
    }

    // A held key's hold ends on its keyup: released here, so a failed case cannot leak one.
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        vi.unstubAllGlobals();
    });

    it('is claimed and closes the panel alone, with focus back on the trigger', async () => {
        const { open } = await openShell();
        const event = escape(inside());
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(open.value).toBe(false);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it("runs a consumer's escape-key-down once, and closes after it", async () => {
        const heard: string[] = [];
        const { open } = await openShell({
            onEscapeKeyDown: () => heard.push(`escape:${String(panel() !== null)}`),
            onDismiss: () => heard.push('dismiss'),
        });
        escape(inside());
        await flushPromises();
        await wait();
        expect(heard).toEqual(['escape:true', 'dismiss']);
        expect(open.value).toBe(false);
    });

    it("keeps the panel open when the consumer's escape-key-down cancels the key", async () => {
        const { open } = await openShell({
            onEscapeKeyDown: (event: Event) => event.preventDefault(),
        });
        escape(inside());
        await flushPromises();
        expect(open.value).toBe(true);
        expect(panel()).not.toBeNull();
        expect(containerClosed).toBe(0);
    });

    it('leaves a key a control inside the panel claimed, and a composing key, alone', async () => {
        const { open } = await openShell();
        inside().addEventListener('keydown', (event) => event.preventDefault(), { once: true });
        escape(inside());
        await flushPromises();
        expect(open.value).toBe(true);
        const composing = escape(inside(), { isComposing: true });
        expect(composing.defaultPrevented).toBe(false);
    });

    it('swallows the repeats of a held Escape that closed it, until the key is up', async () => {
        await openShell();
        escape(inside());
        await flushPromises();
        expect(panel()).toBeNull();
        const repeat = escape(trigger(), { repeat: true });
        expect(repeat.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
        const fresh = escape(trigger());
        expect(fresh.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });

    /**
     * Two layers above the panel: a tooltip on a control in it, portalled to the body and so not
     * inside the panel in the page, and a second panel drawn in place inside it. Each is the
     * topmost layer and takes the Escape alone; the outer panel stays open.
     */
    function mountNested() {
        // The in-place panel measures its trigger, and jsdom has no observer to do it with.
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            },
        );
        const outer = ref(false);
        const tip = ref(false);
        const inner = ref(false);
        const host = defineComponent({
            setup: () => () =>
                h(
                    PopoverPanel,
                    { open: outer.value, 'onUpdate:open': (v: boolean) => (outer.value = v) },
                    {
                        trigger: () => h('button', { type: 'button', id: 'trigger' }, 'Open'),
                        panel: () => [
                            h(
                                Tooltip,
                                {
                                    open: tip.value,
                                    'onUpdate:open': (v: boolean) => (tip.value = v),
                                },
                                {
                                    trigger: () =>
                                        h('button', { type: 'button', id: 'tipped' }, 'Brakes'),
                                    content: () => 'Adjust the brakes',
                                },
                            ),
                            h(
                                PopoverPanel,
                                {
                                    open: inner.value,
                                    portalTarget: null,
                                    'data-testid': 'inner-panel',
                                    'onUpdate:open': (v: boolean) => (inner.value = v),
                                },
                                {
                                    trigger: () =>
                                        h(
                                            'button',
                                            { type: 'button', id: 'inner-trigger' },
                                            'More',
                                        ),
                                    panel: () =>
                                        h('button', { type: 'button', id: 'deep' }, 'Deep'),
                                },
                            ),
                        ],
                    },
                ),
        });
        mounted.push(mount(host, { attachTo: document.body }));
        return { outer, tip, inner };
    }

    it('leaves the Escape to a tooltip portalled from a control inside it', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const { outer, tip } = mountNested();
        outer.value = true;
        await flushPromises();
        await wait();
        tip.value = true;
        await flushPromises();
        await wait();
        const tooltip = document.querySelector('[data-slot="tooltip"]');
        expect(tooltip).not.toBeNull();
        expect(panel()?.contains(tooltip)).toBe(false);
        document.getElementById('tipped')!.focus();

        escape(document.getElementById('tipped')!);
        await flushPromises();
        await wait();
        expect(tip.value).toBe(false);
        expect(outer.value).toBe(true);
        expect(panel()).not.toBeNull();
    });

    it('leaves the Escape to a layer drawn in place inside it', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        const { outer, inner } = mountNested();
        outer.value = true;
        await flushPromises();
        await wait();
        inner.value = true;
        await flushPromises();
        await wait();
        const deep = document.getElementById('deep')!;
        expect(panel()?.contains(deep)).toBe(true);
        deep.focus();

        const event = escape(deep);
        await flushPromises();
        await wait();
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(inner.value).toBe(false);
        expect(outer.value).toBe(true);
    });

    it('leaves Escape alone while the panel is shut', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        mountShell();
        await flushPromises();
        const event = escape(trigger());
        expect(event.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });
});
