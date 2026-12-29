import { createSSRApp, defineComponent, h, type App, type Component } from 'vue';
import manifest from '../package.json';
import { appGlobal } from './setup';

/**
 * What the two server suites share: the usage examples, split into the barrel's families and the
 * door families, and the pinned lists of what the suites cannot cover yet.
 *
 * An example is loaded per case (`load`), never eagerly, so that a family whose modules cannot
 * even be imported where there is no `document` fails its own case and not the whole file.
 */

const loaders = import.meta.glob<{ default: Component }>('./*.vue');
const sources = import.meta.glob<string>('./*.vue', {
    query: '?raw',
    import: 'default',
    eager: true,
});

const familyOf = (path: string): string => path.replace(/^\.\//, '').replace(/\.vue$/, '');

/** Every family with a usage example, by its example's file name. */
export const exampleFamilies: readonly string[] = Object.keys(loaders).map(familyOf).sort();

/**
 * The subpaths of `package.json`'s `exports` that are not a family's door. `./icons` re-exports the
 * internal glyphs (ADR 0013's amendment of 2026-12-26): it has no family and no example, and the
 * glyphs render under a server and hydrate in every barrel example that draws one.
 */
export const NOT_A_DOOR: ReadonlySet<string> = new Set([
    '.',
    './styles.css',
    './package.json',
    './icons',
]);

/**
 * The door families, read from `package.json`'s `exports`: each subpath that is not the barrel,
 * the stylesheet or the manifest, mapped to the component directory its target sits in. A door
 * that is the directory's own `index.ts` takes the whole family. A door that is one module of a
 * barrel family's directory (`./comment-composer`, `comments/composer.ts`, or `./chat-composer`,
 * `chat/composer.ts`) takes that family's
 * example only if the example imports the door; the `comments` and `chat` examples import none,
 * so those families stay in the barrel and their doors have no example.
 */
function doorFamilies(): ReadonlySet<string> {
    const found = new Set<string>();
    for (const [subpath, target] of Object.entries(manifest.exports)) {
        if (NOT_A_DOOR.has(subpath)) continue;
        const parts = target.split('/');
        const dir = parts[3]!;
        const wholeFamily = parts[4] === 'index.ts';
        const source = sources[`./${dir}.vue`];
        const imported =
            source !== undefined && source.includes(`'@noix-dev/brix-vue/${subpath.slice(2)}'`);
        if (wholeFamily || imported) found.add(dir);
    }
    return found;
}

/** Families whose example is filtered out: the door families, by directory name. */
export const DOOR_FAMILIES: ReadonlySet<string> = doorFamilies();

/** Barrel families the suites cannot cover yet, with the reason. Pinned by name in the suite. */
export const NOT_COVERED: Record<string, string> = {};

/**
 * An overlay an example draws shut, drawn open on the first render. `load` imports the barrel per
 * case, as an example is loaded, and `prepare` runs before each render, in the module instances
 * `load` reached. `content` is the text the open overlay shows, and `onServer` is what the server
 * emits of it: `teleported`, into the render's teleport buffer, or `nothing`. `raise`, run on the
 * client once hydration is done, puts in place what the overlay shows there (a toast).
 */
export interface Overlay {
    name: string;
    family: string;
    content: string;
    onServer: 'teleported' | 'nothing';
    load: () => Promise<Component>;
    prepare?: () => Promise<void>;
    raise?: () => Promise<void>;
}

export const OVERLAYS: readonly Overlay[] = [
    {
        name: 'an open Dialog',
        family: 'dialog',
        content: 'New rear tyre.',
        // reka's `DialogPortal` renders its `Teleport` after mount only (no `forceMount`).
        onServer: 'nothing',
        load: async () => {
            const { Dialog } = await import('../src');
            return defineComponent(
                () => () =>
                    h(Dialog, { open: true, title: 'Repair job 1042' }, () => 'New rear tyre.'),
            );
        },
    },
    {
        name: 'an open PopoverPanel',
        family: 'popover-panel',
        content: '26, 28 and 29 inch wheels are in stock.',
        // reka's `PopoverPortal` the same: `usePortalBinding` passes no `forceMount`.
        onServer: 'nothing',
        load: async () => {
            const { Button, PopoverPanel } = await import('../src');
            return defineComponent(
                () => () =>
                    h(
                        PopoverPanel,
                        { open: true },
                        {
                            trigger: () => h(Button, null, () => 'Wheel sizes'),
                            panel: () => h('p', '26, 28 and 29 inch wheels are in stock.'),
                        },
                    ),
            );
        },
    },
    {
        name: 'a ToastHost after a toast raised on the server',
        family: 'toast',
        content: 'Brake cable is out of stock',
        // A toast raised on a server queues nothing, so the host renders empty there.
        onServer: 'nothing',
        load: async () => {
            const { ToastHost } = await import('../src');
            return defineComponent(() => () => h(ToastHost));
        },
        prepare: async () => {
            if (typeof document !== 'undefined') return;
            const { getToasts, toast } = await import('@noix-dev/brix-core');
            // The one development warning a server call gives is core's to pin
            // (`toast.server.test.ts`); here it is set aside so the suites still fail on any other.
            const warn = console.warn;
            console.warn = () => {};
            try {
                toast.error('Brake cable is out of stock');
            } finally {
                console.warn = warn;
            }
            if (getToasts().length > 0) throw new Error('a toast was queued on the server');
        },
        raise: async () => {
            const { toast } = await import('@noix-dev/brix-core');
            // An error toast stays until closed, so it arms no timer of its own.
            toast.error('Brake cable is out of stock');
        },
    },
];

/**
 * A family drawn in a form its usage example does not reach, by name: each is rendered and
 * hydrated at the examples' strictness. Pinned by name.
 */
export interface Variant {
    name: string;
    family: string;
    load: () => Promise<Component>;
}

/** Bench 1's week: two bookings on the 9th, one on the 10th, so a day draws entries and "+n". */
const benchDay = (day: string, from: string, to: string) => ({
    start: `${day}T${from}:00+01:00`,
    end: `${day}T${to}:00+01:00`,
});

async function availabilityVariant(props: Record<string, unknown>): Promise<Component> {
    const { AvailabilityGrid } = await import('../src');
    const rows = [
        {
            id: 'bench-1',
            name: 'Bench 1',
            workingHours: [
                benchDay('2026-12-09', '08:00', '18:00'),
                benchDay('2026-12-10', '08:00', '18:00'),
            ],
            blocks: [
                { ...benchDay('2026-12-09', '08:00', '11:00'), title: 'Chain and cassette #1050' },
                { ...benchDay('2026-12-09', '11:00', '14:00'), title: 'E-bike service #1052' },
                { ...benchDay('2026-12-09', '14:30', '17:00'), tone: 'warning' },
                { ...benchDay('2026-12-10', '09:00', '12:00'), title: 'Brake bleed' },
            ],
            dayMarks: [{ day: '2026-12-10', label: 'Parts delivery', tone: 'info' }],
        },
    ];
    return defineComponent(
        () => () =>
            h(AvailabilityGrid, {
                rows,
                date: '2026-12-10',
                timeZone: 'Europe/Berlin',
                locale: 'en-GB',
                now: '2026-12-10T10:40:00+01:00',
                onBlockPress: () => {},
                ...props,
            } as never),
    );
}

export const VARIANTS: readonly Variant[] = [
    {
        name: "an AvailabilityGrid's day columns with block-press",
        family: 'availability-grid',
        load: () => availabilityVariant({ scale: 'days', layout: 'full' }),
    },
    {
        name: "an AvailabilityGrid's phone bars with block-press",
        family: 'availability-grid',
        load: () => availabilityVariant({ layout: 'compact' }),
    },
    {
        // The column's width follows the clock the language writes, read on the server too.
        name: "an AvailabilityGrid's labelled day columns on a 12-hour clock",
        family: 'availability-grid',
        load: () =>
            availabilityVariant({
                scale: 'days',
                layout: 'full',
                locale: 'en-US',
                dayLabel: 'start',
                dayEntries: 3,
            }),
    },
    {
        // No language: the server and the first client render both take 56px a column.
        name: "an AvailabilityGrid's labelled day columns without a language",
        family: 'availability-grid',
        load: () =>
            availabilityVariant({
                scale: 'days',
                layout: 'full',
                locale: undefined,
                dayLabel: 'start',
            }),
    },
    {
        name: "an AvailabilityGrid's labelled day columns without block-press",
        family: 'availability-grid',
        load: () =>
            availabilityVariant({
                scale: 'days',
                layout: 'full',
                dayLabel: 'title',
                onBlockPress: undefined,
            }),
    },
    {
        // The breakpoint is the stylesheet's: neither side of the hydration asks for a width.
        name: 'a ResultWindowTrigger that is the square under a breakpoint',
        family: 'result-window',
        load: async () => {
            const { ResultWindowTrigger } = await import('../src');
            return defineComponent(
                () => () =>
                    h(ResultWindowTrigger, {
                        label: 'Search',
                        keys: ['Ctrl', 'K'],
                        compactBelow: 'lg',
                    }),
            );
        },
    },
];

/**
 * Overlay cases the suites cannot cover yet, by name, with the reason; skipped in both suites.
 * Pinned by name. A family whose own example passes is not in `NOT_COVERED` for an overlay's sake.
 */
export const OVERLAYS_NOT_COVERED: Record<string, string> = {};

/**
 * Door families that render and hydrate cleanly, found by the suites. Pinned by name. Their
 * examples run in the covered loops beside the barrel's, at the same strictness, so a regression
 * fails. None of the date doors' examples gives a language: they pass on the default.
 */
export const DOORS_COVERED: readonly string[] = [
    'calendar-view',
    'date-picker',
    'date-range-picker',
    'date-time-picker',
    'gantt-chart',
    'location-map',
    'month-navigator',
    'point-map',
    'qr-code',
    'recurrence-field',
    'rich-editor',
    'rule-builder',
    'workflow-builder',
];

/** What one suite records for a client-only door: nothing at all, or a first error. */
export type DoorOutcome = 'clean' | { fails: string };

/** A client-only door: what each suite records for its example, and why it is client-only. */
export interface ClientOnlyDoor {
    /**
     * What the node suite records (`server.test.ts`): `'clean'`, or a piece of the first error it
     * gives. Left out with `hydrate` for a door that has no example of its own.
     */
    node?: DoorOutcome;
    /** What the hydration suite records (`hydrate.test.ts`), the same way. */
    hydrate?: DoorOutcome;
    /** The first error or warning each suite gave, as last measured, in words. */
    why: string;
}

/**
 * Every other door, by its subpath. These are client-only: their examples are recorded and
 * never failed for what they record. Each suite holds its own half of the record to the outcome
 * pinned here, so a door whose error changes or goes away fails that suite, and a door pinned
 * clean in both suites fails the node suite's own check: it belongs in `DOORS_COVERED`. Pinned
 * by name.
 */
export const DOORS_CLIENT_ONLY: Record<string, ClientOnlyDoor> = {
    chart: {
        node: 'clean',
        hydrate: { fails: 'Maximum call stack size exceeded' },
        why:
            'renders in node; hydrating throws RangeError: Maximum call stack size exceeded ' +
            "(chart.js's Animator: its frame helper is fixed when the module loads, and it first " +
            'loaded while the server phase hid window)',
    },
    'chat-composer': {
        why:
            'no example of its own: the chat example imports the barrel, not this door, so no ' +
            'suite renders it',
    },
    'code-editor': {
        node: 'clean',
        hydrate: { fails: 'Hydration node mismatch' },
        why:
            'renders in node; hydrating warns [Vue warn]: Hydration node mismatch: rendered on ' +
            'server: [object Comment], expected on client: Symbol(v-fgt), at <CodeEditor>',
    },
    'comment-composer': {
        why:
            'no example of its own: the comments example imports the barrel, not this door, so ' +
            'no suite renders it',
    },
    'image-crop-dialog': {
        node: { fails: 'HTMLElement is not defined' },
        hydrate: { fails: 'Class extends value undefined is not a constructor or null' },
        why:
            'does not import in node: HTMLElement is not defined (the cropper library defines ' +
            'custom elements when it loads); hydrating throws Class extends value undefined is ' +
            'not a constructor or null',
    },
    'image-upload': {
        node: { fails: 'HTMLElement is not defined' },
        hydrate: { fails: 'Class extends value undefined is not a constructor or null' },
        why:
            'does not import in node: HTMLElement is not defined (it imports the crop dialog and ' +
            'so the cropper library); hydrating throws Class extends value undefined is not a ' +
            'constructor or null',
    },
};

/**
 * Holds one suite's record of a client-only door to the outcome `DOORS_CLIENT_ONLY` pins for
 * that suite. A record of `''` is a clean run.
 */
export function expectDoorOutcome(
    family: string,
    suite: 'node' | 'hydrate',
    recorded: string,
): void {
    const outcome = DOORS_CLIENT_ONLY[family]?.[suite];
    if (outcome === undefined) {
        throw new Error(`${family} has an example and no ${suite} outcome in DOORS_CLIENT_ONLY`);
    }
    if (outcome === 'clean') {
        if (recorded !== '') {
            throw new Error(
                `${family} is pinned clean in the ${suite} suite and gave: ${recorded}`,
            );
        }
    } else if (!recorded.includes(outcome.fails)) {
        throw new Error(
            `${family} is pinned to fail in the ${suite} suite with "${outcome.fails}" and gave: ` +
                (recorded === ''
                    ? 'nothing (if it is clean in both suites, move it to DOORS_COVERED)'
                    : recorded),
        );
    }
}

interface Example {
    family: string;
    load: () => Promise<Component>;
}

const example = (family: string): Example => ({
    family,
    load: async () => (await loaders[`./${family}.vue`]!()).default,
});

/** The barrel's examples: every example whose family is not a door. */
export function barrelExamples(): Example[] {
    return exampleFamilies.filter((family) => !DOOR_FAMILIES.has(family)).map(example);
}

/** The door families' examples. */
export function doorExamples(): Example[] {
    return exampleFamilies.filter((family) => DOOR_FAMILIES.has(family)).map(example);
}

/** What the covered loops run: the barrel's examples and the covered doors'. */
export function coveredExamples(): Example[] {
    return [...barrelExamples(), ...DOORS_COVERED.map(example)];
}

/** The examples of the doors that are client-only: recorded, never failed. */
export function clientOnlyDoorExamples(): Example[] {
    return doorExamples().filter(({ family }) => !DOORS_COVERED.includes(family));
}

/**
 * The application a server would render: the example as its root, with what an application
 * registers globally (`appGlobal`). Every example gets the link component, because an
 * application that renders on a server has a router.
 */
export function exampleApp(component: Component): App {
    const app = createSSRApp(component);
    for (const [name, registered] of Object.entries(appGlobal.components ?? {})) {
        app.component(name, registered as Component);
    }
    return app;
}
