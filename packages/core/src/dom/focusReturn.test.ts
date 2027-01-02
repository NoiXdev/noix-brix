import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    holdFocusReturn,
    peekFocusReturn,
    returnFocusTo,
    setFocusSuccessor,
    takeFocusReturn,
} from './focusReturn';

// The module's promises, from its docblock: a hold is taken once, the first hold in a task wins,
// whatever nobody took is gone by the next task, and the return walks its targets past a
// detached element and past one that cannot hold the focus, focusing neither.

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
    vi.restoreAllMocks();
    takeFocusReturn();
    document.body.innerHTML = '';
});

function button(label: string): HTMLButtonElement {
    const element = document.createElement('button');
    element.textContent = label;
    document.body.append(element);
    return element;
}

describe('holdFocusReturn and takeFocusReturn', () => {
    it('hands the held element to the first taker only', () => {
        const trigger = button('Actions');
        holdFocusReturn(trigger);
        expect(takeFocusReturn()).toBe(trigger);
        expect(takeFocusReturn()).toBeNull();
    });

    it('keeps the first hold of a task over a later one', () => {
        const first = button('First');
        holdFocusReturn(first);
        holdFocusReturn(button('Second'));
        expect(takeFocusReturn()).toBe(first);
    });

    it('drops a hold nobody took by the next task', async () => {
        holdFocusReturn(button('Actions'));
        await nextTask();
        expect(takeFocusReturn()).toBeNull();
    });

    it('does not let an earlier hold’s timer drop a later one', () => {
        // The timers are caught rather than run, so the first one can be fired while the second
        // hold is in place, which a real task boundary would never let a test see.
        const timers: (() => void)[] = [];
        vi.spyOn(globalThis, 'setTimeout').mockImplementation(((callback: () => void) => {
            timers.push(callback);
            return 0;
        }) as unknown as typeof setTimeout);
        holdFocusReturn(button('First'));
        takeFocusReturn();
        const second = button('Second');
        holdFocusReturn(second);
        timers[0]!();
        expect(takeFocusReturn()).toBe(second);
    });

    it('can be read without being taken, and after it was, until the task ends', async () => {
        const trigger = button('Actions');
        holdFocusReturn(trigger);
        expect(peekFocusReturn()).toBe(trigger);
        expect(takeFocusReturn()).toBe(trigger);
        expect(peekFocusReturn()).toBe(trigger);
        await nextTask();
        expect(peekFocusReturn()).toBeNull();
    });

    it('ignores a missing element', () => {
        holdFocusReturn(null);
        holdFocusReturn(undefined);
        expect(takeFocusReturn()).toBeNull();
    });
});

describe('returnFocusTo', () => {
    it('focuses the first target in the document', () => {
        const opener = button('Opener');
        const fallback = button('Fallback');
        expect(returnFocusTo([opener, fallback])).toBe(opener);
        expect(document.activeElement).toBe(opener);
    });

    it('passes over a detached target and never focuses it', () => {
        const detached = button('Gone');
        detached.remove();
        const fallback = button('Fallback');
        // `.focus()` on a detached node is a no-op in jsdom and in browsers, so where the focus
        // lands cannot tell a skip from a failed attempt; the calls can. Reddened by dropping
        // the `isConnected` check.
        const focus = vi.spyOn(HTMLElement.prototype, 'focus');
        expect(returnFocusTo([detached, fallback])).toBe(fallback);
        expect(document.activeElement).toBe(fallback);
        expect(focus.mock.contexts).not.toContain(detached);
    });

    it('passes over a target that cannot hold the focus', () => {
        const anchor = document.createElement('span');
        document.body.append(anchor);
        const disabled = button('Disabled');
        disabled.disabled = true;
        const fallback = button('Fallback');
        expect(returnFocusTo([anchor, disabled, fallback])).toBe(fallback);
    });

    it('returns null and moves nothing when no target takes the focus', () => {
        const detached = button('Gone');
        detached.remove();
        const before = document.activeElement;
        expect(returnFocusTo([null, undefined, detached])).toBeNull();
        expect(document.activeElement).toBe(before);
    });
});

describe('setFocusSuccessor', () => {
    it('sends the focus to the successor of an element that has left', () => {
        const opener = button('Delete');
        const list = button('List');
        setFocusSuccessor(opener, () => list);
        opener.remove();
        expect(returnFocusTo([opener])).toBe(list);
        expect(document.activeElement).toBe(list);
    });

    it('is not asked while the element is in the document', () => {
        const opener = button('Delete');
        const successor = vi.fn(() => button('List'));
        setFocusSuccessor(opener, successor);
        expect(returnFocusTo([opener])).toBe(opener);
        expect(successor).not.toHaveBeenCalled();
    });

    it('goes on to the next target when the successor is gone too', () => {
        const opener = button('Delete');
        const gone = button('List');
        const page = button('Page');
        setFocusSuccessor(opener, () => gone);
        opener.remove();
        gone.remove();
        expect(returnFocusTo([opener, page])).toBe(page);
    });
});
