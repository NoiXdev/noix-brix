import { describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h } from 'vue';
import { consumerFirst, splitListeners } from './consumerFirst';

function press(attrs: Record<string, unknown>, own: Parameters<typeof consumerFirst>[1]) {
    const element = document.createElement('div');
    let seen: Record<string, unknown> = {};
    const Probe = defineComponent({
        render() {
            seen = consumerFirst(attrs, own);
            return h('button', seen);
        },
    });
    const app = createApp(Probe);
    document.body.appendChild(element);
    app.mount(element);
    return {
        seen: () => seen,
        button: element.querySelector('button')!,
        app,
        async click() {
            // Vue drops a synthetic event dispatched in the render's own tick.
            await new Promise((resolve) => setTimeout(resolve, 10));
            this.button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        },
    };
}

describe('consumerFirst', () => {
    it("runs the consumer's handler, then the own", async () => {
        const log: string[] = [];
        const p = press(
            { onClick: () => log.push('consumer') },
            { onClick: () => log.push('own') },
        );
        await p.click();
        expect(log).toEqual(['consumer', 'own']);
    });

    it("runs every handler of a consumer's array in order, then the own", async () => {
        const log: string[] = [];
        const p = press(
            { onClick: [() => log.push('a'), [() => log.push('b')]] },
            { onClick: () => log.push('own') },
        );
        await p.click();
        expect(log).toEqual(['a', 'b', 'own']);
    });

    it("runs every handler of an own array in order, after the consumer's", async () => {
        // The engine side can hold an array where Vue merged two listeners of one name (a part's
        // own capture listener and a consumer's that kept the engine's route).
        const log: string[] = [];
        const p = press(
            { onClick: () => log.push('consumer') },
            { onClick: [() => log.push('own 1'), [() => log.push('own 2')]] },
        );
        await p.click();
        expect(log).toEqual(['consumer', 'own 1', 'own 2']);
    });

    it('lets one handler of an own array stop the rest of it', async () => {
        const log: string[] = [];
        const p = press(
            { onClick: () => log.push('consumer') },
            {
                onClick: [
                    (e: Event) => {
                        log.push('own 1');
                        e.stopImmediatePropagation();
                    },
                    () => log.push('own 2'),
                ],
            },
        );
        await p.click();
        expect(log).toEqual(['consumer', 'own 1']);
    });

    it('passes one event object to both', async () => {
        const events: Event[] = [];
        const p = press(
            { onClick: (e: Event) => events.push(e) },
            { onClick: (e) => events.push(e) },
        );
        await p.click();
        expect(events).toHaveLength(2);
        expect(events[0]).toBe(events[1]);
    });

    it("a consumer's stopImmediatePropagation stops the own handler", async () => {
        const log: string[] = [];
        const p = press(
            {
                onClick: (e: Event) => {
                    log.push('consumer');
                    e.stopImmediatePropagation();
                },
            },
            { onClick: () => log.push('own') },
        );
        await p.click();
        expect(log).toEqual(['consumer']);
    });

    it("the second handler of a consumer's array can stop the own handler", async () => {
        const log: string[] = [];
        const p = press(
            {
                onClick: [
                    () => log.push('a'),
                    (e: Event) => {
                        log.push('b');
                        e.stopImmediatePropagation();
                    },
                ],
            },
            { onClick: () => log.push('own') },
        );
        await p.click();
        expect(log).toEqual(['a', 'b']);
    });

    it("restores the event's stopImmediatePropagation after a consumer handler throws", async () => {
        const element = document.createElement('div');
        const original = Event.prototype.stopImmediatePropagation;
        let seen: Event | undefined;
        const app = createApp({
            render: () =>
                h(
                    'button',
                    consumerFirst(
                        {
                            onClick: (e: Event) => {
                                seen = e;
                                throw new Error('boom');
                            },
                        },
                        { onClick: () => undefined },
                    ),
                ),
        });
        app.config.errorHandler = () => undefined;
        app.mount(element);
        await new Promise((resolve) => setTimeout(resolve, 10));
        element.querySelector('button')!.click();
        expect(seen).toBeDefined();
        expect(seen!.stopImmediatePropagation).toBe(original);
    });

    it("a consumer's preventDefault does not stop the own handler", async () => {
        const log: string[] = [];
        const p = press(
            { onClick: (e: Event) => e.preventDefault() },
            { onClick: (e) => log.push(e.defaultPrevented ? 'own-prevented' : 'own') },
        );
        await p.click();
        expect(log).toEqual(['own-prevented']);
    });

    it('a thrown consumer handler stops the own handler and is not swallowed', async () => {
        const log: string[] = [];
        const boom = new Error('boom');
        const errorHandler = vi.fn();
        const element = document.createElement('div');
        const app = createApp({
            render: () =>
                h(
                    'button',
                    consumerFirst(
                        {
                            onClick: () => {
                                throw boom;
                            },
                        },
                        { onClick: () => log.push('own') },
                    ),
                ),
        });
        app.config.errorHandler = errorHandler;
        app.mount(element);
        await new Promise((resolve) => setTimeout(resolve, 10));
        element.querySelector('button')!.click();
        expect(log).toEqual([]);
        expect(errorHandler).toHaveBeenCalledTimes(1);
        expect(errorHandler.mock.calls[0]![0]).toBe(boom);
    });

    it("a rejected async own handler reaches the app's errorHandler", async () => {
        const boom = new Error('late');
        const errorHandler = vi.fn();
        const element = document.createElement('div');
        const app = createApp({
            render: () =>
                h(
                    'button',
                    consumerFirst(
                        { onClick: () => undefined },
                        { onClick: () => Promise.reject(boom) },
                    ),
                ),
        });
        app.config.errorHandler = errorHandler;
        app.mount(element);
        await new Promise((resolve) => setTimeout(resolve, 10));
        element.querySelector('button')!.click();
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(errorHandler).toHaveBeenCalledTimes(1);
        expect(errorHandler.mock.calls[0]![0]).toBe(boom);
    });

    it('a key with a modifier suffix is its own event', () => {
        const capture = () => undefined;
        const own = () => undefined;
        const result = consumerFirst({ onClickCapture: capture }, { onClick: own });
        expect(result.onClickCapture).toBe(capture);
        expect(result.onClick).toBe(own);
    });

    it('attributes that are not handlers pass through by identity', () => {
        const style = { color: 'red' };
        const result = consumerFirst(
            { style, id: 'x', onClick: () => undefined },
            { onKeydown: () => undefined },
        );
        expect(result.style).toBe(style);
        expect(result.id).toBe('x');
    });

    // A component that declares the emit calls the composed function with its own payload, which
    // may be nothing, a plain value or an object, and never a DOM event.
    it('runs both in order with no argument at all', () => {
        const order: string[] = [];
        const result = consumerFirst(
            { onClick: (...args: unknown[]) => order.push(`consumer:${args.length}`) },
            { onClick: (...args: unknown[]) => void order.push(`own:${args.length}`) },
        );
        (result.onClick as () => void)();
        expect(order).toEqual(['consumer:0', 'own:0']);
    });

    it('passes a plain value, and every argument, through to both', () => {
        const seen: unknown[][] = [];
        const result = consumerFirst(
            { onPick: (...args: unknown[]) => void seen.push(['consumer', ...args]) },
            { onPick: ((...args: unknown[]) => void seen.push(['own', ...args])) as never },
        );
        (result.onPick as (...args: unknown[]) => void)(7, 'b');
        expect(seen).toEqual([
            ['consumer', 7, 'b'],
            ['own', 7, 'b'],
        ]);
    });

    it('leaves a plain object payload untouched', () => {
        const payload = { id: 'chain' };
        const got: unknown[] = [];
        const result = consumerFirst(
            { onPick: (value: unknown) => void got.push(value) },
            { onPick: ((value: unknown) => void got.push(value)) as never },
        );
        (result.onPick as (value: unknown) => void)(payload);
        expect(got).toEqual([payload, payload]);
        expect(Object.keys(payload)).toEqual(['id']);
        expect(payload).toEqual({ id: 'chain' });
    });

    it('leaves an object that only carries a stopImmediatePropagation untouched', () => {
        // Not an event: a class instance whose method is inherited, and a frozen object. Wrapping
        // either would leave an own property behind on the first and throw on the second.
        class Payload {
            stopImmediatePropagation(): void {}
        }
        const inherited = new Payload();
        const frozen = Object.freeze({ stopImmediatePropagation: () => undefined });
        for (const payload of [inherited, frozen]) {
            const got: unknown[] = [];
            const result = consumerFirst(
                { onPick: (value: unknown) => void got.push(value) },
                { onPick: ((value: unknown) => void got.push(value)) as never },
            );
            (result.onPick as (value: unknown) => void)(payload);
            expect(got).toEqual([payload, payload]);
            expect(Object.getOwnPropertyNames(payload)).toEqual(
                payload === inherited ? [] : ['stopImmediatePropagation'],
            );
        }
    });

    it('still treats an event of another window as an event', () => {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        const foreign = new (frame.contentWindow as unknown as typeof globalThis).KeyboardEvent(
            'keydown',
        );
        frame.remove();
        const order: string[] = [];
        const result = consumerFirst(
            {
                onKeydown: (event: Event) => (
                    order.push('consumer'),
                    event.stopImmediatePropagation()
                ),
            },
            { onKeydown: () => void order.push('own') },
        );
        (result.onKeydown as (event: Event) => void)(foreign);
        expect(order).toEqual(['consumer']);
    });

    it('an own handler with no consumer handler is bound as it is', () => {
        const own = () => undefined;
        expect(consumerFirst({}, { onClick: own }).onClick).toBe(own);
    });
});

describe('splitListeners', () => {
    it('separates on-keys from the rest', () => {
        const onClick = () => undefined;
        const { listeners, rest } = splitListeners({
            onClick,
            onClickCapture: onClick,
            id: 'a',
            once: 1,
        });
        expect(Object.keys(listeners)).toEqual(['onClick', 'onClickCapture']);
        expect(rest).toEqual({ id: 'a', once: 1 });
    });
});
