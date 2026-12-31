import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    TOAST_MAX,
    apiErrorMessage,
    getToasts,
    subscribeToasts,
    toast,
    type ToastOptions,
} from './toast';

describe('toast queue', () => {
    afterEach(() => toast.clear());

    it('adds successes newest first', () => {
        toast.success('First');
        toast.success('Second', { to: '/jobs/7', label: 'Open the job →' });

        const list = getToasts();
        expect(list.map((item) => item.title)).toEqual(['Second', 'First']);
        expect(list[0]).toMatchObject({ kind: 'success', message: null });
        expect(list[0]?.link).toEqual({ to: '/jobs/7', label: 'Open the job →' });
        expect(list[1]?.link).toBeNull();
    });

    it('drops the oldest beyond the limit', () => {
        for (const title of ['a', 'b', 'c', 'd']) {
            toast.success(title);
        }

        const list = getToasts();
        expect(list).toHaveLength(TOAST_MAX);
        expect(list.map((item) => item.title)).toEqual(['d', 'c', 'b']);
    });

    it('keeps an error without a message as null, so the host can word the fallback', () => {
        toast.error('Saving failed');
        toast.error('Deleting failed', 'The job is closed.');

        const [custom, bare] = getToasts();
        expect(bare).toMatchObject({ kind: 'error', message: null, link: null });
        expect(custom?.message).toBe('The job is closed.');
    });

    it('stores an empty or blank message as the empty string, for every kind', () => {
        toast.error('Session expired', '');
        toast.error('Gone', '   ');
        toast.warning('Careful', '');
        expect(getToasts().map((item) => item.message)).toEqual(['', '', '']);
    });

    it('stores an empty message of a task as the empty string', () => {
        const task = toast.task('Working');
        task.progress(0.5, ' ');
        expect(getToasts()[0]?.message).toBe('');
        task.error('Failed', '');
        expect(getToasts()[0]).toMatchObject({ kind: 'error', message: '' });
    });

    it('dismisses by id and clears', () => {
        toast.success('a');
        toast.success('b');
        const [b, a] = getToasts();

        toast.dismiss(b!.id);
        expect(getToasts().map((item) => item.id)).toEqual([a!.id]);

        toast.clear();
        expect(getToasts()).toEqual([]);
    });

    it('never hands an id out twice, not even after a clear', () => {
        toast.success('a');
        const first = getToasts()[0]!.id;
        toast.clear();
        toast.success('b');

        expect(getToasts()[0]!.id).toBeGreaterThan(first);
    });

    it('treats dismissing an id that is not there as nothing at all', () => {
        toast.success('a');
        const before = getToasts();

        toast.dismiss(987_654);
        expect(getToasts()).toBe(before);
    });

    it('notifies a subscriber on push, dismiss and clear, and stops after unsubscribing', () => {
        const seen = vi.fn();
        const stop = subscribeToasts(seen);
        toast.success('Saved');
        toast.dismiss(getToasts()[0]!.id);
        toast.clear(); // already empty: must not notify
        expect(seen).toHaveBeenCalledTimes(2);
        stop();
        toast.success('Again');
        expect(seen).toHaveBeenCalledTimes(2);
    });

    it('keeps the snapshot identity until the queue changes', () => {
        const before = getToasts();
        toast.dismiss(-1);
        expect(getToasts()).toBe(before);
    });
});

describe('apiErrorMessage', () => {
    it('reads the message of an API error body', () => {
        expect(apiErrorMessage({ message: 'Nope' })).toBe('Nope');
    });

    it('answers null when the body carries no usable message', () => {
        expect(apiErrorMessage(undefined)).toBeNull();
        expect(apiErrorMessage(null)).toBeNull();
        expect(apiErrorMessage('boom')).toBeNull();
        expect(apiErrorMessage({ message: 3 })).toBeNull();
        expect(apiErrorMessage({ message: '' })).toBeNull();
    });
});

