import { inject, onScopeDispose, provide, type InjectionKey, type Ref } from 'vue';

/**
 * Lets a form hold its save while a date field shows a rejected typed value.
 *
 * A typed impossible or out-of-bounds date keeps the text, shows the field's own error and
 * leaves the model as it was. The native validity blocks a native submit, but a host that
 * saves from a click handler would post the old value. The host calls
 * `provideDateFieldGuard()` in its setup and starts its submit with
 * `if (!dateFields.ensureValid()) return;`. Every date picker below it in the component tree
 * (dialog content is portaled, but inject follows the component tree) registers itself.
 */
export interface DateFieldGuard {
    /**
     * True when no registered field shows its own parse or bounds error. Otherwise focuses the
     * first such field in document order and returns false.
     */
    ensureValid(): boolean;
    /**
     * Re-shows every field's model and drops its error. For an in-place reset or re-seed that
     * may write the value a field already holds: Vue reports no change then, so the field
     * cannot see the write and would keep the rejected text.
     */
    reset(): void;
}

/** What a date field registers: its own error, its input, and how it re-shows its model. */
export interface DateFieldEntry {
    error: Ref<boolean>;
    input: () => HTMLInputElement | null | undefined;
    reseed: () => void;
}

interface DateFieldRegistry {
    add(entry: DateFieldEntry): () => void;
}

const REGISTRY: InjectionKey<DateFieldRegistry> = Symbol('dateFieldGuard');

/** Element order in the document: the earlier one first; detached elements last. */
function byDocumentOrder(a: HTMLElement | null, b: HTMLElement | null): number {
    if (a === null || b === null) {
        return a === b ? 0 : a === null ? 1 : -1;
    }
    return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/**
 * Gives every date field below the calling component a guard and returns it, so that a form can
 * call `ensureValid()` before it saves and keep a rejected typed date from being posted.
 *
 * Call it in setup.
 */
export function provideDateFieldGuard(): DateFieldGuard {
    const entries = new Set<DateFieldEntry>();

    provide(REGISTRY, {
        add(entry) {
            entries.add(entry);
            return () => entries.delete(entry);
        },
    });

    return {
        ensureValid() {
            const invalid = [...entries]
                .filter((entry) => entry.error.value)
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
    };
}

/**
 * Registers a date field with the nearest guard, until the field's scope ends (a field
 * removed by `v-if` no longer counts). Without a guard above it, does nothing.
 */
export function registerDateField(entry: DateFieldEntry): void {
    const registry = inject(REGISTRY, null);
    if (registry === null) {
        return;
    }
    onScopeDispose(registry.add(entry));
}
