import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    SESSION_KEEPALIVE_MS,
    SESSION_MARGIN_MS,
    SESSION_WARNING_MS,
    createSessionMonitor,
    formatIdleRemaining,
    formatRemaining,
    useSessionMonitor,
    type SessionMonitor,
    type SessionMonitorOptions,
} from './sessionMonitor';

const KEY = 'brix.test.session';
const MINUTE = 60_000;

/**
 * One origin's localStorage, shared by any number of tabs. A write is delivered as a `storage`
 * event to every other tab, never to the writer — as browsers do.
 */
function sharedStorage() {
    const data = new Map<string, string>();
    const tabs: EventTarget[] = [];
    const writes: Array<[string, string]> = [];
    let deliver = true;

    return {
        data,
        tabs,
        writes,
        mute(): void {
            deliver = false;
        },
        storageFor(self: EventTarget) {
            return {
                getItem: (key: string): string | null => data.get(key) ?? null,
                setItem: (key: string, value: string): void => {
                    const oldValue = data.get(key) ?? null;
                    data.set(key, value);
                    writes.push([key, value]);
                    if (!deliver || oldValue === value) {
                        return;
                    }
                    for (const tab of tabs) {
                        if (tab !== self) {
                            tab.dispatchEvent(
                                new StorageEvent('storage', { key, oldValue, newValue: value }),
                            );
                        }
                    }
                },
            };
        },
    };
}

type Shared = ReturnType<typeof sharedStorage>;

interface Tab {
    monitor: SessionMonitor;
    keepAlive: ReturnType<typeof vi.fn<() => Promise<number | 'unauthorized' | null>>>;
    logout: ReturnType<typeof vi.fn<() => Promise<void>>>;
    signInAgain: ReturnType<typeof vi.fn<() => void>>;
    act(type?: string): void;
}

function openTab(shared: Shared, storage?: Pick<Storage, 'getItem' | 'setItem'>): Tab {
    const target = new EventTarget();
    shared.tabs.push(target);
    const keepAlive = vi.fn<() => Promise<number | 'unauthorized' | null>>(async () => 120);
    const logout = vi.fn<() => Promise<void>>(async () => {});
    const signInAgain = vi.fn<() => void>();
    const monitor = createSessionMonitor({
        storageKey: KEY,
        keepAlive,
        logout,
        signInAgain,
        storage: storage ?? shared.storageFor(target),
        target,
    });
    monitors.push(monitor);

    return {
        monitor,
        keepAlive,
        logout,
        signInAgain,
        act: (type = 'keydown') => target.dispatchEvent(new Event(type)),
    };
}

let monitors: SessionMonitor[] = [];

/** Lets every pending promise settle: a real macrotask, because only the interval and the clock are faked. */
async function flushPromises(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
}

/** Moves the clock in 1 s steps so every tick runs, then lets pending promises settle. */
async function advance(ms: number): Promise<void> {
    vi.advanceTimersByTime(ms);
    await flushPromises();
}

beforeEach(() => {
    monitors = [];
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-11-02T08:00:00Z'));
});

afterEach(() => {
    monitors.forEach((monitor) => monitor.stop());
    vi.useRealTimers();
});

describe('formatRemaining', () => {
    it.each([
        [7_182_000, '1:59:42'],
        [3_600_000, '1:00:00'],
        [254_000, '4:14'],
        [59_000, '0:59'],
        [0, '0:00'],
        [-5_000, '0:00'],
    ])('formats %i ms as %s', (ms, expected) => {
        expect(formatRemaining(ms)).toBe(expected);
    });
});

describe('formatIdleRemaining', () => {
    it.each([
        [7_182_000, { value: 120, unit: 'minutes' }],
        [3_540_000, { value: 59, unit: 'minutes' }],
        [150_000, { value: 3, unit: 'minutes' }],
        [60_000, { value: 1, unit: 'minutes' }],
        [59_999, { value: 60, unit: 'seconds' }],
        [59_000, { value: 59, unit: 'seconds' }],
        [1_200, { value: 2, unit: 'seconds' }],
        [0, { value: 0, unit: 'seconds' }],
        [-5_000, { value: 0, unit: 'seconds' }],
    ])('splits %i ms into %o', (ms, expected) => {
        expect(formatIdleRemaining(ms)).toEqual(expected);
    });
});

