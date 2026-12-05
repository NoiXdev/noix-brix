import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * What `cn()` accepts, re-exported so that a component which types a `class` attribute names
 * this module rather than `clsx`. An `import type` is erased at compile time, but
 * `scripts/family-facts.mjs` reads imports as text and does not tell the two apart, so a family
 * that named `clsx` for the type alone showed `clsx` as a runtime dependency on the facts bar a
 * consumer reads. The components import it from here, where the dependency is real.
 */
export type { ClassValue };

/**
 * Join class lists and let the last utility of a kind win. Every component runs its
 * variant classes and the caller's `class` through this, which is what makes
 * `<Button size="xl" class="h-12" />` end up 12 high instead of carrying both heights
 * and leaving the winner to stylesheet order.
 */
export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(inputs));
}
