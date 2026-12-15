<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { Component } from 'vue';
import { computed, h, onBeforeUnmount, ref, useId, watch } from 'vue';
import { SPLIT_BUTTON_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { reasonButtonClass, reasonOf } from '../button/busy';
import { ChevronDownIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import type { SplitButtonItem } from './splitButtonItem';

/**
 * A filled primary pill with an arrow joined to it: the main part runs `primary`, the arrow
 * opens a menu of the alternatives. With no `items` it is one plain button.
 *
 * It only reports what was chosen (`select` with the entry's value); what each value does is
 * the caller's business.
 *
 * **This is the menu composition the package's other menus copy**: the menu family's `MenuRoot`
 * around a `MenuTrigger` (as-child, so the trigger is a real `Button`) and the
 * `../menu` family's `MenuContent` and `MenuItem`. Those carry the portal (no `to`,
 * so the panel lands on `document.body`, the only place the playground's contrast walk can
 * see it), the alignment, the offset, the look and the `data-slot` names; this file only
 * decides what the rows say.
 *
 * KEYBOARD, which `SplitButton.test.ts` drives rather than assumes. The arrow is a tab stop; ArrowDown,
 * Enter or Space opens the menu with focus on the first item; ArrowDown and ArrowUp move
 * between items and **stop at the ends** (reka's `loop` is off, so this is the listbox shape in
 * CLAUDE.md's "Keyboard ends", not the radio-group one); Enter or Space chooses; Escape closes
 * and returns focus to the arrow. No item is a tab stop (every row is `tabindex=-1`, the
 * focused one included) and Tab is held inside the open menu, so the arrows are the only way
 * between rows; that is reka's modal menu, verified in the suite. That the screen reader announces this as a menu is
 * reasoned from the roles reka sets (`menu`, `menuitem`, `aria-haspopup`, `aria-expanded`), not
 * heard: there is no screen reader here.
 *
 * THE JOIN. Both parts are `Button`s. The main part drops its right corners and the arrow its
 * left ones, and the arrow carries a light divider on its left edge. `Button` clips its
 * background to the padding box (`bg-clip-padding`, so a transparent border shows the page),
 * which would leave that divider painted over the page and not over the fill, and would
 * inset the fill by the border's 1px on every side; both parts take `bg-clip-border`, so the
 * fills meet and are the same height. The focused part is lifted (`relative
 * focus-visible:z-10`) so its ring is not painted under its neighbour. The ring is `Button`'s
 * own recipe, not restated.
 *
 * The divider is `primary-foreground/35` over `--primary`, a halved edge, and it is
 * decoration: **1.74-2.63** against the fill across the six theme/mode pairs, under the 3:1 an
 * edge something depends on needs (graphite 2.63 / 1.80, noix 1.98 / 1.74, kingfisher 2.54 /
 * 1.93, light then dark). Nothing depends on it: each part is named by its own text or label,
 * and each draws its own focus ring. A full-strength line would measure 5.79-9.65 and read as
 * a hard rule down the middle of a pill.
 *
 * COLOUR. The fill and ink are `Button`'s `default` variant, so nothing here names a ramp
 * rung. The panel is `--popover` (see `menu/menuClasses.ts`).
 *
 * DISABLED. `disabled` disables both parts, so the main part emits nothing and the arrow opens
 * nothing. A menu that is open when `disabled` turns on closes at once (the change itself emits
 * nothing), because the menu engine would leave the panel drawn and its rows live. Focus is then
 * handed back to the arrow, which is disabled by then, so it ends up where a disabled control
 * leaves it (probed: the document body, with the arrow focused before the menu opened).
 *
 * LOADING. `loading` busies the main part as `Button`'s own `loading` does: `aria-busy`, a
 * leading spinner, presses ignored, focus and full strength kept, so it emits nothing. The arrow
 * is `aria-disabled` and drawn at `opacity-50` while busy, and its menu does not open, from a
 * press or from Enter, Space or ArrowDown: it would offer the same request again. It stays a tab
 * stop. A menu that is open when `loading` turns on closes at once, as for `disabled`.
 *
 * DISABLED WITH A REASON. `disabledReason` disables both parts and says why, and wins over
 * `disabled` and `loading` beside it. The main part is `Button` with the same reason: focusable,
 * presses refused, faded at half strength, described by the reason, which its tooltip shows. The
 * arrow is the same at rest: `aria-disabled`, `data-disabled-reason`, still a tab stop, the
 * default variant at half strength (never `opacity-50`, so its ring stays whole), and described by
 * a hidden copy of the reason after it (`hidden`, `data-slot="split-button-reason"`); its menu does
 * not open, from a press or from Enter, Space or ArrowDown, and a menu that is open when the reason
 * arrives closes. The arrow draws no tooltip of its own: the main part's shows the reason.
 *
 * The arrow's glyph is `trigger-icon`, a named slot (ADR 0013), and its accessible name is
 * `menuLabel`, falling back to the contract's `moreActions`.
 */
const props = withDefaults(
    defineProps<
        {
            /** What the main part of the button runs: a `value` and a `label`. */
            primary: SplitButtonItem;
            /**
             * The alternatives the arrow's menu offers, each a `value` and a `label`, optionally with
             * a hint. With none it is one plain button.
             */
            items: SplitButtonItem[];
            /** Greys both parts out; nothing can be chosen. */
            disabled?: boolean;
            /**
             * A request the main part started is running: the main part is busy and ignores presses,
             * and the arrow fades and opens nothing.
             */
            loading?: boolean;
            /**
             * Disables both parts and says why: focusable, presses refused, faded at half strength,
             * the reason a description. Wins over `disabled` and `loading`.
             */
            disabledReason?: string;
            /** Prefix of the test ids: `{testid}`, `{testid}-menu`, `{testid}-item-{value}`. */
            testid: string;
            /** Accessible name of the arrow, which has no text of its own. Defaults to the contract's `moreActions`. */
            menuLabel?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { disabled: false, loading: false, disabledReason: undefined, menuLabel: undefined },
);

const emit = defineEmits<{
    /** Called with the value of what was chosen: the primary's when the main part is pressed. */
    (e: 'select', value: string): void;
}>();

defineSlots<{
    /** The glyph on the arrow. Defaults to the package's own chevron. */
    'trigger-icon'?: () => unknown;
}>();

const labels = useFamilyLabels(SPLIT_BUTTON_LABELS);

/** The reason both parts are disabled, or `null`; it wins over `disabled` and `loading`. */
const reason = computed(() => reasonOf(props.disabledReason));
/**
 * The id of the arrow's reason element, taken by that element's own component while a reason is
 * there, so a split button without one takes no id and every other id on the page stays what it was.
 */
const reasonId = ref<string | null>(null);

/**
 * The arrow's reason: a hidden element after the group, which the arrow names. `hidden`, never
 * `sr-only`, so that a screen reader in browse mode does not read it as page text as well.
 */
const ReasonNote: Component = {
    setup() {
        const id = useId();
        reasonId.value = id;
        onBeforeUnmount(() => {
            if (reasonId.value === id) reasonId.value = null;
        });
        return () =>
            h('span', { id, hidden: true, 'data-slot': 'split-button-reason' }, reason.value ?? '');
    },
};

// The menu engine does not close a panel that is already open when its trigger is disabled, so
// the family holds the open state and shuts the menu when `disabled` turns on.
const menuOpen = ref(false);
watch(
    () => props.disabled || props.loading || reason.value !== null,
    (shut) => {
        if (shut) {
            menuOpen.value = false;
        }
    },
);

// While busy the menu engine is still asked to open (a press, Enter, Space, ArrowDown); the
// family refuses, so the arrow stays focusable and its menu stays shut.
function setMenuOpen(open: boolean): void {
    if (open && (props.loading || reason.value !== null)) return;
    menuOpen.value = open;
}
</script>

<template>
    <div data-slot="split-button" class="inline-flex">
        <Button
            type="button"
            :data-testid="props.testid"
            :disabled="props.disabled"
            :loading="props.loading"
            :disabled-reason="reason ?? undefined"
            :class="
                cn(
                    'relative bg-clip-border px-3 text-xs font-semibold focus-visible:z-10',
                    props.items.length > 0 && 'rounded-r-none',
                )
            "
            @click="emit('select', props.primary.value)"
        >
            {{ props.primary.label }}
        </Button>
        <MenuRoot v-if="props.items.length > 0" :open="menuOpen" @update:open="setMenuOpen">
            <MenuTrigger as-child>
                <Button
                    type="button"
                    data-slot="split-button-trigger"
                    :data-testid="`${props.testid}-menu`"
                    :disabled="props.disabled && reason === null"
                    :aria-label="props.menuLabel ?? labels.moreActions"
                    :aria-disabled="props.loading || reason !== null ? 'true' : undefined"
                    :data-disabled-reason="reason !== null ? '' : undefined"
                    :aria-describedby="reason !== null ? (reasonId ?? undefined) : undefined"
                    :class="
                        cn(
                            'border-l-primary-foreground/35 relative rounded-l-none bg-clip-border px-2 focus-visible:z-10',
                            reason !== null
                                ? reasonButtonClass('default')
                                : props.loading && 'opacity-50',
                        )
                    "
                >
                    <slot name="trigger-icon">
                        <ChevronDownIcon class="size-3.5" />
                    </slot>
                </Button>
            </MenuTrigger>
            <MenuContent>
                <MenuItem
                    v-for="item in props.items"
                    :key="item.value"
                    :data-testid="`${props.testid}-item-${item.value}`"
                    @select="emit('select', item.value)"
                >
                    <span>{{ item.label }}</span>
                    <span v-if="item.hint" :class="menuItemHintClass">{{ item.hint }}</span>
                </MenuItem>
            </MenuContent>
        </MenuRoot>
        <ReasonNote v-if="props.items.length > 0 && reason !== null" />
    </div>
</template>
