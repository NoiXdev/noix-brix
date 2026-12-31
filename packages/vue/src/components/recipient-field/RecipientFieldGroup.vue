<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    RECIPIENT_FIELD_LABELS,
    dragCopyOf,
    formatLabel,
    recipientDropIndex,
    recipientKey,
    recipientLabel,
    stepRecipientField,
    type DragState,
} from '@noix-dev/brix-core';
import { computed, nextTick, provide, ref, shallowRef, useId, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePointerDrag } from '../../lib/pointerDrag';
import {
    RECIPIENT_FIELD_GROUP_KEY,
    type RecipientFieldGroupContext,
    type RecipientFieldGroupEntry,
} from './recipientFieldGroup';
import { RECIPIENT_COPY, RECIPIENT_GROUP_DRAGGING, RECIPIENT_SR } from './recipientFieldClasses';
import type { RecipientFieldGroupProps } from './props';

/**
 * Joins recipient fields (To, Cc and Bcc), so that a recipient moves from one to another by a
 * pointer and by the keys. A `RecipientField` inside it joins it; give each one a `listLabel`,
 * which names it when a move is said ("Jonas Brecht moved to Cc"). The group has no model: each
 * field keeps emitting its own `update:modelValue`, and a move is an addition to the field it goes
 * to, then a removal from the field it left, each through that field's `commit`. A refused
 * addition leaves both as they were; a refused removal leaves the recipient in both.
 *
 * A chip dragged by a pointer stays where it was as a dashed outline, a copy with a 2px
 * `--primary` edge follows the pointer, the field it would land in takes a `--primary` edge, and
 * a 2px bar marks the place among its chips. Released over no field, or over the field it came
 * from, it goes back; over a field that is disabled, read only or full it lands nowhere; over a
 * field that already holds the address, that field keeps its own and marks it, and nothing moves.
 *
 * An address typed, pasted or picked in one field while another field of the group holds it is not
 * added, and the status line names that other field ("Jonas Brecht is already in To."). A typed
 * text stays in the input; a pasted part is dropped and not counted as refused. A value the caller
 * gives is drawn as given.
 *
 * On a chip's remove button, Alt+ArrowUp and Alt+ArrowDown move the recipient to the end of the
 * previous or next field that takes it, in document order; the move is said by the field it went
 * to and focus follows the chip. At the first and the last such field nothing happens.
 */
const props = defineProps<RecipientFieldGroupProps & /* @vue-ignore */ ElementPassThrough>();

defineSlots<{
    /** The fields, laid out in elements of your own. */
    default?(): unknown;
}>();

const labels = useFamilyLabels(RECIPIENT_FIELD_LABELS);
const uid = useId();
const root = ref<HTMLElement | null>(null);
const entries = shallowRef<readonly RecipientFieldGroupEntry[]>([]);

