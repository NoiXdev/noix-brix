import type { CommentLevel, CommentNode, Tone } from '@noix-dev/brix-vue';

/**
 * One invented world for every demo screen: a bicycle workshop, its customers, the repair
 * jobs on the bench and the spare parts on the shelf. Nothing here is real data and
 * nothing here comes from any application — the point of a shared design system is that
 * its own screens carry no domain at all.
 *
 * Money is held in integer minor units (cents) and formatted at the edge, which is the
 * convention the components are meant to be used with; see `../lib/format.ts`. Dates are
 * ISO strings for the same reason.
 */

/** Where a job has got to. The list is an invented workflow, not a state machine. */
export type JobStage =
    'intake' | 'in-workshop' | 'waiting-for-part' | 'ready' | 'collected' | 'cancelled';

export interface Customer {
    id: string;
    name: string;
    city: string;
    phone: string;
    email: string;
    /** ISO date of the first visit. */
    since: string;
    bikes: number;
    note: string;
}

/** A part on a job's bill: the shelf number and how many went on the bike. */
export interface PartLine {
    sku: string;
    quantity: number;
}

export interface RepairJob {
    /** The number written on the tag that hangs off the handlebar. */
    id: string;
    customerId: string;
    bike: string;
    service: string;
    stage: JobStage;
    mechanic: string;
    receivedOn: string;
    dueOn: string;
    /** Labour plus parts, in cents. */
    totalCents: number;
    /** Booked labour, in hours. */
    hours: number;
    parts: PartLine[];
    note: string;
}

export interface SparePart {
    sku: string;
    name: string;
    group: string;
    priceCents: number;
    inStock: number;
    /** Order more once the shelf drops to this. */
    reorderAt: number;
    supplier: string;
}

export const customers: Customer[] = [
    {
        id: 'c-201',
        name: 'Mara Linden',
        city: 'Lüneburg',
        phone: '+49 4131 220 118',
        email: 'mara.linden@example.org',
        since: '2021-04-19',
        bikes: 3,
        note: 'Rides to work daily — always asks for a same-week slot.',
    },
    {
        id: 'c-202',
        name: 'Tomás Oyelaran',
        city: 'Rostock',
        phone: '+49 381 440 7721',
        email: 't.oyelaran@example.org',
        since: '2019-09-02',
        bikes: 2,
        note: 'Brings his own parts about half the time.',
    },
    {
        id: 'c-203',
        name: 'Hannah Voss',
        city: 'Aachen',
        phone: '+49 241 880 3344',
        email: 'hannah.voss@example.org',
        since: '2023-02-27',
        bikes: 1,
        note: 'Cargo bike, needs the wide stand in bay 3.',
    },
    {
        id: 'c-204',
        name: 'Pavel Idris',
        city: 'Jena',
        phone: '+49 3641 507 019',
        email: 'pavel.idris@example.org',
        since: '2024-06-11',
        bikes: 4,
        note: 'Club rider. Wants every bill itemised by part.',
    },
    {
        id: 'c-205',
        name: 'Ingrid Sorokin',
        city: 'Kassel',
        phone: '+49 561 330 2280',
        email: 'i.sorokin@example.org',
        since: '2018-11-08',
        bikes: 2,
        note: 'Pays by invoice at the end of the month.',
    },
    {
        id: 'c-206',
        name: 'Jonas Brecht',
        city: 'Weimar',
        phone: '+49 3643 712 905',
        email: 'jonas.brecht@example.org',
        since: '2025-01-23',
        bikes: 1,
        note: 'First service still under the two-year warranty.',
    },
    {
        id: 'c-207',
        name: 'Lena Hartwig',
        city: 'Gera',
        phone: '+49 365 220 4417',
        email: 'lena.hartwig@example.org',
        since: '2022-07-30',
        bikes: 2,
        note: 'Tandem — book a double slot.',
    },
    {
        id: 'c-208',
        name: 'Samuel Okonkwo',
        city: 'Bonn',
        phone: '+49 228 909 1163',
        email: 's.okonkwo@example.org',
        since: '2020-03-14',
        bikes: 5,
        note: 'Runs a courier round; off the road costs him money.',
    },
];

