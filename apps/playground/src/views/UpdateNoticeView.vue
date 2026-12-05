<script setup lang="ts">
import { Button, FormField, Input, UpdateNotice } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';

/** What the application would take from `createUpdateCheck().available`. */
const available = ref(false);
const reloads = ref(0);
const note = ref('Chain waxed');

const find = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-testid="update-notice"]');

/**
 * The notice is `position: fixed` and absent until `available`, exactly like a toast, so
 * without a declared state the contrast walk measures a page with no notice on it. The state
 * raises it and throws, naming the test id it looked for, when it is not on the page: a state
 * that quietly does nothing is measured as a clean surface.
 */
const openStates: OpenState[] = [
    {
        name: 'the notice, shown',
        open: async () => {
            available.value = true;
            await new Promise((resolve) => setTimeout(resolve, 30));
            if (find() === null) {
                throw new Error(
                    'no element with data-testid "update-notice" on the page after open',
                );
            }
        },
        close: () => {
            available.value = false;
        },
    },
];
</script>

<template>
    <FamilyPage
        family="update-notice"
        crumb="Application · Update notice"
        title="Update notice"
        :open-states="openStates"
        lead="Tells the reader a newer build is deployed. It takes one boolean and emits two events,
              and it never reloads by itself: the page may hold unsaved input, so a reload is the
              application's call."
    >
        <template #variants>
            <DemoBlock
                title="Shown and dismissed"
                note="Solid primary ground, the title at full strength, the second line and the
                      close glyph at 85%: the measured floor, which clears 4.5:1 in every theme
                      and mode. The reload button inverts the pair. It sits bottom-left of the
                      window; reload only counts here, nothing is reloaded."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button @click="available = true">Show the notice</Button>
                    <Button variant="outline" @click="available = false">Hide it</Button>
                    <span class="text-muted-foreground text-xs"
                        >Reload pressed {{ reloads }} times</span
                    >
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Over a form with unsaved input"
                note="A banner has no place inside a form: it is `position: fixed`, bottom-left of
                      the window, over whatever page is open. The case that decides its shape is
                      this one, a form with something typed in it. Show the notice, then press
                      Reload: it only counts the press, because a reload would throw the note
                      away. The application decides whether to save first."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Job note">
                        <Input :id="id" v-model="note" />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button @click="available = true">Show the notice</Button>
                        <Button variant="outline" @click="available = false">Hide it</Button>
                    </div>
                </div>
                <!-- Inside the page, not beside it: the contrast walk reads the page's own
                     subtree and the body children that do not contain it, and a sibling of
                     the page sits under the app root, which contains it. -->
                <UpdateNotice
                    :available="available"
                    @reload="reloads += 1"
                    @dismiss="available = false"
                />
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>const check = createUpdateCheck({
  build,                              // from the application, or null
  fetchVersion: async () =&gt; parseBuild(await (await fetch('/version.json')).json()),
  reloadEventName: 'chunk-gone',      // optional: the event your bundler fires
});
onMounted(check.start); onBeforeUnmount(check.stop);

&lt;UpdateNotice :available="check.available.value"
  @reload="location.reload()" @dismiss="check.dismiss()" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
