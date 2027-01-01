<script setup lang="ts">
import {
    Badge,
    Button,
    CommentAttachment,
    CommentAttachments,
    CommentMessage,
    CommentThread,
    FilePreview,
    type CommentEntryContext,
    type CommentEvent,
    type CommentLevel,
    type CommentNode,
    type CommentThreadEntry,
} from '@noix-dev/brix-vue';
import {
    CommentComposer,
    type CommentComposerEditorProps,
} from '@noix-dev/brix-vue/comment-composer';
import type { RichEditorExposed, RichEditorJson } from '@noix-dev/brix-vue/rich-editor';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { commentLevels, fiveCommentLevels, jobComments } from '../fixtures/workshop';
import { portrait, transparentSticker } from '../lib/sampleImages';

/** The thread's filter is the page's state: the family reports the choice and draws the result. */
const filterLevel = ref('');

/** The composer that stores JSON: its draft, what the editor inside is given, and what was sent. */
const stored = ref<RichEditorJson | null>(null);
const storedLog = ref('Nothing sent.');
const bench = [
    { id: 'ml', label: 'Mara Linden', secondary: 'Wheels and brakes' },
    { id: 'jb', label: 'Jonas Brandt', secondary: 'Front desk' },
];
const search =
    (people: typeof bench) =>
    async (query: string): Promise<typeof bench> =>
        people.filter((person) => person.label.toLowerCase().includes(query.toLowerCase()));
/** One function per audience, each kept, so the list changes only when the audience does. */
const searchBench = search(bench);
const searchAll = search([...bench, { id: 'is', label: 'Ida Sommer', secondary: 'Customer' }]);
const storedLevel = ref(commentLevels[0]!.key);
const editorProps = computed<CommentComposerEditorProps>(() => ({
    features: ['bold', 'bulletList', 'link'],
    placeholder: 'What was done on the bike?',
    mentions: {
        items: storedLevel.value === commentLevels.at(-1)!.key ? searchAll : searchBench,
    },
    upload: async (file) => ({
        src: `https://example.com/files/${encodeURIComponent(file.name)}`,
    }),
}));
function attach(handle: RichEditorExposed): void {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.multiple = true;
    picker.addEventListener('change', () => handle.insertFiles([...(picker.files ?? [])]));
    picker.click();
}
function sendStored({ body }: { body: RichEditorJson }): void {
    storedLog.value = `Sent: ${JSON.stringify(body)}`;
    stored.value = null;
}

/** The composer whose send is refused at once: how often it was tried. */
const refusedDraft = ref('<p>The chain is ordered.</p>');
const refused = ref(0);
async function refuse(): Promise<void> {
    await Promise.resolve();
    refused.value += 1;
}

/** The composer's draft, its level, and the log the demo writes instead of posting anything. */
const draft = ref('<p>The bearings arrived — fitting them after lunch.</p>');
const level = ref('internal');
const busy = ref(false);
const submits = ref(0);
const log = ref('nothing yet');

const fiveLevel = ref('me');
const answerDraft = ref('<p>Thanks — Friday works.</p>');

const single: CommentNode[] = [jobComments[0]!];

const emptyThread: CommentNode[] = [];

/**
 * A note only the workshop may read, marked in the theme's warning role. `orange` would follow the
 * theme's second brand colour, which may be green.
 */
const noteLevels: CommentLevel[] = [
    { key: 'note', label: 'Workshop only', reach: 0, tone: 'warning' },
    { key: 'customer', label: 'Customer', reach: 1, external: true, tone: 'info' },
];
const noteThread: CommentNode[] = [
    {
        id: 'note',
        author: 'Mara Linden',
        role: 'Workshop',
        levelKey: 'note',
        timestamp: '08:50',
        body: '<p>Call before you order: the last quote was refused.</p>',
    },
    {
        id: 'reply',
        author: 'Hannah Voss',
        role: 'Overdue',
        roleTone: 'danger',
        levelKey: 'customer',
        timestamp: '09:15',
        body: '<p>Is the bike ready on Friday?</p>',
    },
];

