<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { catalogue, type CatalogueEntry, type FamilyStatus } from '../catalogue';

/**
 * The playground's navigation: every family and page in `catalogue`, grouped, with a search.
 *
 * Only a shipped entry is a link. The rest are spans carrying `aria-disabled`, and they are
 * deliberately not anchors, not focusable and not clickable, so a keyboard user does not
 * tab through forty rows that lead nowhere. The dot says where the family stands.
 */
withDefaults(defineProps<{ label?: string }>(), { label: 'Catalogue' });

const query = ref('');

const groups = computed(() => {
    const needle = query.value.trim().toLowerCase();

    return catalogue
        .map((group) => ({
            ...group,
            entries: group.entries.filter((entry) => entry.name.toLowerCase().includes(needle)),
        }))
        .filter((group) => group.entries.length > 0);
});

// A dot is a mark, not a surface: nothing is drawn on it and nothing has to be read off
// it, which is the case invariant 3 leaves to a ramp rung. `--brand-alt` is the alternate
// ramp's own rung, picked because "to port" needs a third colour that is neither the
// shipped role nor the border, and no role pair offers one.
const dotClass: Record<FamilyStatus, string> = {
    shipped: 'bg-primary',
    'to-port': 'bg-brand-alt',
    'to-build': 'bg-border',
};

const statusLabel: Record<FamilyStatus, string> = {
    shipped: 'shipped',
    'to-port': 'to port',
    'to-build': 'to build',
};

const rowClass = 'flex items-center gap-[7px] rounded-md px-2 py-[3.5px] text-[13px]';

function titleFor(entry: CatalogueEntry): string {
    return statusLabel[entry.status];
}
</script>

<template>
    <nav :aria-label="label" class="grid gap-3">
        <input
            v-model="query"
            type="search"
            placeholder="Search"
            aria-label="Search the catalogue"
            class="bg-card text-foreground border-border placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background h-[30px] w-full rounded-[7px] border px-[9px] text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
        />
        <p v-if="groups.length === 0" class="text-muted-foreground px-2 text-xs">
            Nothing matches “{{ query.trim() }}”.
        </p>
        <section v-for="group in groups" :key="group.title" class="grid gap-[3px]">
            <h2
                class="text-muted-foreground flex items-center gap-1.5 px-2 text-[10px] font-bold tracking-[0.08em] uppercase"
            >
                {{ group.title }}
                <template v-if="!group.pages">
                    <i class="bg-border h-px flex-1" aria-hidden="true" />
                    <span class="text-[10px] font-semibold opacity-75">{{
                        group.entries.length
                    }}</span>
                </template>
            </h2>
            <ul class="grid">
                <li v-for="entry in group.entries" :key="entry.name">
                    <RouterLink
                        v-if="entry.status === 'shipped' && entry.route"
                        :to="{ name: entry.route }"
                        :class="[
                            rowClass,
                            'text-foreground hover:bg-muted focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                            'aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground aria-[current=page]:font-semibold',
                        ]"
                    >
                        <span
                            :class="[
                                'size-[5px] flex-none rounded-full',
                                dotClass[entry.status],
                                'in-aria-[current=page]:bg-primary-foreground in-aria-[current=page]:opacity-80',
                            ]"
                            aria-hidden="true"
                        />
                        {{ entry.name }}
                    </RouterLink>
                    <span
                        v-else
                        aria-disabled="true"
                        :title="titleFor(entry)"
                        :class="[rowClass, 'text-muted-foreground cursor-default select-none']"
                    >
                        <span
                            :class="['size-[5px] flex-none rounded-full', dotClass[entry.status]]"
                            aria-hidden="true"
                        />
                        {{ entry.name }}<span class="sr-only">, {{ titleFor(entry) }}</span>
                    </span>
                </li>
            </ul>
        </section>
    </nav>
</template>
