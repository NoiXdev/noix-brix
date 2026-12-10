<script setup lang="ts">
import {
    Button,
    Card,
    CardContent,
    FormField,
    Input,
    Timeline,
    type TimelineGroupToggle,
    type TimelineItem,
} from '@noix-dev/brix-vue';
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const base = Date.now();
const at = (ago: number) => base - ago;

/** The glyphs this page draws, as path data: the package's own icons are internal. */
const PATHS = {
    comment: 'M4 5h16v11H9l-5 4z',
    status: 'M5 12h14M13 6l6 6-6 6',
    box: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
    alert: 'M12 3l9 17H3zM12 10v4M12 17h.01',
    clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
    user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
    check: 'M5 12l5 5 9-10',
} as const;
type Glyph = keyof typeof PATHS;

const glyphs = new Map<string | number, Glyph>();
function entry(item: TimelineItem, glyph?: Glyph): TimelineItem {
    if (glyph) glyphs.set(item.id, glyph);
    return item;
}
const pathOf = (item: TimelineItem) => {
    const glyph = glyphs.get(item.id);
    return glyph ? PATHS[glyph] : null;
};

const activity = ref<TimelineItem[]>([
    entry({
        id: 'a1',
        at: at(12 * MIN),
        actor: 'Mara Linden',
        text: 'commented on Job #1042',
        avatar: { initials: 'ML' },
        body: 'The rear hub still clicks after the bearing swap. Can you look at the freehub too?',
    }),
    entry(
        {
            id: 'a2',
            at: at(2 * HOUR),
            actor: 'Jonas',
            text: 'changed the status',
            tone: 'info',
            transition: {
                from: { label: 'Waiting for parts', tone: 'warning' },
                to: { label: 'Ready', tone: 'success' },
            },
        },
        'status',
    ),
    entry(
        {
            id: 'a3',
            at: at(3 * HOUR),
            actor: 'Parts desk',
            text: 'received a freehub body, 11-speed',
            tone: 'success',
        },
        'box',
    ),
    entry(
        {
            id: 'a4',
            at: at(DAY),
            actor: 'Card reader',
            text: 'refused a payment for invoice 2026-311',
            tone: 'danger',
        },
        'alert',
    ),
    entry(
        {
            id: 'a5',
            at: at(DAY + 90 * MIN),
            actor: 'Workshop',
            text: 'moved the pick-up of Job #1042 to Friday',
            tone: 'warning',
            body: 'The supplier ships the freehub on Wednesday.',
        },
        'clock',
    ),
    entry(
        { id: 'a6', at: at(DAY + 7 * HOUR), actor: 'Mara Linden', text: 'was added as a customer' },
        'user',
    ),
]);

const pages = ref(0);
const loadingMore = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
function loadMore() {
    loadingMore.value = true;
    timer = setTimeout(() => {
        const page = pages.value + 1;
        const start = 3 * DAY + page * DAY;
        activity.value = [
            ...activity.value,
            entry(
                {
                    id: `p${page}-1`,
                    at: at(start),
                    actor: 'Jonas',
                    text: 'finished the test ride',
                    tone: 'success',
                },
                'check',
            ),
            entry(
                {
                    id: `p${page}-2`,
                    at: at(start + 2 * HOUR),
                    actor: 'Jonas',
                    text: 'started work on Job #1042',
                    tone: 'info',
                },
                'status',
            ),
            entry(
                {
                    id: `p${page}-3`,
                    at: at(start + 4 * HOUR),
                    actor: 'Ida Roth',
                    text: 'booked Job #1042 in',
                },
                'user',
            ),
        ];
        pages.value = page;
        loadingMore.value = false;
    }, 500);
}
onBeforeUnmount(() => clearTimeout(timer));

const compact: TimelineItem[] = activity.value.slice(0, 5);

const consumerVars = {
    '--service': 'var(--primary)',
    '--service-on-wash': 'var(--primary-on-wash)',
};
const tones: TimelineItem[] = [
    entry({ id: 't1', at: at(5 * MIN), text: 'Neutral: printed the invoice' }, 'check'),
    entry({ id: 't2', at: at(6 * MIN), text: 'Info: started work', tone: 'info' }, 'status'),
    entry(
        { id: 't3', at: at(7 * MIN), text: 'Success: test ride passed', tone: 'success' },
        'check',
    ),
    entry({ id: 't4', at: at(8 * MIN), text: 'Warning: pick-up moved', tone: 'warning' }, 'clock'),
    entry({ id: 't5', at: at(9 * MIN), text: 'Danger: payment refused', tone: 'danger' }, 'alert'),
    entry(
        {
            id: 't6',
            at: at(10 * MIN),
            text: 'A consumer pair: yearly service due',
            tone: { wash: '--service', ink: '--service-on-wash' },
        },
        'clock',
    ),
];

