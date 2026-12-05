<script setup lang="ts">
import {
    AppearancePicker,
    Badge,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
} from '@noix-dev/brix-vue';
import { subscribeAppearance } from '@noix-dev/brix-core';
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';

const themes = ['kingfisher', 'graphite', 'noix'];

/**
 * What is actually written on the document root, read back live. It is here because the
 * picker's own state is derived from these four, and seeing both at once is how you tell a
 * picker that is lying from a density rule that is not firing.
 */
const applied = ref({ theme: '', mode: 'light', tableDensity: 'normal', pageDensity: 'normal' });

function readApplied(): void {
    const root = document.documentElement;
    applied.value = {
        theme: root.dataset.brixTheme ?? '(none)',
        mode: root.classList.contains('dark') ? 'dark' : 'light',
        tableDensity: root.dataset.brixTableDensity ?? 'normal',
        pageDensity: root.dataset.brixPageDensity ?? 'normal',
    };
}

/**
 * What the page hands the contrast instrument on top of the resting page: the popover's panel,
 * which exists only while the picker is open and draws `--muted-foreground` on `--popover`.
 * The picker owns its open flag and exposes none, so this presses its trigger the way a person
 * does. The panel is not portaled (CLAUDE.md, invariant 10), so it lands inside the page and
 * the walk reads it where it stands.
 *
 * Both lookups throw, naming what they looked for, because a state that quietly does nothing is
 * measured as a clean surface under its own name.
 */
const MEASURED = 'appearance-measured';

function trigger(): HTMLElement {
    const el = document.querySelector<HTMLElement>(
        `#${MEASURED} [data-testid="appearance-trigger"]`,
    );
    if (el === null) {
        throw new Error(`no appearance trigger inside #${MEASURED} on the page`);
    }
    return el;
}

const panel = (): Element | null =>
    document.querySelector(`#${MEASURED} [data-testid="appearance-panel"]`);

const openStates: OpenState[] = [
    {
        name: 'the popover open',
        open: async () => {
            const button = trigger();
            if (panel() === null) {
                button.click();
            }
            await nextTick();
            if (panel() === null) {
                throw new Error(
                    `no appearance panel inside #${MEASURED} after pressing the trigger`,
                );
            }
        },
        close: async () => {
            if (panel() !== null) {
                trigger().click();
            }
            await nextTick();
        },
    },
];

let unsubscribe: (() => void) | null = null;

onMounted(() => {
    readApplied();
    unsubscribe = subscribeAppearance(readApplied);
});

onUnmounted(() => {
    unsubscribe?.();
    unsubscribe = null;
});
</script>

<template>
    <FamilyPage
        family="appearance-picker"
        crumb="Appearance · Appearance picker"
        title="Appearance picker"
        :open-states="openStates"
        lead="One component, two layouts, no model: a pick is applied to the document root and
              written to storage on the spot. Both layouts are mounted below, and so is the one in
              the header — change any of them and watch the other two follow."
    >
        <template #variants>
            <DemoBlock
                title='layout="popover"'
                note="The application-chrome shape: one trigger that names the current theme, one panel
                      below it. Escape closes it and gives focus back to the trigger; a press outside
                      closes it too. This is the layout the header uses."
            >
                <!-- This one carries the page's open state, so the contrast instrument can open
                     its panel and read it. -->
                <div :id="MEASURED">
                    <AppearancePicker :themes="themes" storage-prefix="brix" layout="popover" />
                </div>
            </DemoBlock>

            <DemoBlock
                title='layout="rows"'
                note="The settings-page shape: one row per setting with its one-line explanation,
                      hairlines between. The same four groups, the same writers."
            >
                <AppearancePicker
                    :themes="themes"
                    storage-prefix="brix"
                    layout="rows"
                    class="max-w-2xl"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="What is applied right now"
                note="Read from the document root, refreshed through `subscribeAppearance` — including
                      the colour flipping underneath you when the mode is `system` and the operating
                      system changes its scheme."
            >
                <dl class="grid gap-3 text-sm sm:grid-cols-4">
                    <div>
                        <dt class="text-muted-foreground text-xs">data-brix-theme</dt>
                        <dd>
                            <Badge tone="teal">{{ applied.theme }}</Badge>
                        </dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground text-xs">dark class</dt>
                        <dd>
                            <Badge tone="blue">{{ applied.mode }}</Badge>
                        </dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground text-xs">data-brix-table-density</dt>
                        <dd>
                            <Badge tone="orange">{{ applied.tableDensity }}</Badge>
                        </dd>
                    </div>
                    <div>
                        <dt class="text-muted-foreground text-xs">data-brix-page-density</dt>
                        <dd>
                            <Badge tone="purple">{{ applied.pageDensity }}</Badge>
                        </dd>
                    </div>
                </dl>
            </DemoBlock>

            <DemoBlock
                title="Two pickers, one truth"
                note="Both of the pickers above and the one in the header are separate components with
                      no shared state. They stay in step because the core package announces every
                      change it applies, rather than because anything here watches the DOM.
                      This one is deliberately NOT inside a `Card`: the popover panel is positioned
                      `absolute` with no portal, and `Card` carries `overflow-hidden`, so a card would
                      cut the panel off a few pixels below the trigger and the control would look
                      dead. Inside a card, pass `overflow-visible` on the card or use the `rows`
                      layout."
            >
                <div class="grid max-w-2xl gap-3">
                    <p class="text-sm font-medium">A single offered theme</p>
                    <p class="text-muted-foreground text-sm">
                        An application that ships one theme still gets the mode and both density
                        axes. A blank or repeated name is dropped rather than rendered as an option
                        that does nothing.
                    </p>
                    <AppearancePicker
                        :themes="['kingfisher', 'kingfisher', '  ']"
                        storage-prefix="brix"
                        layout="popover"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="On a settings page, beside its neighbours"
                note="The rows layout is the one that belongs on a settings page, among the other
                      settings and the buttons that save them."
            >
                <div class="grid max-w-2xl gap-3">
                    <FormField v-slot="{ id }" label="Workshop name">
                        <Input :id="id" model-value="The Back Wheel" />
                    </FormField>
                    <AppearancePicker :themes="themes" storage-prefix="brix" layout="rows" />
                    <label class="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked />
                        Show the workshop on the home page
                    </label>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="Inside a card, the way round that works"
                note="The same popover in a `Card`, which is `overflow-hidden`. The card passes
                      `overflow-visible`, and because both classes are in the same tailwind-merge
                      group the consumer's one wins — open it and the panel is whole."
            >
                <Card class="max-w-2xl overflow-visible">
                    <CardHeader>
                        <CardTitle>A picker that escapes its card</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <!-- Default `align="start"`: this trigger sits at the LEFT of its card,
                             so the panel belongs to its right. `align="end"` is for a trigger at
                             the right-hand end of a header, as in the chrome above. -->
                        <AppearancePicker :themes="themes" storage-prefix="brix" layout="popover" />
                    </CardContent>
                </Card>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;AppearancePicker :themes="['kingfisher', 'graphite']" storage-prefix="brix" layout="popover" /&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
