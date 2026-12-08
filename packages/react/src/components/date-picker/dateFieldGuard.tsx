import { createContext, useState, type ReactNode } from 'react';

/**
 * Lets a form hold its save while a date field shows a rejected typed value.
 *
 * A typed impossible or out-of-bounds date keeps the text, shows the field's own error and
 * leaves the value as it was. The native validity blocks a native submit, but a host that
 * saves from a click handler would post the old value. The host makes one guard for its life,
 * wraps its form in the guard's `Provider` and starts its submit with
 * `if (!dateFields.ensureValid()) return;`. Every date picker below the provider in the
 * component tree (a dialog's content is portalled, but context follows the component tree)
 * registers itself.
 */
export interface DateFieldGuard {
    /**
     * True when no registered field shows its own parse or bounds error. Otherwise focuses the
     * first such field in document order and returns false.
     */
    ensureValid(): boolean;
    /**
     * Re-shows every field's value and drops its error. For an in-place reset or re-seed that
     * may write the value a field already holds: React reports no change then, so the field
     * cannot see the write and would keep the rejected text.
     */
    reset(): void;
    /** Gives every date field below it this guard. Render it around the form. */
    Provider: (props: { children?: ReactNode }) => ReactNode;
}

/** What a date field registers: its own error, its input, and how it re-shows its value. */
export interface DateFieldEntry {
    error: () => boolean;
    input: () => HTMLInputElement | null | undefined;
    reseed: () => void;
}

export interface DateFieldRegistry {
    /** Adds a field and returns what withdraws it. */
    add(entry: DateFieldEntry): () => void;
}

/** The nearest guard's registry, or `null` where no guard is provided. */
export const DateFieldRegistryContext = createContext<DateFieldRegistry | null>(null);

/** Element order in the document: the earlier one first; detached elements last. */
function byDocumentOrder(a: HTMLElement | null, b: HTMLElement | null): number {
    if (a === null || b === null) {
        return a === b ? 0 : a === null ? 1 : -1;
    }
    return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * Makes a guard for the date fields of one form, so that the form can call `ensureValid()`
 * before it saves and keep a rejected typed date from being posted.
 *
 * It keeps the Vue name and is a hook: call it at the top of the component that holds the form,
 * as Vue calls it in setup, `const dateFields = provideDateFieldGuard();`, and render
 * `dateFields.Provider` around the fields. The guard and its `Provider` are made on the first
 * render and are the same on every render after it, so a re-render of the host never mounts its
 * fields again.
 */
export function provideDateFieldGuard(): DateFieldGuard {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- a hook under the Vue name: parity holds the export names (ruling 9)
    const [guard] = useState(makeGuard);
    return guard;
}

/** One guard: its registry, the `Provider` that hands the registry down, and the two calls. */
function makeGuard(): DateFieldGuard {
    const entries = new Set<DateFieldEntry>();

    const registry: DateFieldRegistry = {
        add(entry) {
            entries.add(entry);
            return () => {
                entries.delete(entry);
            };
        },
    };

    function Provider({ children }: { children?: ReactNode }) {
        return <DateFieldRegistryContext value={registry}>{children}</DateFieldRegistryContext>;
    }

    return {
        ensureValid() {
            const invalid = [...entries]
                .filter((entry) => entry.error())
                .map((entry) => entry.input() ?? null)
                .sort(byDocumentOrder);
            if (invalid.length === 0) {
                return true;
            }
            invalid[0]?.focus();
            return false;
        },
        reset() {
            entries.forEach((entry) => entry.reseed());
        },
        Provider,
    };
}