const notes = ref<TimelineItem[]>([
    { id: 'n1', at: at(50 * MIN), actor: 'Jonas', text: 'noted: the chain is worn past 0.75' },
]);
const draft = ref('');
let noteId = 1;
function addNote() {
    const text = draft.value.trim();
    if (!text) return;
    noteId += 1;
    notes.value = [
        { id: `n${noteId}`, at: Date.now(), actor: 'Jonas', text: `noted: ${text}` },
        ...notes.value,
    ];
    draft.value = '';
}

/** A repair job whose four status changes are one group, and whose parts arrive when asked. */
const statusChanges: TimelineItem[] = [
    {
        id: 's4',
        at: at(40 * MIN),
        tone: 'success',
        transition: { from: { label: 'Test ride' }, to: { label: 'Ready', tone: 'success' } },
    },
    {
        id: 's3',
        at: at(65 * MIN),
        tone: 'info',
        transition: { from: { label: 'Repair' }, to: { label: 'Test ride' } },
    },
    {
        id: 's2',
        at: at(95 * MIN),
        tone: 'warning',
        transition: {
            from: { label: 'Waiting for parts', tone: 'warning' },
            to: { label: 'Repair', tone: 'info' },
        },
    },
    {
        id: 's1',
        at: at(2 * HOUR),
        transition: { from: { label: 'Inspection' }, to: { label: 'Waiting for parts' } },
    },
];
const partsBooked: TimelineItem[] = [
    { id: 'b1', at: at(3 * HOUR), text: 'brake pads, disc', tone: 'info' },
    { id: 'b2', at: at(3 * HOUR + 4 * MIN), text: 'chain, 11-speed', tone: 'info' },
    { id: 'b3', at: at(3 * HOUR + 9 * MIN), text: 'inner tube, 700 x 28', tone: 'info' },
];
const partsLoaded = ref<TimelineItem[]>([]);
const partsLoading = ref(false);
let partsTimer: ReturnType<typeof setTimeout> | undefined;
/** Loads the parts the first time their group opens, as an application would from its server. */
function onGroupToggle({ item, open }: TimelineGroupToggle) {
    if (item.id !== 'g-parts' || !open || partsLoaded.value.length > 0 || partsLoading.value)
        return;
    partsLoading.value = true;
    partsTimer = setTimeout(() => {
        partsLoaded.value = partsBooked;
        partsLoading.value = false;
    }, 600);
}
onBeforeUnmount(() => clearTimeout(partsTimer));
const together = computed<TimelineItem[]>(() => [
    {
        id: 'g-status',
        actor: 'Jonas',
        text: 'moved Job #1042 through four statuses',
        tone: 'info',
        children: statusChanges,
    },
    {
        id: 'g-parts',
        at: at(3 * HOUR - 5 * MIN),
        actor: 'Parts desk',
        text: 'booked three parts out for Job #1042',
        tone: 'success',
        children: partsLoaded.value,
        childCount: 3,
        childrenLoading: partsLoading.value,
    },
    { id: 'g-in', at: at(5 * HOUR), actor: 'Ida Roth', text: 'booked Job #1042 in' },
]);
const openTogether = ref<Array<string | number>>([]);
const openCompact = ref<Array<string | number>>([]);
const lastAction = ref('');

const openStates: OpenState[] = [
    {
        name: 'a group open, its four status changes drawn, at both densities',
        open: async () => {
            openTogether.value = ['g-status'];
            openCompact.value = ['g-status'];
            await nextTick();
            const rows = document.querySelectorAll('[data-slot="timeline-child"]');
            if (rows.length < 8) throw new Error('the status group did not open');
        },
        close: () => {
            openTogether.value = [];
            openCompact.value = [];
        },
    },
];