describe('toast durations', () => {
    afterEach(() => toast.clear());

    it('stores undefined and a null progress when no option is given', () => {
        toast.success('Saved');
        toast.error('Failed');
        for (const item of getToasts()) {
            expect(item.duration).toBeUndefined();
            expect(item.progress).toBeNull();
        }
    });

    it('stores a number or null per toast', () => {
        toast.success('a', null, { duration: 2000 });
        toast.error('b', 'why', { duration: null });
        const [b, a] = getToasts();
        expect(a?.duration).toBe(2000);
        expect(b?.duration).toBeNull();
        expect(b?.message).toBe('why');
    });
});

describe('toast tasks', () => {
    afterEach(() => toast.clear());

    it('starts indeterminate and updates in place, keeping id and index', () => {
        toast.success('older');
        const task = toast.task('Importing', 'Reading file');
        toast.success('newer');
        const before = getToasts();
        const index = before.findIndex((item) => item.id === task.id);
        const object = before[index];

        task.progress(0.4, 'Row 4');

        const after = getToasts();
        expect(after).not.toBe(before);
        expect(after[index]).not.toBe(object);
        expect(after[index]).toMatchObject({
            id: task.id,
            kind: 'task',
            progress: 0.4,
            message: 'Row 4',
        });
        expect(after.map((item) => item.id)).toEqual(before.map((item) => item.id));
    });

    it('keeps the message when omitted and clears it with null', () => {
        const task = toast.task('Importing', 'Reading');
        task.progress(0.1);
        expect(getToasts()[0]?.message).toBe('Reading');
        task.progress(0.2, null);
        expect(getToasts()[0]?.message).toBeNull();
    });

    it('clamps, treats NaN as indeterminate and ignores a settled task, in that order', () => {
        const task = toast.task('Importing');
        task.progress(1.7);
        expect(getToasts()[0]?.progress).toBe(1);
        task.progress(-3);
        expect(getToasts()[0]?.progress).toBe(0);
        task.progress(0.5);
        task.progress(Number.NaN);
        expect(getToasts()[0]?.progress).toBeNull();
        task.progress(0.5);
        task.success('Done');
        const settled = getToasts();
        task.progress(0.9, 'late');
        expect(getToasts()).toBe(settled);
        expect(getToasts()[0]).toMatchObject({ progress: null, kind: 'success' });
    });

    it('gives a settled success the second line it was handed, and none otherwise', () => {
        const task = toast.task('Truing 8 wheels', '7 of 8');
        task.success('Wheels trued', null, { message: '8 of 8 done' });
        expect(getToasts()[0]).toMatchObject({
            id: task.id,
            kind: 'success',
            title: 'Wheels trued',
            message: '8 of 8 done',
        });

        // The running line is not carried over: a success without one shows its title alone.
        const bare = toast.task('Truing 8 wheels', '7 of 8');
        bare.success('Wheels trued', null, { message: null });
        expect(getToasts()[0]).toMatchObject({ id: bare.id, message: null });
    });

    it('keeps the second line when the task was dismissed and the success arrives anew', () => {
        const task = toast.task('Truing 8 wheels');
        task.dismiss();
        task.success('Wheels trued', null, { message: '8 of 8 done' });
        expect(getToasts()[0]).toMatchObject({ kind: 'success', message: '8 of 8 done' });
    });

    it('settles a queued task in place and keeps its id', () => {
        const task = toast.task('Importing', 'Reading');
        task.progress(0.5);
        task.success('Imported', { to: '/jobs' }, { duration: 9000 });

        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({
            id: task.id,
            kind: 'success',
            title: 'Imported',
            message: null,
            link: { to: '/jobs' },
            progress: null,
            duration: 9000,
        });
    });

    it('settles into an error in place, with its message', () => {
        const task = toast.task('Importing');
        task.error('Import failed', 'Row 3 is broken', { duration: null });
        expect(getToasts()[0]).toMatchObject({
            id: task.id,
            kind: 'error',
            message: 'Row 3 is broken',
            progress: null,
            duration: null,
        });
    });

    it('does nothing on a second settle', () => {
        const task = toast.task('Importing');
        task.success('Done');
        const settled = getToasts();
        task.error('Oops');
        task.success('Again');
        expect(getToasts()).toBe(settled);
    });

    it('delivers the outcome of a dismissed task as a new toast, once', () => {
        const task = toast.task('Importing');
        task.dismiss();
        expect(getToasts()).toEqual([]);
        task.progress(0.5);
        expect(getToasts()).toEqual([]);

        task.success('Imported');
        task.success('Imported again');

        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({ kind: 'success', title: 'Imported' });
        expect(getToasts()[0]?.id).not.toBe(task.id);
    });

    it('treats toast.dismiss(id) like task.dismiss()', () => {
        const task = toast.task('Importing');
        toast.dismiss(task.id);
        task.error('Failed');
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]?.kind).toBe('error');
    });

    it('detaches a running task on clear', () => {
        const task = toast.task('Importing');
        toast.clear();
        task.success('Done');
        expect(getToasts().map((item) => item.title)).toEqual(['Done']);
    });

    it('never drops a task, and the next plain toast still appears', () => {
        const tasks = [1, 2, 3, 4].map((n) => toast.task(`Task ${n}`));
        expect(getToasts()).toHaveLength(4);

        toast.success('Plain');
        let list = getToasts();
        expect(list[0]?.title).toBe('Plain');
        expect(list.filter((item) => item.kind === 'task')).toHaveLength(4);

        // The next plain toast takes the previous plain one's place.
        toast.success('Plain 2');
        list = getToasts();
        expect(list.map((item) => item.title)).toEqual([
            'Plain 2',
            'Task 4',
            'Task 3',
            'Task 2',
            'Task 1',
        ]);
        expect(tasks.every((task) => list.some((item) => item.id === task.id))).toBe(true);
    });

    it('stays over the limit after the tasks settle, until the next push trims it back at once', () => {
        const tasks = [1, 2, 3, 4].map((n) => toast.task(`Task ${n}`));
        toast.success('Plain');
        tasks.forEach((task, n) => task.error(`Failed ${n + 1}`));
        // Settled in place: no running task is left, and the queue is still five long.
        expect(getToasts().map((item) => item.title)).toEqual([
            'Plain',
            'Failed 4',
            'Failed 3',
            'Failed 2',
            'Failed 1',
        ]);

        // The next push trims back to the limit, oldest first, three errors in one go.
        toast.success('Next');
        expect(getToasts().map((item) => item.title)).toEqual(['Next', 'Plain', 'Failed 4']);
    });

    it('drops the oldest plain toast, not the oldest entry, when that is a task', () => {
        const task = toast.task('Importing');
        toast.success('a');
        toast.success('b');
        toast.success('c');
        expect(getToasts().map((item) => item.title)).toEqual(['c', 'b', 'Importing']);
        expect(getToasts().some((item) => item.id === task.id)).toBe(true);
    });
});

