/**
 * The workshop's documents for the code-surface families: the service checklist and its change, a
 * parts list long enough to be cut, and a stock count large enough to be capped. Framework-free,
 * so the Vue and the React playground pages take the same text from here.
 */

const steps = [
    'Check both brakes for pad wear',
    'Check the headset for play',
    'Check the bottom bracket for play',
    'Check the wheel bearings',
    'True both wheels',
    'Check the spoke tension',
    'Check the tyres for cuts',
    'Check the rim tape',
    'Index the rear derailleur',
    'Adjust the front derailleur',
    'Check the cable housing for kinks',
    'Lube the jockey wheels',
    'Check the freehub body for play',
    'Torque the stem bolts',
    'Torque the seat post clamp',
    'Check the pedals for play',
    'Check the bar tape',
    'Check the lights',
];

/** The service checklist as it was, and as the workshop changed it. */
export const checklistBefore = [
    'Check the tyre pressure, front and rear',
    'Clean and oil the chain',
    ...steps,
    'Test ride, at least 2 km',
    'Wipe the frame',
    'Note the mileage on the job card',
    'Hang the bike on the pick-up rail',
].join('\n');

export const checklistAfter = [
    'Check the tyre pressure, front and rear',
    'Clean the chain; measure wear with the gauge',
    'Oil the chain after the test ride, not before',
    ...steps,
    'Test ride, at least 2 km',
    'Wipe the frame and the rims',
    'Note the mileage and the parts used on the job card',
    'Hang the bike on the pick-up rail',
].join('\n');

/** The same change as a prepared unified diff. */
export const checklistPatch = [
    '--- a/service-checklist.txt',
    '+++ b/service-checklist.txt',
    '@@ -1,4 +1,5 @@ Service checklist',
    ' Check the tyre pressure, front and rear',
    '-Clean and oil the chain',
    '+Clean the chain; measure wear with the gauge',
    '+Oil the chain after the test ride, not before',
    ' Check both brakes for pad wear',
    ' Check the headset for play',
    '@@ -21,4 +22,4 @@ Before the customer picks up',
    ' Test ride, at least 2 km',
    '-Wipe the frame',
    '-Note the mileage on the job card',
    '+Wipe the frame and the rims',
    '+Note the mileage and the parts used on the job card',
    ' Hang the bike on the pick-up rail',
].join('\n');

/** A parts list of 1 280 lines with a few changes, for the visible-line limit. */
const parts = Array.from(
    { length: 1280 },
    (_, i) => `Shelf ${Math.floor(i / 40) + 1}, bin ${(i % 40) + 1}: part ${1000 + i}`,
);
export const partsBefore = parts.join('\n');
export const partsAfter = parts
    .map((line, i) => (i % 3 === 0 ? `${line}, counted` : line))
    .join('\n');

/** Two stock counts of 24 000 lines each in which every line changed, built on demand. */
export function largeCount(): { before: string; after: string } {
    const before = Array.from({ length: 24_000 }, (_, i) => `Bin ${i + 1}: 4 on the shelf`);
    const after = Array.from({ length: 24_000 }, (_, i) => `Bin ${i + 1}: ${i % 7} counted`);
    return { before: before.join('\n'), after: after.join('\n') };
}
