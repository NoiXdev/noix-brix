<script setup lang="ts">
import { Button, FormField, Input, Keycap } from '@noix-dev/brix-vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const shortcuts: { label: string; keys: string[] }[] = [
    { label: 'Open the job search', keys: ['Ctrl', 'K'] },
    { label: 'Save the job', keys: ['Ctrl', 'S'] },
    { label: 'Close the panel', keys: ['Esc'] },
    { label: 'Send the quote', keys: ['⌘', '⇧', '↵'] },
];
</script>

<template>
    <FamilyPage
        family="keycap"
        crumb="Display · Keycap"
        title="Keycap"
        lead="A keyboard shortcut drawn as keys: one cap per key, a plus between them. The keys are a
              list of strings and each is its own `<kbd>`, so a screen reader announces a key
              rather than a letter. There is no slot, because a key's text is its name."
    >
        <template #variants>
            <DemoBlock
                title="One key, a pair, and a chord"
                note="A single key draws no separator, and a separator is drawn between keys and
                      never after the last."
            >
                <div class="flex flex-wrap items-center gap-6">
                    <Keycap :keys="['Esc']" />
                    <Keycap :keys="['Ctrl', 'K']" />
                    <Keycap :keys="['Ctrl', 'Shift', 'P']" />
                    <Keycap :keys="['⌘', '⇧', '↵']" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <p class="text-muted-foreground max-w-3xl text-sm">
                A keycap has no hover, focus or disabled state of its own. What can change is the
                surface under it, and that is what is checked here.
            </p>
            <DemoBlock
                title="On the page, and on a muted surface"
                note="The face is `--muted` under `--foreground`; the separator names no role and inherits
                      the surrounding ink. On a muted surface the face has nothing to stand out
                      from but its border, which is why it has one."
            >
                <div class="flex flex-wrap items-center gap-6">
                    <Keycap :keys="['Ctrl', 'K']" />
                    <div class="bg-muted rounded-lg p-3">
                        <Keycap :keys="['Ctrl', 'K']" />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a field and a pair of buttons"
                note="A hint under the field it belongs to, and the shortcut for the primary action
                      beside it."
            >
                <div class="grid max-w-md gap-3">
                    <FormField label="Search the jobs">
                        <template #default="{ id, describedBy }">
                            <Input :id="id" model-value="" :aria-describedby="describedBy" />
                        </template>
                        <template #note>
                            <span class="inline-flex items-center gap-1.5">
                                Focus this field from anywhere with <Keycap :keys="['Ctrl', 'K']" />
                            </span>
                        </template>
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button class="gap-2">Save <Keycap :keys="['Ctrl', 'S']" /></Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="As a hint at the end of a row"
                note="The shape the result window will use: a label at one end, the shortcut at the
                      other."
            >
                <ul class="divide-border divide-y text-sm">
                    <li
                        v-for="shortcut in shortcuts"
                        :key="shortcut.label"
                        class="flex items-center justify-between gap-3 py-1.5"
                    >
                        <span>{{ shortcut.label }}</span>
                        <Keycap :keys="shortcut.keys" />
                    </li>
                </ul>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;Keycap :keys="['Ctrl', 'K']" /&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
