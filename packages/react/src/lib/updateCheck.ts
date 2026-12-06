import type { Build } from '@noix-dev/brix-core';

/** How often a running app asks whether a newer build was deployed. */
export const UPDATE_POLL_MS = 300_000;

/**
 * A store in the shape `useSyncExternalStore` reads: `available` is a plain getter, and
 * `subscribe` tells a listener when it changed. The Vue version returns a readonly ref in its
 * place; the member names are the same.
 */
export interface UpdateCheck {
    /** True while a newer build than the running one is known and not dismissed. */
    readonly available: boolean;
    /** Calls `listener` whenever `available` changes; returns the function that stops it. */
    subscribe(listener: () => void): () => void;
    check(): Promise<void>;
    dismiss(): void;
    start(): void;
    stop(): void;
}

export interface UpdateCheckOptions {
    /** The running build. Null (a dev server, a test) means never check. */
    build: Build | null;
    /**
     * Reads the deployed build; null when it cannot be read. Required, and without a default.
     */
    fetchVersion: () => Promise<Build | null>;
    /** Milliseconds between checks; default `UPDATE_POLL_MS`. */
    intervalMs?: number;
    /**
     * The chunk-load event an application names, fired on `window` when a script of the old
     * build is gone from the server. Naming it is the application's call, because which event
     * that is depends on its bundler; with none named, nothing is listened for.
     */
    reloadEventName?: string;
}

function same(a: Build, b: Build): boolean {
    return a.version === b.version && a.commit === b.commit;
}

function keyOf(build: Build | null): string {
    return build === null ? 'chunk-load' : `${build.version}@${build.commit ?? ''}`;
}

/**
 * Watches for a newer deployed build. It only ever reports; reloading is the reader's call,
 * because a reload would throw away unsaved input.
 *
 * `fetchVersion` is required and has no default. The upstream's default fetched a version file
 * from a path the bundler supplies, which is the one part of it that belonged to an application
 * and not to a design system, and a default that works under one bundler is worse than none.
 * What a fetcher returns is a `Build` or null; `parseBuild` from `@noix-dev/brix-core` turns an
 * untrusted body into one, and a host that lacks the file answers with its index document, which
 * `parseBuild` refuses.
 *
 * The chunk-load event is optional for the same reason: its name belongs to the application's
 * bundler, so the application names it as `reloadEventName` or gets no listener.
 *
 * What the Vue version holds in a ref is held here in a closure variable that notifies its
 * listeners when it changes, and only then: a write of the value it already has tells nobody,
 * as a ref's does not. Read it with `useSyncExternalStore(check.subscribe, () => check.available)`.
 */
export function createUpdateCheck(options: UpdateCheckOptions): UpdateCheck {
    const { build, fetchVersion } = options;
    const intervalMs = options.intervalMs ?? UPDATE_POLL_MS;

    let available = false;
    const listeners = new Set<() => void>();
    let showing: string | null = null;
    let dismissed: string | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    function setAvailable(value: boolean): void {
        if (available === value) {
            return;
        }
        available = value;
        for (const listener of [...listeners]) {
            listener();
        }
    }

    function show(key: string): void {
        showing = key;
        setAvailable(key !== dismissed);
    }

    async function check(): Promise<void> {
        if (build === null) {
            return;
        }

        let deployed: Build | null;
        try {
            deployed = await fetchVersion();
        } catch {
            return;
        }
        if (deployed === null) {
            return;
        }

        if (same(deployed, build)) {
            showing = null;
            setAvailable(false);
        } else {
            show(keyOf(deployed));
        }
    }

    function dismiss(): void {
        dismissed = showing;
        setAvailable(false);
    }

    function onVisibility(): void {
        if (document.visibilityState === 'visible') {
            void check();
        }
    }

    function onChunkLoadError(event: Event): void {
        // A chunk of the old build no longer exists on the server: the deploy happened already.
        event.preventDefault();
        dismissed = null;
        show(keyOf(null));
    }

    function start(): void {
        if (build === null || timer !== null) {
            return;
        }
        timer = setInterval(() => void check(), intervalMs);
        document.addEventListener('visibilitychange', onVisibility);
        if (options.reloadEventName !== undefined) {
            window.addEventListener(options.reloadEventName, onChunkLoadError);
        }
    }

    function stop(): void {
        if (timer !== null) {
            clearInterval(timer);
            timer = null;
        }
        document.removeEventListener('visibilitychange', onVisibility);
        if (options.reloadEventName !== undefined) {
            window.removeEventListener(options.reloadEventName, onChunkLoadError);
        }
    }

    function subscribe(listener: () => void): () => void {
        listeners.add(listener);

        return () => {
            listeners.delete(listener);
        };
    }

    return {
        get available() {
            return available;
        },
        subscribe,
        check,
        dismiss,
        start,
        stop,
    };
}
