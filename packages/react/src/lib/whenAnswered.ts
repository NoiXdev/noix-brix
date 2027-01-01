/**
 * Calls a caller's handler, and `done` once its answer has settled when that is a promise; any
 * other answer is none. A rejection counts as settled and is not taken from the caller: it stays
 * unhandled, and so reported, unless the caller handles it. So does a throw, which goes on.
 */
export function whenAnswered(call: () => unknown, done: () => void): void {
    let answer: unknown;
    try {
        answer = call();
    } catch (error) {
        done();
        throw error;
    }
    if (typeof (answer as PromiseLike<unknown> | null | undefined)?.then !== 'function') return;
    void (answer as PromiseLike<unknown>).then(done, (error: unknown) => {
        done();
        throw error;
    });
}
