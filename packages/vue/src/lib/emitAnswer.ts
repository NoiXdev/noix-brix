import type { ComponentInternalInstance } from 'vue';

/**
 * What the listeners of an event answered, where a part wants to know when they are done.
 *
 * Vue's `emit` returns nothing, so a promise an `async` listener returns is lost on the part. This
 * runs `send`, which emits, with each listener under `key` (`onSubmit`) wrapped for that one
 * synchronous call, and hands back a promise that settles once every promise among their answers
 * has; `undefined` when none of them answered with one. The event is still Vue's own, so a test's
 * `emitted()` has it, and an error or a rejection still reaches the application's handler.
 *
 * `emit` looks its listeners up in the vnode's own props as it runs, which is why the wrapping is
 * there and is taken back at once. A listener that throws counts as one that is done. A `.once`
 * listener is under another key and is not asked.
 */
export function emitAnswer(
    instance: ComponentInternalInstance | null,
    key: string,
    send: () => void,
): Promise<void> | undefined {
    const given = instance?.vnode.props;
    const own: unknown = given?.[key];
    if (!given || !own) {
        send();
        return undefined;
    }
    const answers: PromiseLike<unknown>[] = [];
    const heard =
        (listener: unknown) =>
        (...args: unknown[]): unknown => {
            if (typeof listener !== 'function') return undefined;
            try {
                const answer: unknown = listener(...args);
                if (isThenable(answer)) answers.push(answer);
                return answer;
            } catch (error) {
                answers.push(Promise.resolve());
                throw error;
            }
        };
    given[key] = Array.isArray(own) ? own.map(heard) : heard(own);
    try {
        send();
    } finally {
        given[key] = own;
    }
    if (answers.length === 0) return undefined;
    return Promise.allSettled(answers).then(() => undefined);
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
    return typeof (value as PromiseLike<unknown> | null | undefined)?.then === 'function';
}
