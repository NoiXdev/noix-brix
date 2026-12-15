import { useMemo, useSyncExternalStore } from 'react';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** Why a session ended; it picks the logged-out message. */
export type SessionEndReason = 'idle' | 'expired' | 'elsewhere';
export type SessionPhase = 'stopped' | 'active' | 'warning' | 'ended';
/**
 * What a keep-alive request answers: the session lifetime (in minutes, or in the monitor's
 * `lifetimeUnit`), 'unauthorized' when the
 * server said 401 (the session is gone), null for any other failure (5xx during a deploy, 429, a
 * network drop), which proves nothing about the session and must not end it.
 */
export type KeepAliveResult = number | 'unauthorized' | null;

/** The warning dialog opens this long before the client deadline. */
export const SESSION_WARNING_MS = 120_000;
/** The client gives up this much earlier than the server, so the server session always outlives it. */
export const SESSION_MARGIN_MS = 60_000;
/** Activity pings the server at most this often. Must not exceed the margin. */
export const SESSION_KEEPALIVE_MS = 60_000;
/** A confirmation at zero that failed is asked again this much later. */
const CONFIRM_RETRY_MS = 10_000;
/** A confirmation at zero that has not settled after this long counts as failed. */
const CONFIRM_TIMEOUT_MS = 10_000;
/** An idle timer turns orange from here on. */
export const IDLE_TIMER_ORANGE_MS = 300_000;

const TICK_MS = 1_000;
/** Activity closer together than this is the same activity: spares the storage and other tabs. */
const ACTIVITY_THROTTLE_MS = 1_000;
const MOUSEMOVE_THROTTLE_MS = 5_000;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'] as const;

export interface SessionMonitorOptions {
    /** One key per app, e.g. 'my-app.session'; its tabs share the activity under it. */
    storageKey: string;
    /**
     * The keep-alive request: the lifetime in `lifetimeUnit`; 'unauthorized' only for an HTTP 401;
     * null for any other failure. Only a 401 ends the session, anything else is retried later.
     * Without it activity resets the clock and pings nothing, and "stay signed in" restarts the
     * clock with the current lifetime.
     */
    keepAlive?: () => Promise<KeepAliveResult>;
    /**
     * The logout request. Must not redirect; may throw (swallowed). Without it reaching zero, or
     * `logoutNow`, only ends the clock.
     */
    logout?: () => Promise<void>;
    /**
     * Asked at zero instead of logging out, for a server that may know of activity this tab did
     * not see. 'alive' restarts the clock from now with the current lifetime, in this tab only (it
     * saw no activity to share); 'expired' logs out and ends with 'idle', as zero does without it.
     * A rejection or a throw leaves the warning at zero and asks again 10 seconds later, and so
     * does a question that has not settled after `confirmTimeoutMs`: its late answer is ignored.
     */
    confirmExpiry?: () => Promise<'alive' | 'expired'>;
    /**
     * How long a `confirmExpiry` question may stay out before it counts as failed, so a request
     * that hangs (a `fetch` with no timeout, on a machine that just woke) cannot hold the warning's
     * buttons disabled. 10 seconds when absent; a value that is not
     * a finite number above zero falls back to it, with a warning in development. Read on the
     * monitor's one-second tick, so the question ends within a second after it.
     */
    confirmTimeoutMs?: number;
    /** How long before the deadline the warning opens. `SESSION_WARNING_MS` when absent. */
    warningMs?: number;
    /**
     * How much earlier than the server the client gives up. `SESSION_MARGIN_MS` (a minute) when
     * absent, which a lifetime in seconds usually wants smaller: `start(60)` in seconds with the
     * default margin has nothing left at once.
     */
    marginMs?: number;
    /**
     * How often activity pings the server, at most. `SESSION_KEEPALIVE_MS` when absent, and never
     * more than `marginMs`: a larger value is clamped to it. Never more often than once a second
     * either, the activity throttle, so a margin of 0 does not ping on every event. A timing that
     * is not a finite number of zero or more falls back to its default.
     */
    keepAliveMs?: number;
    /**
     * The unit of `start()`'s lifetime and of `keepAlive`'s answer. Minutes when absent. The other
     * timings stay in milliseconds and keep their defaults, so a lifetime in seconds usually wants
     * a `marginMs` and a `warningMs` of its own.
     */
    lifetimeUnit?: 'minutes' | 'seconds';
    /** The application's way back to its sign-in page, e.g. a redirect with a return address. */
    signInAgain: () => void;
    /** Test seam, default Date.now. */
    now?: () => number;
    /** Test seam, default window.localStorage. */
    storage?: Pick<Storage, 'getItem' | 'setItem'>;
    /** Test seam: where activity and `storage` events are heard, default window. */
    target?: EventTarget;
}

