<script setup lang="ts">
import { AppearancePicker } from '@noix-dev/brix-vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import CatalogueNav from './components/CatalogueNav.vue';
import FrameworkSwitch from './components/FrameworkSwitch.vue';
import LogoMark from './components/LogoMark.vue';
import { familyCount, shippedCount } from './catalogue';
import { devView } from './lib/devView';
// The same list `main.ts` holds the remembered theme name to; see `themes.ts`.
import { themes } from './themes';

// Below 900px the sidebar column is dropped, and this disclosure is the way to every page
// instead. It closes itself on arrival, or it would sit over the page just chosen.
const route = useRoute();
const menuOpen = ref(false);
// A bleed route draws a page frame, which wants the whole width under the header; see `routes.ts`.
const bleed = computed(() => route.meta.bleed === true);
watch(
    () => route.fullPath,
    () => {
        menuOpen.value = false;
    },
);

// Behind the dev view (`lib/devView.ts`): the strip measures how far through a build wave we
// are, which is the one thing on this masthead that says nothing about the design system. At
// 48 of 48 it says nothing at all, and in the next wave it would read as a fraction again.
const progress = `${Math.round((shippedCount / familyCount) * 100)}%`;
</script>

<template>
    <div class="bg-background text-foreground min-h-dvh">
        <!-- Sticky everywhere but a bleed route: there a frame draws its own bar on the same rung
             (0018), and the document scrolls under it. An unstuck header lets that bar stick at
             the top of the window, where an application's would, with nothing to collide with. -->
        <header
            :class="[
                'bg-background border-border z-30 flex h-12 items-center gap-3 border-b px-3.5',
                bleed ? '' : 'sticky top-0',
            ]"
        >
            <RouterLink
                to="/"
                class="text-primary focus-visible:ring-ring focus-visible:ring-offset-background flex items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >
                <LogoMark class="h-4 w-auto" />
                <span class="font-heading text-[15px] font-extrabold tracking-tight">Brix</span>
            </RouterLink>
            <span class="text-muted-foreground hidden text-xs sm:inline">playground</span>
            <FrameworkSwitch />
            <!-- From `sm` up only: beside the framework switch the strip no longer fits a phone,
                 where it pushed the header 77px past the window. -->
            <div
                v-if="devView"
                class="text-muted-foreground ml-3 hidden items-center gap-[9px] text-[11.5px] sm:flex"
                data-testid="progress"
            >
                <div
                    class="bg-muted hidden h-[5px] w-[104px] overflow-hidden rounded-full sm:block"
                    aria-hidden="true"
                >
                    <div class="bg-primary h-full rounded-full" :style="{ width: progress }" />
                </div>
                <span class="whitespace-nowrap"
                    >{{ shippedCount }} of {{ familyCount }} families</span
                >
            </div>
            <div class="ml-auto">
                <!-- `align="end"`, because the trigger sits at the right-hand end of
                     the header: left-aligned, the panel would hang off the right of
                     the window and give the whole document a horizontal scrollbar. -->
                <AppearancePicker
                    :themes="themes"
                    storage-prefix="brix"
                    layout="popover"
                    align="end"
                    class="z-20"
                />
            </div>
        </header>
        <div class="grid min-h-[calc(100dvh-3rem)] grid-cols-1 min-[900px]:grid-cols-[248px_1fr]">
            <!-- Dropped below 900px; the disclosure in `main` takes over there. -->
            <aside
                class="border-border bg-background sticky top-12 hidden h-[calc(100dvh-3rem)] self-start overflow-auto border-r px-2 pt-2.5 pb-8 min-[900px]:block"
            >
                <CatalogueNav />
            </aside>
            <!-- A bleed route drops the width AND the padding as a set, and `main` becomes a flex
                 column of the height under the header: the in-flow disclosure below 900px is a
                 `shrink-0` item, and a frame's host takes the remainder with `min-h-0 flex-1`,
                 so nothing here writes the disclosure's height down. -->
            <main
                :class="
                    bleed
                        ? 'flex h-[calc(100dvh-3rem)] min-h-0 w-full min-w-0 flex-col'
                        : 'mx-auto w-full max-w-6xl min-w-0 px-4 py-6'
                "
            >
                <details
                    :class="[
                        'border-border bg-card border min-[900px]:hidden',
                        bleed ? 'shrink-0 border-x-0' : 'mb-4 rounded-lg',
                    ]"
                    :open="menuOpen"
                    @toggle="menuOpen = ($event.target as HTMLDetailsElement).open"
                >
                    <summary
                        class="focus-visible:ring-ring focus-visible:ring-offset-background cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    >
                        All components and pages
                    </summary>
                    <div class="border-border max-h-[60dvh] overflow-auto border-t p-2">
                        <CatalogueNav label="Catalogue (menu)" />
                    </div>
                </details>
                <RouterView />
            </main>
        </div>
    </div>
</template>
