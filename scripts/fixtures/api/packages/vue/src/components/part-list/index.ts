export { default as PartList } from './PartList.vue';
export const partCount = (parts: string[]): number => parts.length;
export { shelfOrder } from '@noix-dev/brix-core';

/** One line per part of a repair job, with the bin each part waits in and its quantity. */
export function partSummary<TPart extends { number: string; bin: string; quantity: number }>(
    parts: readonly TPart[],
    options: { separator?: string; includeEmptyBins?: boolean; binLabel?: (bin: string) => string },
): string[] {
    return parts.map((part) => `${options.binLabel?.(part.bin) ?? part.bin}: ${part.number}`);
}
