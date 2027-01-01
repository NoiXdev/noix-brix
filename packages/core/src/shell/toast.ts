// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * `success`, `error` and `task` as before; `warning`, something the person should know that did
 * not fail; `neutral`, a plain notice that is neither good nor bad news.
 */
export type ToastKind = 'success' | 'error' | 'task' | 'warning' | 'neutral';

export interface ToastLink {
    /** A `RouteLocationRaw`; typed loosely because this package does not depend on vue-router. */
    to: unknown;
    label?: string;
}

/**
 * One command a toast offers, "Undo" say, drawn as a button at its end. Where it goes somewhere
 * rather than doing something, it is a {@link ToastLink}.
 */
export interface ToastAction {
    label: string;
    /**
     * Runs the command; {@link pressToastAction} closes the toast after it. Where it returns a
     * promise the button is busy and the clock stands still until it settles: fulfilled closes the
     * toast, rejected makes the button live again and lets the clock go on. The toast takes that
     * rejection, so the command says itself what failed, with an error toast say.
     */
    onPress: () => unknown;
}

export interface ToastItem {
    id: number;
    kind: ToastKind;
    title: string;
    /**
     * `null` for a success, a warning or a neutral toast that was given no second line, and for
     * an error that was given no words of its own. The host words the error's fallback from the
     * label contract (`writeError`), so it follows the application's language and this module
     * stays free of copy; the other kinds have no fallback and show their title alone.
     *
     * `''` is a second line asked to be absent: an empty or whitespace-only message is stored as
     * `''` for every kind, and no host draws a span for it. An error given `''` keeps its
     * assertive `alert` role and shows its title alone, with no fallback.
     */
    message: string | null;
    link: ToastLink | null;
    /** The command the toast offers, where it has one. With a `link` as well, hosts draw this alone. */
    action?: ToastAction;
    /** Whether that command is still running, so that a second press does nothing. */
    actionBusy?: boolean;
    /** A task's fraction, 0 to 1; `null` is indeterminate. `null` for the other kinds. */
    progress: number | null;
    /** `undefined`: the host's rule. `null`: no clock. A number: that many milliseconds. */
    duration: number | null | undefined;
}

export interface ToastOptions {
    /** Milliseconds; `null` is no clock. Omitted: the host decides. */
    duration?: number | null;
}

/** The options of the kinds that can offer a command: a success, a warning and a neutral toast. */
export interface ToastActionOptions extends ToastOptions {
    /**
     * The toast's button. Such a toast stays {@link TOAST_ACTION_MS} unless `duration` says
     * otherwise, and the call that raises it returns its id, for `toast.dismiss` once the command
     * no longer applies.
     */
    action?: ToastAction | null;
}

/** Options that do offer a command: the call then returns the toast's id. */
export type ToastWithAction<T extends ToastActionOptions = ToastActionOptions> = T & {
    action: ToastAction;
};

export interface ToastTaskSuccessOptions extends ToastActionOptions {
    /** A second line under the title, "8 of 8 done" say. Omitted or `null`: the title alone. */
    message?: string | null;
}

/** The handle `toast.task` returns. Every method is a no-op once the task has settled. */
export interface ToastTask {
    readonly id: number;
    /** `message` omitted keeps the current one; `null` clears it. */
    progress(fraction: number | null, message?: string | null): void;
    /**
     * With an `action` it returns the id of the toast that shows the outcome: the task's own, or a
     * new one's where the task had been dismissed.
     */
    success(
        title: string,
        link: ToastLink | null | undefined,
        options: ToastWithAction<ToastTaskSuccessOptions>,
    ): number;
    success(title: string, link?: ToastLink | null, options?: ToastTaskSuccessOptions): void;
    /** `message` of `''` (or only whitespace) draws the title alone; `null` or omitted: the host's fallback. */
    error(title: string, message?: string | null, options?: ToastOptions): void;
    /**
     * Settles the task as a warning: it ended, but with something the person should know. The
     * warning's clock is {@link TOAST_WARNING_MS} unless `options` names a duration (`null`: none).
     */
    warn(title: string, message: string | null | undefined, options: ToastWithAction): number;
    warn(title: string, message?: string | null, options?: ToastActionOptions): void;
    /** Removes the toast and cancels nothing: a later settle arrives as a new toast. */
    dismiss(): void;
}