describe('createSessionMonitor, one tab', () => {
    it('counts down from lifetime minus margin', async () => {
        const { monitor } = openTab(sharedStorage());

        expect(monitor.phase).toBe('stopped');
        expect(monitor.running()).toBe(false);

        monitor.start(120);
        expect(monitor.phase).toBe('active');
        expect(monitor.running()).toBe(true);
        expect(monitor.remainingMs).toBe(120 * MINUTE - SESSION_MARGIN_MS);
        expect(monitor.remainingMs).toBe(7_140_000);

        await advance(3_000);
        expect(monitor.remainingMs).toBe(7_137_000);
    });

    it('is idempotent on start', async () => {
        const { monitor } = openTab(sharedStorage());
        monitor.start(120);
        await advance(10_000);

        monitor.start(120);

        expect(monitor.remainingMs).toBe(7_130_000);
    });

    it('activity resets the deadline', async () => {
        const { monitor, act } = openTab(sharedStorage());
        monitor.start(120);
        await advance(10 * MINUTE);
        expect(monitor.remainingMs).toBe(7_140_000 - 10 * MINUTE);

        act('pointerdown');
        expect(monitor.remainingMs).toBe(7_140_000);

        await advance(5 * MINUTE);
        act('wheel');
        expect(monitor.remainingMs).toBe(7_140_000);

        await advance(5 * MINUTE);
        act('touchstart');
        expect(monitor.remainingMs).toBe(7_140_000);
    });

    it('handles mousemove at most once per 5 seconds', async () => {
        const { monitor, act } = openTab(sharedStorage());
        monitor.start(120);
        await advance(10_000);

        act('mousemove');
        expect(monitor.remainingMs).toBe(7_140_000);

        await advance(2_000);
        act('mousemove');
        expect(monitor.remainingMs).toBe(7_138_000);

        await advance(3_000);
        act('mousemove');
        expect(monitor.remainingMs).toBe(7_140_000);
    });

    it('warns at 2 minutes', async () => {
        const { monitor } = openTab(sharedStorage());
        monitor.start(10); // 540 000 ms on the clock

        await advance(540_000 - SESSION_WARNING_MS - 1_000);
        expect(monitor.phase).toBe('active');
        expect(monitor.remainingMs).toBe(121_000);

        await advance(1_000);
        expect(monitor.phase).toBe('warning');
        expect(monitor.remainingMs).toBe(SESSION_WARNING_MS);
        expect(monitor.running()).toBe(true);
    });

    it('ignores page activity while warning', async () => {
        const { monitor, act, keepAlive } = openTab(sharedStorage());
        monitor.start(10);
        await advance(450_000);
        expect(monitor.phase).toBe('warning');

        act('keydown');
        act('pointerdown');
        act('mousemove');
        await advance(1_000);

        expect(monitor.phase).toBe('warning');
        expect(monitor.remainingMs).toBe(89_000);
        expect(keepAlive).not.toHaveBeenCalled();
    });

    it('at zero logs out then ends with idle', async () => {
        const { monitor, logout, signInAgain } = openTab(sharedStorage());
        const phaseAtLogout: string[] = [];
        logout.mockImplementation(async () => {
            phaseAtLogout.push(monitor.phase);
        });
        monitor.start(10);

        await advance(539_000);
        expect(logout).not.toHaveBeenCalled();

        await advance(1_000);
        expect(logout).toHaveBeenCalledTimes(1);
        expect(phaseAtLogout).toEqual(['warning']);
        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('idle');
        expect(monitor.remainingMs).toBe(0);
        expect(monitor.running()).toBe(false);
        expect(signInAgain).not.toHaveBeenCalled();

        await advance(10_000);
        expect(logout).toHaveBeenCalledTimes(1);
    });

    it('logout failure still ends with idle', async () => {
        const { monitor, logout } = openTab(sharedStorage());
        logout.mockRejectedValue(new Error('network'));
        monitor.start(10);

        await advance(540_000);

        expect(logout).toHaveBeenCalledTimes(1);
        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('idle');
    });

    // The app's logout goes through its API client, whose 401 handler ends a running monitor.
    it('a 401 from the logout at zero still ends with idle', async () => {
        const { monitor, logout } = openTab(sharedStorage());
        logout.mockImplementation(async () => {
            monitor.end('expired');
        });
        monitor.start(10);

        await advance(540_000);

        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('idle');
    });

    it('a 401 from the sign-out button does not open the logged-out dialog', async () => {
        const { monitor, logout, signInAgain } = openTab(sharedStorage());
        logout.mockImplementation(async () => {
            monitor.end('expired');
        });
        monitor.start(10);
        await advance(450_000);

        await monitor.logoutNow();

        expect(monitor.phase).not.toBe('ended');
        expect(monitor.reason).toBeNull();
        expect(signInAgain).toHaveBeenCalledTimes(1);
    });

    it('keeps the server alive while active', async () => {
        const { monitor, act, keepAlive } = openTab(sharedStorage());
        const pings: number[] = [];
        keepAlive.mockImplementation(async () => {
            pings.push(Date.now());
            return 120;
        });
        monitor.start(120);
        let lowest = monitor.remainingMs;

        // 30 minutes of typing, a key every 10 s, nothing else calls the server.
        for (let i = 0; i < 180; i++) {
            await advance(10_000);
            lowest = Math.min(lowest, monitor.remainingMs);
            act('keydown');
        }

        expect(pings.length).toBeGreaterThanOrEqual(29);
        expect(pings.length).toBeLessThanOrEqual(31);
        for (let i = 1; i < pings.length; i++) {
            expect(pings[i]! - pings[i - 1]!).toBeGreaterThanOrEqual(SESSION_KEEPALIVE_MS);
        }
        expect(lowest).toBeGreaterThanOrEqual(7_140_000 - 10_000);
        expect(monitor.phase).toBe('active');
    });

    it('a keep-alive ping that fails for another reason than a 401 keeps the session going', async () => {
        const { monitor, act, keepAlive } = openTab(sharedStorage());
        keepAlive.mockResolvedValue(null);
        monitor.start(120);

        await advance(SESSION_KEEPALIVE_MS);
        act('keydown');
        await flushPromises();

        expect(keepAlive).toHaveBeenCalledTimes(1);
        expect(monitor.phase).toBe('active');
        expect(monitor.reason).toBeNull();
    });

    it('a keep-alive ping that throws keeps the session going', async () => {
        const { monitor, act, keepAlive } = openTab(sharedStorage());
        keepAlive.mockRejectedValue(new TypeError('Failed to fetch'));
        monitor.start(120);

        await advance(SESSION_KEEPALIVE_MS);
        act('keydown');
        await flushPromises();

        expect(monitor.phase).toBe('active');
    });

    it('a keep-alive ping answered with a 401 ends with expired', async () => {
        const { monitor, act, keepAlive } = openTab(sharedStorage());
        keepAlive.mockResolvedValue('unauthorized');
        monitor.start(120);

        await advance(SESSION_KEEPALIVE_MS);
        act('keydown');
        await flushPromises();

        expect(keepAlive).toHaveBeenCalledTimes(1);
        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('expired');
    });

    it('stayLoggedIn pings the server and returns to active', async () => {
        const { monitor, keepAlive } = openTab(sharedStorage());
        monitor.start(10);
        await advance(450_000);
        expect(monitor.phase).toBe('warning');

        await monitor.stayLoggedIn();

        expect(keepAlive).toHaveBeenCalledTimes(1);
        expect(monitor.phase).toBe('active');
        // The ping answers with the server's lifetime (120 min), which the clock takes over.
        expect(monitor.remainingMs).toBe(7_140_000);
    });

    it('stayLoggedIn with a ping answered by a 401 ends with expired', async () => {
        const { monitor, keepAlive } = openTab(sharedStorage());
        keepAlive.mockResolvedValue('unauthorized');
        monitor.start(10);
        await advance(450_000);

        await monitor.stayLoggedIn();

        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('expired');
    });

    it('stayLoggedIn with any other failed ping stays in the warning so the user can retry', async () => {
        const { monitor, keepAlive } = openTab(sharedStorage());
        keepAlive.mockResolvedValueOnce(null);
        monitor.start(10);
        await advance(450_000);
        expect(monitor.phase).toBe('warning');

        await monitor.stayLoggedIn();

        expect(monitor.phase).toBe('warning');
        expect(monitor.reason).toBeNull();

        await monitor.stayLoggedIn();

        expect(keepAlive).toHaveBeenCalledTimes(2);
        expect(monitor.phase).toBe('active');
    });

    it('stayLoggedIn with a throwing ping stays in the warning', async () => {
        const { monitor, keepAlive } = openTab(sharedStorage());
        keepAlive.mockRejectedValueOnce(new TypeError('Failed to fetch'));
        monitor.start(10);
        await advance(450_000);

        await monitor.stayLoggedIn();

        expect(monitor.phase).toBe('warning');
    });

    it('does not let a logout in flight end a session started after it', async () => {
        const { monitor, logout } = openTab(sharedStorage());
        let finishLogout: () => void = () => {};
        logout.mockImplementationOnce(
            () => new Promise<void>((resolve) => (finishLogout = resolve)),
        );
        monitor.start(10);
        await advance(540_000);
        expect(logout).toHaveBeenCalledTimes(1);
        // Still waiting for the logout: the phase has not left 'warning' yet.
        expect(monitor.phase).toBe('warning');

        // A re-authentication: the old session is stopped and a new one begins meanwhile.
        monitor.stop();
        monitor.start(10);
        expect(monitor.phase).toBe('active');

        finishLogout();
        await flushPromises();

        expect(monitor.phase).toBe('active');
        expect(monitor.reason).toBeNull();
    });

    it('does not log out at zero while a stay request is still on its way', async () => {
        const { monitor, keepAlive, logout } = openTab(sharedStorage());
        let answer: (minutes: number | null) => void = () => {};
        keepAlive.mockImplementation(
            () => new Promise<number | null>((resolve) => (answer = resolve)),
        );
        monitor.start(10);
        await advance(538_000);

        const staying = monitor.stayLoggedIn();
        await advance(5_000);
        expect(logout).not.toHaveBeenCalled();

        answer(10);
        await staying;
        expect(monitor.phase).toBe('active');
        expect(monitor.remainingMs).toBe(540_000);
    });

    it('logoutNow logs out, tells the other tabs, then signs in again', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        const order: string[] = [];
        a.logout.mockImplementation(async () => {
            order.push('logout');
        });
        a.signInAgain.mockImplementation(() => {
            order.push(`signIn:${b.monitor.phase}`);
        });
        a.monitor.start(10);
        b.monitor.start(10);
        await advance(450_000);

        await a.monitor.logoutNow();

        expect(order).toEqual(['logout', 'signIn:ended']);
        expect(b.monitor.reason).toBe('elsewhere');

        // The page is leaving; the countdown must not log out a second time behind it.
        await advance(120_000);
        expect(a.logout).toHaveBeenCalledTimes(1);
    });

    it('signInAgain hands over to the app', () => {
        const { monitor, signInAgain } = openTab(sharedStorage());

        monitor.signInAgain();

        expect(signInAgain).toHaveBeenCalledTimes(1);
    });

    it('end stops ticking and listening', async () => {
        const { monitor, act, keepAlive } = openTab(sharedStorage());
        monitor.start(120);
        await advance(2 * MINUTE);

        monitor.end('expired');
        const frozen = monitor.remainingMs;
        act('keydown');
        await advance(10_000);

        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('expired');
        expect(monitor.remainingMs).toBe(frozen);
        expect(keepAlive).not.toHaveBeenCalled();
    });

    it('end does nothing unless the monitor runs', () => {
        const shared = sharedStorage();
        const { monitor } = openTab(shared);

        monitor.end('expired');

        expect(monitor.phase).toBe('stopped');
        expect(monitor.reason).toBeNull();
        expect(shared.data.has(`${KEY}.ended`)).toBe(false);
    });

    it('stop removes everything', async () => {
        const { monitor, act, logout } = openTab(sharedStorage());
        monitor.start(10);
        await advance(MINUTE);

        monitor.stop();
        act('keydown');
        await advance(10 * MINUTE);

        expect(monitor.phase).toBe('stopped');
        expect(monitor.running()).toBe(false);
        expect(logout).not.toHaveBeenCalled();
    });

    it('can start again after it ended', async () => {
        const { monitor } = openTab(sharedStorage());
        monitor.start(10);
        monitor.end('expired');

        monitor.start(10);

        expect(monitor.phase).toBe('active');
        expect(monitor.reason).toBeNull();
        expect(monitor.remainingMs).toBe(540_000);
    });

    // The Vue monitor's running() is reactive because it reads a ref. Here it is a plain read of
    // the phase, and a subscriber is what is told when the answer may have changed.
    it('running() is a plain read that a subscriber is told about', async () => {
        const { monitor } = openTab(sharedStorage());
        const seen: boolean[] = [];
        monitor.subscribe(() => seen.push(monitor.running()));
        expect(monitor.running()).toBe(false);

        monitor.start(10);
        expect(monitor.running()).toBe(true);

        monitor.end('idle');
        expect(monitor.running()).toBe(false);
        expect(seen).toContain(true);
        expect(seen.at(-1)).toBe(false);
    });

    it('localStorage throwing still works in one tab', async () => {
        const broken = {
            getItem: (): string | null => {
                throw new DOMException('denied', 'SecurityError');
            },
            setItem: (): void => {
                throw new DOMException('full', 'QuotaExceededError');
            },
        };
        const { monitor, act, logout, keepAlive } = openTab(sharedStorage(), broken);
        keepAlive.mockResolvedValue(10);

        monitor.start(10);
        expect(monitor.remainingMs).toBe(540_000);

        await advance(MINUTE);
        act('keydown');
        expect(monitor.remainingMs).toBe(540_000);

        await advance(420_000);
        expect(monitor.phase).toBe('warning');

        await advance(SESSION_WARNING_MS);
        expect(logout).toHaveBeenCalledTimes(1);
        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('idle');
    });

    it('stores the last activity as JSON under the storage key', async () => {
        const shared = sharedStorage();
        const { monitor, act } = openTab(shared);
        monitor.start(120);
        await advance(MINUTE);

        act('keydown');

        expect(JSON.parse(shared.data.get(KEY)!)).toEqual({ activity: Date.now() });
    });
});

