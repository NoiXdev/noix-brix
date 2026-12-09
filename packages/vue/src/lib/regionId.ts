const KEY = Symbol.for('noix.brix.region-id');

/**
 * The id a region's title takes when the consumer gave it none: a counter of the package's own,
 * so that a card or a section never calls the framework's id generator and the ids it hands
 * other parts of a page stay where they were. The counter is kept on `globalThis` under a
 * registered symbol, so two copies of the package in one page never hand out the same id. The id
 * is only ever rendered after mount (a title claims its region then), so it is never part of a
 * server render and cannot differ at hydration.
 */
export function nextRegionId(prefix: string): string {
    const store = globalThis as { [KEY]?: number };
    const next = (store[KEY] ?? 0) + 1;
    store[KEY] = next;
    return `brix-${prefix}-${next}`;
}
