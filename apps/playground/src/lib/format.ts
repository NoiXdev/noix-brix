/**
 * Formatting at the edge. The fixtures hold money in integer minor units and dates as ISO
 * strings, so every screen that shows one of them goes through here rather than doing
 * arithmetic in a template.
 */

const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'EUR' });
const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

/** Integer minor units to a currency string: `18940` becomes `€189.40`. */
export function formatMoney(cents: number): string {
    return money.format(cents / 100);
}

/** An ISO date to a readable day. An unparseable value is returned unchanged. */
export function formatDate(iso: string): string {
    const date = new Date(iso);

    return Number.isNaN(date.getTime()) ? iso : day.format(date);
}

/** Booked labour: `2.5` becomes `2.5 h`, `1` becomes `1 h`. */
export function formatHours(hours: number): string {
    return `${hours} h`;
}