describe('createSessionMonitor, two tabs', () => {
    it('activity in A keeps B active past A’s original deadline', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(10);
        b.monitor.start(10);

        await advance(5 * MINUTE);
        a.act('keydown');

        await advance(5 * MINUTE); // 10 min in, past the original 9 min deadline
        expect(b.monitor.phase).toBe('active');
        expect(b.monitor.remainingMs).toBe(4 * MINUTE);
        expect(b.logout).not.toHaveBeenCalled();
        expect(a.logout).not.toHaveBeenCalled();
    });

    it('B in warning returns to active when A sees activity', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(120);
        b.monitor.start(10);
        await advance(450_000);
        expect(b.monitor.phase).toBe('warning');
        expect(a.monitor.phase).toBe('active');

        a.act('keydown');

        expect(b.monitor.phase).toBe('active');
        expect(b.monitor.remainingMs).toBe(540_000);
    });

    it('B in warning returns to active when A stays logged in', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(10);
        b.monitor.start(10);
        await advance(450_000);
        expect(b.monitor.phase).toBe('warning');

        await a.monitor.stayLoggedIn();

        expect(b.monitor.phase).toBe('active');
    });

    it('B picks up A’s activity on its own tick when no storage event arrives', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(10);
        b.monitor.start(10);
        shared.mute();

        await advance(5 * MINUTE);
        a.act('keydown');
        expect(b.monitor.remainingMs).toBe(4 * MINUTE);

        await advance(1_000);
        expect(b.monitor.remainingMs).toBe(540_000 - 1_000);
    });

    it('end(idle) in A ends B with elsewhere, and B does not re-announce', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(120);
        b.monitor.start(120);

        a.monitor.end('idle');

        expect(b.monitor.phase).toBe('ended');
        expect(b.monitor.reason).toBe('elsewhere');
        expect(b.logout).not.toHaveBeenCalled();
        const announcements = shared.writes.filter(([key]) => key === `${KEY}.ended`);
        expect(announcements).toHaveLength(1);
        expect(JSON.parse(announcements[0]![1])).toEqual({ reason: 'idle', at: Date.now() });
    });

    it('announceLogout in A ends B with elsewhere', () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(120);
        b.monitor.start(120);

        a.monitor.announceLogout();

        expect(b.monitor.phase).toBe('ended');
        expect(b.monitor.reason).toBe('elsewhere');
        expect(a.monitor.phase).toBe('active');
        expect(shared.writes.filter(([key]) => key === `${KEY}.ended`)).toHaveLength(1);
    });

    it('both tabs reaching zero end with idle even when the second logout is a 401', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        // A's logout invalidates the session first; B's then answers 401.
        b.logout.mockImplementation(async () => {
            b.monitor.end('expired');
        });
        a.monitor.start(10);
        b.monitor.start(10);

        await advance(540_000);

        expect(a.logout).toHaveBeenCalledTimes(1);
        expect(b.logout).toHaveBeenCalledTimes(1);
        expect(a.monitor.reason).toBe('idle');
        expect(b.monitor.reason).toBe('idle');
    });

    it('a timed-out tab ends the others', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        const b = openTab(shared);
        a.monitor.start(10);
        await advance(30_000);
        b.monitor.start(120); // opening B counts as activity; on its own B would last 2 hours

        await advance(540_000);

        expect(a.monitor.reason).toBe('idle');
        expect(b.monitor.reason).toBe('elsewhere');
    });

    describe('a stored value that is not a usable activity', () => {
        /**
         * Another tab's event, with the clock moved one second and no tick to catch up: only
         * the handler's own recomputation can show the second as spent, and a handler that
         * threw would leave the old figure (a listener's exception never reaches the caller).
         */
        function deliver(shared: Shared, raw: string): void {
            vi.setSystemTime(Date.now() + 1_000);
            shared.tabs[0]!.dispatchEvent(
                new StorageEvent('storage', { key: KEY, oldValue: null, newValue: raw }),
            );
        }

        it('ignores a body that is not JSON and keeps counting down to the real deadline', async () => {
            const shared = sharedStorage();
            const a = openTab(shared);
            a.monitor.start(10);

            deliver(shared, 'not json {');

            expect(a.monitor.remainingMs).toBe(540_000 - 1_000);

            // Its own tick reads the same body from storage.
            shared.data.set(KEY, 'not json {');
            await advance(1_000);

            expect(a.monitor.phase).toBe('active');
            expect(a.monitor.remainingMs).toBe(540_000 - 2_000);

            await advance(540_000);

            expect(a.logout).toHaveBeenCalledTimes(1);
            expect(a.monitor.reason).toBe('idle');
        });

        it('ignores an activity that is not finite instead of never ending the session', async () => {
            const shared = sharedStorage();
            const a = openTab(shared);
            a.monitor.start(10);

            // 1e999 is valid JSON and parses to Infinity: adopted, the time left would be
            // Infinity, every comparison false, and the session would never warn or end.
            deliver(shared, '{"activity":1e999}');

            expect(a.monitor.remainingMs).toBe(540_000 - 1_000);

            shared.data.set(KEY, '{"activity":1e999}');
            await advance(1_000);

            expect(a.monitor.remainingMs).toBe(540_000 - 2_000);

            await advance(540_000);

            expect(a.logout).toHaveBeenCalledTimes(1);
            expect(a.monitor.reason).toBe('idle');
        });
    });
});

