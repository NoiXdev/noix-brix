<script setup lang="ts" generic="F extends RichEditorFormat = 'html'">
import { COMMENTS_LABELS, formatLabel, takeFileDrag } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, getCurrentInstance, ref, shallowRef, useAttrs, watch } from 'vue';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { cn } from '../../lib/cn';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { emitAnswer } from '../../lib/emitAnswer';
import { Button } from '../button';
import {
    RichEditor,
    type RichEditorEmitted,
    type RichEditorExposed,
    type RichEditorFormat,
    type RichEditorJson,
} from '../rich-editor';
import { SegmentedChoice } from '../segmented-choice';
import { TextLimitCounter, textLength } from '../textarea';
import { isBlankBody } from './commentBody';
import { documentText, isBlankDocument, sameBody } from './commentJson';
import { levelByKey, levelOptions, levelTone, narrowestLevel, toneInk } from './commentLevels';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { CommentComposerProps } from './composerProps';

/**
 * The box a comment is written in: the editor, a footer carrying who will be able to read it, and
 * the one button that posts it.
 *
 * **It ships behind its own door, `@noix-dev/brix-vue/comment-composer`, and the message and the thread
 * do not.** It renders `RichEditor`, which carries three tiptap packages as optional peers, and
 * `pnpm proof` fails any module of the root barrel whose graph reaches that family (ADR 0014). So
 * this is a red gate, not a preference. The alternative — taking the editor through a slot — was
 * weighed and rejected: the approved record draws ONE box with the footer inside it, `RichEditor`
 * already draws that box including the focus ring with the offset the control-state recipe wants,
 * and a slotted editor either draws a second box inside this one or pushes the footer out of it.
 * The precedent is exact: `ImageUpload` is behind a door because it statically imports the crop
 * dialog, while `FileUpload`, its library-free sibling, stays in the barrel.
 *
 * **The re-entry guard latches here and releases on evidence.** `submit` is emitted once; a second
 * press does nothing until `modelValue` changes — any edit, and a successful post clears the draft
 * — or `busy` falls from true to false, which is a failure the consumer reported, or the promise
 * an `async` listener returned settles: a flag that goes up and down between two renders is never
 * seen to fall. A press within half a second of the last send is dropped even then, as the second
 * of a double click. A rejection still reaches the application's error handler. A guard that
 * waited only on `busy` would be the original defect again, because the implementation that has
 * that defect never passed one. A guard that never released would be worse. So all three. While
 * `busy` is true nothing is sent at all, whatever the latch says: an edit made meanwhile may open
 * the latch, but the send is refused until the flag falls, and a refused press latches nothing.
 *
 * **Ctrl+Enter or Cmd+Enter in the editor sends**, through `onSend`, the Send button's own
 * guard: the latch, `busy`, `disabled` and a blank body refuse it exactly as they refuse a press.
 *
 * **Four behaviours belong to this family, not to the consumer's vocabulary.** No silent
 * escalation: an answer cannot reach further than the comment it answers, and a parent level this
 * list no longer declares means the ceiling is UNKNOWN, which keeps only the narrowest level —
 * never "no ceiling". The warning comes from a level's `external` flag and never from its name.
 * The default is the narrowest level. One level list serves both writing and filtering.
 *
 * **A blank body is not sent.** In HTML that is `isBlankBody`'s question; in JSON, the document's
 * (`isBlankDocument`). In both, a node of the caller's own (`editorProps.extensions`) that carries
 * no text, an attachment say, is something to send.
 *
 * A file dropped anywhere on the composer stays out of the browser, which would open it in place of
 * the page: with `editorProps.upload` it goes where a paste would, also beside the editor (the
 * header, the footer, the send button), and without one the drop is only cancelled.
 *
 * **It owns no submission.** No request, no optimistic row, no error state: `submit` is an
 * instruction and `busy` is the consumer's answer (ADR 0017).
 *
 * @slot header - - A strip above the editor, inside the box.
 * @slot hint - - Beside the level choice in the footer, before the send button.
 * @slot actions - `{ handle }` - The caller's own controls in the footer, between the counter and the send button. `handle` is the editor's (`RichEditorExposed`), so an attach button can call `handle.insertFiles(files)`. The composer neither disables nor styles them.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<CommentComposerProps<F> & /* @vue-ignore */ ElementPassThrough>();

