import { mergeUiLabels, type UiLabels } from '@noix-dev/brix-core';
import {
    computed,
    inject,
    provide,
    toValue,
    type ComputedRef,
    type InjectionKey,
    type MaybeRefOrGetter,
} from 'vue';

/**
 * The key an application provides labels under and a component injects them from. It comes
 * from the global symbol registry on purpose: the contract only works if the provider and the
 * consumer, which live in different packages, hold the same key. If the dependency tree ever
 * resolves two copies of this package (two versions hoisted differently, a `link:` in one
 * place and a registry install in another), a plain `Symbol()` would give each copy its own
 * key, `inject` would silently return the defaults, and the application's wording would
 * vanish with no error anywhere. A registry symbol is the same key in every copy.
 *
 * Module-private: callers go through `provideUiLabels` and `useUiLabels`.
 */
const LABELS_KEY: InjectionKey<ComputedRef<UiLabels>> = Symbol.for('noix.brix.ui-labels');

/**
 * Overrides the English defaults for everything below the calling component. Only the given
 * keys are replaced; the source may be reactive.
 *
 * A nested provider merges against the defaults, not against its parent's overrides, so it
 * drops whatever an outer provider set. That is deliberate (a provider states the complete
 * wording for its subtree); do not "fix" it into a chain without a design decision.
 */
export function provideUiLabels(labels: MaybeRefOrGetter<Partial<UiLabels>>): void {
    provide(
        LABELS_KEY,
        computed(() => mergeUiLabels(toValue(labels))),
    );
}

/** The defaults merged with whatever an ancestor provided. */
export function useUiLabels(): ComputedRef<UiLabels> {
    return inject(
        LABELS_KEY,
        computed(() => mergeUiLabels({})),
        true,
    );
}