// What the Vue monitor holds in three refs is held here in closure variables that tell their
// subscribers when one of them changes, and only then.
describe('createSessionMonitor, as a store', () => {
    it('tells a subscriber once per change and never for a write of the same value', async () => {
        const { monitor } = openTab(sharedStorage());
        const listener = vi.fn();
        monitor.subscribe(listener);

        monitor.start(10);
        const afterStart = listener.mock.calls.length;
        expect(afterStart).toBeGreaterThan(0);

        // A tick that moves the clock moves remainingMs: one notice per tick.
        await advance(1_000);
        expect(listener).toHaveBeenCalledTimes(afterStart + 1);

        // A second start is ignored and changes nothing.
        monitor.start(10);
        expect(listener).toHaveBeenCalledTimes(afterStart + 1);
    });

    it('tells nobody when a write leaves all three values as they were', async () => {
        const shared = sharedStorage();
        const { monitor } = openTab(shared);
        monitor.start(10);
        await advance(2_000);
        const listener = vi.fn();
        monitor.subscribe(listener);

        // Another tab's older activity, at the same instant: the handler recomputes the clock and
        // the phase, and both come out as they already are.
        shared.tabs[0]!.dispatchEvent(
            new StorageEvent('storage', {
                key: KEY,
                oldValue: null,
                newValue: JSON.stringify({ activity: Date.now() - MINUTE }),
            }),
        );

        expect(monitor.remainingMs).toBe(538_000);
        expect(listener).not.toHaveBeenCalled();
    });

    it('a subscriber that throws does not stop an end from reaching the other tabs', () => {
        // jsdom has no `reportError`; the stub stands in for the platform's.
        const reported = vi.fn();
        vi.stubGlobal('reportError', reported);
        let unsubscribe = (): void => {};
        try {
            const shared = sharedStorage();
            const a = openTab(shared);
            const b = openTab(shared);
            a.monitor.start(120);
            b.monitor.start(120);
            const boom = new Error('subscriber');
            unsubscribe = a.monitor.subscribe(() => {
                throw boom;
            });
            const after = vi.fn();
            a.monitor.subscribe(after);

            a.monitor.end('idle');

            expect([a.monitor.phase, a.monitor.reason]).toEqual(['ended', 'idle']);
            expect([b.monitor.phase, b.monitor.reason]).toEqual(['ended', 'elsewhere']);
            expect(after).toHaveBeenCalledTimes(1);
            expect(reported).toHaveBeenCalledWith(boom);
        } finally {
            // The teardown stops every monitor, which would call it again with the stub gone,
            // and the stub is restored even when an assertion above fails.
            unsubscribe();
            vi.unstubAllGlobals();
        }
    });

    it('tells a subscriber of a start after an end, though the clock reads the same', async () => {
        const { monitor } = openTab(sharedStorage());
        monitor.start(10);
        monitor.end('expired');
        expect(monitor.remainingMs).toBe(540_000);
        const listener = vi.fn(() => [monitor.phase, monitor.reason, monitor.remainingMs]);
        monitor.subscribe(listener);

        monitor.start(10);

        expect(listener).toHaveBeenCalledTimes(1);
        expect(listener.mock.results[0]!.value).toEqual(['active', null, 540_000]);
    });

    it('stops telling a subscriber once it unsubscribes', async () => {
        const { monitor } = openTab(sharedStorage());
        const listener = vi.fn();
        const unsubscribe = monitor.subscribe(listener);
        monitor.start(10);
        const before = listener.mock.calls.length;

        unsubscribe();
        await advance(5_000);
        monitor.end('expired');

        expect(listener).toHaveBeenCalledTimes(before);
    });

    it('reads phase, reason and remainingMs at any time, with no subscriber at all', async () => {
        const { monitor } = openTab(sharedStorage());
        expect([monitor.phase, monitor.reason, monitor.remainingMs]).toEqual(['stopped', null, 0]);

        monitor.start(10);
        await advance(2_000);
        expect([monitor.phase, monitor.reason, monitor.remainingMs]).toEqual([
            'active',
            null,
            538_000,
        ]);

        monitor.end('expired');
        expect([monitor.phase, monitor.reason]).toEqual(['ended', 'expired']);
    });
});

