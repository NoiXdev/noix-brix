<script setup lang="ts">
import {
    MESSAGE_HEADER_COLLAPSE_AFTER,
    MESSAGE_HEADER_NARROW,
    MESSAGE_HEADER_VISIBLE_ACTIONS,
    MESSAGE_READER_LABELS,
    foldRecipients,
    formatLabel,
    formatMessageHeaderDate,
    isSelfAddress,
    splitMessageActions,
    type MessageAddress,
    type MessageRecipientList,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, useId, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { Avatar } from '../presence';
import {
    MESSAGE_HEADER,
    MESSAGE_HEADER_ADDRESS,
    MESSAGE_HEADER_DATE,
    MESSAGE_HEADER_FROM,
    MESSAGE_HEADER_LIST,
    MESSAGE_HEADER_META,
    MESSAGE_HEADER_META_ITEM,
    MESSAGE_HEADER_MORE,
    MESSAGE_HEADER_NAME,
    MESSAGE_HEADER_RECIPIENT_ADDRESS,
    MESSAGE_HEADER_RECIPIENTS,
    MESSAGE_HEADER_SELF,
    MESSAGE_HEADER_SUBJECT,
    MESSAGE_HEADER_SUBJECT_EMPTY,
    MESSAGE_HEADER_TERM,
    MESSAGE_HEADER_WHO,
    MESSAGE_READER_HIDDEN,
} from './messageReaderClasses';
import MessageHeaderActions from './MessageHeaderActions.vue';
import type { MessageHeaderProps } from './props';

defineOptions({ inheritAttrs: false });

/**
 * What is known about one received message, drawn above its body: the subject as the heading, the
 * sender with a face, the date, the To, Cc and Bcc lists, an attachment count, and the caller's
 * actions.
 *
 * THE SUBJECT is a heading, `h2` by default (`headingLevel` 1 to 6), drawn the same at every level
 * and never cut. An empty one is the label contract's "(no subject)", muted and italic.
 *
 * THE SENDER is the presence family's `Avatar` at `md` (`sm` when the header is narrow), with no
 * presence badge and `aria-hidden`, the name at weight 600 and the address under it. A sender with
 * no name is its address alone, and its face is a "?". `face` is a picture address for the face.
 *
 * THE DATE is a `<time datetime>` in full ("Wed 18 Dec 2026, 09:42"), or the time and the
 * runtime's word for today on the day of `now`, in the language of `locale`, the provider or the
 * page; `formatDate` replaces its text.
 *
 * THE RECIPIENTS are a `<dl>` of To, Cc and Bcc, each drawn only when given and not empty. Folded
 * (the `expanded` model, `false`), each list shows its first `collapseAfter` names (3) and one
 * link-styled toggle, "and N more" with the hidden count over every list, opens all of them, with
 * each address beside its name; "Show fewer" folds them again. The toggle sits at the end of the
 * last list that folds and keeps its focus as its words change; it names the lists it opens with
 * `aria-controls`. Every other folded list ends in a visually hidden ", and N more", so it is not
 * read as complete. An address in `self` is drawn as "me". Addresses are text, not links.
 *
 * THE META LINE holds the attachment count ("Attachments: 3", with a clip glyph) and the `meta`
 * slot; with neither it is not drawn.
 *
 * THE ACTIONS are data, `{ key, label, icon?, disabled?, disabledReason?, iconOnly?, children?,
 * primary? }`: the first `visibleActions` (5, icon-only ones counted) are outline buttons at size
 * `sm`, or ghost icon buttons with `iconOnly`, and the rest go in a ghost "More actions" menu. They
 * are drawn once, after the recipients, and the layout puts them beside the subject on a wide
 * header. Below 480px of the header's own width they fold to the first `narrowVisibleActions` (1)
 * and "More", wrapping rather than overflowing when those do not fit, and stay under the
 * recipients, aligned to the start, where they are read; the face drops to `sm` and the indent
 * goes. Crossing 480px moves them and remounts nothing, so a focused action and an open "More"
 * stay. Pressing one emits `action` with its key and the event that pressed it, once, so a caller
 * reads the keys held with it (a reply in a new window with Shift, say). A middle press emits only
 * for an action with `middlePress`. One worded action may carry emphasis (`primary`,
 * the first that sets it): it is the primary button at size `sm` while it is a button, narrow too,
 * and an ordinary row in "More". There is no destructive look: a delete is a ghost icon button. A
 * disabled action with a reason stays focusable and says why: a button by the shipped
 * `disabledReason`, a row in "More" by being described by its reason, faded, and choosing nothing.
 * An action with `children` opens them, one level deep, and a child's choice emits `action` with
 * the child's key, so keys are unique across the header, children included. In "More" on a wide
 * header it is a row with the menu family's chevron that opens a sub-panel: Enter, Space and the
 * arrow into it in the reading direction (ArrowRight, or ArrowLeft right to left) open it, and the
 * other arrow closes it and puts the focus back on its row. On a narrow header (under 480px, where
 * a phone puts it) the row replaces the panel's rows in place with its children, under a back row
 * that shows the parent's label and is named by `messageReaderBack`: the same keys and a press
 * enter, the focus moves to the first child, and the back row or the other arrow returns to the
 * parent's row. Escape closes "More" from either view, and the direction is read from the page as
 * "More" opens. As a button it opens a menu of its children, with a trailing caret, and takes the
 * focus back after a choice or Escape. An empty `children` draws it disabled; with a
 * `disabledReason` it opens nothing. The header crossing 480px with a menu open never leaves the
 * focus on the page: a parent that folds into "More" hands it to "More", and a redrawn row of
 * "More" to its new row, else to the panel's first row. A row's glyph and label are one group at the row's start, the
 * glyph at 14px (`size-3.5`), so a reason still goes to the row's end.
 *
 * Attributes and `class` land on the root. The width is read after mount, so a server and the
 * first render draw the wide header.
 *
 * @slot meta - - Extra items for the meta line: a label, a folder name, the body's blocked state.
 */
const props = withDefaults(
    defineProps<MessageHeaderProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        subject: '',
        headingLevel: 2,
        face: null,
        to: undefined,
        cc: undefined,
        bcc: undefined,
        self: undefined,
        collapseAfter: MESSAGE_HEADER_COLLAPSE_AFTER,
        date: undefined,
        now: undefined,
        locale: undefined,
        timeZone: undefined,
        formatDate: undefined,
        attachments: 0,
        actions: () => [],
        visibleActions: MESSAGE_HEADER_VISIBLE_ACTIONS,
        narrowVisibleActions: 1,
        class: undefined,
    },
);

