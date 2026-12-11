/**
 * The contract's pair and indicator readings, private to this package: how an entry is read in a
 * mode, how it names itself, and the figure it comes to once its roles are given. The theme check
 * and the accent both measure through this one module, so an accent's report and the gate cannot
 * come apart on how an entry is composited.
 *
 * Not an export of the package. It ships in the tarball because the modules that are exports
 * import it.
 */

import contractJson from './contract.json';
import { contrastRatio, wash } from './contrast';

export type ReadingMode = 'light' | 'dark';

/** What a per-mode override may restate; everything else about the entry is shared. */
export interface Override {
    over?: string;
    against?: string;
    mix?: number;
    alpha?: number;
    min?: number;
}

export interface Pair {
    text: string;
    on: string;
    over: string;
    mix?: number;
    min: number;
    site?: string;
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    recorded?: [number, number];
}

export interface Indicator {
    ink: string;
    against: string;
    over?: string;
    alpha?: number;
    min: number;
    site?: string;
    modes?: Record<string, Override | null>;
    enforced?: boolean;
    recorded?: [number, number];
}

const contract = contractJson as unknown as { pairs: Pair[]; indicators: Indicator[] };

/** The contract's `pairs`, in its order. */
export const contractPairs: readonly Pair[] = contract.pairs;

/** The contract's `indicators`, in its order. */
export const contractIndicators: readonly Indicator[] = contract.indicators;

/** Reads a role's value; may throw, and the caller decides what a throw means. */
export type ReadRole = (token: string) => string;

/** How a pair names itself in a report. */
export function describePair(pair: Pair): string {
    return pair.mix === undefined
        ? `${pair.text} on ${pair.over}`
        : `${pair.text} on ${pair.mix * 100}% ${pair.on} over ${pair.over}`;
}

/** How an indicator names itself in a report. */
export function describeIndicator(entry: Indicator): string {
    return `${describeIndicatorInk(entry)} against ${entry.against}`;
}

/** An indicator's ink half, as `describeIndicator` writes it. */
export function describeIndicatorInk(entry: Indicator): string {
    return entry.alpha === undefined
        ? entry.ink
        : `${entry.alpha * 100}% ${entry.ink} over ${entry.over}`;
}

/** A pair's ground half, as `describePair` writes it. */
export function describePairGround(pair: Pair): string {
    return pair.mix === undefined ? pair.over : `${pair.mix * 100}% ${pair.on} over ${pair.over}`;
}

/** Whether the contract's `modes` say a pairing is drawn in this mode, and what it restates. */
export function effective<T extends Pair | Indicator>(entry: T, mode: ReadingMode): T | null {
    const override = entry.modes?.[mode];
    // `null` says the pairing is not drawn in this mode, and measuring it there would report a
    // figure for something no screen shows.
    if (override === null) {
        return null;
    }
    return { ...entry, ...(override ?? {}) };
}

/**
 * Every role a pair reads. `on` is counted even where there is no `mix`, because `pairRatio`
 * reads it there too (at a share of 0): the gate blocks such an entry on an unbound `on` as it
 * would on any other role, and the accent selects entries by the roles it reads.
 */
export function pairTokens(pair: Pair): string[] {
    return [pair.text, pair.on, pair.over];
}

/** Every role an indicator reads. */
export function indicatorTokens(entry: Indicator): string[] {
    return entry.over === undefined
        ? [entry.ink, entry.against]
        : [entry.ink, entry.over, entry.against];
}

/** A pair's figure: the text on `mix` of `on` over `over`. */
export function pairRatio(pair: Pair, read: ReadRole): number {
    // With no `mix` the share is zero and `over` stands as it is.
    return contrastRatio(read(pair.text), wash(read(pair.on), read(pair.over), pair.mix ?? 0));
}

/** An indicator's figure: the ink composited over its backdrop, against its ground. */
export function indicatorRatio(entry: Indicator, read: ReadRole): number {
    // The ink and the ground come apart for an indicator: a translucent edge composites over
    // what is behind the element and is read against what it has to be told apart from.
    // `wash(ink, ground, 1)` is the identity for an opaque ink and spends a role's own declared
    // alpha on the ground.
    return contrastRatio(
        wash(read(entry.ink), read(entry.over ?? entry.against), entry.alpha ?? 1),
        read(entry.against),
    );
}