export const spareParts: SparePart[] = [
    {
        sku: 'DRV-0110',
        name: 'Chain, 11-speed',
        group: 'Drivetrain',
        priceCents: 2890,
        inStock: 14,
        reorderAt: 6,
        supplier: 'Nordrad Handel',
    },
    {
        sku: 'DRV-0240',
        name: 'Cassette 11–34',
        group: 'Drivetrain',
        priceCents: 5450,
        inStock: 5,
        reorderAt: 4,
        supplier: 'Nordrad Handel',
    },
    {
        sku: 'DRV-0318',
        name: 'Rear derailleur, long cage',
        group: 'Drivetrain',
        priceCents: 8900,
        inStock: 2,
        reorderAt: 3,
        supplier: 'Velotech Süd',
    },
    {
        sku: 'DRV-0405',
        name: 'Bottom bracket, threaded',
        group: 'Drivetrain',
        priceCents: 3200,
        inStock: 8,
        reorderAt: 4,
        supplier: 'Velotech Süd',
    },
    {
        sku: 'BRK-0122',
        name: 'Brake pads, organic',
        group: 'Brakes',
        priceCents: 1450,
        inStock: 31,
        reorderAt: 12,
        supplier: 'Nordrad Handel',
    },
    {
        sku: 'BRK-0260',
        name: 'Brake rotor, 160 mm',
        group: 'Brakes',
        priceCents: 2750,
        inStock: 9,
        reorderAt: 6,
        supplier: 'Velotech Süd',
    },
    {
        sku: 'WHL-0530',
        name: 'Inner tube 700 × 38',
        group: 'Wheels',
        priceCents: 790,
        inStock: 46,
        reorderAt: 20,
        supplier: 'Rollfeld Logistik',
    },
    {
        sku: 'WHL-0612',
        name: 'Tyre, 700 × 40 gravel',
        group: 'Wheels',
        priceCents: 4190,
        inStock: 6,
        reorderAt: 6,
        supplier: 'Rollfeld Logistik',
    },
    {
        sku: 'WHL-0744',
        name: 'Hub bearing set',
        group: 'Wheels',
        priceCents: 1980,
        inStock: 0,
        reorderAt: 4,
        supplier: 'Velotech Süd',
    },
    {
        sku: 'CTL-0801',
        name: 'Shift cable set',
        group: 'Controls',
        priceCents: 1190,
        inStock: 22,
        reorderAt: 10,
        supplier: 'Nordrad Handel',
    },
    {
        sku: 'CTL-0890',
        name: 'Handlebar tape',
        group: 'Controls',
        priceCents: 1690,
        inStock: 17,
        reorderAt: 8,
        supplier: 'Rollfeld Logistik',
    },
    {
        sku: 'ELC-0960',
        name: 'Front light, 60 lux',
        group: 'Electrics',
        priceCents: 3890,
        inStock: 3,
        reorderAt: 4,
        supplier: 'Rollfeld Logistik',
    },
];

