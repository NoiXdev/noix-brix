<script setup lang="ts">
import { Button, FilePreview, FileUpload, FormField, Input } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { portrait, transparentSticker } from '../lib/sampleImages';

const caption = ref('Frame number, stamped on the head tube');

// A picture just picked: the preview shows the file at once and swaps to the stored picture
// when the pretend upload finishes.
const picked = ref<File | null>(null);
const storedUrl = ref<string | null>(null);
function pick(file: File): void {
    picked.value = file;
    storedUrl.value = null;
}
</script>

<template>
    <FamilyPage
        family="file-preview"
        crumb="Controls · File preview"
        title="File preview"
        lead="The thumbnail of an uploaded file, or a frame that says one is on its way. It renders
              nothing when there is no file. It shows what a file looks like; it is not itself a
              control, so it takes no focus."
    >
        <template #variants>
            <DemoBlock
                title="A picture, rectangular and round"
                note="The well behind a picture is `--muted`, a flat surface rather than a
                      chequerboard: this component never promised to show transparency, only to
                      hold a place. The second picture is a sticker with no background of its
                      own, and the well it is drawn on is 1.09:1 against the page in light and
                      1.26-1.31:1 in dark — so do not expect to see where it ends. What tells
                      you the file is there is the sticker."
            >
                <div class="flex items-end gap-4">
                    <FilePreview :preview-url="portrait" has-file alt="A workshop customer" />
                    <FilePreview
                        :preview-url="transparentSticker"
                        has-file
                        alt="A bicycle bell sticker, transparent"
                    />
                    <FilePreview :preview-url="portrait" has-file round alt="A round portrait" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Three sizes, round, pending and a document"
                note="`size` is `md` by default, 120 × 160 (round 80); `sm` is 40 × 40 (round 32)
                      and `lg` 180 × 240 (round 120). At `sm` the pending frame draws the spinner
                      alone and its words become the frame's name. A file that is no image, said by
                      `type` or the extension of `name`, draws its type in `--foreground` on the
                      well instead of a spinner: no picture is on its way."
            >
                <div class="flex flex-wrap items-end gap-4">
                    <FilePreview :preview-url="portrait" has-file size="sm" alt="Small" />
                    <FilePreview :preview-url="portrait" has-file alt="Medium" />
                    <FilePreview :preview-url="portrait" has-file size="lg" alt="Large" />
                    <FilePreview
                        :preview-url="portrait"
                        has-file
                        round
                        size="sm"
                        alt="Round small"
                    />
                    <FilePreview
                        :preview-url="portrait"
                        has-file
                        round
                        size="lg"
                        alt="Round large"
                    />
                    <FilePreview
                        :preview-url="null"
                        has-file
                        size="sm"
                        label="Preparing the preview…"
                    />
                    <FilePreview :preview-url="null" has-file name="quote-job-1042.pdf" size="sm" />
                    <FilePreview :preview-url="null" has-file type="application/pdf" size="lg" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Pending, failed to load, and no file"
                note="The pending frame is a dashed `--muted-foreground` edge, its words in
                      `--foreground`, and a spinner whose head is `--primary`. A picture that fails to load
                      lands in the same frame, because a fresh link can answer with an error until the
                      thumbnail has been written. With no file there is nothing, not even a gap, which
                      the last cell shows by being empty."
            >
                <div class="flex items-end gap-4">
                    <FilePreview :preview-url="null" has-file />
                    <FilePreview preview-url="/no-such-thumbnail.jpg" has-file />
                    <FilePreview :preview-url="null" has-file round label="Waiting for the file…" />
                    <FilePreview :preview-url="null" />
                    <span class="text-muted-foreground text-xs">← no file</span>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A picture just picked"
                note="`file` takes the file the person just picked. An image shows at once, from an
                      object URL the preview makes and revokes again when the file changes or the
                      preview goes away; the stored picture replaces it when `preview-url`
                      arrives. A file that is no image draws the pending frame."
            >
                <div class="flex max-w-xl items-start gap-4">
                    <FilePreview :preview-url="storedUrl" :file="picked" alt="Part photo" />
                    <div class="grid flex-1 gap-3">
                        <FileUpload
                            accept="image/*"
                            label="Part photo"
                            hint="Pick a photo of the part"
                            @select="pick"
                        />
                        <div>
                            <Button
                                variant="outline"
                                :disabled="picked === null"
                                @click="storedUrl = portrait"
                            >
                                Pretend the upload finished
                            </Button>
                        </div>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside the fields of an upload"
                note="The preview sits at the side of the fields that describe the file."
            >
                <div class="flex max-w-xl items-start gap-4">
                    <FilePreview :preview-url="portrait" has-file alt="Frame number stamp" />
                    <div class="grid flex-1 gap-3">
                        <FormField v-slot="{ id }" label="Caption">
                            <Input :id="id" v-model="caption" />
                        </FormField>
                        <div class="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Replace file</Button>
                        </div>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;FilePreview :preview-url="photo.thumbnailUrl" :has-file="photo !== null" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