export type ToastReport = (fraction: number | null, message?: string | null) => void;

export interface ToastPromiseWords<T> {
    loading: string;
    success: string | ((value: T) => string);
    error: string | ((reason: unknown) => string);
}

/**
 * How long a success stays up. Errors stay until closed, and so does a success that carries a
 * `link`, unless the toast names a duration: the host's viewport is portalled to `body`, which
 * puts the link among the last tab stops on the page, and a clock this short expires before a
 * keyboard user can reach it. `toastClockLength` holds the rule.
 */
export const TOAST_SUCCESS_MS = 6_000;
/**
 * How long a warning stays when it names no duration of its own, whatever the host's duration
 * is: longer than a success, because a warning is read rather than glanced at. `duration: null`
 * keeps one until it is closed. `toastClockLength` holds the rule.
 */
export const TOAST_WARNING_MS = 10_000;
/**
 * How long a toast with an action stays when it names no duration of its own, whatever the host's
 * duration is: long enough to reach its button from the keyboard. `duration: null` keeps one until
 * it is closed. `toastClockLength` holds the rule.
 */
export const TOAST_ACTION_MS = 10_000;
/**
 * How long after a press on a toast's button a press on another toast's does nothing: the toast
 * closes and the next one moves up under the pointer, where a double press would undo that too.
 */
const ACTION_GUARD_MS = 500;
/**
 * How many toasts the queue holds: a push beyond it drops the oldest that is neither a running task
 * nor busy with its action. Those and the toast just pushed are never dropped, so they can hold the
 * queue above it.
 */
export const TOAST_MAX = 3;

/**
 * Module-level on purpose: one queue per app bundle, shared by every caller and the one host.
 * The array is replaced, never mutated, so a reader can compare snapshots by identity.
 */
let items: readonly ToastItem[] = [];
const listeners = new Set<() => void>();

function publish(next: readonly ToastItem[]): void {
    items = next;
    for (const listener of [...listeners]) {
        listener();
    }
}
// Never reset, not even by `clear`: an id is what a host's timer is keyed on, and an id handed out
// twice would let a timer armed for one entry dismiss another.
let nextId = 1;

/** An empty or whitespace-only message is `''`, the explicit "no second line"; `null` stays `null`. */
function normalizeMessage(message: string | null): string | null {
    return message !== null && message.trim() === '' ? '' : message;
}

function push(item: Omit<ToastItem, 'id'>): number {
    const id = nextId++;
    const next = [{ id, ...item, message: normalizeMessage(item.message) }, ...items];
    // Newest first, so the oldest is last. A task is never dropped and neither is the entry just
    // pushed; with nothing else to drop the queue is allowed to exceed the limit.
    while (next.length > TOAST_MAX) {
        let index = -1;
        for (let i = next.length - 1; i > 0; i--) {
            if (next[i]!.kind !== 'task' && next[i]!.actionBusy !== true) {
                index = i;
                break;
            }
        }
        if (index === -1) {
            break;
        }
        next.splice(index, 1);
    }
    publish(next);

    return id;
}

/** Replaces the item with this id in place (new object, new array, same index). */
function update(id: number, change: Partial<Omit<ToastItem, 'id'>>): boolean {
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) {
        return false;
    }
    const next = [...items];
    const merged = { ...items[index]!, ...change };
    if (change.message !== undefined) {
        merged.message = normalizeMessage(change.message);
    }
    next[index] = merged;
    publish(next);

    return true;
}

function remove(id: number): void {
    // An id that is already gone changes nothing, and must not hand watchers a new array.
    if (items.some((item) => item.id === id)) {
        publish(items.filter((item) => item.id !== id));
    }
}

/** The `action` of an item, left out where there is none. */
function withAction(options: ToastActionOptions | undefined): Pick<ToastItem, 'action'> {
    return options?.action ? { action: options.action } : {};
}

/** When a toast's button was last pressed, and whose it was. */
let lastPress: { id: number; at: number } | null = null;

