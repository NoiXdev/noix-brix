import { describe, expect, it, vi } from 'vitest';
import { whenAnswered } from './whenAnswered';

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('whenAnswered', () => {
    it('hears nothing in an answer that is no promise', async () => {
        const done = vi.fn();
        for (const answer of [undefined, null, 3, {}]) whenAnswered(() => answer, done);
        await settle();
        expect(done).not.toHaveBeenCalled();
    });

    it('calls back once a promise has settled, and not before', async () => {
        const done = vi.fn();
        let resolve!: () => void;
        whenAnswered(() => new Promise<void>((yes) => (resolve = yes)), done);
        await settle();
        expect(done).not.toHaveBeenCalled();
        resolve();
        await settle();
        expect(done).toHaveBeenCalledTimes(1);
    });

    it('calls back for a throw, which goes on to the caller', () => {
        const done = vi.fn();
        const call = () => {
            throw new Error('offline');
        };
        expect(() => whenAnswered(call, done)).toThrow('offline');
        expect(done).toHaveBeenCalledTimes(1);
    });
});
