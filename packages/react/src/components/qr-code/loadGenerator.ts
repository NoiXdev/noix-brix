/**
 * The one module of the family that names the generator, and only through `import()`, so an
 * application that imports the door and draws no code fetches no generator chunk.
 */

/** The generator's module, as `import()` gives it. */
export type Generator = typeof import('uqr');

let pending: Promise<Generator> | undefined;

/**
 * The generator, loaded once. A rejected import is not kept: the next caller tries again, so a
 * part mounted after a failed fetch is not failed for good.
 */
export function loadGenerator(): Promise<Generator> {
    pending ??= import('uqr').catch((error: unknown) => {
        pending = undefined;
        throw error;
    });
    return pending;
}
