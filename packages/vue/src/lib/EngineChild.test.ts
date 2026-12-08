import { mount } from '@vue/test-utils';
import { Primitive } from 'reka-ui';
import { describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type VNode } from 'vue';
import EngineChild, { splitForContent, splitForEngine } from './EngineChild.vue';

// The engine part is stood in for by the engine's own `Primitive` rendered `as-child`: its slot
// merges the engine's attributes into `EngineChild` exactly as a real part's does.
const wait = (ms = 10) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function underEngine(engine: Record<string, unknown>, child: () => VNode) {
    return mount(
        defineComponent({ render: () => h(Primitive, { asChild: true, ...engine }, child) }),
        { attachTo: document.body },
    );
}

describe('EngineChild', () => {
    it('draws a div by default, or the element `as` names', () => {
        const plain = underEngine({}, () => h(EngineChild, { consumer: {} }, () => 'Row'));
        expect(plain.element.tagName).toBe('DIV');
        expect(plain.text()).toBe('Row');
        const link = underEngine({}, () =>
            h(EngineChild, { as: 'a', consumer: { href: '#here' } }, () => 'Row'),
        );
        expect(link.element.tagName).toBe('A');
        expect(link.element.getAttribute('href')).toBe('#here');
        plain.unmount();
        link.unmount();
    });

    it("runs the consumer's handler first and the engine's after it, with one event", async () => {
        const order: string[] = [];
        const events: Event[] = [];
        const wrapper = underEngine(
            {
                onClick: (event: Event) => {
                    order.push('engine');
                    events.push(event);
                },
            },
            () =>
                h(EngineChild, {
                    consumer: {
                        onClick: [
                            (event: Event) => {
                                order.push('consumer 1');
                                events.push(event);
                            },
                            () => order.push('consumer 2'),
                        ],
                    },
                }),
        );
        await wait();
        wrapper.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(order).toEqual(['consumer 1', 'consumer 2', 'engine']);
        expect(events[0]).toBe(events[1]);
        wrapper.unmount();
    });

    it('runs an engine array whole, after the consumer, and throws nothing', async () => {
        const order: string[] = [];
        const wrapper = underEngine(
            { onClick: [() => order.push('engine 1'), () => order.push('engine 2')] },
            () => h(EngineChild, { consumer: { onClick: () => order.push('consumer') } }),
        );
        await wait();
        wrapper.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(order).toEqual(['consumer', 'engine 1', 'engine 2']);
        wrapper.unmount();
    });

    it("keeps the engine's order for a capture listener both sides hold, an engine array included", async () => {
        // A content keeps a consumer's capture listener on the engine's route, where it is merged
        // with the dismissable layer's own into an array; a child given as-child may carry one too.
        // A capture listener is not a case for the rule: the engine's as-child merge put its own
        // first and the child's after, and that order is kept.
        const order: string[] = [];
        const wrapper = underEngine(
            {
                onPointerdownCapture: [
                    () => order.push('layer capture'),
                    () => order.push('consumer capture'),
                ],
            },
            () =>
                h(EngineChild, { asChild: true, consumer: {} }, () =>
                    h('button', { onPointerdownCapture: () => order.push('child capture') }),
                ),
        );
        await wait();
        wrapper.element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        expect(order).toEqual(['layer capture', 'consumer capture', 'child capture']);
        wrapper.unmount();
    });

    it("skips the engine's handler when the consumer's stops the event immediately", async () => {
        const order: string[] = [];
        const wrapper = underEngine({ onKeydown: () => order.push('engine') }, () =>
            h(EngineChild, {
                consumer: {
                    onKeydown: (event: Event) => {
                        order.push('consumer');
                        event.stopImmediatePropagation();
                    },
                },
            }),
        );
        await wait();
        wrapper.element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
        expect(order).toEqual(['consumer']);
        wrapper.unmount();
    });

    it('keeps a listener only one side has, and keeps a capture listener apart', async () => {
        const order: string[] = [];
        const wrapper = underEngine({ onFocus: () => order.push('engine focus') }, () =>
            h(EngineChild, {
                consumer: {
                    onPointerup: () => order.push('consumer pointerup'),
                    onFocusCapture: () => order.push('consumer focus capture'),
                },
            }),
        );
        await wait();
        wrapper.element.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        wrapper.element.dispatchEvent(new FocusEvent('focus'));
        expect(order).toEqual(['consumer pointerup', 'consumer focus capture', 'engine focus']);
        wrapper.unmount();
    });

    it("lets the consumer's attributes win, merges class and style, and keeps the part's names", () => {
        const wrapper = underEngine(
            {
                role: 'menuitem',
                tabindex: '-1',
                class: 'engine',
                style: { color: 'red' },
                'aria-disabled': undefined,
                'data-disabled': '',
                'data-highlighted': '',
            },
            () =>
                h(EngineChild, {
                    ownWins: ['aria-disabled', 'data-disabled', 'data-highlighted'],
                    consumer: {
                        role: 'link',
                        tabindex: '0',
                        id: 'mine',
                        class: 'consumer',
                        style: { margin: '1px' },
                        'aria-disabled': 'true',
                        'data-disabled': 'x',
                        'data-highlighted': 'x',
                    },
                }),
        );
        const el = wrapper.element;
        expect(el.getAttribute('role')).toBe('link');
        expect(el.getAttribute('tabindex')).toBe('0');
        expect(el.id).toBe('mine');
        expect([...el.classList]).toEqual(['engine', 'consumer']);
        expect((el as HTMLElement).style.color).toBe('red');
        expect((el as HTMLElement).style.margin).toBe('1px');
        // Named in `ownWins`, as the menu rows name what their engine writes after a consumer's
        // attributes: the engine's value stands, and its `undefined` takes the consumer's away.
        expect(el.hasAttribute('aria-disabled')).toBe(false);
        expect(el.getAttribute('data-disabled')).toBe('');
        expect(el.getAttribute('data-highlighted')).toBe('');
        wrapper.unmount();
    });

    it('lets the consumer win every name when the part names none', () => {
        const wrapper = underEngine({ 'data-disabled': '', 'data-state': 'closed' }, () =>
            h(EngineChild, { consumer: { 'data-disabled': 'x', 'data-state': 'mine' } }),
        );
        expect(wrapper.element.getAttribute('data-disabled')).toBe('x');
        expect(wrapper.element.getAttribute('data-state')).toBe('mine');
        wrapper.unmount();
    });

    describe("what the engine's element does with `as`", () => {
        it('draws an unsafe tag as a div, as the engine does', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            for (const tag of ['iframe', 'script', 'object']) {
                const wrapper = underEngine({}, () =>
                    h(EngineChild, { as: tag, consumer: {} }, () => 'Row'),
                );
                expect(wrapper.element.tagName).toBe('DIV');
                wrapper.unmount();
            }
            warn.mockRestore();
        });

        it('reads `as="template"` as as-child', async () => {
            const order: string[] = [];
            const wrapper = underEngine({ onClick: () => order.push('engine') }, () =>
                h(EngineChild, { as: 'template', consumer: {} }, () => [
                    h('a', { href: '#x', onClick: () => order.push('child') }, 'Row'),
                ]),
            );
            await wait();
            expect(wrapper.element.tagName).toBe('A');
            wrapper.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            expect(order).toEqual(['child', 'engine']);
            wrapper.unmount();
        });

        it('draws a self-closing tag without children', () => {
            const wrapper = underEngine({}, () =>
                h(EngineChild, { as: 'input', consumer: {} }, () => 'ignored'),
            );
            expect(wrapper.element.tagName).toBe('INPUT');
            expect(wrapper.element.childNodes.length).toBe(0);
            wrapper.unmount();
        });

        it('marks a disabled element that is not a form control with aria-disabled', () => {
            const div = underEngine({ disabled: true }, () => h(EngineChild, { consumer: {} }));
            expect(div.element.getAttribute('aria-disabled')).toBe('true');
            const button = underEngine({ disabled: true }, () =>
                h(EngineChild, { as: 'button', consumer: {} }),
            );
            expect(button.element.hasAttribute('aria-disabled')).toBe(false);
            div.unmount();
            button.unmount();
        });

        it('drops `disabled: false` from an as-child child and marks a disabled one', () => {
            const enabled = underEngine({ disabled: false }, () =>
                h(EngineChild, { asChild: true, consumer: {} }, () => [h('a', { href: '#x' })]),
            );
            expect(enabled.element.hasAttribute('disabled')).toBe(false);
            const disabled = underEngine({ disabled: true }, () =>
                h(EngineChild, { asChild: true, consumer: {} }, () => [h('div')]),
            );
            expect(disabled.element.getAttribute('aria-disabled')).toBe('true');
            enabled.unmount();
            disabled.unmount();
        });
    });

    describe('asChild', () => {
        it("draws the consumer's child with everything merged onto it, its own attributes winning", async () => {
            const order: string[] = [];
            const wrapper = underEngine(
                { role: 'menuitem', onClick: () => order.push('engine') },
                () =>
                    h(
                        EngineChild,
                        {
                            asChild: true,
                            consumer: {
                                class: 'row',
                                role: 'consumer',
                                onClick: () => order.push('consumer'),
                            },
                        },
                        () => [
                            h('a', {
                                href: '#x',
                                class: 'child',
                                role: 'child',
                                onClick: () => order.push('child'),
                            }),
                        ],
                    ),
            );
            await wait();
            const el = wrapper.element;
            expect(el.tagName).toBe('A');
            expect(el.getAttribute('href')).toBe('#x');
            expect(el.getAttribute('role')).toBe('child');
            expect([...el.classList]).toEqual(['row', 'child']);
            el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            expect(order).toEqual(['consumer', 'child', 'engine']);
            wrapper.unmount();
        });

        // A child component may declare an `on…` key as a function prop (a callback). With nothing
        // on the engine's or the consumer's side to compose it with, it must reach the child as the
        // function it was, not wrapped in a list.
        it("leaves a child's own on-key that nothing composes with as it was", async () => {
            const received: unknown[] = [];
            const onPick = () => undefined;
            const Picker = defineComponent({
                props: { onPick: { type: Function, required: true } },
                setup(props) {
                    received.push(props.onPick);
                    return () => h('button', { type: 'button' }, 'Pick');
                },
            });
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            const wrapper = underEngine({}, () =>
                h(EngineChild, { asChild: true, consumer: {} }, () => [h(Picker, { onPick })]),
            );
            await wait();
            expect(received).toEqual([onPick]);
            expect(warn).not.toHaveBeenCalled();
            warn.mockRestore();
            wrapper.unmount();
        });

        it('takes the first node that is not a comment, and leaves the rest beside it', () => {
            const wrapper = mount(
                defineComponent({
                    render: () =>
                        h('div', { id: 'host' }, [
                            h(EngineChild, { asChild: true, consumer: { class: 'row' } }, () => [
                                h('span', { class: 'first' }),
                                h('a', { class: 'second' }),
                            ]),
                        ]),
                }),
            );
            expect(wrapper.html()).toBe(
                '<div id="host"><span class="row first"></span><a class="second"></a></div>',
            );
            wrapper.unmount();
        });
    });
});

