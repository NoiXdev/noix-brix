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
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { EllipsisIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import { Avatar } from '../presence';
import {
    MESSAGE_HEADER,
    MESSAGE_HEADER_ACTIONS,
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
    MESSAGE_HEADER_TOP,
    MESSAGE_HEADER_WHO,
    MESSAGE_READER_HIDDEN,
} from './messageReaderClasses';
import type { MessageAction } from './types';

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
 * THE ACTIONS are data, `{ key, label, icon?, disabled?, disabledReason?, iconOnly? }`: the first
 * `visibleActions` (5, icon-only ones counted) are outline buttons at size `sm`, or ghost icon
 * buttons with `iconOnly`, and the rest go in a ghost "More actions" menu. Below 480px of the
 * header's own width the actions fold to the first and "More", the face drops to `sm` and the
 * indent goes. Pressing one emits `action` with its key. There is no destructive look: a delete is
 * a ghost icon button. A disabled action with a reason stays focusable and says why.
 *
 * Attributes and `class` land on the root. The width is read after mount, so a server and the
 * first render draw the wide header.
 *
 * @slot meta - - Extra items for the meta line: a label, a folder name, the body's blocked state.
 */
const props = withDefaults(
    defineProps<
        {
            /** The subject. Empty draws "(no subject)". */
            subject?: string;
            /** The subject's heading level, 1 to 6. The look is the same at every level. */
            headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
            /** The sender. */
            from: MessageAddress;
            /** A picture address for the sender's face; without it, the initials. */
            face?: string | null;
            /** The To list, drawn when given and not empty. */
            to?: MessageAddress[];
            /** The Cc list, drawn when given and not empty. */
            cc?: MessageAddress[];
            /** The Bcc list. The caller gives it only where the reader may see it. */
            bcc?: MessageAddress[];
            /** The reader's own address or addresses, drawn as "me". */
            self?: string | string[];
            /** How many names each list shows while folded. */
            collapseAfter?: number;
            /** When the message arrived, as a `Date`, epoch milliseconds or an ISO string. */
            date?: Date | number | string;
            /** The present, which decides what "today" is. Read from the clock when left out. */
            now?: Date | number | string;
            /** BCP 47 tag for the date. Left out: the provider's language, else the page's. */
            locale?: string;
            /** IANA zone the calendar day is read in. Left out: the runtime's. */
            timeZone?: string;
            /** Replaces the date's text; the `datetime` stays the ISO time. */
            formatDate?: (
                date: Date,
                context: { now: Date; locale: string; timeZone?: string },
            ) => string;
            /** The number of attachments, for the meta line; 0 draws none. */
            attachments?: number;
            /** The actions, in order. */
            actions?: MessageAction[];
            /** How many actions are buttons before "More", icon-only ones counted. */
            visibleActions?: number;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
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
        class: undefined,
    },
);

const emit = defineEmits<{
    /** An action was pressed, from the row or from "More". */
    (e: 'action', key: string): void;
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

const split = computed(() =>
    splitMessageActions(props.actions, narrow.value ? 1 : props.visibleActions),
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
        <div :class="MESSAGE_HEADER_TOP">
            <component
                :is="heading"
                data-slot="message-header-subject"
                :class="cn(MESSAGE_HEADER_SUBJECT, !hasSubject && MESSAGE_HEADER_SUBJECT_EMPTY)"
            >
                {{ hasSubject ? props.subject : labels.messageReaderNoSubject }}
            </component>
            <div
                v-if="props.actions.length > 0"
                data-slot="message-header-actions"
                :class="MESSAGE_HEADER_ACTIONS"
            >
                <Button
                    v-for="action in split.shown"
                    :key="action.key"
                    type="button"
                    :variant="action.iconOnly ? 'ghost' : 'outline'"
                    :size="action.iconOnly ? 'icon-sm' : 'sm'"
                    :aria-label="action.iconOnly ? action.label : undefined"
                    :disabled="action.disabled && !action.disabledReason"
                    :disabled-reason="action.disabledReason || undefined"
                    :data-action="action.key"
                    @click="emit('action', action.key)"
                >
                    <component :is="action.icon" v-if="action.icon" aria-hidden="true" />
                    <template v-if="!action.iconOnly">{{ action.label }}</template>
                </Button>
                <MenuRoot v-if="split.more.length > 0">
                    <MenuTrigger as-child>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            data-action="more"
                            :aria-label="labels.moreActions"
                        >
                            <EllipsisIcon />
                        </Button>
                    </MenuTrigger>
                    <MenuContent>
                        <MenuItem
                            v-for="action in split.more"
                            :key="action.key"
                            :disabled="action.disabled || Boolean(action.disabledReason)"
                            :data-action="action.key"
                            @select="emit('action', action.key)"
                        >
                            <component :is="action.icon" v-if="action.icon" aria-hidden="true" />
                            <span>{{ action.label }}</span>
                            <span v-if="action.disabledReason" :class="menuItemHintClass">
                                {{ action.disabledReason }}
                            </span>
                        </MenuItem>
                    </MenuContent>
                </MenuRoot>
            </div>
        </div>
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
