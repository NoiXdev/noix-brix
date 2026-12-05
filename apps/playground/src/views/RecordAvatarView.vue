<script setup lang="ts">
import { Button, FormField, Input, RecordAvatar } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { portrait } from '../lib/sampleImages';

const name = ref('Noelia Hermann');
const initials = computed(() =>
    name.value
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]!.toUpperCase())
        .join(''),
);
</script>

<template>
    <FamilyPage
        family="record-avatar"
        crumb="Display · Record avatar"
        title="Record avatar"
        lead="The square that opens a record's page: its picture, or its initials on a wash of the
              theme's two accents when it has none. It stands for a record, which is as often a
              customer or a repair job as a person, so it is a rounded square and not a circle."
    >
        <template #variants>
            <DemoBlock
                title="Initials, and a picture"
                note="The initials are `--primary-foreground` on a gradient that starts at `--primary`
                      and runs 35% of the way to `--brand-alt`. All the way to the accent would put
                      the ink at 2.3:1 in the dark mode of Noix; at this mix it stays at 4.5:1 or
                      better in every theme and mode."
            >
                <div class="flex items-center gap-4">
                    <RecordAvatar initials="NH" />
                    <RecordAvatar initials="B" />
                    <RecordAvatar :src="portrait" initials="NH" alt="Photo of Noelia Hermann" />
                    <span class="text-muted-foreground text-xs">
                        initials, one letter, picture
                    </span>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="No picture, an empty one, and a size of your own"
                note="`null`, `undefined` and the empty string all count as no picture. A caller's
                      `class` replaces the default 44px, as the dense page head does. It is
                      presentational: it takes no focus."
            >
                <div class="flex items-center gap-4">
                    <RecordAvatar :src="null" initials="NH" />
                    <RecordAvatar src="" initials="NH" />
                    <RecordAvatar initials="NH" class="size-8 text-xs" />
                    <RecordAvatar initials="NH" class="size-16 text-xl" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="At the head of an edit form"
                note="The initials follow the name as it is typed."
            >
                <div class="grid max-w-xl gap-3">
                    <div class="flex items-center gap-3">
                        <RecordAvatar :initials="initials || '?'" />
                        <span class="text-muted-foreground text-xs">Customer</span>
                    </div>
                    <FormField v-slot="{ id }" label="Name">
                        <Input :id="id" v-model="name" />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;RecordAvatar :src="customer.photo" initials="NH" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