/** A thread whose first comment carries a photo and whose answer carries nothing. */
const attachedThread: CommentNode[] = [
    {
        id: 'photo',
        author: 'Sam Okafor',
        timestamp: 'today, 11:40',
        body: '<p>The rear chain is stretched, see the photo.</p>',
        answers: [{ id: 'answer', author: 'Mara Linden', body: '<p>Order a cassette too.</p>' }],
    },
];
/** A job's thread with what happened between the comments: a status change, a person, a quote. */
const eventThread: CommentThreadEntry[] = [
    {
        id: 'c1',
        author: 'Mara Linden',
        timestamp: '09:12',
        body: '<p>The rear hub still clicks after the bearing swap.</p>',
    },
    {
        kind: 'event',
        id: 'status',
        actor: 'Jonas Brandt',
        text: 'changed the status',
        timestamp: '10:40',
        datetime: '2026-12-09T10:40',
        tone: 'warning',
    },
    {
        id: 'c2',
        author: 'Jonas Brandt',
        timestamp: '10:42',
        body: '<p>Freehub ordered, it comes on Wednesday.</p>',
    },
    {
        kind: 'event',
        id: 'added',
        actor: 'Front desk',
        text: 'added Hannah Voss to the job',
        timestamp: '11:05',
        datetime: '2026-12-09T11:05',
    },
    {
        kind: 'event',
        id: 'quote',
        text: 'Quote accepted by the customer',
        timestamp: '11:30',
        datetime: '2026-12-09T11:30',
        tone: 'success',
    },
];

/** A job nobody has written about yet: its history, and no comment. */
const historyOnly = eventThread.filter((entry) => entry.kind === 'event').slice(0, 1);

/** The entry a jump has just reached, ringed for a moment. */
const reached = ref('');

const entryId = (id: string | number): string => `jump-${id}`;

/** A focusable item, so that a jump takes the keyboard and the screen reader along. */
const entryAttributes = ({ entry }: CommentEntryContext) => ({
    id: entryId(entry.id),
    tabindex: -1,
    class:
        reached.value === entry.id
            ? 'ring-ring ring-offset-background rounded-sm ring-2 ring-offset-4 outline-none'
            : 'outline-none',
});

const entryLabel = ({ entry, answer }: CommentEntryContext): string | undefined =>
    entry.kind === 'event' ? undefined : `${answer ? 'Answer' : 'Comment'} by ${entry.author}`;

function jump(): void {
    const item = document.getElementById(entryId('answer'));
    item?.focus({ preventScroll: true });
    // The press asks for the scroll; jsdom has no `scrollIntoView`.
    item?.scrollIntoView?.({ block: 'nearest' });
    reached.value = 'answer';
    window.setTimeout(() => (reached.value = ''), 2000);
}

/** The photos per comment id: a comment that is not in it carries none. */
const photos: Record<string, string[]> = { photo: ['A photo of the worn chain'] };

/**
 * The submit the demo does instead of posting: it reports, then clears the draft, which is what
 * releases the composer's re-entry latch. A second press before that does nothing, which is the
 * guard one of the two implementations this family replaces does not have.
 *
 * **The count is in the line because the rest of it is not evidence.** Without it a second
 * submit overwrites the line with a byte-identical string, so a page test comparing the line
 * before and after a double press passes whether the latch holds or not — it certifies the
 * guard while measuring nothing. The count is the one part of the line that a second submit
 * has to change.
 */
function onSubmit(payload: { body: string; level: string | undefined }): void {
    submits.value += 1;
    log.value = `submit ${submits.value} · level ${payload.level ?? '(none)'} · ${payload.body.length} characters`;
    busy.value = true;
    window.setTimeout(() => {
        busy.value = false;
        draft.value = '';
    }, 400);
}

/**
 * **No declared open states, deliberately.** Every state this family has is on the page at rest:
 * the three empty lines, the escalation guard, the external warning, the five-level switch and
 * the disabled composer are each drawn as their own block. Nothing here has to be opened to be
 * measured.
 *
 * A state was declared here at first — driving the filter — and the instrument answered "left
 * closed: 1 declared state the walk did not drive, so nothing here is a reading of it". It was
 * right: the thread's status line is one node that stays put, so changing the filter adds no
 * element and the walk's "opened nothing" guard refuses it. `OpenState.addsNoElement` exists for
 * exactly that, and its docblock says it must be EARNED by an `open()` that throws when the
 * change is absent. There was nothing to earn it for, because the state was already visible
 * elsewhere on the page — so the honest answer is to declare none rather than leave a standing
 * refusal on the panel, which, as that same docblock warns, camouflages the real one on the day
 * a state genuinely fails to open.
 */
</script>