/**
 * A store in the shape `useSyncExternalStore` reads: `phase`, `reason` and `remainingMs` are plain
 * getters, readable at any time, and `subscribe` tells a listener when one of them changed. The
 * Vue version returns a readonly ref for each of the three; the member names are the same.
 */
export interface SessionMonitor {
    readonly phase: SessionPhase;
    readonly reason: SessionEndReason | null;
    /** Until the client deadline, ≥ 0. */
    readonly remainingMs: number;
    /**
     * True from `reauthenticated()` until `acknowledge()`, `stop()` or the phase leaving `active` (a
     * warning or an end): the person signed in again
     * in place, and `SessionDialogs` holds its success state while the phase is `active`.
     */
    readonly signedInAgain: boolean;
    /**
     * True while a `confirmExpiry` question is out, until its answer, its failure or
     * `confirmTimeoutMs`; an `expired` answer keeps it true until the logout it starts has ended
     * the session (or `stop()`/`start()`).
     */
    readonly confirming: boolean;
    /**
     * Calls `listener` whenever `phase`, `reason`, `remainingMs`, `signedInAgain` or `confirming`
     * changes; returns the function
     * that stops it.
     */
    subscribe(listener: () => void): () => void;
    /**
     * Phase is 'active' or 'warning'. A plain read of the phase, not reactive: a component learns
     * of a change through `subscribe` (or `useSessionMonitor`).
     */
    running(): boolean;
    /** Idempotent while running. Counts as activity. The lifetime is in `lifetimeUnit`. */
    start(lifetime: number): void;
    stayLoggedIn(): Promise<void>;
    logoutNow(): Promise<void>;
    /**
     * Only while running and not already logging out (at zero or by logoutNow). Tells the other
     * tabs unless the end came from one of them.
     */
    end(reason: SessionEndReason): void;
    /** Tells the other tabs to end with 'elsewhere'. */
    announceLogout(): void;
    signInAgain(): void;
    /**
     * The person signed in again in place: starts the clock as `start(lifetime)` does and sets
     * `signedInAgain`.
     */
    reauthenticated(lifetime: number): void;
    /** Clears `signedInAgain`, once the success state was seen. */
    acknowledge(): void;
    stop(): void;
}

/**
 * Formats a remaining time in milliseconds as `h:mm:ss`, or as `m:ss` under an hour, rounding up
 * to the whole second so that `0:00` means nothing is left.
 *
 * 7_182_000 → '1:59:42', 254_000 → '4:14'.
 */
export function formatRemaining(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1_000));
    const hours = Math.floor(total / 3_600);
    const minutes = Math.floor((total % 3_600) / 60);
    const seconds = String(total % 60).padStart(2, '0');

    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
        : `${minutes}:${seconds}`;
}

/**
 * What an idle timer shows: whole minutes (rounded up) while a minute or more is left,
 * seconds only in the last minute. 7_182_000 → 120 minutes, 59_000 → 59 seconds, 0 → 0 seconds.
 */
export function formatIdleRemaining(ms: number): { value: number; unit: 'minutes' | 'seconds' } {
    return ms >= 60_000
        ? { value: Math.ceil(ms / 60_000), unit: 'minutes' }
        : { value: Math.max(0, Math.ceil(ms / 1_000)), unit: 'seconds' };
}