const same = at(30 * MIN);
const callerOrder: TimelineItem[] = [
    { id: 'o1', at: same, actor: 'Jonas', text: 'fitted the chain (same minute, given first)' },
    { id: 'o2', at: same, actor: 'Jonas', text: 'indexed the gears (same minute, given second)' },
    { id: 'o3', at: at(DAY), actor: 'Workshop', text: 'ordered brake pads' },
    { id: 'o4', at: at(40 * MIN), actor: 'Ida Roth', text: 'called about Job #1042' },
];
</script>

<template>
    <FamilyPage
        family="timeline"
        crumb="Display · Timeline"
        title="Timeline"
        :open-states="openStates"
        lead="What happened to a record, in the order the caller gives: a marker in a tone, the
              actor, the action, a state change, the time and a body, grouped by day."
    >
        <template #variants>
            <DemoBlock
                title="Activity on a job"
                note="Two days on a card. The first entry carries an avatar and a body, the second a state change. Load older activity appends three entries after half a second, twice."
            >
                <Card class="max-w-xl">
                    <CardContent>
                        <Timeline
                            :items="activity"
                            :has-more="pages < 2"
                            :loading-more="loadingMore"
                            @load-more="loadMore"
                        >
                            <template #icon="{ item }">
                                <svg
                                    v-if="pathOf(item)"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                >
                                    <path :d="pathOf(item)!" />
                                </svg>
                            </template>
                        </Timeline>
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Compact, in a side panel"
                note="An 8px dot of the tone, one line per entry cut with an ellipsis, no body and no day headings: the time says the day."
            >
                <Card class="w-80">
                    <CardContent>
                        <Timeline
                            :items="compact"
                            density="compact"
                            label="Activity on Job #1042"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Entries that belong together"
                note="The four status changes of one job are a group: its line says what happened, its time is the span of its entries, and the toggle under it shows them as dot rows. The parts group loads its entries the first time it opens. The group and the last status change carry actions at the end of their rows."
            >
                <Card class="max-w-xl">
                    <CardContent>
                        <Timeline
                            v-model:open-groups="openTogether"
                            :items="together"
                            @group-toggle="onGroupToggle"
                        >
                            <template #actions="{ item }">
                                <Button
                                    v-if="item.id === 'g-status'"
                                    size="xs"
                                    variant="ghost"
                                    @click="lastAction = 'Opened Job #1042'"
                                    >Open job</Button
                                >
                                <Button
                                    v-else-if="item.id === 's4'"
                                    size="xs"
                                    variant="ghost"
                                    @click="lastAction = 'Reverted to Test ride'"
                                    >Undo</Button
                                >
                            </template>
                        </Timeline>
                        <p class="text-muted-foreground mt-2 text-xs" aria-live="polite">
                            {{ lastAction }}
                        </p>
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Entries that belong together, compact"
                note="At compact density a group stays one line: the toggle at its end carries the count."
            >
                <Card class="w-80">
                    <CardContent>
                        <Timeline
                            v-model:open-groups="openCompact"
                            :items="together"
                            density="compact"
                            label="Job #1042, grouped"
                            @group-toggle="onGroupToggle"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Tones"
                note="The five semantic tones on the page, and a consumer's own pair of two custom properties, drawn the same way."
            >
                <div :style="consumerVars">
                    <Timeline :items="tones" :group-by-day="false" label="Tones">
                        <template #icon="{ item }">
                            <svg
                                v-if="pathOf(item)"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            >
                                <path :d="pathOf(item)!" />
                            </svg>
                        </template>
                    </Timeline>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Loading"
                note="Three skeleton entries in the timeline's shape, with one polite status line."
            >
                <Card class="max-w-xl">
                    <CardContent>
                        <Timeline :items="[]" loading />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock title="Empty" note="No entries: the empty state, with the clock glyph.">
                <Card class="max-w-xl">
                    <CardContent>
                        <Timeline :items="[]" />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Caller order"
                note="Drawn as given, never sorted: two entries with the same time keep their order, and the feed returns to today after yesterday, which draws today twice."
            >
                <Timeline :items="callerOrder" />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Under a note field"
                note="A note added in the field above lands at the top of the timeline under it: the caller owns the order and puts the new entry first."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="addNote">
                    <FormField label="Note on Job #1042">
                        <template #default="{ id, describedBy }">
                            <Input :id="id" v-model="draft" :aria-describedby="describedBy" />
                        </template>
                    </FormField>
                    <div><Button type="submit" size="sm">Add note</Button></div>
                    <Timeline :items="notes" :group-by-day="false" label="Notes on Job #1042" />
                </form>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
