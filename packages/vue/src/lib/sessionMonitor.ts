import { readonly, ref, type Ref } from 'vue';

/** Why a session ended; it picks the logged-out message. */
export type SessionEndReason = 'idle' | 'expired' | 'elsewhere';
export type SessionPhase = 'stopped' | 'active' | 'warning' | 'ended';
/**
 * What a keep-alive request answers: the session lifetime in minutes, 'unauthorized' when the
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
     * The keep-alive request: the lifetime in minutes; 'unauthorized' only for an HTTP 401; null
     * for any other failure. Only a 401 ends the session, anything else is retried later.
     */
    keepAlive: () => Promise<KeepAliveResult>;
    /** The logout request. Must not redirect; may throw (swallowed). */
    logout: () => Promise<void>;
    /** The application's way back to its sign-in page, e.g. a redirect with a return address. */
    signInAgain: () => void;
    /** Test seam, default Date.now. */
    now?: () => number;
    /** Test seam, default window.localStorage. */
    storage?: Pick<Storage, 'getItem' | 'setItem'>;
    /** Test seam: where activity and `storage` events are heard, default window. */
    target?: EventTarget;
}

export interface SessionMonitor {
    phase: Readonly<Ref<SessionPhase>>;
    reason: Readonly<Ref<SessionEndReason | null>>;
    /** Until the client deadline, ≥ 0. */
    remainingMs: Readonly<Ref<number>>;
    /** Phase is 'active' or 'warning'. Reactive: reads the phase. */
    running(): boolean;
    /** Idempotent while running. Counts as activity. */
    start(lifetimeMinutes: number): void;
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

/**
 * Ends an idle session on the client before the server does, keeping the server alive while the
 * user works. Tabs of one app share their last activity through localStorage, so a tab in the
 * background never logs out a user who is busy in another one.
 */
export function createSessionMonitor(options: SessionMonitorOptions): SessionMonitor {
    const now = options.now ?? Date.now;
    const endedKey = `${options.storageKey}.ended`;

    const phase = ref<SessionPhase>('stopped');
    const reason = ref<SessionEndReason | null>(null);
    const remainingMs = ref(0);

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

    function storage(): Pick<Storage, 'getItem' | 'setItem'> {
        return options.storage ?? window.localStorage;
    }

    function running(): boolean {
        return phase.value === 'active' || phase.value === 'warning';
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
        const left = Math.max(0, lastActivity + lifetimeMs - SESSION_MARGIN_MS - now());
        remainingMs.value = left;
        phase.value = left <= SESSION_WARNING_MS ? 'warning' : 'active';
        if (left === 0 && !staying) {
            void expire();
        }
    }

    function tick(): void {
        adopt(readSharedActivity());
        update();
    }

    async function expire(): Promise<void> {
        const mine = generation;
        leaving = true;
        teardown();
        try {
            await options.logout();
        } catch {
            // The server may already have ended it; the client ends either way.
        }
        if (generation === mine) {
            finish('idle');
        }
    }

    function ping(): void {
        lastPing = now();
        options.keepAlive().then(
            (minutes) => {
                if (minutes === 'unauthorized') {
                    end('expired');
                } else if (minutes !== null && running()) {
                    lifetimeMs = minutes * 60_000;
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
        if (phase.value !== 'active' || leaving) {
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
        if (at - lastPing >= SESSION_KEEPALIVE_MS) {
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

    function start(lifetimeMinutes: number): void {
        if (running()) {
            return;
        }
        const at = now();
        lifetimeMs = lifetimeMinutes * 60_000;
        // start() follows the bootstrap's own request, which already kept the server alive.
        lastPing = at;
        lastActivity = 0;
        lastMouseMove = -Infinity;
        staying = false;
        leaving = false;
        generation++;
        reason.value = null;
        touch(at);
        adopt(readSharedActivity());
        phase.value = 'active';
        listen();
        update();
    }

    async function stayLoggedIn(): Promise<void> {
        if (!running() || leaving || staying) {
            return;
        }
        staying = true;
        let minutes: KeepAliveResult;
        try {
            minutes = await options.keepAlive();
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
        lifetimeMs = minutes * 60_000;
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
            await options.logout();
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
        phase.value = 'ended';
        reason.value = why;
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
        phase.value = 'stopped';
        reason.value = null;
    }

    return {
        phase: readonly(phase),
        reason: readonly(reason),
        remainingMs: readonly(remainingMs),
        running,
        start,
        stayLoggedIn,
        logoutNow,
        end,
        announceLogout,
        signInAgain: () => options.signInAgain(),
        stop,
    };
}
