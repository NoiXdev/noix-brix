/** The workshop's job payloads, as the JSON viewer pages draw them. */
export const jobPayload = {
    job: 1042,
    status: 'ready',
    bike: { make: 'Riverside', model: 'Touring 520', frame: 'WTU 4482' },
    customer: { name: 'Mara Linden', phone: '0170 555 0142', pickup_pin: '4417' },
    parts: [
        { number: 'CH-11', name: 'Chain, 11-speed', quantity: 1 },
        { number: 'BP-F', name: 'Brake pads, front', quantity: 2 },
        { number: 'BT-01', name: 'Bar tape', quantity: 1 },
    ],
    labour: { hours: 1.5, 'rate.eur': 62 },
    paid: false,
    notes: null,
};

/** Keys a path has to bracket: dots, spaces, digits and the empty key. */
export const oddKeys = {
    'rate.eur': 62,
    'front wheel': { spokes: 32 },
    '2026': 'season',
    '': 'an empty key',
    'say "hi"': true,
};

/** A large stock list: `count` parts. */
export function largeStock(count = 2000) {
    const names = ['Chain, 11-speed', 'Brake pads, front', 'Inner tube, 28"', 'Saddle', 'Bar tape'];
    return {
        shelf: 'C',
        parts: Array.from({ length: count }, (_, i) => ({
            number: `P-${String(i + 1).padStart(4, '0')}`,
            name: names[i % names.length],
            quantity: (i * 7) % 30,
        })),
    };
}