export const repairJobs: RepairJob[] = [
    {
        id: 'W-1042',
        customerId: 'c-201',
        bike: 'Gravel 700c, frame 54',
        service: 'Drivetrain overhaul',
        stage: 'in-workshop',
        mechanic: 'Nadia Kraus',
        receivedOn: '2026-11-18',
        dueOn: '2026-11-26',
        totalCents: 18940,
        hours: 2.5,
        parts: [
            { sku: 'DRV-0110', quantity: 1 },
            { sku: 'DRV-0240', quantity: 1 },
            { sku: 'CTL-0801', quantity: 1 },
        ],
        note: 'Chain and cassette worn past the gauge. Shifting under load was the complaint.',
    },
    {
        id: 'W-1043',
        customerId: 'c-202',
        bike: 'City 28", frame 57',
        service: 'Rear derailleur, new',
        stage: 'waiting-for-part',
        mechanic: 'Finn Oduya',
        receivedOn: '2026-11-19',
        dueOn: '2026-11-27',
        totalCents: 12650,
        hours: 1,
        parts: [{ sku: 'DRV-0318', quantity: 1 }],
        note: 'Long cage on back order at Velotech Süd, promised Thursday.',
    },
    {
        id: 'W-1044',
        customerId: 'c-203',
        bike: 'Cargo long-tail, electric',
        service: 'Brake service, front and rear',
        stage: 'ready',
        mechanic: 'Rike Steinbach',
        receivedOn: '2026-11-17',
        dueOn: '2026-11-24',
        totalCents: 9480,
        hours: 1.5,
        parts: [
            { sku: 'BRK-0122', quantity: 2 },
            { sku: 'BRK-0260', quantity: 1 },
        ],
        note: 'Rotor was out of true. Customer called, collecting Tuesday morning.',
    },
    {
        id: 'W-1045',
        customerId: 'c-204',
        bike: 'Road 700c, frame 52',
        service: 'Puncture and tyre swap',
        stage: 'collected',
        mechanic: 'Nadia Kraus',
        receivedOn: '2026-11-14',
        dueOn: '2026-11-15',
        totalCents: 6170,
        hours: 0.5,
        parts: [
            { sku: 'WHL-0530', quantity: 2 },
            { sku: 'WHL-0612', quantity: 1 },
        ],
        note: 'Bill itemised as asked.',
    },
    {
        id: 'W-1046',
        customerId: 'c-205',
        bike: 'Trekking 28", frame 50',
        service: 'Annual service',
        stage: 'intake',
        mechanic: 'Finn Oduya',
        receivedOn: '2026-11-24',
        dueOn: '2026-12-02',
        totalCents: 7900,
        hours: 2,
        parts: [],
        note: 'Dropped off at the counter, not yet on the stand.',
    },
    {
        id: 'W-1047',
        customerId: 'c-206',
        bike: 'Hybrid 28", frame 55',
        service: 'Warranty check, first service',
        stage: 'in-workshop',
        mechanic: 'Rike Steinbach',
        receivedOn: '2026-11-21',
        dueOn: '2026-11-25',
        totalCents: 0,
        hours: 1,
        parts: [{ sku: 'CTL-0801', quantity: 1 }],
        note: 'Covered by warranty — no labour booked to the customer.',
    },
    {
        id: 'W-1048',
        customerId: 'c-207',
        bike: 'Tandem 26", steel',
        service: 'Wheel build, rear',
        stage: 'waiting-for-part',
        mechanic: 'Nadia Kraus',
        receivedOn: '2026-11-20',
        dueOn: '2026-12-04',
        totalCents: 24300,
        hours: 4,
        parts: [{ sku: 'WHL-0744', quantity: 1 }],
        note: 'Bearing set out of stock. Double slot held for the rebuild.',
    },
    {
        id: 'W-1049',
        customerId: 'c-208',
        bike: 'Courier single-speed',
        service: 'Lights and cables',
        stage: 'ready',
        mechanic: 'Finn Oduya',
        receivedOn: '2026-11-22',
        dueOn: '2026-11-24',
        totalCents: 5880,
        hours: 0.75,
        parts: [
            { sku: 'ELC-0960', quantity: 1 },
            { sku: 'CTL-0801', quantity: 1 },
        ],
        note: 'Off the road costs him money — pushed ahead of W-1046.',
    },
    {
        id: 'W-1050',
        customerId: 'c-201',
        bike: 'Mountain 29", frame M',
        service: 'Bottom bracket, new',
        stage: 'in-workshop',
        mechanic: 'Rike Steinbach',
        receivedOn: '2026-11-23',
        dueOn: '2026-11-28',
        totalCents: 8600,
        hours: 1.25,
        parts: [{ sku: 'DRV-0405', quantity: 1 }],
        note: 'Creaking under power, confirmed on the stand.',
    },
    {
        id: 'W-1051',
        customerId: 'c-204',
        bike: 'Gravel 700c, frame 56',
        service: 'Handlebar tape and bleed',
        stage: 'collected',
        mechanic: 'Nadia Kraus',
        receivedOn: '2026-11-12',
        dueOn: '2026-11-13',
        totalCents: 4690,
        hours: 0.5,
        parts: [{ sku: 'CTL-0890', quantity: 1 }],
        note: '',
    },
    {
        id: 'W-1052',
        customerId: 'c-205',
        bike: 'City 26", frame 48',
        service: 'Gear hub service',
        stage: 'cancelled',
        mechanic: 'Finn Oduya',
        receivedOn: '2026-11-10',
        dueOn: '2026-11-18',
        totalCents: 0,
        hours: 0,
        parts: [],
        note: 'Customer withdrew the job — the bike is being sold on instead.',
    },
    {
        id: 'W-1053',
        customerId: 'c-203',
        bike: 'Cargo long-tail, electric',
        service: 'Tyre swap, both wheels',
        stage: 'intake',
        mechanic: 'Rike Steinbach',
        receivedOn: '2026-11-25',
        dueOn: '2026-12-01',
        totalCents: 11260,
        hours: 1,
        parts: [{ sku: 'WHL-0612', quantity: 2 }],
        note: 'Wide stand in bay 3 booked for Monday.',
    },
];