describe('toast.promise', () => {
    afterEach(() => toast.clear());

    const words = {
        loading: 'Importing',
        success: (n: number) => `Imported ${n}`,
        error: (reason: unknown) => `Failed: ${String(reason)}`,
    };

    it('shows a task and turns it into the success in place', async () => {
        let resolve!: (n: number) => void;
        const work = new Promise<number>((r) => (resolve = r));
        const returned = toast.promise(work, words);
        expect(getToasts()[0]).toMatchObject({ kind: 'task', title: 'Importing' });
        const id = getToasts()[0]!.id;

        resolve(7);
        await expect(returned).resolves.toBe(7);
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({ id, kind: 'success', title: 'Imported 7' });
    });

    it('hands the work a report that moves the bar', async () => {
        await toast.promise(
            async (report) => {
                report(0.25, 'Row 1');
                expect(getToasts()[0]).toMatchObject({ progress: 0.25, message: 'Row 1' });

                return 1;
            },
            { loading: 'x', success: 'ok', error: 'no' },
        );
        expect(getToasts()[0]).toMatchObject({ kind: 'success', title: 'ok' });
    });

    it('rejects with a non-Error and shows one error toast', async () => {
        const returned = toast.promise(Promise.reject('plain string'), words);
        await expect(returned).rejects.toBe('plain string');
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({
            kind: 'error',
            title: 'Failed: plain string',
            message: null,
        });
    });

    it('counts a synchronous throw as a rejection with the original value', async () => {
        const boom = { message: 'Disk full' };
        const returned = toast.promise(
            () => {
                throw boom;
            },
            { loading: 'x', success: 'ok', error: 'Could not save' },
        );

        await expect(returned).rejects.toBe(boom);
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({
            kind: 'error',
            title: 'Could not save',
            message: 'Disk full',
        });
    });

    it('creates no unhandled rejection of its own', async () => {
        const seen = vi.fn();
        process.on('unhandledRejection', seen);
        const returned = toast.promise(Promise.reject(new Error('x')), words);
        await returned.catch(() => undefined);
        await new Promise((r) => setTimeout(r, 10));
        process.off('unhandledRejection', seen);
        expect(seen).not.toHaveBeenCalled();
    });

    async function unhandledAfter(run: () => Promise<unknown>): Promise<unknown[]> {
        const seen: unknown[] = [];
        const listener = (reason: unknown): void => {
            seen.push(reason);
        };
        process.on('unhandledRejection', listener);
        await run();
        await new Promise((r) => setTimeout(r, 20));
        process.off('unhandledRejection', listener);

        return seen;
    }

    it('settles as a success titled with the loading words when the success formatter throws, and leaks nothing', async () => {
        const formatter = new Error('formatter');
        let returned!: Promise<number>;
        const seen = await unhandledAfter(async () => {
            returned = toast.promise(Promise.resolve(5), {
                loading: 'Importing',
                success: () => {
                    throw formatter;
                },
                error: 'Could not import',
            });
            await returned;
        });

        // The work succeeded: an error toast would invite a retry of work already done.
        expect(seen).toEqual([]);
        await expect(returned).resolves.toBe(5);
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({
            kind: 'success',
            title: 'Importing',
            message: null,
        });
    });

    it('settles as an error toast when the error formatter throws, and leaks nothing', async () => {
        const reason = { message: 'Disk full' };
        let returned!: Promise<unknown>;
        const seen = await unhandledAfter(async () => {
            returned = toast.promise(Promise.reject(reason), {
                loading: 'Importing',
                success: 'ok',
                error: () => {
                    throw new Error('formatter');
                },
            });
            await returned.catch(() => undefined);
        });

        expect(seen).toEqual([]);
        await expect(returned).rejects.toBe(reason);
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({
            kind: 'error',
            title: 'Importing',
            message: 'Disk full',
        });
    });
});