describe('useSessionMonitor', () => {
    it('reads the five values and follows them, under StrictMode', async () => {
        const { monitor } = openTab(sharedStorage());
        const { result } = renderHook(() => useSessionMonitor(monitor), {
            reactStrictMode: true,
        });
        expect(result.current).toEqual({
            ...{ phase: 'stopped', reason: null, remainingMs: 0 },
            signedInAgain: false,
            confirming: false,
        });

        act(() => monitor.start(10));
        expect(result.current).toEqual({
            ...{ phase: 'active', reason: null, remainingMs: 540_000 },
            signedInAgain: false,
            confirming: false,
        });

        await act(async () => {
            await advance(420_000);
        });
        expect(result.current.phase).toBe('warning');
        expect(result.current.remainingMs).toBe(120_000);

        act(() => monitor.end('expired'));
        expect(result.current).toEqual({
            ...{ phase: 'ended', reason: 'expired', remainingMs: 120_000 },
            signedInAgain: false,
            confirming: false,
        });
    });

    it('returns the same object while nothing changed', () => {
        const { monitor } = openTab(sharedStorage());
        const { result, rerender } = renderHook(() => useSessionMonitor(monitor));
        const first = result.current;

        rerender();

        expect(result.current).toBe(first);
    });

    it('unsubscribes on unmount, StrictMode double mount included', async () => {
        const { monitor } = openTab(sharedStorage());
        const subscribe = monitor.subscribe;
        let live = 0;
        const counted: SessionMonitor = Object.create(monitor, {
            subscribe: {
                value: (listener: () => void) => {
                    live += 1;
                    const stop = subscribe(listener);
                    return () => {
                        live -= 1;
                        stop();
                    };
                },
            },
        });
        let renders = 0;
        const { unmount } = renderHook(
            () => {
                renders += 1;
                return useSessionMonitor(counted);
            },
            { reactStrictMode: true },
        );
        expect(live).toBeGreaterThan(0);

        unmount();
        expect(live).toBe(0);
        const rendered = renders;

        monitor.start(10);
        await advance(540_000);

        expect(monitor.phase).toBe('ended');
        expect(renders).toBe(rendered);
    });
});