/** What a stage is called on screen. */
export const stageLabels: Record<JobStage, string> = {
    intake: 'At the counter',
    'in-workshop': 'In the workshop',
    'waiting-for-part': 'Waiting for a part',
    ready: 'Ready',
    collected: 'Collected',
    cancelled: 'Cancelled',
};

/**
 * Which badge tone a stage carries. It is a map rather than a property of the stage so the
 * demo shows what a consuming application does: the tones are design, the stages are data.
 */
export const stageTones: Record<JobStage, Tone> = {
    intake: 'gray',
    'in-workshop': 'teal',
    'waiting-for-part': 'orange',
    ready: 'green',
    collected: 'blue',
    cancelled: 'red',
};

const customersById = new Map(customers.map((customer) => [customer.id, customer]));
const partsBySku = new Map(spareParts.map((part) => [part.sku, part]));

/** The customer behind a job, or `undefined` for an id nothing matches. */
export function customerOf(job: RepairJob): Customer | undefined {
    return customersById.get(job.customerId);
}

/** A part by shelf number, or `undefined` for a number nothing matches. */
export function partOf(line: PartLine): SparePart | undefined {
    return partsBySku.get(line.sku);
}

/** A job by its tag number, or `undefined`. */
export function jobById(id: string): RepairJob | undefined {
    return repairJobs.find((job) => job.id === id);
}

/**
 * A conversation on one repair job, for the comment family.
 *
 * **The level vocabulary here is placeholder and deliberately generic.** The family's whole
 * premise is that the consumer declares its own words for who may read a comment, so a demo that
 * borrowed a real application's names would teach the wrong thing. `My team only`, `Shared
 * inside` and `Everyone involved` say what they do and belong to nobody.
 */
export const commentLevels: CommentLevel[] = [
    { key: 'internal', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'everyone', label: 'Everyone involved', reach: 2, external: true },
];

/**
 * Five levels, because `SegmentedChoice`'s own docblock stops at "three or four: past that the row
 * stops being readable and a select is the better tool". The model is unbounded, so the page draws
 * five and the answer gets looked at rather than assumed.
 */
export const fiveCommentLevels: CommentLevel[] = [
    { key: 'me', label: 'Only me', reach: 0 },
    { key: 'internal', label: 'My team only', reach: 1 },
    { key: 'shared', label: 'Shared inside', reach: 2 },
    { key: 'partners', label: 'Everyone on the job', reach: 3 },
    { key: 'everyone', label: 'Everyone involved', reach: 4, external: true },
];

/** The thread on job 2041: the mechanic, the customer and the parts supplier. */
export const jobComments: CommentNode[] = [
    {
        id: 'k-1',
        author: 'Rike Steinbach',
        role: 'Workshop',
        timestamp: 'today, 09:12',
        datetime: '2026-12-02T09:12:00Z',
        levelKey: 'internal',
        unread: true,
        body: '<p>Rear hub has play in it. I would rather replace the bearings than re-grease them — the cones are pitted.</p>',
        answers: [
            {
                id: 'k-1-1',
                author: 'Jonas Weiß',
                role: 'Workshop',
                timestamp: 'today, 09:31',
                datetime: '2026-12-02T09:31:00Z',
                levelKey: 'internal',
                body: '<p>Agreed. We have one set on the shelf, the other is on order.</p>',
            },
        ],
    },
    {
        id: 'k-2',
        author: 'Mara Linden',
        initials: 'ML',
        role: 'Customer',
        roleTone: 'teal',
        timestamp: 'today, 10:04',
        datetime: '2026-12-02T10:04:00Z',
        levelKey: 'everyone',
        body: '<p>Fine by me. Can it still be ready for <b>Friday</b>? I ride to work on it.</p>',
        answers: [
            {
                id: 'k-2-1',
                author: 'Rike Steinbach',
                role: 'Workshop',
                timestamp: 'today, 10:20',
                datetime: '2026-12-02T10:20:00Z',
                levelKey: 'everyone',
                body: '<p>Friday afternoon, yes — the bearings arrive Thursday.</p>',
            },
        ],
    },
    {
        id: 'k-3',
        author: 'Velo Teile GmbH',
        initials: 'VT',
        role: 'Supplier',
        roleTone: 'orange',
        timestamp: 'yesterday, 16:40',
        datetime: '2026-12-01T16:40:00Z',
        levelKey: 'shared',
        body: '<ul><li>Hub bearing set 6001-2RS — dispatched</li><li>Cone set — back in stock on the 9th</li></ul>',
    },
];