/**
 * Presses a toast's button, for a host that draws it: runs the action and closes the toast, or,
 * where the action returns a promise, makes the item busy (`actionBusy`) until that settles.
 * Fulfilled closes the toast; rejected clears `actionBusy` and is taken here, never reported. An
 * action that throws leaves the toast as it was, and the error is the caller's. It does nothing for
 * an id that is gone, an item with no action or one that is busy, and for a press within half a
 * second of one on another toast (the second half of a double press).
 */
export function pressToastAction(id: number): void {
    const item = items.find((one) => one.id === id);
    if (item?.action === undefined || item.actionBusy === true) {
        return;
    }
    const now = performance.now();
    // A clock a test has set anew may read earlier than the last press, which then guards nothing.
    const since = lastPress === null || lastPress.id === id ? Infinity : now - lastPress.at;
    if (since >= 0 && since < ACTION_GUARD_MS) {
        return;
    }
    lastPress = { id, at: now };
    const answer = item.action.onPress();
    if (
        typeof answer === 'object' &&
        answer !== null &&
        typeof (answer as { then?: unknown }).then === 'function'
    ) {
        update(id, { actionBusy: true });
        Promise.resolve(answer as PromiseLike<unknown>).then(
            () => remove(id),
            () => update(id, { actionBusy: false }),
        );
    } else {
        remove(id);
    }
}

/** Whether the one development warning about a server call has been given in this process. */
let serverWarned = false;

/**
 * Whether this call is made where there is no document: a server render, where the queue would be
 * module state shared by every request the process serves. There a toast does nothing, and the
 * first such call in the process says so once in development. The guard is `process.env.NODE_ENV`,
 * as `createReachability`'s warning is; `process` is read only on this path, and only where it
 * exists.
 */
function onServer(): boolean {
    if (typeof document !== 'undefined') {
        return false;
    }
    if (!serverWarned) {
        serverWarned = true;
        if (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production') {
            console.warn(
                '[brix] toast: called where there is no document, as in a server render; nothing ' +
                    'is queued. Raise a toast on the client, once the application has mounted.',
            );
        }
    }
    return true;
}

/** The handle `toast.task` returns on a server: a task that was never queued. */
const SERVER_TASK: ToastTask = Object.freeze({
    id: 0,
    progress() {},
    success: () => 0,
    error() {},
    warn: () => 0,
    dismiss() {},
});

function createTask(title: string, message: string | null): ToastTask {
    const id = push({
        kind: 'task',
        title,
        message,
        link: null,
        progress: null,
        duration: undefined,
    });
    let settled = false;

    const settle = (outcome: Omit<ToastItem, 'id' | 'progress'>): number => {
        if (settled) {
            return id;
        }
        settled = true;
        // Dismissed or cleared meanwhile: the outcome still has to reach the person, as a new toast.
        if (!update(id, { ...outcome, progress: null })) {
            return push({ ...outcome, progress: null });
        }
        return id;
    };

    // As `raise`: the id only for an outcome with an action.
    function success(
        next: string,
        link: ToastLink | null | undefined,
        options: ToastWithAction<ToastTaskSuccessOptions>,
    ): number;
    function success(
        next: string,
        link?: ToastLink | null,
        options?: ToastTaskSuccessOptions,
    ): void;
    function success(
        next: string,
        link: ToastLink | null = null,
        options?: ToastTaskSuccessOptions,
    ): number | void {
        const shown = settle({
            kind: 'success',
            title: next,
            message: options?.message ?? null,
            link,
            ...withAction(options),
            duration: options?.duration,
        });
        if (options?.action) {
            return shown;
        }
    }
    function warn(
        next: string,
        message: string | null | undefined,
        options: ToastWithAction,
    ): number;
    function warn(next: string, message?: string | null, options?: ToastActionOptions): void;
    function warn(
        next: string,
        message: string | null = null,
        options?: ToastActionOptions,
    ): number | void {
        const shown = settle({
            kind: 'warning',
            title: next,
            message,
            link: null,
            ...withAction(options),
            duration: options?.duration,
        });
        if (options?.action) {
            return shown;
        }
    }

    return {
        id,
        progress(fraction, next) {
            if (settled) {
                return;
            }
            const change: Partial<Omit<ToastItem, 'id'>> = {
                progress:
                    fraction === null || Number.isNaN(fraction)
                        ? null
                        : Math.min(1, Math.max(0, fraction)),
            };
            if (next !== undefined) {
                change.message = next;
            }
            update(id, change);
        },
        success,
        error(next, message = null, options) {
            settle({
                kind: 'error',
                title: next,
                message,
                link: null,
                duration: options?.duration,
            });
        },
        warn,
        dismiss() {
            remove(id);
        },
    };
}

