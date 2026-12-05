<script setup lang="ts">
import type { PopoverContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { cn } from '../../lib/cn';

/**
 * The panel a picker field hangs its content on. A family renders its field into `trigger` and
 * its content into `panel`, and never imports reka-ui itself: this component is the whole of its
 * contact with the popover engine.
 *
 * `trigger` must have ONE root element. It is the popover's anchor and its trigger at once, so
 * that element receives `aria-expanded`, `data-state` and the click handler, and (from reka-ui
 * 2.12) an `aria-controls` that names the panel only while the panel is rendered and is absent
 * otherwise, instead of dangling at nothing.
 *
 * DO NOT WRITE `aria-expanded`, `aria-controls` OR `data-state` ON THAT ELEMENT YOURSELF, and
 * this is the half of `as-child` nobody guesses. The trigger is rendered `as-child`, so reka
 * merges with `mergeProps(shell, child)` and the CHILD WINS: an attribute of one of those three
 * names, passed in on the element in `trigger` or forwarded onto it by a consuming family,
 * **replaces** the one the popover engine writes. The result is a trigger that says
 * `aria-expanded="false"` while its panel stands open — a screen reader is told the thing is
 * shut, and nothing in the repository objects. A notification bell that wires its own
 * `aria-expanded` onto its own button is the first way in. Four shipped families forward a
 * consumer's attributes onto this trigger (`ColourPicker`, `TimePicker`, `IconPicker`,
 * `FilterCheckMenu`), so a consumer meets the rule through them too.
 *
 * **Reserving those three names here is the fix that is owed** — the shell keeping the engine's
 * value whatever a consumer passes, rather than every consumer defending itself and the next
 * family finding this again. It changes the behaviour of a shipped family with four in-house
 * callers, so it is a slice of its own and not a line in this one. Until it lands this is a
 * rule and not a guard, written here and on this family's own page, and parked in `CLAUDE.md`.
 *
 * WHAT THE PANEL IS: a non-modal dialog (`role="dialog"`, no `aria-modal`), NAMED BY ITS TRIGGER
 * (`aria-labelledby` points at it), so the trigger's own label ("Choose a colour") is the panel's
 * name. There is deliberately no label prop. reka merges its own `role` and `aria-labelledby`
 * AFTER any attribute a consumer passes, and `aria-labelledby` outranks `aria-label`, so a label
 * passed here could never take effect. Name the trigger instead. Do not patch the attributes
 * from outside either: `role="region"` would add a landmark per open picker.
 *
 * WHERE THE PANEL GOES, and it is three declared props rather than three attributes that happen
 * to fall through: `side` (default `bottom`), `align` (default `start`, where the engine's own
 * default is `center`) and `side-offset` (default `4`). An end-aligned bell panel is
 * `align="end"`, and a caller reading this docblock can see that it is possible. Everything else
 * the engine offers — `collision-padding`, `avoid-collisions`, `@open-auto-focus`, which two
 * in-house callers use to take the first focus themselves — still falls through `$attrs` onto
 * the panel, and `PopoverPanel.test.ts` holds that it reaches it.
 *
 * `class` REPLACES what it collides with rather than landing beside it: the panel's own string
 * goes through `cn`, so `p-0` on a notification list unpads the panel and a `max-w-*` of your
 * own widens it, the way `MenuContent` answers the same question for the menu family.
 *
 * Behaviour the shell owns:
 *
 * - Non-modal. There is no backdrop, so two pickers opened in turn never leave a stack of
 *   overlays swallowing each other's clicks; a click outside closes the panel and reaches
 *   whatever it landed on.
 * - No tab stop of its own, and no focus trap. Whatever the family puts in `panel` decides how
 *   many stops there are: a grid keeps one (a roving tabindex, `tabindex="-1"` on all but the
 *   current cell), and Tab then leaves it.
 * - Escape closes it and focus returns to the trigger. `disabled` keeps it shut however the
 *   open state is driven.
 *
 * The panel is portalled to `document.body`, the one place the playground's contrast walk can
 * see it, and it lands four pixels off its trigger. `--popover` ground, `--border` edge and
 * `--radius` are role tokens, so every theme and mode restyles it with no rule of its own.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        disabled?: boolean;
        /** Replaces the panel's own padding, radius and caps, through `tailwind-merge`. */
        class?: HTMLAttributes['class'];
        /** Which side of the trigger the panel takes. */
        side?: PopoverContentProps['side'];
        /** How the panel lines up with the trigger along that side. */
        align?: PopoverContentProps['align'];
        /** The gap between the trigger and the panel, in pixels. */
        sideOffset?: PopoverContentProps['sideOffset'];
    }>(),
    { side: 'bottom', align: 'start', sideOffset: 4 },
);

const open = defineModel<boolean>('open', { default: false });

/**
 * The panel's own look and size. A consumer `class` is merged over this with `cn`, so a class
 * in any of these groups replaces the one written here instead of fighting it in the cascade.
 */
const PANEL =
    'z-50 max-h-(--reka-popover-content-available-height) max-w-(--reka-popover-content-available-width) overflow-y-auto rounded-[var(--radius)] border border-border bg-popover p-2 text-popover-foreground shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)] outline-none';
</script>

<template>
    <PopoverRoot :open="open && !disabled" @update:open="(next) => (open = next)">
        <PopoverAnchor as-child>
            <PopoverTrigger as-child :disabled="disabled">
                <slot name="trigger" />
            </PopoverTrigger>
        </PopoverAnchor>
        <PopoverPortal>
            <PopoverContent
                data-slot="popover-panel"
                :side="side"
                :align="align"
                :side-offset="sideOffset"
                v-bind="$attrs"
                :class="cn(PANEL, props.class)"
            >
                <slot name="panel" />
            </PopoverContent>
        </PopoverPortal>
    </PopoverRoot>
</template>