const emit = defineEmits<{
    /**
     * An action was pressed, from the row or from "More": its key, and the event that did it, a
     * `KeyboardEvent` for Enter and Space, else a `MouseEvent` (an `auxclick` for a middle press).
     */
    (e: 'action', key: string, event: MouseEvent | KeyboardEvent): void;
}>();

/** Whether every recipient list is open. */
const expanded = defineModel<boolean>('expanded', { default: false });

defineSlots<{
    /** Extra items for the meta line. */
    meta?: () => unknown;
}>();

const attrs = useAttrs();
const slots = useSlots();
const labels = useFamilyLabels(MESSAGE_READER_LABELS);
const locale = useLanguageOrRuntime(() => props.locale);
const uid = useId();
const listId = (list: MessageRecipientList) => `message-header-${uid}-${list}`;

const root = ref<HTMLElement | null>(null);
const narrow = ref(false);
let observer: ResizeObserver | null = null;

// The present: the given `now`, else the clock read at setup and again at mount.
const clock = ref(Date.now());
const toMs = (value: Date | number | string): number =>
    value instanceof Date ? value.getTime() : new Date(value).getTime();
const nowMs = computed(() => {
    const given = props.now === undefined ? Number.NaN : toMs(props.now);
    return Number.isFinite(given) ? given : clock.value;
});

onMounted(() => {
    if (props.now === undefined) clock.value = Date.now();
    if (typeof ResizeObserver !== 'undefined' && root.value) {
        observer = new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect.width ?? 0;
            narrow.value = width > 0 && width < MESSAGE_HEADER_NARROW;
        });
        observer.observe(root.value);
    }
});
onBeforeUnmount(() => observer?.disconnect());

const heading = computed(() => `h${props.headingLevel}`);
const hasSubject = computed(() => props.subject.trim() !== '');
const senderName = computed(() => props.from.name?.trim() ?? '');

const date = computed(() => {
    if (props.date === undefined) return null;
    const formatted = formatMessageHeaderDate(props.date, {
        now: nowMs.value,
        locale: locale.value,
        timeZone: props.timeZone,
    });
    if (formatted === null) return null;
    const text = props.formatDate
        ? props.formatDate(new Date(formatted.iso), {
              now: new Date(nowMs.value),
              locale: locale.value,
              timeZone: props.timeZone,
          })
        : formatted.text;
    return { text, iso: formatted.iso };
});

const folded = computed(() =>
    foldRecipients(
        { to: props.to, cc: props.cc, bcc: props.bcc },
        props.collapseAfter,
        expanded.value,
    ),
);
const terms = computed<Record<MessageRecipientList, string>>(() => ({
    to: labels.value.messageReaderTo,
    cc: labels.value.messageReaderCc,
    bcc: labels.value.messageReaderBcc,
}));
const listIds = computed(() => folded.value.lists.map((list) => listId(list.list)).join(' '));
const toggleText = computed(() =>
    expanded.value
        ? labels.value.messageReaderShowFewer
        : formatLabel(labels.value.messageReaderMore, { count: folded.value.hidden }),
);

