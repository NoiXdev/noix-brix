<script setup lang="ts">
import { Button, FileUpload, FormField } from '@noix-dev/brix-vue';
import type { StoredFile } from '@noix-dev/brix-vue';
import { onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { appears, dropFiles, fileOf, goes, need, until } from '../lib/mediaDrive';
import { portrait } from '../lib/sampleImages';

const received = ref('nothing yet');
const saved = ref('none yet');

const describe = (file: File): string => `${file.name} (${file.size} bytes)`;

/** The uploading demo: a pick holds the dropzone busy for two seconds, then names the file. */
const UPLOAD_MS = 2000;
const uploading = ref(false);
const uploaded = ref('none yet');
let uploadTimer: ReturnType<typeof setTimeout> | undefined;
function pretendUpload(file: File): void {
    uploading.value = true;
    uploadTimer = setTimeout(() => {
        uploading.value = false;
        uploaded.value = file.name;
    }, UPLOAD_MS);
}
onBeforeUnmount(() => clearTimeout(uploadTimer));

/**
 * The stored-file demo: the field holds a photo of the damage. A pick is pretended to upload for
 * two seconds and then becomes the stored file; Remove drops it, as a caller would after deleting
 * it on its own side. The family itself sends and deletes nothing.
 */
const damagePhoto: StoredFile = {
    name: 'rear-hub-crack.jpg',
    size: 1_200_000,
    type: 'image/jpeg',
    url: portrait,
    previewUrl: portrait,
};
const storedPhoto = ref<StoredFile | null>(damagePhoto);
const replacing = ref(false);
let replaceTimer: ReturnType<typeof setTimeout> | undefined;
function pretendReplace(file: File): void {
    replacing.value = true;
    replaceTimer = setTimeout(() => {
        replacing.value = false;
        // Stored, with its thumbnail still being written: the row shows the picked image itself.
        const uploaded: StoredFile = {
            name: file.name,
            size: file.size,
            type: file.type,
            url: portrait,
            previewUrl: null,
        };
        storedPhoto.value = uploaded;
        replaceTimer = setTimeout(() => {
            if (storedPhoto.value === uploaded)
                storedPhoto.value = { ...uploaded, previewUrl: portrait };
        }, UPLOAD_MS);
    }, UPLOAD_MS);
}
onBeforeUnmount(() => clearTimeout(replaceTimer));

const jobFiles = ref<StoredFile[]>([
    damagePhoto,
    { name: 'quote-job-1042.pdf', size: 84_000, type: 'application/pdf', url: '#quote-job-1042' },
]);

/** The demo of the limits on all files together: what a message to a customer carries. */
const messageFiles = ref<StoredFile[]>([
    { name: 'invoice-1042.pdf', size: 1_800_000, type: 'application/pdf' },
    { name: 'service-plan.pdf', size: 1_200_000, type: 'application/pdf' },
]);
const attach = ({ name, size, type }: File) =>
    (messageFiles.value = [...messageFiles.value, { name, size, type }]);

/** The larger thumbnails' demo: a photo of the frame and the estimate, at `md` and at `lg`. */
const largerFiles: StoredFile[] = [
    {
        name: 'frame-crack-1042.jpg',
        size: 2_400_000,
        type: 'image/jpeg',
        url: portrait,
        previewUrl: portrait,
    },
    { name: 'estimate-1042.pdf', size: 84_000, type: 'application/pdf', url: '#estimate-1042' },
];
const mediumFiles = ref<StoredFile[]>([...largerFiles]);
const largeFiles = ref<StoredFile[]>([...largerFiles]);
/** The limit the over-limit demo carries, in bytes: small, so the drive needs no big file. */
const SMALL_LIMIT = 1024;

/**
 * What the page hands the contrast instrument on top of the resting page. A dropzone draws two
 * things only while something is happening to it: the refusal under it after a drop of a file
 * that is too large (the destructive edge, and the message), and the accent it takes while a
 * file is dragged over it. Neither is in the DOM at rest, so without these states the panel
 * would measure a page that has never refused anything.
 *
 * Each state does what a person does, dispatches the drag or the drop, and then looks the
 * surface up and throws, naming it, when it is not there: a state that silently does nothing is
 * measured as a clean page under its own name, which is worse than no answer.
 */
const openStates: OpenState[] = [
    {
        name: 'a file over the limit dropped',
        open: async () => {
            dropFiles(need('file-upload-limit'), [
                fileOf('frame-photo.jpg', 'image/jpeg', SMALL_LIMIT * 2),
            ]);
            const message = await appears('file-upload-too-large', 'the over-limit drop');
            if (!need('file-upload-limit').parentElement?.contains(message)) {
                throw new Error("the refusal that appeared is not the over-limit demo's own");
            }
        },
        close: async () => {
            // A drop of nothing clears the last pick's messages, and hands nothing on.
            dropFiles(need('file-upload-limit'), []);
            await goes('file-upload-too-large', 'the clearing drop');
        },
    },
    {
        name: 'a file dragged over the dropzone',
        // The drag accent recolours the dropzone the page already has: no element appears. The
        // check below is what stands in for the instrument's element count.
        addsNoElement: true,
        open: async () => {
            need('file-upload-drag').dispatchEvent(new Event('dragover', { cancelable: true }));
            const lit = (): boolean =>
                need('file-upload-drag').classList.contains('border-primary');
            if (!(await until(lit))) {
                throw new Error('the dropzone "file-upload-drag" did not take its drag edge');
            }
        },
        close: async () => {
            need('file-upload-drag').dispatchEvent(new Event('dragleave', { cancelable: true }));
            const lit = (): boolean =>
                need('file-upload-drag').classList.contains('border-primary');
            if (!(await until(() => !lit()))) {
                throw new Error('the dropzone "file-upload-drag" kept its drag edge');
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="file-upload"
        crumb="Files & media · File upload"
        title="File upload"
        :open-states="openStates"
        lead="A dropzone: click it, press Enter or Space on it, or drop files onto it. It hands each
              accepted file on once, never as a list, and says under itself which files it refused
              for being over the limit. Its words come from the labels contract, and the size in
              the hint is filled from its own limit."
    >
        <template #variants>
            <DemoBlock
                title="The default dropzone, and one with its own words"
                note="The edge is `--border`, the text `--muted-foreground`, and hover or a drag
                      over it turns the edge and the ink to `--primary`. `label` and `hint`
                      replace the contract's two lines; the hint's size follows `maxBytes`."
            >
                <div class="grid max-w-xl gap-4">
                    <FileUpload @select="received = describe($event)" />
                    <FileUpload
                        label="Drop the service sheet here"
                        hint="PDF or a photo of it"
                        accept="application/pdf,image/*"
                        @select="received = describe($event)"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Last file handed on: {{ received }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Several files at once"
                note="`multiple` lets one pick or drop deliver several files. `select` still
                      fires once per file, so the handler never sees a list."
            >
                <div class="max-w-xl">
                    <FileUpload multiple @select="received = describe($event)" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Over the limit, and dragged over"
                note="A file above `maxBytes` is not handed on. The message under the dropzone is
                      `--destructive`, and so is the dropzone's edge while it shows. Drop a file
                      over 1 KB on the first one to see it; the second is held in its drag state
                      by the instrument while the open-state switch is on."
            >
                <div class="grid max-w-xl gap-4">
                    <!-- Carries the first open state: the refusal. -->
                    <FileUpload
                        data-testid="file-upload-limit"
                        :max-bytes="1024"
                        hint="Anything up to 1 KB"
                        @select="received = describe($event)"
                    />
                    <!-- Carries the second open state: the drag accent. -->
                    <FileUpload
                        data-testid="file-upload-drag"
                        @select="received = describe($event)"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="A limit on all files together"
                note="`max-files` and `max-total-bytes` count the stored files with the new ones, so a
                      message to a customer stays under what a mailbox takes. The files that still
                      fit are handed on, and each one that does not is named with the limit it would
                      break. Here three files and 5 MB, two of them taken."
            >
                <div class="max-w-xl">
                    <FileUpload
                        data-testid="file-upload-together"
                        multiple
                        label="Add files to the message"
                        hint="Up to 3 files, 5 MB together"
                        :max-files="3"
                        :max-total-bytes="5_000_000"
                        :files="messageFiles"
                        @select="attach"
                        @remove="(gone) => (messageFiles = messageFiles.filter((f) => f !== gone))"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Disabled and loading"
                note="Either one takes the dropzone out of the tab order of use: no pick, no drop,
                      and half the opacity, which the contrast walk reports as exempt."
            >
                <div class="grid max-w-xl gap-4">
                    <FileUpload disabled />
                    <FileUpload loading />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Uploading"
                note="`uploading` blocks picking and dropping as `loading` does, and says so: the
                      headline reads the contract's `uploadUploading` (or `uploading-label`), the
                      hint stays, the dropzone is `aria-busy` and `aria-disabled`, and a visually
                      hidden status region announces it once. Busy is drawn at full strength: no
                      fade, a spinner in the tile, the `progress` cursor. Pick a file: the upload
                      is pretended for two seconds."
            >
                <div class="max-w-xl">
                    <FileUpload
                        data-testid="file-upload-uploading"
                        label="Invoice scan"
                        :uploading="uploading"
                        @select="pretendUpload"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">Uploaded: {{ uploaded }}</p>
            </DemoBlock>

            <DemoBlock
                title="The stored file"
                note="`file` is the file the field already holds, drawn above a slim dropzone that
                      now says it replaces it: a small decorative preview, the name, its type and
                      size, Open in a new tab and Download, the `actions` slot and Remove. Remove
                      emits `remove` and deletes nothing; once the caller drops the file, focus
                      moves to the dropzone and the status says so. Pick a file: the upload is
                      pretended for two seconds and the status says Uploaded; for two more the
                      stored thumbnail is still being written, and the row shows the picked image
                      itself from a local object URL until it arrives. With `multiple`,
                      `files` is a row each and the dropzone keeps its words."
            >
                <div class="grid max-w-xl gap-6">
                    <FileUpload
                        data-testid="file-upload-stored"
                        accept="image/*"
                        :file="storedPhoto"
                        :uploading="replacing"
                        replace-label="Replace the photo"
                        @select="pretendReplace"
                        @remove="storedPhoto = null"
                    >
                        <template #actions>
                            <Button type="button" variant="outline" size="sm">Crop</Button>
                        </template>
                    </FileUpload>
                    <FileUpload
                        data-testid="file-upload-stored-many"
                        multiple
                        label="Add files to the job"
                        :files="jobFiles"
                        @remove="(gone) => (jobFiles = jobFiles.filter((f) => f !== gone))"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A larger thumbnail"
                note="`preview-size` draws a stored file's thumbnail in `FilePreview`'s larger frames,
                      `md` at 120 × 160 and `lg` at 180 × 240, and aligns the row to the top: the
                      name, the line and the links sit beside the frame, Remove at the top end.
                      A file with no picture draws its type in the frame. The default, `sm`, is
                      the 40px row above."
            >
                <div class="grid max-w-2xl gap-6">
                    <FileUpload
                        data-testid="file-upload-stored-md"
                        multiple
                        preview-size="md"
                        label="Add photos of the frame"
                        :files="mediumFiles"
                        @remove="(gone) => (mediumFiles = mediumFiles.filter((f) => f !== gone))"
                    />
                    <FileUpload
                        data-testid="file-upload-stored-lg"
                        multiple
                        preview-size="lg"
                        label="Add photos of the frame"
                        :files="largeFiles"
                        @remove="(gone) => (largeFiles = largeFiles.filter((f) => f !== gone))"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A dropzone among its neighbours"
                note="The field hands the dropzone its whole wiring: the id, the description, the
                      invalid state and, on a required field, a hidden required word land on the
                      dropzone itself. The label is joined in front of the dropzone's own words, so
                      its name reads as the field's label followed by them, and the description is
                      read through it."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField label="Service sheet">
                        <template #default="{ attrs }">
                            <FileUpload
                                v-bind="attrs"
                                accept="application/pdf"
                                hint="PDF only"
                                @select="received = describe($event)"
                            />
                        </template>
                        <template #note>Attached to the job when you save.</template>
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { FileUpload } from '@noix-dev/brix-vue';

&lt;FileUpload accept="application/pdf" :max-bytes="5_000_000" @select="attach" /&gt;

Attributes land on the dropzone, not on the wrapper that also holds the refusal.
The glyphs sit behind the `icon` and `warning-icon` slots.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