<template>
    <FamilyPage
        family="comments"
        crumb="Application · Comments"
        title="Comments"
        lead="A conversation on a record: one comment, a thread of them with a single level of
              answers, and the box they are written in. Who may read a comment is the consumer's
              own vocabulary — the family only draws the marker, keeps an answer from reaching
              further than what it answers, warns when a level leaves the house, and defaults to
              the narrowest. The composer ships from its own door because it reaches the rich
              editor; the message and the thread are in the barrel."
    >
        <template #variants>
            <DemoBlock
                title="Both densities, on the same comment"
                note="Two surfaces, one atom. `card` is for reading, `row` for a dense list, and
                      a forced middle fits neither — which is why both ship as a prop. The answer
                      role is a separate axis: an answer takes the smaller avatar at either
                      density."
            >
                <div class="grid gap-6 md:grid-cols-2">
                    <div class="grid gap-2">
                        <p class="text-muted-foreground text-[11px] font-semibold">card</p>
                        <CommentMessage
                            v-bind="{ ...jobComments[0]!, level: commentLevels[0] }"
                            :levels="commentLevels"
                            density="card"
                        />
                    </div>
                    <div class="grid gap-2">
                        <p class="text-muted-foreground text-[11px] font-semibold">row</p>
                        <CommentMessage
                            v-bind="{ ...jobComments[0]!, level: commentLevels[0] }"
                            :levels="commentLevels"
                            density="row"
                        />
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A thread, with answers, an unread comment and marked levels"
                note="The level is a 3px edge in its tone plus a badge — never a wash of the whole
                      message. Four grounds were tried for a wash over three themes and both
                      modes, 24 readings, and none exceeded 1.29 against the card. The unread dot
                      is `--primary`, because `--brand-alt` measured 2.82 in noix dark against the
                      3:1 a non-text mark needs. The thread draws no card of its own."
            >
                <CommentThread
                    v-model:filter-level="filterLevel"
                    :comments="jobComments"
                    :levels="commentLevels"
                />
            </DemoBlock>

            <DemoBlock
                title="The same thread at the row density"
                note="The thread gap follows the density, 14px at card and 10px at row, and every
                      answer keeps its own smaller avatar."
            >
                <CommentThread :comments="jobComments" :levels="commentLevels" density="row" />
            </DemoBlock>

            <DemoBlock
                title="A level in the theme's warning tone"
                note="A level and a role pill take `info`, `success`, `warning` and `danger`, each on the
                      theme's own role, beside the badge's hues. `orange` and `teal` follow the
                      theme's brand colours, so a mark that has to warn takes `warning`."
            >
                <CommentThread :comments="noteThread" :levels="noteLevels" />
            </DemoBlock>

            <DemoBlock
                title="A message with attachments"
                note="The `attachments` slot sits between the body and the actions and draws no look
                      of its own: spacing and wrapping, the actions row's shape. What goes in it is
                      the consumer's; here two `FilePreview`s, the page's sample pictures standing
                      in for the photo and the scanned quote. A thread hands the same slot on with
                      the comment and whether it is an answer."
            >
                <CommentMessage
                    author="Sam Okafor"
                    role="Workshop"
                    timestamp="today, 11:40"
                    body="<p>The chain is past 0.75 % wear and has hooked two cogs. Photo attached, with the quote for the parts.</p>"
                >
                    <template #attachments>
                        <FilePreview
                            :preview-url="portrait"
                            has-file
                            alt="A photo of the worn chain"
                        />
                        <FilePreview
                            :preview-url="transparentSticker"
                            has-file
                            alt="The parts quote"
                        />
                    </template>
                </CommentMessage>
            </DemoBlock>

            <DemoBlock
                title="Attachments in a thread"
                note="A thread hands its `attachments` slot to every comment, and a comment the slot
                      draws nothing for gets no row: here only the first carries a photo, and the
                      answer under it carries nothing."
            >
                <CommentThread :comments="attachedThread">
                    <template #attachments="{ comment }">
                        <FilePreview
                            v-for="alt in photos[String(comment.id)] ?? []"
                            :key="alt"
                            :preview-url="portrait"
                            has-file
                            :alt="alt"
                        />
                    </template>
                </CommentThread>
            </DemoBlock>

            <DemoBlock
                title="Events in a thread"
                note="An entry with `kind: 'event'` is drawn where it happened: a marker in the
                      tone, in the avatar's column, the actor, the text and the time. It has no
                      answers and no tab stop. The `event-icon` slot draws the marker's glyph, and
                      the `event` slot replaces a row, here for the status change with two badges."
            >
                <CommentThread :comments="eventThread">
                    <template #event-icon="{ event }">
                        <svg
                            v-if="event.tone === 'success'"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.5"
                        >
                            <path d="M5 12l5 5 9-10" />
                        </svg>
                        <svg
                            v-else-if="event.tone === 'warning'"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.5"
                        >
                            <circle cx="12" cy="12" r="9" />
                            <path d="M12 7v5l3 2" />
                        </svg>
                    </template>
                </CommentThread>
            </DemoBlock>

            <DemoBlock
                title="A status change through the event slot"
                note="A state change is the caller's content, not a field: the slot draws the badges
                      and the arrow, with a hidden 'to' so it reads as a sentence."
            >
                <CommentThread :comments="eventThread.slice(0, 2)">
                    <template #event="{ event }">
                        <div class="flex items-center gap-3 text-[12.5px]">
                            <span class="w-[34px] shrink-0" />
                            <span class="flex flex-wrap items-center gap-1.5">
                                <b class="font-semibold">{{ (event as CommentEvent).actor }}</b>
                                {{ event.text }}
                                <Badge tone="neutral">On the bench</Badge>
                                <span aria-hidden="true">→</span>
                                <span class="sr-only">to</span>
                                <Badge tone="warning">Waiting for parts</Badge>
                            </span>
                        </div>
                    </template>
                </CommentThread>
            </DemoBlock>

            <DemoBlock
                title="Events alone"
                note="A new job holds only what happened to it. Events are something to read, so the
                      thread does not add that there are no comments yet."
            >
                <CommentThread :comments="historyOnly" />
            </DemoBlock>

            <DemoBlock
                title="Jump to a comment"
                note="`entryAttributes` puts an id, a class and a tab index on each entry's list item, an answer's
                      included, and `entryLabel` makes each message an article with a name. The
                      button moves the focus to the answer and rings it for two seconds."
            >
                <div class="grid justify-items-start gap-3">
                    <Button variant="outline" size="sm" @click="jump">Go to the answer</Button>
                    <CommentThread
                        class="w-full"
                        :comments="attachedThread"
                        :entry-attributes="entryAttributes"
                        :entry-label="entryLabel"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Attachment boxes"
                note="`CommentAttachments` and `CommentAttachment` are the family's own row for the
                      slot: a box per file with a 28px picture or a file glyph, the name as a link
                      named with its size, and the size. Boxes wrap and a long name is cut."
            >
                <CommentMessage
                    author="Mara Linden"
                    timestamp="09:12"
                    body="<p>Photos of the hub and the quote from the supplier.</p>"
                >
                    <template #attachments>
                        <CommentAttachments>
                            <CommentAttachment
                                name="rear-hub-crack.jpg"
                                href="#rear-hub-crack"
                                :size="1_200_000"
                                :preview-url="portrait"
                            />
                            <CommentAttachment
                                name="quote-freehub.pdf"
                                href="#quote-freehub"
                                :size="84_000"
                                type="application/pdf"
                            />
                        </CommentAttachments>
                    </template>
                </CommentMessage>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Three empty states, which are three different facts"
                note='Loading, nothing at all, and nothing at this level. The third is the one
                      that matters: a reader whose filter is hiding the conversation needs to be
                      told that rather than that there is nothing to see. It is one
                      `role="status"` node that stays put and changes its text, so a
                      screen reader hears the change.'
            >
                <div class="grid gap-4">
                    <CommentThread :comments="emptyThread" loading />
                    <CommentThread :comments="emptyThread" />
                    <CommentThread
                        :comments="single"
                        :levels="commentLevels"
                        filter-level="shared"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="No silent escalation"
                note="Answering a comment that only the team can read: every wider level is
                      disabled and the reason is in words, not in a strike-through. A parent whose
                      level the consumer no longer declares is the same picture — unknown must not
                      quietly mean unconstrained."
            >
                <div class="grid gap-4">
                    <CommentComposer
                        v-model="answerDraft"
                        :levels="commentLevels"
                        level="internal"
                        parent-level="internal"
                    />
                    <CommentComposer
                        v-model="answerDraft"
                        :levels="commentLevels"
                        level="internal"
                        parent-level="a-level-since-removed"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="The warning comes from the flag, never from the name"
                note="`Everyone involved` carries `external: true`, so the composer says what it
                      costs, with the same 3px bar in the same ink the message draws for that
                      level. Rename the level and the warning follows the flag; clear the flag and
                      it goes, whatever the level is called."
            >
                <CommentComposer v-model="answerDraft" :levels="commentLevels" level="everyone" />
            </DemoBlock>

            <DemoBlock
                title="Five levels, past what the switch was drawn for"
                note='`SegmentedChoice`&apos;s own docblock stops at three or four — "past that the
                      row stops being readable and a select is the better tool". The level
                      model is unbounded, so here is what five actually looks like, to be looked
                      at rather than assumed. The row wraps; at five the labels are what carries
                      it, and a consumer with more levels than this wants a select.'
            >
                <CommentComposer
                    v-model="answerDraft"
                    :levels="fiveCommentLevels"
                    :level="fiveLevel"
                    @update:level="fiveLevel = $event"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="The composer, which is the family's one form control"
                note="One box: the editor gives up its own border, radius and ring, and this box
                      draws them around the editor and the footer together. The resting edge is
                      `--muted-foreground`, the rule for an active text field, rather than the
                      record's `--border` — 1.26 to 1.57 against the page versus 5.49 to 8.32.
                      Pressing Send twice does one submit: the latch releases on an edit or on
                      `busy` falling, never on a second press."
            >
                <div class="grid gap-3">
                    <CommentComposer
                        v-model="draft"
                        :levels="commentLevels"
                        :level="level"
                        :busy="busy"
                        :limit="2000"
                        @update:level="level = $event"
                        @submit="onSubmit"
                    />
                    <p class="text-muted-foreground text-[11.5px]" data-testid="comments-log">
                        {{ log }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A body as JSON, with mentions and an attachment"
                note="A composer that stores the editor's JSON (`format` set to `json`) and hands the
                      editor its own props through `editorProps`: a short `features` list, the
                      `mentions` list on `@`, an `upload` and a placeholder. The button before Send is
                      the page's own, drawn through `actions`, and hands the files picked to the
                      editor's `handle`; a file or a mention alone is enough to send. Who `@` offers follows
                      the level: the customer only on the widest. Changing the level gives the editor
                      another `items`, and a list that is open closes."
            >
                <div class="grid gap-3">
                    <CommentComposer
                        v-model="stored"
                        v-model:level="storedLevel"
                        format="json"
                        :levels="commentLevels"
                        :editor-props="editorProps"
                        @submit="sendStored"
                    >
                        <template #actions="{ handle }">
                            <Button type="button" size="sm" variant="ghost" @click="attach(handle)">
                                Attach a file
                            </Button>
                        </template>
                    </CommentComposer>
                    <p class="text-muted-foreground text-[11.5px]" data-testid="comments-stored">
                        {{ storedLog }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A send that fails at once"
                note="A send may answer with a promise. This one is refused at once, before a `busy` flag
                      could have been drawn; the draft stays, and once the promise settles the same
                      text can be sent again."
            >
                <div class="grid gap-3">
                    <CommentComposer
                        v-model="refusedDraft"
                        :levels="commentLevels"
                        @submit="refuse"
                    />
                    <p
                        role="status"
                        class="text-muted-foreground text-[11.5px]"
                        data-testid="comments-refused"
                    >
                        {{ refused === 0 ? 'Not sent yet.' : `Not sent. Tries: ${refused}` }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Disabled, and with a header band"
                note="`disabled` is `opacity-50` and nothing else, every family, no exceptions.
                      The header band collapses when nothing fills it, so a composer without one
                      has no empty strip above the editor."
            >
                <CommentComposer v-model="answerDraft" :levels="commentLevels" disabled>
                    <template #header>
                        <p class="text-muted-foreground text-[11.5px]">
                            Answering Mara Linden · job 2041
                        </p>
                    </template>
                </CommentComposer>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="What the consumer owns"
                note="Props in, events out. The body arrives as HTML and the consumer sanitises
                      it; loading, paging, read state, permissions and masking stay outside. The
                      level vocabulary is the consumer's — key, label, reach, and optionally
                      `external` and `tone` — and four behaviours are the family's: no silent
                      escalation, the warning from the flag, the narrowest level as the default,
                      and one level list serving both writing and filtering."
            >
                <pre
                    class="bg-muted text-foreground overflow-x-auto rounded-lg p-3 text-[11.5px]"
                ><code>import { CommentThread, type CommentLevel } from '@noix-dev/brix-vue';
import { CommentComposer } from '@noix-dev/brix-vue/comment-composer';

const levels: CommentLevel[] = [
    { key: 'internal', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'everyone', label: 'Everyone involved', reach: 2, external: true },
];</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