/** Reports an error without throwing it into the caller: the platform's `reportError`, or a throw on a later task. */
function report(error: unknown): void {
    if (typeof globalThis.reportError === 'function') {
        globalThis.reportError(error);
    } else {
        setTimeout(() => {
            throw error;
        });
    }
}

/** A timing as given, or its default where it is not a finite number of zero or more. */
function timing(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** `confirmTimeoutMs` as given, or the default where it is not a finite number above zero. */
function confirmTimeout(value: number | undefined): number {
    if (value === undefined) return CONFIRM_TIMEOUT_MS;
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
    if (process.env.NODE_ENV !== 'production') {
        console.warn(
            `Warning: the session monitor was given a \`confirmTimeoutMs\` of ${String(value)}, which is not a finite number above zero; it reads as ${CONFIRM_TIMEOUT_MS}.`,
        );
    }
    return CONFIRM_TIMEOUT_MS;
}

/**
 * Ends an idle session on the client before the server does, keeping the server alive while the
 * user works. Tabs of one app share their last activity through localStorage, so a tab in the
 * background never logs out a user who is busy in another one.
 */
export function createSessionMonitor(options: SessionMonitorOptions): SessionMonitor {
    const now = options.now ?? Date.now;
    const endedKey = `${options.storageKey}.ended`;

    // What the Vue monitor holds in three refs, held in closure variables. `set` writes any of
    // them and tells the subscribers once if the three differ from what they were last told, so a
    // write of a value a field already has tells nobody, as a ref's does not. `start()` writes the
    // phase and the reason directly and leaves the telling to the `update()` that ends it, so its
    // subscribers hear of the start once, and with the clock already set.
    let phase: SessionPhase = 'stopped';
    let reason: SessionEndReason | null = null;
    let remainingMs = 0;
    let signedInAgain = false;
    let confirming = false;
    let told: [SessionPhase, SessionEndReason | null, number, boolean, boolean] = [
        phase,
        reason,
        remainingMs,
        signedInAgain,
        confirming,
    ];
    const listeners = new Set<() => void>();

    function set(next: {
        phase?: SessionPhase;
        reason?: SessionEndReason | null;
        remainingMs?: number;
        signedInAgain?: boolean;
        confirming?: boolean;
    }): void {
        if (next.phase !== undefined) phase = next.phase;
        if (next.reason !== undefined) reason = next.reason;
        if (next.remainingMs !== undefined) remainingMs = next.remainingMs;
        if (next.signedInAgain !== undefined) signedInAgain = next.signedInAgain;
        if (next.confirming !== undefined) confirming = next.confirming;
        if (
            told[0] === phase &&
            told[1] === reason &&
            told[2] === remainingMs &&
            told[3] === signedInAgain &&
            told[4] === confirming
        ) {
            return;
        }
        told = [phase, reason, remainingMs, signedInAgain, confirming];
        for (const listener of [...listeners]) {
            // A subscriber that throws must not stop the monitor half way (an end that is not
            // yet broadcast to the other tabs, an expiry not yet started), as a throwing Vue
            // watcher cannot stop a ref write. The error is reported, not swallowed.
            try {
                listener();
            } catch (error) {
                report(error);
            }
        }
    }

    function subscribe(listener: () => void): () => void {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }

    let lifetimeMs = 0;
    // In memory as well, so a throwing localStorage still leaves one working tab.
    let lastActivity = 0;
    let lastPing = 0;
    let lastMouseMove = -Infinity;
    let timer: ReturnType<typeof setInterval> | null = null;
    let listening: EventTarget | null = null;
    /** A stay request is on its way: zero must wait for its answer. */
    let staying = false;
    /**
     * Logging out at zero or by the user: nothing else may happen any more. In particular the 401
     * the application's own logout request may answer with must not turn into an 'expired' end.
     */
    let leaving = false;
    /** Bumped by start() and stop(), so a logout still on its way cannot end a later session. */
    let generation = 0;
    /** The confirmation at zero is on its way; and when a failed one may be asked again. */
    let asking = false;
    let askAgainAt = 0;
    /** When the question out counts as failed; and which question it is, so a late answer is dropped. */
    let askGivesUpAt = 0;
    let question = 0;

    const warningMs = timing(options.warningMs, SESSION_WARNING_MS);
    const marginMs = timing(options.marginMs, SESSION_MARGIN_MS);
    const keepAliveMs = Math.max(
        ACTIVITY_THROTTLE_MS,
        Math.min(timing(options.keepAliveMs, SESSION_KEEPALIVE_MS), marginMs),
    );
    const unitMs = options.lifetimeUnit === 'seconds' ? 1_000 : 60_000;
    const confirmTimeoutMs = confirmTimeout(options.confirmTimeoutMs);

    function storage(): Pick<Storage, 'getItem' | 'setItem'> {
        return options.storage ?? window.localStorage;
    }

    function running(): boolean {
        return phase === 'active' || phase === 'warning';
    }

    function parseActivity(raw: string | null): number | null {
        if (raw === null) {
            return null;
        }
        try {
            const value: unknown = JSON.parse(raw);
            const activity = (value as { activity?: unknown } | null)?.activity;
            return typeof activity === 'number' && Number.isFinite(activity) ? activity : null;
        } catch {
            return null;
        }
    }

    function readSharedActivity(): number | null {
        try {
            return parseActivity(storage().getItem(options.storageKey));
        } catch {
            return null;
        }
    }

    function write(key: string, value: unknown): void {
        try {
            storage().setItem(key, JSON.stringify(value));
        } catch {
            // Private mode, quota, policy: this tab carries on alone.
        }
    }

    /** Takes over a newer activity from another tab. */
    function adopt(activity: number | null): void {
        if (activity !== null && activity > lastActivity) {
            lastActivity = activity;
        }
    }

    function touch(at: number): void {
        lastActivity = at;
        write(options.storageKey, { activity: at });
    }

    /** Recomputes the clock and the phase from the last activity; at zero it logs out. */
    function update(): void {
        if (!running() || leaving) {
            return;
        }
        const left = Math.max(0, lastActivity + lifetimeMs - marginMs - now());
        const next = left <= warningMs ? 'warning' : 'active';
        // The success state belongs to the active phase it was reached in: a warning ends it.
        set({
            remainingMs: left,
            phase: next,
            ...(next === 'active' ? {} : { signedInAgain: false }),
        });
        if (left === 0 && !staying) {
            if (options.confirmExpiry) ask();
            else void expire();
        }
    }

    function tick(): void {
        if (asking && now() >= askGivesUpAt) giveUp();
        adopt(readSharedActivity());
        update();
    }

    /** The question out failed (a rejection, a throw or no answer in time): ask again later. */
    function giveUp(): void {
        asking = false;
        question++;
        set({ confirming: false });
        askAgainAt = now() + CONFIRM_RETRY_MS;
    }

    /**
     * Asks `confirmExpiry` at zero, once at a time. An answer to a question asked before a
     * `start()` or a `stop()` is ignored (the `generation` guard `expire` takes), and so is one that
     * arrives after the clock was restarted meanwhile ("stay signed in").
     */
    function ask(): void {
        const confirm = options.confirmExpiry;
        if (!confirm || asking || now() < askAgainAt) {
            return;
        }
        asking = true;
        askGivesUpAt = now() + confirmTimeoutMs;
        const mine = ++question;
        set({ confirming: true });
        let answer: Promise<'alive' | 'expired'>;
        try {
            answer = Promise.resolve(confirm());
        } catch (error) {
            answer = Promise.reject(error);
        }
        answer.then(
            (verdict) => {
                if (question !== mine) return;
                asking = false;
                const moot = !running() || leaving || lastActivity + lifetimeMs - marginMs > now();
                // An `expired` answer stays checking through the logout it starts: the phase
                // changing is what ends it (`finish`), so the warning never reads as a failure.
                if (moot || verdict === 'alive') set({ confirming: false });
                if (moot) return;
                if (verdict === 'alive') {
                    // Not `touch`: this tab saw no activity, so it has none to share.
                    lastActivity = now();
                    update();
                } else {
                    void expire();
                }
            },
            () => {
                if (question === mine) giveUp();
            },
        );
    }

    async function expire(): Promise<void> {
        const mine = generation;
        leaving = true;
        teardown();
        try {
            await options.logout?.();
        } catch {
            // The server may already have ended it; the client ends either way.
        }
        if (generation === mine) {
            finish('idle');
        }
    }

    function ping(): void {
        lastPing = now();
        const keepAlive = options.keepAlive;
        if (!keepAlive) {
            return;
        }
        keepAlive().then(
            (minutes) => {
                if (minutes === 'unauthorized') {
                    end('expired');
                } else if (minutes !== null && running()) {
                    lifetimeMs = minutes * unitMs;
                    update();
                }
            },
            () => {
                // keepAlive reports failure as null; a throw is a bug elsewhere, not an expiry.
                // Either way the next activity pings again.
            },
        );
    }

    function onActivity(event: Event): void {
        // While warning only the stay-signed-in action counts: page input might be a stray touch.
        if (phase !== 'active' || leaving) {
            return;
        }
        const at = now();
        if (event.type === 'mousemove') {
            if (at - lastMouseMove < MOUSEMOVE_THROTTLE_MS) {
                return;
            }
            lastMouseMove = at;
        }
        if (at - lastActivity >= ACTIVITY_THROTTLE_MS) {
            touch(at);
            update();
        }
        if (at - lastPing >= keepAliveMs) {
            ping();
        }
    }

    function onStorage(event: Event): void {
        const { key, newValue } = event as StorageEvent;
        if (key === endedKey && newValue !== null) {
            end('elsewhere');
        } else if (key === options.storageKey) {
            adopt(parseActivity(newValue));
            update();
        }
    }

    function listen(): void {
        const target = options.target ?? window;
        listening = target;
        // Capture, so a handler that stops propagation does not hide the activity.
        for (const type of ACTIVITY_EVENTS) {
            target.addEventListener(type, onActivity, { capture: true, passive: true });
        }
        target.addEventListener('storage', onStorage);
        timer = setInterval(tick, TICK_MS);
    }

    function teardown(): void {
        if (timer !== null) {
            clearInterval(timer);
            timer = null;
        }
        if (listening !== null) {
            for (const type of ACTIVITY_EVENTS) {
                listening.removeEventListener(type, onActivity, { capture: true });
            }
            listening.removeEventListener('storage', onStorage);
            listening = null;
        }
    }

    function start(lifetime: number): void {
        if (running()) {
            return;
        }
        const at = now();
        lifetimeMs = lifetime * unitMs;
        // start() follows the bootstrap's own request, which already kept the server alive.
        lastPing = at;
        lastActivity = 0;
        lastMouseMove = -Infinity;
        staying = false;
        leaving = false;
        // The question is forgotten where a session ends (`finish`, `stop`), not here: a start
        // only ever follows one of them.
        generation++;
        // Written directly: the update() below tells the subscribers, once (see `set`).
        reason = null;
        touch(at);
        adopt(readSharedActivity());
        phase = 'active';
        listen();
        update();
    }

    async function stayLoggedIn(): Promise<void> {
        if (!running() || leaving || staying) {
            return;
        }
        const keepAlive = options.keepAlive;
        if (!keepAlive) {
            const at = now();
            lastPing = at;
            touch(at);
            update();
            return;
        }
        staying = true;
        let minutes: KeepAliveResult;
        try {
            minutes = await keepAlive();
        } catch {
            minutes = null;
        } finally {
            staying = false;
        }
        if (!running() || leaving) {
            return;
        }
        if (minutes === 'unauthorized') {
            end('expired');
            return;
        }
        if (minutes === null) {
            // Not a 401: the session may well be alive. Stay in the warning so the user can retry.
            return;
        }
        const at = now();
        lifetimeMs = minutes * unitMs;
        lastPing = at;
        touch(at);
        update();
    }

    async function logoutNow(): Promise<void> {
        if (leaving) {
            return;
        }
        leaving = true;
        teardown();
        try {
            await options.logout?.();
        } catch {
            // Leaving anyway; the login page starts a fresh session.
        }
        announceLogout();
        options.signInAgain();
    }

    /** Ignored while leaving: that path ends (or redirects) by itself. */
    function end(why: SessionEndReason): void {
        if (!leaving) {
            finish(why);
        }
    }

    function finish(why: SessionEndReason): void {
        if (!running()) {
            return;
        }
        teardown();
        leaving = false;
        forgetQuestion();
        set({ phase: 'ended', reason: why, signedInAgain: false, confirming: false });
        if (why !== 'elsewhere') {
            write(endedKey, { reason: why, at: now() });
        }
    }

    function announceLogout(): void {
        write(endedKey, { reason: 'logout', at: now() });
    }

    function stop(): void {
        teardown();
        staying = false;
        leaving = false;
        generation++;
        forgetQuestion();
        set({ phase: 'stopped', reason: null, signedInAgain: false, confirming: false });
    }

    /**
     * Drops the question out, its clock and its retry wait, so the next session asks afresh; the
     * caller's own `set` clears `confirming` with the phase, in one notification.
     */
    function forgetQuestion(): void {
        asking = false;
        askAgainAt = 0;
        question++;
    }

    function reauthenticated(lifetime: number): void {
        start(lifetime);
        if (running()) set({ signedInAgain: true });
    }

    function acknowledge(): void {
        set({ signedInAgain: false });
    }

    return {
        get phase() {
            return phase;
        },
        get reason() {
            return reason;
        },
        get remainingMs() {
            return remainingMs;
        },
        get signedInAgain() {
            return signedInAgain;
        },
        get confirming() {
            return confirming;
        },
        subscribe,
        running,
        start,
        stayLoggedIn,
        logoutNow,
        end,
        announceLogout,
        signInAgain: () => options.signInAgain(),
        reauthenticated,
        acknowledge,
        stop,
    };
}

/** What `useSessionMonitor` returns: the monitor's five values at one moment. */
export interface SessionState {
    phase: SessionPhase;
    reason: SessionEndReason | null;
    remainingMs: number;
    /** The monitor's `signedInAgain`. */
    signedInAgain: boolean;
    /** The monitor's `confirming`. */
    confirming: boolean;
}

/**
 * The monitor's `phase`, `reason`, `remainingMs`, `signedInAgain` and `confirming`, read through
 * `useSyncExternalStore`, so a component re-renders when one of them changes and stops listening when it unmounts. The object
 * is the same one while none of the five changed. Starting and stopping the monitor stays the
 * application's: this hook only reads it.
 */
export function useSessionMonitor(monitor: SessionMonitor): SessionState {
    const readPhase = () => monitor.phase;
    const readReason = () => monitor.reason;
    const readRemaining = () => monitor.remainingMs;
    const phase = useSyncExternalStore(monitor.subscribe, readPhase, readPhase);
    const reason = useSyncExternalStore(monitor.subscribe, readReason, readReason);
    const remainingMs = useSyncExternalStore(monitor.subscribe, readRemaining, readRemaining);
    const readAgain = () => monitor.signedInAgain;
    const readConfirming = () => monitor.confirming;
    const signedInAgain = useSyncExternalStore(monitor.subscribe, readAgain, readAgain);
    const confirming = useSyncExternalStore(monitor.subscribe, readConfirming, readConfirming);

    return useMemo(
        () => ({ phase, reason, remainingMs, signedInAgain, confirming }),
        [phase, reason, remainingMs, signedInAgain, confirming],
    );
}