/**
 * Pushes an item with its action. The id is returned for a toast with an action only, so that an
 * arrow function that raises a plain toast still returns nothing (an effect's, say).
 */
function raise(
    item: Omit<ToastItem, 'id'>,
    options: ToastActionOptions | undefined,
): number | void {
    const id = push({ ...item, ...withAction(options) });
    if (options?.action) {
        return id;
    }
}

/**
 * A plain notice, neither good nor bad news, with an optional second line under the title, drawn
 * as the other kinds draw theirs; `null`, `''` and omitted show the title alone. It takes the
 * host's duration, as a success without a link does, unless `options` names one. A polite status.
 *
 * `options` comes third, as for `warning` and `error`, or second where there is no second line.
 * With an `action` it stays {@link TOAST_ACTION_MS} and the call returns its id.
 */
function neutral(
    title: string,
    message: string | null | undefined,
    options: ToastWithAction,
): number;
function neutral(title: string, options: ToastWithAction): number;
function neutral(title: string, message?: string | null, options?: ToastActionOptions): void;
function neutral(title: string, options?: ToastActionOptions): void;
function neutral(
    title: string,
    second: string | ToastActionOptions | null = null,
    third?: ToastActionOptions,
): number | void {
    if (onServer()) {
        return 0;
    }
    // An object in the second place is the options of a call that names no second line.
    const [message, options] =
        typeof second === 'object' && second !== null ? [null, second] : [second, third];
    return raise(
        {
            kind: 'neutral',
            title,
            message,
            link: null,
            progress: null,
            duration: options?.duration,
        },
        options,
    );
}

/** See `toast.success`. */
function success(
    title: string,
    link: ToastLink | null | undefined,
    options: ToastWithAction,
): number;
function success(title: string, link?: ToastLink | null, options?: ToastActionOptions): void;
function success(
    title: string,
    link: ToastLink | null = null,
    options?: ToastActionOptions,
): number | void {
    if (onServer()) {
        return 0;
    }
    return raise(
        {
            kind: 'success',
            title,
            message: null,
            link,
            progress: null,
            duration: options?.duration,
        },
        options,
    );
}

/** See `toast.warning`. */
function warning(
    title: string,
    message: string | null | undefined,
    options: ToastWithAction,
): number;
function warning(title: string, message?: string | null, options?: ToastActionOptions): void;
function warning(
    title: string,
    message: string | null = null,
    options?: ToastActionOptions,
): number | void {
    if (onServer()) {
        return 0;
    }
    return raise(
        {
            kind: 'warning',
            title,
            message,
            link: null,
            progress: null,
            duration: options?.duration,
        },
        options,
    );
}

/**
 * Shows a toast from anywhere: `success`, `error`, `warning`, `neutral`, `task` (a running toast
 * the caller settles),
 * `promise` (a task that settles as the given work does), `dismiss` by id, and `clear`. Every
 * call goes into the one queue `getToasts` and `subscribeToasts` read; on a server nothing is
 * queued.
 *
 * Where there is no document (a server render) `success`, `error`, `warning`, `neutral`, `task`
 * and `promise` queue
 * nothing, because the queue is module state that every request of a server process would share;
 * `task` returns a handle whose methods do nothing (its `id` is 0, which no toast is given), and
 * `promise` still returns the work's own promise. The first such call in a process gives one
 * development warning. `dismiss`, `clear` and the readers stay harmless there.
 */
