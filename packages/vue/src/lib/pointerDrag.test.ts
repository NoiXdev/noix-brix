import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { usePointerDrag, type FamilyPointerDrag } from './pointerDrag';

const pointer = (type: string, x: number, y: number) =>
    new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });

afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

function harness(onChange = vi.fn()) {
    let drag: FamilyPointerDrag | null = null;
    const wrapper = mount(
        defineComponent({
            setup() {
                const root = ref<HTMLElement | null>(null);
                const list = ref<HTMLElement | null>(null);
                drag = usePointerDrag(root, {
                    containers: () =>
                        list.value === null
                            ? []
                            : [
                                  {
                                      id: 'list',
                                      element: list.value,
                                      items: [...list.value.children].map((element) => ({
                                          id: (element as HTMLElement).dataset.id!,
                                          element,
                                      })),
                                  },
                              ],
                    onChange,
                });
                return () =>
                    h('div', { ref: root }, [
                        h('ul', { ref: list }, [
                            h('li', { 'data-id': 'a' }, [
                                h('button', {
                                    onPointerdown: (event: PointerEvent) => drag!.press(event, 'a'),
                                }),
                            ]),
                            h('li', { 'data-id': 'b' }),
                        ]),
                    ]);
            },
        }),
        { attachTo: document.body },
    );
    return { wrapper, drag: () => drag!, onChange };
}

/** The listeners on the window and the document still registered, by type, function and phase. */
function listenerLedger() {
    const live = new Set<string>();
    const ids = new WeakMap<object, number>();
    let next = 0;
    const idOf = (fn: unknown) => {
        if (typeof fn !== 'function' && (typeof fn !== 'object' || fn === null)) return 0;
        if (!ids.has(fn)) ids.set(fn, (next += 1));
        return ids.get(fn)!;
    };
    const keyOf = (name: string, args: unknown[]) => {
        const options = args[2];
        const capture =
            typeof options === 'boolean'
                ? options
                : Boolean((options as AddEventListenerOptions | undefined)?.capture);
        return `${name}:${String(args[0])}:${idOf(args[1])}:${capture}`;
    };
    const spies = (
        [
            [window, 'window'],
            [document, 'document'],
        ] as const
    ).flatMap(([target, name]) => {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        return [
            vi.spyOn(target, 'addEventListener').mockImplementation((...args: unknown[]) => {
                live.add(keyOf(name, args));
                (add as (...rest: unknown[]) => void)(...args);
            }),
            vi.spyOn(target, 'removeEventListener').mockImplementation((...args: unknown[]) => {
                live.delete(keyOf(name, args));
                (remove as (...rest: unknown[]) => void)(...args);
            }),
        ];
    });
    return {
        open: () => live.size,
        restore: () => spies.forEach((spy) => spy.mockRestore()),
    };
}

describe('usePointerDrag', () => {
    it('holds the engine’s state and tells every change with the state before it', () => {
        const { drag, onChange, wrapper } = harness();
        expect(drag().state.value.phase).toBe('idle');
        wrapper.find('button').element.dispatchEvent(pointer('pointerdown', 5, 5));
        expect(drag().state.value.phase).toBe('pressing');
        expect(onChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ phase: 'pressing', id: 'a' }),
            expect.objectContaining({ phase: 'idle' }),
        );
        window.dispatchEvent(pointer('pointermove', 5, 40));
        expect(drag().state.value.phase).toBe('dragging');
        drag().cancel();
        expect(drag().state.value.phase).toBe('idle');
    });

    it('takes every listener and the document’s styles with it when the component unmounts', () => {
        const ledger = listenerLedger();
        const { wrapper } = harness();
        wrapper.find('button').element.dispatchEvent(pointer('pointerdown', 5, 5));
        window.dispatchEvent(pointer('pointermove', 5, 40));
        expect(document.documentElement.style.userSelect).toBe('none');
        wrapper.unmount();
        expect(ledger.open()).toBe(0);
        ledger.restore();
        expect(document.documentElement.style.userSelect).toBe('');
    });
});
