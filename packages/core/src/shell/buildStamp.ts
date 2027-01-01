/**
 * What a build says about itself: a version, and the short commit it was cut from when git was
 * there to ask.
 *
 * This module declares no bundler global. The upstream it was ported from read a constant that
 * one bundler injects at build time; brix ships source, not a build (ADR 0002), so a consumer's
 * bundler may be any of them, and the application hands its own build in. What is left is the
 * shape `BuildStamp` is given and the shape a `fetchVersion` must return, plus `parseBuild`,
 * which turns an untrusted value into that shape or into nothing.
 *
 * `parseBuild` also holds the one piece of knowledge the removed default fetcher carried: a
 * host that lacks the version file answers with its index document, which is not a build and is
 * refused here. With `response.json()` that body throws a SyntaxError before `parseBuild` is
 * reached, so a caller's `fetchVersion` is what must catch it; the string case arises for a
 * fetcher that reads `.text()`.
 */
export interface Build {
    version: string;
    /** Short commit hash, or null where the build had no git to ask. */
    commit: string | null;
}

/** The build a decoded value describes, or null when it is not one. Never throws. */
export function parseBuild(value: unknown): Build | null {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return null;
    }
    const { version, commit } = value as { version?: unknown; commit?: unknown };

    return typeof version === 'string' && version !== ''
        ? { version, commit: typeof commit === 'string' ? commit : null }
        : null;
}