/** The fields in document order, read each time, never in the order they joined. */
function ordered(): RecipientFieldGroupEntry[] {
    return entries.value.slice().sort((a, b) => {
        const one = a.box();
        const two = b.box();
        if (one === null || two === null || one === two) return 0;
        return one.compareDocumentPosition(two) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
}
const entryOf = (field: string) => entries.value.find((entry) => entry.id === field);
/** Whether a field of the group is busy: its commit, or a removal after a move, waits. */
const settling = () => entries.value.some((entry) => entry.busy());

/** An item id for the engine: a field and a key, since one address may sit in two fields. */
const SEP = '\u0000';
const itemId = (field: string, key: string) => `${field}${SEP}${key}`;
function parse(id: string): { field: string; key: string } {
    const at = id.indexOf(SEP);
    return { field: id.slice(0, at), key: id.slice(at + 1) };
}

/**
 * Moves the recipient at `index` of `from` into `to`, at `at` or the end: the addition first,
 * then, once it is reported, the removal. Answers whether a move was asked for.
 */
function move(
    from: RecipientFieldGroupEntry,
    index: number,
    to: RecipientFieldGroupEntry,
    at: number | undefined,
    follow: boolean,
): boolean {
    const recipient = from.value()[index];
    // One move at a time: while a field waits for its commit, a second move of the same chip
    // could land it in two fields.
    if (recipient === undefined || settling() || !from.gives() || !to.takes()) return false;
    const key = recipientKey(recipient);
    const said = formatLabel(labels.value.recipientFieldMoved, {
        name: recipientLabel(recipient),
        field: to.label(),
    });
    // Focus follows only from where the move left it, as a removal's does: the remove button, or
    // nowhere, once the target's commit has waited.
    const was = document.activeElement;
    const result = to.take(recipient, at, said, () => {
        const active = document.activeElement;
        const keep = follow && (active === was || active === null || active === document.body);
        const now = from.value().findIndex((each) => recipientKey(each) === key);
        if (now >= 0) from.give(now);
        if (keep) to.focusChip(key);
    });
    return result !== false;
}

function moveBy(field: string, index: number, direction: 1 | -1): boolean {
    const fields = ordered();
    const from = fields.findIndex((entry) => entry.id === field);
    if (from < 0 || !fields[from]!.gives()) return false;
    const to = stepRecipientField(fields.length, from, direction, (at) => fields[at]!.takes());
    if (to < 0) return false;
    return move(fields[from]!, index, fields[to]!, undefined, true);
}

/** The chip a pointer drags, where it came from. */
const dragged = shallowRef<{ field: string; key: string } | null>(null);
/** Where the drop bar is drawn: a field and the index among its chips it lands before. */
const bar = shallowRef<{ field: string; index: number } | null>(null);

/** The place among the target's chips under the pointer. */
function barFor(state: DragState): { field: string; index: number } | null {
    const target = state.target;
    const entry = target === null ? undefined : entryOf(target.container);
    if (target === null || entry === undefined || state.point === null) return null;
    const box = entry.box();
    const dir = box !== null && getComputedStyle(box).direction === 'rtl' ? 'rtl' : 'ltr';
    const rects = entry.chips().map((chip) => chip.getBoundingClientRect());
    return { field: entry.id, index: recipientDropIndex(state.point, rects, dir) };
}

const drag = usePointerDrag(root, {
    axis: 'both',
    // Over no field, a release goes back: only a pointer over a box, or within a few pixels of
    // one, reaches it.
    reach: 8,
    containers: () =>
        ordered().flatMap((entry) => {
            const box = entry.box();
            if (box === null) return [];
            const chips = entry.chips();
            const items = entry.value().flatMap((recipient, index) => {
                const element = chips[index];
                return element === undefined
                    ? []
                    : [{ id: itemId(entry.id, recipientKey(recipient)), element }];
            });
            return [{ id: entry.id, element: box, items, flow: 'horizontal' as const }];
        }),
    // The field it came from and a field that takes nothing are no target.
    constrain: (target, _id, from) => {
        if (target.container === from.container) return null;
        return entryOf(target.container)?.takes() ? target : null;
    },
    onChange: (state, previous) => {
        // The drop and the cancel clear the bar: the drop reads it after this change.
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging') dragged.value = parse(state.id);
        bar.value = barFor(state);
    },
    onDrop: ({ id, to }) => {
        const { field, key } = parse(id);
        const at = bar.value?.field === to.container ? bar.value.index : undefined;
        dragged.value = null;
        bar.value = null;
        const from = entryOf(field);
        const target = entryOf(to.container);
        if (from === undefined || target === undefined) return;
        const index = from.value().findIndex((each) => recipientKey(each) === key);
        if (index >= 0) move(from, index, target, at, false);
    },
    onCancel: () => {
        dragged.value = null;
        bar.value = null;
    },
});

const pointerDragging = computed(
    () => dragged.value !== null && drag.state.value.phase === 'dragging',
);

// A field whose chips change under a drag moves its boxes: the engine measures them again.
watch(
    () => entries.value.map((entry) => entry.value()),
    () => {
        if (drag.state.value.phase === 'dragging') void nextTick(() => drag.remeasure());
    },
);

function press(event: PointerEvent, field: string, key: string): void {
    // A press on a chip's button is the button's.
    if ((event.target as Element | null)?.closest('button') != null) return;
    if (settling() || !entryOf(field)?.gives()) return;
    drag.press(event, itemId(field, key));
}

/** The copy under the pointer, placed against the group's root: the chip at the press, moved. */
const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = root.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    // `absolute` places from the padding box, inside the root's own border.
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left - element.clientLeft + translate.x}px`,
        top: `${origin.top - box.top - element.clientTop + translate.y}px`,
    };
});

/** The copy's content: a picture of the dragged chip (core's `dragCopyOf`), built once. */
const copyHost = ref<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const current = dragged.value;
        const entry = current === null ? undefined : entryOf(current.field);
        if (host === null || current === null || entry === undefined) return;
        const index = entry.value().findIndex((each) => recipientKey(each) === current.key);
        const source = entry.chips()[index]?.querySelector('[data-slot="recipient-field-chip"]');
        if (source != null) host.replaceChildren(dragCopyOf(source));
    },
    { flush: 'post' },
);

const context: RecipientFieldGroupContext = {
    register(entry) {
        entries.value = [...entries.value, entry];
        return () => {
            entries.value = entries.value.filter((each) => each !== entry);
        };
    },
    press,
    moveBy,
    ghostIn: (field, key) =>
        pointerDragging.value && dragged.value?.field === field && dragged.value.key === key,
    targeted: (field) => pointerDragging.value && bar.value?.field === field,
    barIn: (field) =>
        pointerDragging.value && bar.value?.field === field ? bar.value.index : null,
    heldElsewhere: (field) =>
        entries.value
            .filter((entry) => entry.id !== field)
            .flatMap((entry) => entry.value().map((recipient) => recipient.address)),
    holderOf(field, recipient) {
        const key = recipientKey(recipient);
        for (const entry of ordered()) {
            if (entry.id === field) continue;
            const held = entry.value().find((each) => recipientKey(each) === key);
            if (held !== undefined) return { recipient: held, label: entry.label() };
        }
        return undefined;
    },
    instructionsId: `${uid}-instructions`,
};
provide(RECIPIENT_FIELD_GROUP_KEY, context);
</script>

<template>
    <div
        ref="root"
        data-slot="recipient-field-group"
        :class="cn(pointerDragging ? RECIPIENT_GROUP_DRAGGING : undefined, props.class)"
    >
        <slot />
        <span :id="`${uid}-instructions`" :class="RECIPIENT_SR">{{
            labels.recipientFieldMoveHint
        }}</span>
        <!-- Last, so that it paints over the fields it is dragged across. -->
        <span
            v-if="copyStyle !== null"
            ref="copyHost"
            data-slot="recipient-field-copy"
            aria-hidden="true"
            inert
            :class="RECIPIENT_COPY"
            :style="copyStyle"
        />
    </div>
</template>
