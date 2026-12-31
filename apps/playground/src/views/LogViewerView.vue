<script setup lang="ts">
import { Button, FormField, Input, LogViewer, type LogLine } from '@noix-dev/brix-vue';
import { onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { ansiLog, changeLog, importLog, liveLine, longLog } from '../fixtures/logs';

const live = ref<LogLine[]>([...importLog]);
const following = ref(true);
const paused = ref(false);
const timer = ref<ReturnType<typeof setInterval> | null>(null);
let next = 0;

function toggle() {
    if (timer.value) {
        clearInterval(timer.value);
        timer.value = null;
        return;
    }
    timer.value = setInterval(() => live.value.push(liveLine(next++)), 600);
}
onBeforeUnmount(() => {
    if (timer.value) clearInterval(timer.value);
});

const long = longLog();
const shelf = ref('B4');
</script>

<template>
    <FamilyPage
        family="log-viewer"
        crumb="Data · Log viewer"
        title="Log viewer"
        lead="A log on the code surface: it follows the newest line while lines arrive, pauses when the
              reader scrolls up, and searches, copies and downloads the data rather than the page."
    >
        <template #variants>
            <DemoBlock
                title="Following"
                note="Start runs a stock count import that appends a line every 600 ms. The view stays at the newest line until the reader scrolls up, presses Home or searches; Follow, End or the pill turns it back on."
            >
                <Button variant="outline" size="sm" class="mb-3" @click="toggle">
                    {{ timer ? 'Stop the import' : 'Start the import' }}
                </Button>
                <LogViewer v-model:follow="following" :lines="live" label="Stock count import" />
            </DemoBlock>

            <DemoBlock
                title="Paused"
                note="The same import with following off. The view stays where it is, and the pill over the foot of the surface counts the lines that arrived since."
            >
                <LogViewer
                    v-model:follow="paused"
                    :lines="live"
                    label="Stock count import, paused"
                />
            </DemoBlock>

            <DemoBlock
                title="Tones and headings"
                note="A tone colours the whole line in a syntax role; the level word is the line's own text, so no tone rests on colour alone. Headings sit on the band with their time."
            >
                <LogViewer :lines="importLog" label="Stock count import, finished" />
            </DemoBlock>

            <DemoBlock
                title="What changed"
                note="Lines that say what changed, in the info tone, beside the ones that found nothing to do. Changed is neither good nor bad news, so it takes neither the success nor the warning ink."
            >
                <LogViewer :lines="changeLog" label="Price list sync" />
            </DemoBlock>

            <DemoBlock
                title="ANSI"
                note="With ansi on, colour, weight and underline codes are read onto the syntax roles; backgrounds, inverse and extended colours are dropped, and copy and download write the plain text."
            >
                <LogViewer :lines="ansiLog" ansi label="The ANSI mapping" />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A long log"
                note="20 000 generated lines: only the rows in view and 50 either side are mounted. The search reads the data, so a hit far down the log is found and scrolled to."
            >
                <LogViewer :lines="long" :follow="false" label="Stock count, every row" />
            </DemoBlock>

            <DemoBlock
                title="A shorter box"
                note="`maxHeight` takes any CSS length; without one the box holds about 14 lines. Following and the pill work the same."
            >
                <LogViewer :lines="live" max-height="8rem" label="Stock count import, short" />
            </DemoBlock>

            <DemoBlock
                title="Without actions"
                note="No search field, no copy and no download: the toolbar keeps Follow."
            >
                <LogViewer
                    :lines="importLog"
                    :search="false"
                    :actions="[]"
                    label="Stock count import, read only"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Checking a recount"
                note="A field picks the shelf to recount and the log below reports the last run, without its search."
            >
                <FormField label="Shelf to recount">
                    <template #default="{ id, describedBy }">
                        <Input :id="id" v-model="shelf" :aria-describedby="describedBy" />
                    </template>
                </FormField>
                <LogViewer
                    class="mt-3"
                    :lines="importLog"
                    :search="false"
                    :timestamps="false"
                    label="The last recount"
                />
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