const emit = defineEmits<{
    /** The body, on every edit: HTML, or with `format="json"` its JSON. */
    (e: 'update:modelValue', body: RichEditorEmitted<F>): void;
    /** The level the writer chose, by key. */
    (e: 'update:level', key: string): void;
    /**
     * The writer pressed send, or Ctrl+Enter or Cmd+Enter in the editor: the body and the level
     * that applies. Sent once until the body changes, `busy` falls back to false or a promise the
     * listener returned settles, and never while `busy` is true. Return one (an `async` listener
     * does) where a request may fail before `busy` was rendered: the same text can then be sent
     * again, half a second after the press at the earliest.
     */
    (e: 'submit', payload: { body: RichEditorEmitted<F>; level: string | undefined }): void;
}>();

const labels = useFamilyLabels(COMMENTS_LABELS);

/**
 * The reach a reply may not exceed. `undefined` is a new comment; a **number** is the reach of the
 * comment being answered; `null` is a parent whose level this list no longer declares, where the
 * ceiling is unknown. `levelOptions` keeps only the narrowest level for `null`, because unknown
 * must not quietly mean unconstrained.
 */
const ceiling = computed<number | null | undefined>(() => {
    if (props.parentLevel === undefined) {
        return undefined;
    }

    const parent = levelByKey(props.levels ?? [], props.parentLevel);

    return parent === undefined ? null : parent.reach;
});

/**
 * The level that will actually be sent, which is not always the one the consumer named.
 *
 * **The ceiling constrains the PAYLOAD, not only the control.** Disabling the wider options is an
 * affordance; it stops a reader choosing one, and it does nothing about a `level` prop that
 * already names one. The specification leaves "whether the level choice is sticky between posts"
 * to the builder, so a consumer that keeps `level` across a reply to a narrower comment arrives
 * here with exactly that — and `SegmentedChoice` draws `aria-checked` from `modelValue` whether or
 * not the option is disabled, so before this the composer drew the disabled widest option as
 * SELECTED, printed "an answer cannot reach further than the comment it answers" underneath it,
 * and submitted the wider level anyway.
 *
 * So a level that fails the ceiling is not the chosen level; the narrowest is. Where the ceiling
 * is unknown only the narrowest is available at all. Where a named level cannot be resolved
 * against `levels`, it cannot be shown to clear the ceiling either, so under a ceiling the
 * narrowest wins — with no ceiling the consumer's key passes through untouched.
 *
 * It does **not** emit `update:level` for a clamp. The prop is the consumer's and the family does
 * not rewrite it; it simply never acts on a value it cannot honour, which is the same rule
 * `CommentThread` follows for a filter whose control it cannot draw. The control shows what will
 * be sent, so the two can no longer disagree, and `submit` carries the level that actually went.
 */
const chosenKey = computed(() => {
    const narrowest = narrowestLevel(props.levels ?? [])?.key;
    const asked = props.level ?? narrowest;

    if (ceiling.value === undefined) {
        return asked;
    }
    if (ceiling.value === null) {
        return narrowest;
    }

    const level = levelByKey(props.levels ?? [], asked);

    return level !== undefined && level.reach <= ceiling.value ? asked : narrowest;
});

const chosenLevel = computed(() => levelByKey(props.levels ?? [], chosenKey.value));

const options = computed(() => levelOptions(props.levels ?? [], ceiling.value));

/** One option fewer than two is a control that cannot be used (Review Focus 2). */
const showLevels = computed(() => (props.levels?.length ?? 0) > 1);

