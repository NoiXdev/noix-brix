import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIRM_GUARD_MS, createConfirmGuard } from './confirmGuard';

describe('createConfirmGuard', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['performance'] });
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('lets the first press through and shuts out the rest of the window', () => {
        const guard = createConfirmGuard();
        expect(guard.take()).toBe(true);
        expect(guard.take()).toBe(false);
        vi.advanceTimersByTime(CONFIRM_GUARD_MS - 1);
        expect(guard.take()).toBe(false);
    });

    it('lets a press through again once the window has passed', () => {
        const guard = createConfirmGuard();
        guard.take();
        vi.advanceTimersByTime(CONFIRM_GUARD_MS);
        expect(guard.take()).toBe(true);
    });

    it('ends the window early on release', () => {
        const guard = createConfirmGuard();
        guard.take();
        guard.release();
        expect(guard.take()).toBe(true);
    });

    it('opens no window for a press that never took it', () => {
        const guard = createConfirmGuard();
        vi.advanceTimersByTime(10);
        expect(guard.take()).toBe(true);
    });

    it('is 500 ms', () => {
        expect(CONFIRM_GUARD_MS).toBe(500);
    });
});
