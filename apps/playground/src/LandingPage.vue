<script setup lang="ts">
import {
    AppearancePicker,
    buttonVariants,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@noix-dev/brix-vue';
// By path, as `FrameworkSwitch.vue` does: the file holds no import of its own, so the count
// costs this build no JSX.
import { portedFamilyCount } from '../../playground-react/src/portedPaths';
import { familyCount } from './catalogue';
import LogoMark from './components/LogoMark.vue';
import { addressOf } from './lib/peer';
import { themes } from './themes';

// Read when the component renders, not at module load, so a test can set them per case.
const here = { protocol: location.protocol, hostname: location.hostname };
// This page is on the Vue playground's own origin in development, so an unset address is `/`.
const vueConfigured = import.meta.env.VITE_VUE_URL;
const vueHref =
    vueConfigured === undefined || vueConfigured === ''
        ? '/'
        : `${addressOf('vue', vueConfigured, here)}/`;
const reactHref = `${addressOf('react', import.meta.env.VITE_REACT_URL, here)}/`;

// Computed, never typed: the second figure moves with every family the React side ports.
const choices = [
    {
        name: 'Vue',
        line: 'Vue 3 components',
        standing: `${familyCount} of ${familyCount} families`,
        share: `${Math.round((familyCount / familyCount) * 100)}%`,
        action: 'Open Vue playground',
        href: vueHref,
    },
    {
        name: 'React',
        line: 'React 19 components',
        standing: `${portedFamilyCount} of ${familyCount} families ported`,
        share: `${Math.round((portedFamilyCount / familyCount) * 100)}%`,
        action: 'Open React playground',
        href: reactHref,
    },
];
</script>

<template>
    <div class="bg-background text-foreground min-h-dvh">
        <header
            class="bg-background border-border sticky top-0 z-30 flex h-12 items-center gap-3 border-b px-3.5"
        >
            <!-- Not a link: this page is where a link to the start would lead. -->
            <div class="text-primary flex items-center gap-2">
                <LogoMark class="h-4 w-auto" />
                <span class="font-heading text-[15px] font-extrabold tracking-tight">Brix</span>
            </div>
            <div class="ml-auto">
                <!-- `align="end"`: see `App.vue`. -->
                <AppearancePicker
                    :themes="themes"
                    storage-prefix="brix"
                    layout="popover"
                    align="end"
                    class="z-20"
                />
            </div>
        </header>
        <main class="mx-auto w-full max-w-3xl px-4 py-10">
            <h1 class="font-heading text-2xl font-extrabold tracking-tight">Brix playground</h1>
            <p class="text-muted-foreground mt-2 mb-6 text-sm">
                Every component of the design system, in every theme and both modes. Pick the
                framework you build with.
            </p>
            <div class="grid gap-3 sm:grid-cols-2">
                <Card v-for="choice in choices" :key="choice.name">
                    <CardHeader>
                        <CardTitle>{{ choice.name }}</CardTitle>
                        <CardDescription>{{ choice.line }}</CardDescription>
                    </CardHeader>
                    <CardContent class="flex flex-col gap-2">
                        <div
                            class="bg-muted h-[5px] w-full overflow-hidden rounded-full"
                            aria-hidden="true"
                        >
                            <div
                                class="bg-primary h-full rounded-full"
                                :style="{ width: choice.share }"
                            />
                        </div>
                        <span class="text-muted-foreground text-xs">{{ choice.standing }}</span>
                        <a
                            :href="choice.href"
                            :class="buttonVariants({ class: 'mt-1 h-8 self-start px-3' })"
                            >{{ choice.action }}</a
                        >
                    </CardContent>
                </Card>
            </div>
        </main>
    </div>
</template>