// REVIEW FOCUS 2: a session that ends in another tab, or a clock that jumps. Both end with the
// reason and the phase the Vue monitor ends with.
describe('createSessionMonitor, a session ended elsewhere or a clock that jumped', () => {
    it('ends with elsewhere on a storage event announcing the end, and announces nothing back', () => {
        const shared = sharedStorage();
        const { monitor, logout } = openTab(shared);
        monitor.start(120);

        shared.tabs[0]!.dispatchEvent(
            new StorageEvent('storage', {
                key: `${KEY}.ended`,
                oldValue: null,
                newValue: JSON.stringify({ reason: 'logout', at: Date.now() }),
            }),
        );

        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('elsewhere');
        expect(monitor.running()).toBe(false);
        expect(logout).not.toHaveBeenCalled();
        expect(shared.writes.filter(([key]) => key === `${KEY}.ended`)).toEqual([]);
    });

    it('ignores a storage event that clears the end key', () => {
        const shared = sharedStorage();
        const { monitor } = openTab(shared);
        monitor.start(120);

        shared.tabs[0]!.dispatchEvent(
            new StorageEvent('storage', { key: `${KEY}.ended`, oldValue: '{}', newValue: null }),
        );

        expect(monitor.phase).toBe('active');
    });

    it('a deadline already past when the tab wakes logs out once and ends with idle', async () => {
        const { monitor, logout, signInAgain } = openTab(sharedStorage());
        monitor.start(10);
        await advance(1_000);

        // A suspended tab: the wall clock moves an hour while no interval runs.
        vi.setSystemTime(Date.now() + 60 * MINUTE);
        expect(monitor.phase).toBe('active');

        await advance(1_000);

        expect(logout).toHaveBeenCalledTimes(1);
        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('idle');
        expect(monitor.remainingMs).toBe(0);
        expect(signInAgain).not.toHaveBeenCalled();

        await advance(10_000);
        expect(logout).toHaveBeenCalledTimes(1);
    });

    it('a wake past the deadline with the other tab’s activity still in time stays active', async () => {
        const shared = sharedStorage();
        const a = openTab(shared);
        a.monitor.start(10);
        shared.mute();

        vi.setSystemTime(Date.now() + 60 * MINUTE);
        // Another tab was busy until a minute ago, and its write reached storage while this one slept.
        shared.data.set(KEY, JSON.stringify({ activity: Date.now() - MINUTE }));
        await advance(1_000);

        expect(a.monitor.phase).toBe('active');
        expect(a.monitor.remainingMs).toBe(540_000 - MINUTE - 1_000);
        expect(a.logout).not.toHaveBeenCalled();
    });

    it('a storage event that arrives after the end changes nothing', () => {
        const shared = sharedStorage();
        const { monitor } = openTab(shared);
        monitor.start(120);
        monitor.end('expired');

        shared.tabs[0]!.dispatchEvent(
            new StorageEvent('storage', { key: `${KEY}.ended`, oldValue: null, newValue: '{}' }),
        );

        expect(monitor.reason).toBe('expired');
    });
});