/**
 * Whether the ceiling actually takes something away. The line explaining why is drawn only then —
 * on a new comment, or where the parent already sits at the widest level, it would be noise, and
 * a line a reader learns to skip is worse than no line.
 */
const constrained = computed(() => options.value.some((option) => option.disabled === true));

const external = computed(() => chosenLevel.value?.external === true);

const externalTone = computed(() =>
    chosenLevel.value === undefined
        ? undefined
        : // `props.levels` is non-empty whenever `chosenLevel` resolves, since that is where it
          // was resolved from, so there is no fallback list to supply here.
          levelTone(props.levels ?? [], chosenLevel.value),
);

const sendText = computed(() => props.sendLabel ?? labels.value.commentsSend);
const sendingText = computed(() => props.sendingLabel ?? labels.value.commentsSending);

/**
 * The re-entry latch. Set when `submit` goes out, cleared only on evidence that the last one was
 * dealt with: an edit, a `busy` flag falling back down, or the promise the listener returned
 * settling, which counts for that send only.
 */
const latched = ref(false);
const instance = getCurrentInstance();
let sends = 0;
// The second press of a double click, where the promise of the first has settled by then.
const guard = createConfirmGuard();

watch(
    () => props.modelValue,
    (now, before) => {
        if (sameBody(now, before)) return;
        latched.value = false;
        guard.release();
    },
);

watch(
    () => props.busy,
    (now, before) => {
        // Falling only. A flag going UP is the consumer acknowledging the submit, not finishing it.
        if (before === true && now !== true) {
            latched.value = false;
            guard.release();
        }
    },
);

const contentAttributes = computed(() => ({
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': props.bodyLabel ?? labels.value.commentsBody,
}));

// The editor inside, through what it exposes, and one object that reads it when it is asked.
const area = shallowRef<RichEditorExposed | null>(null);
const handle: RichEditorExposed = {
    get editor() {
        return area.value?.editor;
    },
    insertText: (text) => area.value?.insertText(text),
    insertFiles: (files) => area.value?.insertFiles(files),
    insertMergeField: (token) => area.value?.insertMergeField(token) ?? false,
    closeSuggestions: () => area.value?.closeSuggestions(),
};

/** Files dragged or dropped beside the editor, which takes those on its own box itself. */
function onFiles(event: Event): void {
    const inner = area.value;
    const takes = props.editorProps?.upload !== undefined && inner?.editor?.isEditable === true;
    takeFileDrag(event as DragEvent, takes ? (files) => inner.insertFiles(files) : undefined);
}

const attrs = useAttrs();
/** The consumer's attributes, whose listener for an event runs before the composer's own. */
function rootAttrs(): Record<string, unknown> {
    const own = onFiles as Listener;
    return consumerFirst(attrs, { onDragenter: own, onDragover: own, onDrop: own });
}

/** Whether there is nothing to send, the editor asked about the caller's own nodes. */
function blank(): boolean {
    const body = props.modelValue as string | RichEditorJson | null;
    const editor = area.value?.editor;
    const kinds = editor?.schema.nodes;
    if (typeof body !== 'string') return isBlankDocument(body, kinds);
    if (!isBlankBody(body)) return false;
    return body === '' || editor === undefined || isBlankDocument(editor.getJSON(), kinds);
}

/** How many characters the counter shows. */
const count = computed(() => {
    const body = props.modelValue as string | RichEditorJson | null;
    return textLength(typeof body === 'string' ? body : documentText(body));
});

function onSend(): void {
    if (props.busy === true || latched.value || props.disabled === true || blank()) {
        return;
    }
    if (!guard.take()) return;

    latched.value = true;
    // A blank body went no further, so this one is a string or a document, as `format` says.
    sends += 1;
    const send = sends;
    void emitAnswer(instance, 'onSubmit', () =>
        emit('submit', { body: props.modelValue as RichEditorEmitted<F>, level: chosenKey.value }),
    )?.then(() => {
        if (send === sends) latched.value = false;
    });
}
</script>