/** One recipient as drawn: its separator, its words and their look, and its address when open. */
function names(shown: readonly MessageAddress[]) {
    return shown.map((recipient, index) => {
        const name = recipient.name?.trim() ?? '';
        const self = isSelfAddress(recipient.address, props.self);
        const label = self ? labels.value.messageReaderSelf : name || recipient.address;
        const className = self
            ? MESSAGE_HEADER_SELF
            : name === ''
              ? MESSAGE_HEADER_RECIPIENT_ADDRESS
              : undefined;
        const named = self || name !== '';
        return {
            key: `${index}-${recipient.address}`,
            separator: index > 0 ? ', ' : '',
            label,
            className,
            address: expanded.value && named ? `<${recipient.address}>` : null,
        };
    });
}

/** The one emphasised action: the first worded action that asks for it. */
const emphasis = computed(
    () => props.actions.find((action) => action.primary === true && !action.iconOnly)?.key,
);
// The narrow count, where a value that is not a finite number is 1 rather than the wide default.
const narrowCount = computed(() =>
    Number.isFinite(props.narrowVisibleActions) ? props.narrowVisibleActions : 1,
);
const split = computed(() =>
    splitMessageActions(props.actions, narrow.value ? narrowCount.value : props.visibleActions),
);
const hasMeta = () => props.attachments > 0 || hasContent(slots.meta);
</script>

<template>
    <div
        ref="root"
        v-bind="{ ...attrs, class: undefined }"
        data-slot="message-header"
        :data-narrow="narrow ? '' : undefined"
        :class="cn(MESSAGE_HEADER, props.class)"
    >
        <component
            :is="heading"
            data-slot="message-header-subject"
            :class="cn(MESSAGE_HEADER_SUBJECT, !hasSubject && MESSAGE_HEADER_SUBJECT_EMPTY)"
        >
            {{ hasSubject ? props.subject : labels.messageReaderNoSubject }}
        </component>
        <div :class="MESSAGE_HEADER_FROM">
            <Avatar
                :name="senderName || props.from.address"
                :src="props.face"
                :initials="senderName === '' ? '?' : undefined"
                :size="narrow ? 'sm' : 'md'"
                decorative
            />
            <span :class="MESSAGE_HEADER_WHO">
                <span :class="MESSAGE_HEADER_NAME">{{ senderName || props.from.address }}</span>
                <span v-if="senderName !== ''" :class="MESSAGE_HEADER_ADDRESS">
                    {{ props.from.address }}
                </span>
            </span>
            <time v-if="date" :datetime="date.iso" :class="MESSAGE_HEADER_DATE">
                {{ date.text }}
            </time>
        </div>
        <dl
            v-if="folded.lists.length > 0"
            data-slot="message-header-recipients"
            :class="MESSAGE_HEADER_RECIPIENTS"
        >
            <template v-for="entry in folded.lists" :key="entry.list">
                <dt :class="MESSAGE_HEADER_TERM">{{ terms[entry.list] }}</dt>
                <dd :id="listId(entry.list)" :class="MESSAGE_HEADER_LIST">
                    <span v-for="item in names(entry.shown)" :key="item.key"
                        >{{ item.separator }}<span :class="item.className">{{ item.label }}</span
                        ><template v-if="item.address"
                            >{{ ' '
                            }}<span :class="MESSAGE_HEADER_RECIPIENT_ADDRESS">{{
                                item.address
                            }}</span></template
                        ></span
                    ><span
                        v-if="entry.hidden > 0 && entry.list !== folded.toggle"
                        :class="MESSAGE_READER_HIDDEN"
                        >{{
                            `, ${formatLabel(labels.messageReaderMore, { count: entry.hidden })}`
                        }}</span
                    ><template v-if="entry.list === folded.toggle"
                        >{{ ' '
                        }}<button
                            type="button"
                            data-slot="message-header-more"
                            :aria-expanded="expanded ? 'true' : 'false'"
                            :aria-controls="listIds"
                            :class="MESSAGE_HEADER_MORE"
                            @click="expanded = !expanded"
                        >
                            {{ toggleText }}
                        </button></template
                    >
                </dd>
            </template>
        </dl>
        <!-- Drawn once, after the recipients; the layout puts it beside the subject when wide. -->
        <MessageHeaderActions
            v-if="props.actions.length > 0"
            :split="split"
            :below="narrow"
            :more-label="labels.moreActions"
            :back-label="labels.messageReaderBack"
            :emphasis="emphasis"
            @action="(key, event) => emit('action', key, event)"
        />
        <div v-if="hasMeta()" data-slot="message-header-meta" :class="MESSAGE_HEADER_META">
            <span v-if="props.attachments > 0" :class="MESSAGE_HEADER_META_ITEM">
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    focusable="false"
                >
                    <path
                        d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"
                    />
                </svg>
                {{ formatLabel(labels.messageReaderAttachments, { count: props.attachments }) }}
            </span>
            <slot name="meta" />
        </div>
    </div>
</template>
