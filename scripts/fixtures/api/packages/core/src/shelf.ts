/** Sorts part numbers the way the shelf holds them, lowest first. */
export function shelfOrder(parts: string[]): string[] {
    return [...parts].sort();
}