describe('toast queue in a document', () => {
    afterEach(() => {
        toast.clear();
        vi.restoreAllMocks();
    });

    it('queues as it always has and gives no server warning', () => {
        expect(typeof document).toBe('object');
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        toast.success('Job saved');
        const task = toast.task('Uploading photos');
        expect(task.id).toBeGreaterThan(0);
        expect(getToasts().map((item) => item.title)).toEqual(['Uploading photos', 'Job saved']);
        expect(warn).not.toHaveBeenCalled();
    });
});

describe('the warning and the neutral toast', () => {
    afterEach(() => toast.clear());

    it('queues a warning with its second line and its own duration, and no link', () => {
        toast.warning('Two parts are running low', 'Brake pads are under their reorder level.');
        toast.warning('Stock count is stale', null, { duration: null });

        const [stale, low] = getToasts();
        expect(low).toMatchObject({
            kind: 'warning',
            title: 'Two parts are running low',
            message: 'Brake pads are under their reorder level.',
            link: null,
            progress: null,
            duration: undefined,
        });
        expect(stale).toMatchObject({ kind: 'warning', message: null, duration: null });
    });

    it('keeps a warning without a message as null: it has no fallback line', () => {
        toast.warning('Two parts are running low');
        expect(getToasts()[0]).toMatchObject({ kind: 'warning', message: null });
    });

    it('queues a neutral toast with its title alone', () => {
        toast.neutral('Draft kept');
        toast.neutral('Draft kept again', { duration: 2000 });

        const [again, kept] = getToasts();
        expect(kept).toMatchObject({
            kind: 'neutral',
            title: 'Draft kept',
            message: null,
            link: null,
            progress: null,
            duration: undefined,
        });
        expect(again?.duration).toBe(2000);
    });

    it('takes a second line on a neutral toast, before the options, as a warning does', () => {
        toast.neutral('Draft kept', 'The job is still open.');
        toast.neutral('Draft kept', 'The job is still open.', { duration: null });
        toast.neutral('Draft kept', null, { duration: 2000 });

        const [bare, stays, plain] = getToasts();
        expect(plain).toMatchObject({
            kind: 'neutral',
            title: 'Draft kept',
            message: 'The job is still open.',
            link: null,
            progress: null,
            duration: undefined,
        });
        expect(stays).toMatchObject({ message: 'The job is still open.', duration: null });
        expect(bare).toMatchObject({ message: null, duration: 2000 });
    });

    it('reads the options wherever a neutral toast names no second line', () => {
        const options: ToastOptions | undefined = undefined;
        toast.neutral('No options', options);
        toast.neutral('Stays', { duration: null });
        toast.neutral('Undefined line', undefined, { duration: 2000 });

        const [line, stays, none] = getToasts();
        expect(none).toMatchObject({ message: null, duration: undefined });
        expect(stays).toMatchObject({ message: null, duration: null });
        expect(line).toMatchObject({ message: null, duration: 2000 });
    });

    it('stores a blank second line of a neutral toast as none, as for every kind', () => {
        toast.neutral('Draft kept', '  ');
        expect(getToasts()[0]?.message).toBe('');
    });

    it('settles a task into a warning in place, with its message and duration', () => {
        const task = toast.task('Counting stock');
        task.progress(0.5);
        task.warn('Stock counted with gaps', 'Three shelves were skipped.', { duration: null });

        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({
            id: task.id,
            kind: 'warning',
            title: 'Stock counted with gaps',
            message: 'Three shelves were skipped.',
            link: null,
            progress: null,
            duration: null,
        });
    });

    it('treats a warning as a settle: nothing changes after it', () => {
        const task = toast.task('Counting stock');
        task.warn('Stock counted with gaps');
        const settled = getToasts();
        task.success('Counted');
        task.error('Failed');
        task.warn('Again');
        expect(getToasts()).toBe(settled);
        expect(settled[0]).toMatchObject({ kind: 'warning', message: null });
    });

    it('delivers the warning of a dismissed task as a new toast', () => {
        const task = toast.task('Counting stock');
        task.dismiss();
        task.warn('Stock counted with gaps');
        expect(getToasts()).toHaveLength(1);
        expect(getToasts()[0]).toMatchObject({ kind: 'warning', title: 'Stock counted with gaps' });
        expect(getToasts()[0]?.id).not.toBe(task.id);
    });

    it('drops the oldest warning or neutral toast beyond the limit, as any plain toast', () => {
        toast.warning('a');
        toast.neutral('b');
        toast.success('c');
        toast.error('d');
        expect(getToasts().map((item) => item.title)).toEqual(['d', 'c', 'b']);
    });
});
