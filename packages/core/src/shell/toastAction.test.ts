import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
    TOAST_ACTION_MS,
    TOAST_MAX,
    createToastFocus,
    getToasts,
    pressToastAction,
    toast,
    toastClockLength,
    type ToastFocus,
} from '../index';

const undo = (onPress: () => unknown = () => {}) => ({ label: 'Undo', onPress });
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Each case is a new moment: a press within half a second of another toast's does nothing. */
let now = 0;
beforeEach(() => {
    now += 10_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
});
afterEach(() => {
    toast.clear();
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

describe('a toast with an action', () => {
    it('is raised as a success, a warning, a neutral toast and a settled task, and says its id', () => {
        const raised = [
            toast.success('Job 1042 archived', null, { action: undo() }),
            toast.warning('Sent without its picture', null, { action: undo() }),
            toast.neutral('3 parts removed', { action: undo() }),
        ];
        expect(getToasts().map((item) => item.id)).toEqual([...raised].reverse());
        expect(getToasts().every((item) => item.action?.label === 'Undo')).toBe(true);
        toast.dismiss(raised[1]!);
        expect(getToasts()).toHaveLength(2);

        const task = toast.task('Archiving');
        expect(task.success('Archived', null, { action: undo() })).toBe(task.id);
        expect(getToasts()[0]).toMatchObject({ kind: 'success', action: { label: 'Undo' } });
        const gone = toast.task('Archiving');
        gone.dismiss();
        const id = gone.warn('Half archived', null, { action: undo() });
        expect(id).not.toBe(gone.id);
        expect(getToasts()[0]!.id).toBe(id);
    });

    it('returns nothing without one, as before', () => {
        expect(toast.success('Saved')).toBeUndefined();
        expect(toast.warning('Low', null, { action: null })).toBeUndefined();
        expect(toast.neutral('Noted')).toBeUndefined();
        expect('action' in getToasts()[0]!).toBe(false);
        expectTypeOf(toast.success('Saved', null, { action: undo() })).toEqualTypeOf<number>();
        expectTypeOf(toast.success('Saved')).toEqualTypeOf<void>();
    });

    it('runs the action and closes', () => {
        const run = vi.fn();
        const id = toast.success('Archived', null, { action: undo(run) });
        pressToastAction(id);
        pressToastAction(id);
        expect(run).toHaveBeenCalledTimes(1);
        expect(getToasts()).toEqual([]);
    });

    it('is busy while a promise runs, takes no second press, and closes when it is kept', async () => {
        let keep = () => {};
        const run = vi.fn(() => new Promise<void>((resolve) => (keep = resolve)));
        const id = toast.success('Archived', null, { action: undo(run) });
        pressToastAction(id);
        expect(getToasts()[0]!.actionBusy).toBe(true);
        pressToastAction(id);
        expect(run).toHaveBeenCalledTimes(1);
        keep();
        await settled();
        expect(getToasts()).toEqual([]);
    });

    it('is live again after a promise that failed, and after an action that threw', async () => {
        const run = vi.fn(() => Promise.reject(new Error('offline')));
        const id = toast.success('Archived', null, { action: undo(run) });
        pressToastAction(id);
        await settled();
        expect(getToasts()[0]!.actionBusy).toBe(false);
        pressToastAction(id);
        expect(run).toHaveBeenCalledTimes(2);

        const broken = toast.neutral('Removed', {
            action: undo(() => {
                throw new Error('broken');
            }),
        });
        now += 1_000;
        expect(() => pressToastAction(broken)).toThrow('broken');
        expect(getToasts()[0]!.id).toBe(broken);
    });

    it('takes the second half of a double press for no press on the next toast', () => {
        const older = vi.fn();
        const first = toast.success('First', null, { action: undo(older) });
        const second = toast.success('Second', null, { action: undo() });
        pressToastAction(second);
        now += 200;
        pressToastAction(first);
        expect(older).not.toHaveBeenCalled();
        now += 400;
        pressToastAction(first);
        expect(older).toHaveBeenCalledTimes(1);
    });

    it('is never pushed out while it is busy', () => {
        const id = toast.success('Busy', null, { action: undo(() => new Promise(() => {})) });
        pressToastAction(id);
        for (let i = 0; i < TOAST_MAX + 1; i++) toast.neutral(`Next ${i}`);
        expect(getToasts()).toHaveLength(TOAST_MAX);
        expect(getToasts().some((item) => item.id === id)).toBe(true);
    });

    it('has ten seconds of its own, unless it names a duration', () => {
        const action = undo();
        const base = { kind: 'success', link: null, duration: undefined, action } as const;
        expect(TOAST_ACTION_MS).toBe(10_000);
        expect(toastClockLength(base, 6_000)).toBe(10_000);
        expect(toastClockLength({ ...base, link: { to: '/jobs' } }, null)).toBe(10_000);
        expect(toastClockLength({ ...base, duration: null }, 6_000)).toBeNull();
        expect(toastClockLength({ ...base, duration: 3_000 }, 6_000)).toBe(3_000);
    });
});

describe('createToastFocus', () => {
    let stop = () => {};
    let focus: ToastFocus;
    afterEach(() => stop());

    /** A page with a field, and two toasts that offer an action, the newest first. */
    function page(key: string | null = 'F8', around = '') {
        document.body.innerHTML =
            `<div id="around" ${around}><input id="field"></div><div id="host">` +
            ['new', 'old']
                .map(
                    (id) =>
                        `<div class="toast"><span data-slot="toast-action"><button id="${id}"></button></span><button id="${id}-x"></button></div>`,
                )
                .join('') +
            '</div>';
        const at = (id: string) => document.getElementById(id)!;
        focus = createToastFocus({ root: () => document.getElementById('host'), key: () => key });
        stop = focus.connect();
        for (const one of document.querySelectorAll<HTMLElement>('.toast')) {
            one.addEventListener('focusin', focus.entered);
            one.addEventListener('focusout', focus.left);
        }
        return at;
    }
    function press(init: KeyboardEventInit = {}, before?: (event: Event) => void) {
        const event = new KeyboardEvent('keydown', {
            key: 'F8',
            bubbles: true,
            cancelable: true,
            ...init,
        });
        const target = document.activeElement!;
        if (before) target.addEventListener('keydown', before, { once: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
    }
    const active = () => document.activeElement!.id;

    it('goes to the newest button and back', () => {
        page()('field').focus();
        expect(press()).toBe(true);
        expect(active()).toBe('new');
        press({ repeat: true });
        expect(active()).toBe('new');
        press();
        expect(active()).toBe('field');
    });

    it('leaves the key alone with a modifier, when taken, with no button and with no key', () => {
        const at = page();
        at('field').focus();
        expect(press({ shiftKey: true })).toBe(false);
        press({}, (event) => event.preventDefault());
        expect(active()).toBe('field');
        at('host').replaceChildren();
        expect(press()).toBe(false);
        stop();
        page(null)('field').focus();
        expect(press()).toBe(false);
    });

    it('goes back when the toast that held the focus is gone, and only then', async () => {
        const at = page();
        at('field').focus();
        press();
        at('old').closest('.toast')!.remove();
        focus.redrawn();
        expect(active()).toBe('new');
        at('new').closest('.toast')!.remove();
        focus.redrawn();
        expect(active()).toBe('field');
    });

    it('does not take the focus back from a page that was pressed in between', async () => {
        const at = page();
        at('field').focus();
        press();
        at('new').blur();
        await settled();
        at('new').closest('.toast')!.remove();
        focus.redrawn();
        expect(document.activeElement).toBe(document.body);
    });

    it('gets past a dialog that keeps the focus, and only from inside one', () => {
        for (const around of ['role="dialog"', '']) {
            const heard = vi.fn();
            const at = page('F8', around);
            at('field').focus();
            document.addEventListener('focusin', heard);
            document.addEventListener('focusout', heard);
            press();
            expect(active()).toBe('new');
            expect(heard).toHaveBeenCalledTimes(around === '' ? 2 : 0);
            press();
            expect(active()).toBe('field');
            document.removeEventListener('focusin', heard);
            document.removeEventListener('focusout', heard);
            stop();
        }
    });
});
