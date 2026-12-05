import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** What `cn()` accepts, re-exported so a component types a `className` against this module. */
export type { ClassValue };

/**
 * Join class lists and let the last utility of a kind win. Every component runs its variant
 * classes and the caller's `className` through this, so `<Button size="xl" className="h-12" />`
 * ends up 12 high instead of carrying both heights and leaving the winner to stylesheet order.
 */
export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(inputs));
}
