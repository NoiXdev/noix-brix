/**
 * The shares of a segmented bar's parts, in tenths of a percent.
 *
 * Each part's share is its value over the sum, a negative value or one that is not a finite number
 * read as 0. The shares add up to exactly 1 000 by the largest remainder: every share is floored to a
 * tenth, and the tenths still missing go one each to the parts with the largest remainders, a tie to
 * the earlier part. So the shares printed with one decimal add up to 100 %, where rounding each on
 * its own can print 99 or 101. When nothing is left to share (no part above 0), every share is 0.
 */
export function segmentShares(values: readonly number[]): number[] {
    const weights = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (total <= 0) return weights.map(() => 0);
    const exact = weights.map((weight) => (weight / total) * 1000);
    const shares = exact.map((share) => Math.floor(share));
    let missing = 1000 - shares.reduce((sum, share) => sum + share, 0);
    const order = exact
        .map((share, index) => ({ index, remainder: share - Math.floor(share) }))
        .filter((part) => weights[part.index]! > 0)
        .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
    for (const part of order) {
        if (missing <= 0) break;
        shares[part.index]! += 1;
        missing -= 1;
    }
    return shares;
}

const shareFormats = new Map<string, Intl.NumberFormat>();

/**
 * A share in tenths of a percent as text, through `Intl.NumberFormat`'s percent in `locale` (the
 * runtime's own when it is not given): at most one decimal, a trailing zero dropped, so `410` is
 * "41%", `94` is "9.4%" and `6` is "0.6%" in English, and `520` is "52 %" in German.
 */
export function formatShare(tenths: number, locale?: string): string {
    const key = locale ?? '';
    let format = shareFormats.get(key);
    if (format === undefined) {
        format = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
        shareFormats.set(key, format);
    }
    return format.format(tenths / 1000);
}