describe('createSessionMonitor, timings and optional requests', () => {
    /** One tab with options of its own; the requests are left out unless given. */
    function tabWith(options: Partial<SessionMonitorOptions>) {
        const shared = sharedStorage();
        const target = new EventTarget();
        shared.tabs.push(target);
        const storage = shared.storageFor(target);
        const setItem = vi.spyOn(storage, 'setItem');
        const monitor = createSessionMonitor({
            storageKey: KEY,
            signInAgain: () => undefined,
            storage,
            target,
            ...options,
        });
        monitors.push(monitor);
        return { monitor, setItem, act: () => target.dispatchEvent(new Event('keydown')) };
    }

    it('keeps today’s timings without options', async () => {
        const { monitor } = tabWith({ keepAlive: async () => 120, logout: async () => {} });
        monitor.start(10);
        expect(monitor.remainingMs).toBe(10 * MINUTE - SESSION_MARGIN_MS);
        await advance(10 * MINUTE - SESSION_MARGIN_MS - SESSION_WARNING_MS - 1_000);
        expect(monitor.phase).toBe('active');
        await advance(1_000);
        expect(monitor.phase).toBe('warning');
    });

    it('warns and gives up at the given windows', async () => {
        const logout = vi.fn(async () => {});
        const { monitor } = tabWith({
            logout,
            warningMs: 10_000,
            marginMs: 0,
            lifetimeUnit: 'seconds',
        });
        monitor.start(60);
        expect(monitor.remainingMs).toBe(60_000);
        await advance(49_000);
        expect(monitor.phase).toBe('active');
        await advance(1_000);
        expect(monitor.phase).toBe('warning');
        await advance(9_000);
        expect(logout).not.toHaveBeenCalled();
        await advance(1_000);
        expect(logout).toHaveBeenCalledOnce();
        expect(monitor.reason).toBe('idle');
    });

    it('clamps keepAliveMs to the margin', async () => {
        const keepAlive = vi.fn(async () => 120);
        const { monitor, act } = tabWith({ keepAlive, marginMs: 10_000, keepAliveMs: 60_000 });
        monitor.start(120);
        await advance(10_000);
        act();
        await flushPromises();
        expect(keepAlive).toHaveBeenCalledOnce();
    });

    // Fails if: a margin of 0 clamps the ping interval to 0, and every activity event, outside the
    // one-second activity throttle, sends a keep-alive request.
    it('pings at most once a second when the margin is 0', async () => {
        const keepAlive = vi.fn(async () => 120);
        const { monitor, act } = tabWith({ keepAlive, marginMs: 0 });
        monitor.start(120);
        await advance(1_000);
        act();
        act();
        act();
        await flushPromises();
        expect(keepAlive).toHaveBeenCalledOnce();
        await advance(1_000);
        act();
        await flushPromises();
        expect(keepAlive).toHaveBeenCalledTimes(2);
    });

    it('falls back on a negative timing', async () => {
        const { monitor } = tabWith({
            warningMs: -1,
            marginMs: Number.NaN,
            keepAliveMs: Number.POSITIVE_INFINITY,
        });
        monitor.start(10);
        expect(monitor.remainingMs).toBe(10 * MINUTE - SESSION_MARGIN_MS);
        await advance(10 * MINUTE - SESSION_MARGIN_MS - SESSION_WARNING_MS);
        expect(monitor.phase).toBe('warning');
    });

    it('counts keepAlive’s answer in the given unit', async () => {
        const { monitor, act } = tabWith({
            keepAlive: async () => 90,
            lifetimeUnit: 'seconds',
            warningMs: 10_000,
            marginMs: 0,
            keepAliveMs: 0,
        });
        monitor.start(60);
        await advance(1_000);
        act();
        await flushPromises();
        expect(monitor.remainingMs).toBe(90_000);
    });

    it('runs without keepAlive', async () => {
        const { monitor, act } = tabWith({});
        monitor.start(10);
        await advance(60_000);
        act();
        expect(monitor.remainingMs).toBe(10 * MINUTE - SESSION_MARGIN_MS);
        await advance(10 * MINUTE - SESSION_MARGIN_MS - SESSION_WARNING_MS);
        expect(monitor.phase).toBe('warning');
        await monitor.stayLoggedIn();
        expect(monitor.phase).toBe('active');
        expect(monitor.remainingMs).toBe(10 * MINUTE - SESSION_MARGIN_MS);
    });

    it('runs without logout', async () => {
        const { monitor } = tabWith({});
        monitor.start(10);
        await advance(10 * MINUTE - SESSION_MARGIN_MS);
        expect(monitor.phase).toBe('ended');
        expect(monitor.reason).toBe('idle');
    });

    describe('confirmExpiry', () => {
        function asking() {
            const answers: Array<{
                resolve: (answer: 'alive' | 'expired') => void;
                reject: (error: unknown) => void;
            }> = [];
            const confirmExpiry = vi.fn(
                () =>
                    new Promise<'alive' | 'expired'>((resolve, reject) => {
                        answers.push({ resolve, reject });
                    }),
            );
            const logout = vi.fn(async () => {});
            const tab = tabWith({ confirmExpiry, logout });
            tab.monitor.start(10);
            return { ...tab, confirmExpiry, logout, answers };
        }
        const zero = () => advance(10 * MINUTE - SESSION_MARGIN_MS);

        it('is confirming while the question is out', async () => {
            const { monitor, answers } = asking();
            expect(monitor.confirming).toBe(false);
            await zero();
            expect(monitor.confirming).toBe(true);
            answers[0]!.resolve('alive');
            await flushPromises();
            expect(monitor.confirming).toBe(false);
            await zero();
            expect(monitor.confirming).toBe(true);
            answers[1]!.reject(new Error('offline'));
            await flushPromises();
            expect(monitor.confirming).toBe(false);
        });

        it('sets and clears signedInAgain', async () => {
            const { monitor, answers } = asking();
            await zero();
            answers[0]!.resolve('expired');
            await flushPromises();
            expect(monitor.phase).toBe('ended');
            expect(monitor.signedInAgain).toBe(false);
            monitor.reauthenticated(10);
            expect(monitor.phase).toBe('active');
            expect(monitor.signedInAgain).toBe(true);
            monitor.acknowledge();
            expect(monitor.signedInAgain).toBe(false);
            monitor.reauthenticated(10);
            monitor.stop();
            expect(monitor.signedInAgain).toBe(false);
        });

        it('asks before logging out, and restarts on alive, sharing nothing', async () => {
            const { monitor, confirmExpiry, logout, answers, setItem } = asking();
            await zero();
            expect(confirmExpiry).toHaveBeenCalledOnce();
            expect(logout).not.toHaveBeenCalled();
            expect(monitor.phase).toBe('warning');
            await advance(5_000);
            expect(confirmExpiry).toHaveBeenCalledOnce();
            setItem.mockClear();
            answers[0]!.resolve('alive');
            await flushPromises();
            expect(monitor.phase).toBe('active');
            expect(monitor.remainingMs).toBe(10 * MINUTE - SESSION_MARGIN_MS);
            expect(setItem).not.toHaveBeenCalledWith(KEY, expect.anything());
        });

        it('ends on expired', async () => {
            const { monitor, logout, answers } = asking();
            await zero();
            answers[0]!.resolve('expired');
            await flushPromises();
            expect(logout).toHaveBeenCalledOnce();
            expect(monitor.phase).toBe('ended');
            expect(monitor.reason).toBe('idle');
        });

        it('retries after a rejection', async () => {
            const { monitor, confirmExpiry, logout, answers } = asking();
            await zero();
            answers[0]!.reject(new Error('offline'));
            await flushPromises();
            expect(monitor.phase).toBe('warning');
            expect(monitor.remainingMs).toBe(0);
            await advance(9_000);
            expect(confirmExpiry).toHaveBeenCalledOnce();
            await advance(1_000);
            expect(confirmExpiry).toHaveBeenCalledTimes(2);
            expect(logout).not.toHaveBeenCalled();
        });

        it('ends a question that never settles after confirmTimeoutMs and asks again later', async () => {
            const { monitor, confirmExpiry, logout, answers } = asking();
            await zero();
            expect(monitor.confirming).toBe(true);
            await advance(9_000);
            expect(monitor.confirming).toBe(true);
            await advance(1_000);
            expect(monitor.confirming).toBe(false);
            expect(monitor.phase).toBe('warning');
            // A late answer to the question that timed out is ignored.
            answers[0]!.resolve('expired');
            await flushPromises();
            expect(logout).not.toHaveBeenCalled();
            expect(monitor.phase).toBe('warning');
            await advance(10_000);
            expect(confirmExpiry).toHaveBeenCalledTimes(2);
        });

        it('takes a confirmTimeoutMs of its own and warns on an invalid one', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
            const never = () => new Promise<'alive' | 'expired'>(() => undefined);
            const short = tabWith({ confirmExpiry: never, confirmTimeoutMs: 3_000 });
            short.monitor.start(10);
            await zero();
            await advance(3_000);
            expect(short.monitor.confirming).toBe(false);
            expect(warn).not.toHaveBeenCalled();
            for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
                tabWith({ confirmExpiry: never, confirmTimeoutMs: bad });
            }
            expect(warn).toHaveBeenCalledTimes(4);
            warn.mockRestore();
        });

        it('stops the question clock on stop', async () => {
            const { monitor, confirmExpiry } = asking();
            await zero();
            monitor.stop();
            await advance(30_000);
            expect(monitor.confirming).toBe(false);
            expect(confirmExpiry).toHaveBeenCalledOnce();
            // A session that starts at zero asks at once: no question is left over to wait out.
            monitor.start(1);
            expect(confirmExpiry).toHaveBeenCalledTimes(2);
            expect(monitor.confirming).toBe(true);
        });

        it('stays confirming through the logout an expired answer starts', async () => {
            const { monitor, answers, logout } = asking();
            let loggedOut!: () => void;
            logout.mockImplementation(() => new Promise<void>((resolve) => (loggedOut = resolve)));
            await zero();
            answers[0]!.resolve('expired');
            await flushPromises();
            expect(logout).toHaveBeenCalledOnce();
            expect(monitor.confirming).toBe(true);
            loggedOut();
            await flushPromises();
            expect(monitor.confirming).toBe(false);
        });

        it('clears signedInAgain when the phase leaves active', async () => {
            const { monitor, answers } = asking();
            await zero();
            answers[0]!.resolve('expired');
            await flushPromises();
            monitor.reauthenticated(10);
            expect(monitor.signedInAgain).toBe(true);
            await advance(10 * MINUTE - SESSION_MARGIN_MS - SESSION_WARNING_MS);
            expect(monitor.phase).toBe('warning');
            expect(monitor.signedInAgain).toBe(false);
            await monitor.stayLoggedIn();
            expect(monitor.phase).toBe('active');
            expect(monitor.signedInAgain).toBe(false);
        });

        it('ignores an answer after stop', async () => {
            const { monitor, logout, answers } = asking();
            await zero();
            monitor.stop();
            answers[0]!.resolve('expired');
            await flushPromises();
            expect(monitor.phase).toBe('stopped');
            expect(logout).not.toHaveBeenCalled();
        });
    });
});
