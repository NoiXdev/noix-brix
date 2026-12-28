<script setup lang="ts">
import { DATA_TABLE_LABELS, formatLabel } from '@noix-dev/brix-core';
import { computed } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { InfoIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { HINT_BUTTON, HINT_ICON } from './hintClasses';

/**
 * The info button a column head draws beside its label when the column has a `hint` (issue #267's
 * approved page, 1-1 A and 1-2 A). Private to the family: `SortableHead` draws it in a plain head
 * and over a sortable one.
 *
 * It is a 24px button holding a 14px info glyph, named "About {label}" (`tableColumnHint`) and
 * described by the hint through a `Tooltip` (`as="description"`), which opens on hover, at once on
 * keyboard focus and, with `open-on-press`, on a press or a tap, when a polite live region says it
 * (2-1 A, 5-1 A). While its tooltip is open the button keeps its hover look. Its focus ring is the
 * inset one the sort button beside it draws, for the sort button's reason (3-3 A). At the touch
 * size it is 48 by 48 (`control-size.css`, `data-table-hint`), at every table density 24 (5-3 A).
 */
const props = defineProps<{
    /** The column's label, which the button's name says. */
    label: string;
    /** The column's hint, which the tooltip says. */
    hint: string;
}>();

const labels = useFamilyLabels(DATA_TABLE_LABELS);
const name = computed(() => formatLabel(labels.value.tableColumnHint, { label: props.label }));
</script>

<template>
    <Tooltip open-on-press as="description">
        <template #trigger>
            <button
                type="button"
                data-slot="data-table-hint"
                :aria-label="name"
                :class="HINT_BUTTON"
            >
                <InfoIcon :class="HINT_ICON" />
            </button>
        </template>
        <template #content>{{ hint }}</template>
    </Tooltip>
</template>