describe('splitForEngine', () => {
    const engine = defineComponent({
        props: {
            disabled: Boolean,
            textValue: { type: String, default: undefined },
            as: { type: String, default: undefined },
            asChild: Boolean,
        },
        emits: ['select', 'update:modelValue'],
        render: () => null,
    });

    it("hands the engine its props and emits, and everything else to the consumer's side", () => {
        const select = () => undefined;
        const model = () => undefined;
        const click = () => undefined;
        const split = splitForEngine(engine, {
            disabled: true,
            'text-value': 'Row',
            onSelect: select,
            'onUpdate:modelValue': model,
            onClick: click,
            id: 'mine',
            as: 'a',
            asChild: true,
        });
        expect(split.engine).toEqual({
            disabled: true,
            'text-value': 'Row',
            onSelect: select,
            'onUpdate:modelValue': model,
        });
        expect(split.consumer).toEqual({ onClick: click, id: 'mine' });
        expect(split.as).toBe('a');
        expect(split.asChild).toBe(true);
    });

    it('never hands the engine `as` or `asChild`', () => {
        const split = splitForEngine(engine, { as: undefined, 'as-child': '' });
        expect(split.engine).toEqual({});
        expect(split.asChild).toBe(true);
    });
});

describe('splitForContent', () => {
    const engine = defineComponent({
        props: { forceMount: Boolean, asChild: Boolean, as: { type: String, default: undefined } },
        emits: ['escapeKeyDown', 'openAutoFocus'],
        render: () => null,
    });

    it("keeps everything on the engine's route but the consumer's bubble listeners", () => {
        const escape = () => undefined;
        const keydown = () => undefined;
        const click = () => undefined;
        const capture = () => undefined;
        const captureOnce = () => undefined;
        const split = splitForContent(engine, {
            forceMount: true,
            onEscapeKeyDown: escape,
            onKeydown: keydown,
            onClickOnce: click,
            onPointerdownCapture: capture,
            onFocusOnceCapture: captureOnce,
            id: 'mine',
            style: 'color: red',
            as: 'section',
        });
        expect(split.engine).toEqual({
            forceMount: true,
            onEscapeKeyDown: escape,
            onPointerdownCapture: capture,
            onFocusOnceCapture: captureOnce,
            id: 'mine',
            style: 'color: red',
        });
        expect(split.listeners).toEqual({ onKeydown: keydown, onClickOnce: click });
        expect(split.as).toBe('section');
        expect(split.asChild).toBe(false);
    });

    it("keeps a listener for an emit of the content's inner layers on the engine's route", () => {
        // A content hands its attributes down through a focus scope, a dismissable layer and, in a
        // popover, a popper layer, whose own emits a consumer's listener used to reach.
        const mounted = () => undefined;
        const unmounted = () => undefined;
        const dismiss = () => undefined;
        const placed = () => undefined;
        const split = splitForContent(engine, {
            onMountAutoFocus: mounted,
            onUnmountAutoFocus: unmounted,
            onDismissOnce: dismiss,
            onPlaced: placed,
            onKeydown: mounted,
        });
        expect(split.engine).toEqual({
            onMountAutoFocus: mounted,
            onUnmountAutoFocus: unmounted,
            onDismissOnce: dismiss,
            onPlaced: placed,
        });
        expect(split.listeners).toEqual({ onKeydown: mounted });
    });
});