export const toast = {
    /**
     * Something went well: a title, and a link that goes on from there. With an `action` in
     * `options` it offers a command instead ("Undo"), stays {@link TOAST_ACTION_MS}, and the call
     * returns its id for `dismiss`.
     */
    success,
    /**
     * A failure, an assertive `alert`. Its second line is `message`; `null` or omitted draws the
     * host's fallback (`writeError`), and `''` (or only whitespace) draws the title alone, still an
     * `alert`, for an error a retry will not fix.
     */
    error(title: string, message: string | null = null, options?: ToastOptions): void {
        if (onServer()) {
            return;
        }
        push({
            kind: 'error',
            title,
            message,
            link: null,
            progress: null,
            duration: options?.duration,
        });
    },
    /**
     * Something the person should know that did not fail, with an optional second line. It stays
     * {@link TOAST_WARNING_MS} unless `options` names a duration; `duration: null` keeps it until
     * it is closed. A polite status, like a success. With an `action` the call returns its id.
     */
    warning,
    neutral,
    task(title: string, message: string | null = null): ToastTask {
        if (onServer()) {
            return SERVER_TASK;
        }
        return createTask(title, message);
    },
    /**
     * Shows `words.loading` as a task and settles it as the work does. The returned promise is
     * the work's own: same value, same rejection reason. A formatter in `words` that throws is
     * swallowed, and the returned promise is unaffected. When the work resolved and
     * `words.success` throws, the task still settles as a success, titled `words.loading`: the
     * work did succeed, and an error toast would invite a retry of work already done. When the
     * work rejected and `words.error` throws, the task settles as an error titled `words.error`
     * when that is a string, else `words.loading`. This module's own handlers never reject, so
     * they raise no unhandled rejection; a caller that ignores the returned promise of work that
     * rejects gets that promise's own unhandled rejection from the runtime, as with any promise.
     */
    promise<T>(
        work: Promise<T> | ((report: ToastReport) => Promise<T>),
        words: ToastPromiseWords<T>,
    ): Promise<T> {
        if (onServer()) {
            // The caller's await is unchanged, and a rejection is handled here as it is below.
            const result = (async () =>
                typeof work === 'function' ? work(SERVER_TASK.progress) : work)();
            result.then(undefined, () => {});
            return result;
        }
        const task = createTask(words.loading, null);
        // A words function that throws must neither leak nor leave the task spinning.
        // The async wrapper turns a synchronous throw into a rejection.
        const result = (async () => (typeof work === 'function' ? work(task.progress) : work))();
        result.then(
            (value) => {
                try {
                    task.success(
                        typeof words.success === 'function' ? words.success(value) : words.success,
                    );
                } catch {
                    task.success(words.loading);
                }
            },
            (reason: unknown) => {
                try {
                    task.error(
                        typeof words.error === 'function' ? words.error(reason) : words.error,
                        apiErrorMessage(reason),
                    );
                } catch {
                    task.error(
                        typeof words.error === 'string' ? words.error : words.loading,
                        apiErrorMessage(reason),
                    );
                }
            },
        );

        return result;
    },
    dismiss(id: number): void {
        remove(id);
    },
    clear(): void {
        lastPress = null;
        // An empty queue changes nothing, and must not wake a subscriber.
        if (items.length > 0) {
            publish([]);
        }
    },
};

/**
 * The live toasts, newest first; the same array until the queue changes. A push trims the queue
 * to {@link TOAST_MAX}, dropping the oldest entries that are not running tasks and never the one
 * pushed, so running tasks can hold it above the limit. A task that settles stays where it is,
 * so after tasks settle the queue can stay above the limit until the next push, which then trims
 * it back and can drop several entries at once.
 */
export function getToasts(): readonly ToastItem[] {
    return items;
}

/** Calls `listener` after every change to the queue. Returns the function that stops it. */
export function subscribeToasts(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

/** The message of an error body when it carries one, else `null` (the host words the fallback). */
export function apiErrorMessage(error: unknown): string | null {
    if (typeof error === 'object' && error !== null && 'message' in error) {
        const message = (error as { message: unknown }).message;
        if (typeof message === 'string' && message !== '') {
            return message;
        }
    }

    return null;
}
