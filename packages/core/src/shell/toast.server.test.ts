// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A server process serves every request from one module instance, so a queued toast would be
// every request's. Where there is no document the toast functions do nothing, and say so once.
// Each case loads the module afresh, because the one warning is the process's.

type Module = typeof import('./toast');

async function fresh(): Promise<Module> {
    vi.resetModules();
    return import('./toast');
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    vi.useFakeTimers();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('the toast queue on a server', () => {
    it('queues nothing, arms no timer and warns once over five calls', async () => {
        expect(typeof document).toBe('undefined');
        const { toast, getToasts, subscribeToasts } = await fresh();
        const heard = vi.fn();
        subscribeToasts(heard);

        toast.success('Job saved');
        toast.error('Brake cable is out of stock');
        const task = toast.task('Uploading photos');
        task.progress(0.5, 'Half done');
        task.success('Uploaded');
        task.error('Failed');
        task.dismiss();
        await expect(
            toast.promise(Promise.resolve(7), {
                loading: 'Saving',
                success: 'Saved',
                error: 'Failed',
            }),
        ).resolves.toBe(7);
        toast.success('Job saved again');
        toast.dismiss(1);
        toast.clear();

        expect(getToasts()).toEqual([]);
        expect(heard).not.toHaveBeenCalled();
        expect(task.id).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toMatch(/no document/);
    });

    it('still settles a promise as the work does, without an unhandled rejection', async () => {
        const { toast, getToasts } = await fresh();
        const failed = new Error('offline');
        const reported: number[] = [];
        await expect(
            toast.promise(
                (report) => {
                    report(0.5);
                    reported.push(1);
                    return Promise.reject(failed);
                },
                { loading: 'Saving', success: 'Saved', error: 'Failed' },
            ),
        ).rejects.toBe(failed);
        expect(reported).toEqual([1]);
        expect(getToasts()).toEqual([]);
    });

    it('gives no warning in production', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        try {
            const { toast } = await fresh();
            toast.success('Job saved');
            expect(warn).not.toHaveBeenCalled();
        } finally {
            vi.unstubAllEnvs();
        }
    });
});

describe('the warning and the neutral toast on a server', () => {
    it('queue nothing, and a task settling to a warning does nothing', async () => {
        const { toast, getToasts } = await fresh();
        toast.warning('Two parts are running low', 'Brake pads');
        toast.neutral('Draft kept');
        const task = toast.task('Counting stock');
        task.warn('Stock counted with gaps', 'Three shelves were skipped.');

        expect(getToasts()).toEqual([]);
        expect(task.id).toBe(0);
        expect(vi.getTimerCount()).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
    });
});