<template>
    <div
        data-slot="comment-composer"
        v-bind="rootAttrs()"
        :class="
            cn(
                // The box, once, with the footer inside it. The resting edge is
                // `--muted-foreground`, which is the rule for any active text field; the record
                // draws `--border` there and `docs/design/README.md` carries both figures and the
                // reason. `RichEditor` gives up its own identical box below.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background bg-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2',
                props.class,
            )
        "
    >
        <div
            v-if="$slots.header"
            data-slot="comment-composer-header"
            class="border-input bg-muted/40 border-b px-2.5 py-2"
        >
            <slot name="header" />
        </div>

        <!--
            The editor drops its box and this one keeps it: `cn` is tailwind-merge, so
            `rounded-none border-0 focus-within:ring-0 focus-within:ring-offset-0` removes
            `rounded-lg`, `border`, `focus-within:ring-2` and `focus-within:ring-offset-2` from
            what it would otherwise draw. Measured in the suite against the MERGED class list,
            because a concatenated one would measure nothing.
        -->
        <RichEditor
            v-bind="props.editorProps"
            ref="area"
            :model-value="props.modelValue"
            :format="props.format"
            :content-attributes="contentAttributes"
            :readonly="props.disabled"
            class="rounded-none border-0 focus-within:ring-0 focus-within:ring-offset-0"
            @update:model-value="emit('update:modelValue', $event)"
            @submit="onSend"
        />

        <div data-slot="comment-footer" class="border-input bg-muted/40 border-t px-2.5 py-2">
            <div class="flex flex-wrap items-center gap-2.5">
                <SegmentedChoice
                    v-if="showLevels"
                    data-testid="comment-levels"
                    :model-value="chosenKey ?? ''"
                    :options="options"
                    :group-label="props.levelName ?? labels.commentsLevelName"
                    :disabled="props.disabled"
                    testid-prefix="comment-level"
                    @update:model-value="emit('update:level', $event)"
                />

                <slot name="hint" />

                <!--
                    The count and the send sit in ONE right-hand group, and the auto margin is
                    the group's. Two `ms-auto` in one flex row do not both push right: the first
                    takes the free space before the counter and the second takes what is left
                    before the button, so the pair ends up split by a measured 112px hole where
                    this row's declared gap is 10px. And the margin cannot simply move to the
                    counter, because the counter is not always there — `TextLimitCounter` draws
                    nothing when `limit` is null, which would leave the send button with no auto
                    margin at all and put it back beside the level switch.
                -->
                <div class="ms-auto flex items-center gap-2.5">
                    <TextLimitCounter :count="count" :limit="props.limit ?? null" />

                    <slot name="actions" :handle="handle" />

                    <Button
                        data-testid="comment-send"
                        type="button"
                        size="sm"
                        :disabled="props.disabled"
                        @click="onSend"
                        >{{ props.busy === true ? sendingText : sendText }}</Button
                    >
                </div>
            </div>

            <!--
                The record's `.leaves` row: the same 3px bar in the same ink the message draws for
                that level, so the two surfaces read as one system. The warning follows the
                `external` FLAG, never a name or a key.
            -->
            <p
                v-if="external && externalTone !== undefined"
                data-slot="comment-external"
                class="mt-[9px] flex items-center gap-[7px] text-[12px]"
                :class="toneInk(externalTone)"
            >
                <span
                    data-slot="comment-external-mark"
                    aria-hidden="true"
                    class="w-[3px] self-stretch rounded-sm bg-current"
                />
                {{
                    formatLabel(labels.commentsExternalWarning, {
                        label: chosenLevel?.label ?? '',
                    })
                }}
            </p>

            <p
                v-if="constrained"
                data-slot="comment-no-escalation"
                class="text-muted-foreground mt-[9px] text-[12px]"
            >
                {{ labels.commentsNoEscalation }}
            </p>
        </div>
    </div>
</template>
