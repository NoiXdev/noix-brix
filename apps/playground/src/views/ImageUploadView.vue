<script setup lang="ts">
import { Button, FormField } from '@noix-dev/brix-vue';
import type { CropResult, CropVariant } from '@noix-dev/brix-core';
import { ImageUpload } from '@noix-dev/brix-vue/image-upload';
import { onBeforeUnmount, reactive, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { appears, dropFiles, dropzoneIn, fileOf, goes, need, svgFile } from '../lib/mediaDrive';
import { portrait } from '../lib/sampleImages';

/**
 * The named shapes one picked picture is cut into, handed to the dialog as given. Four shapes of
 * ratio list: several to choose from, exactly one, a free box among a fixed one, and none at all.
 * Thumbnail arrives with a stored `selection` — fractions of the image AS DISPLAYED, after the
 * turn and the mirror — so one of the four comes back framed and the other three are `auto`.
 *
 * Its rectangle is 0.7 × 0.5 against a ratio of 1:1, which is square only on a 5:7 frame, and
 * that is deliberate: a stored rectangle is re-fitted to its own ratio against the frame's real
 * aspect rather than taken on trust, so what the tile draws is the re-fit and not these two
 * numbers. The picture here is an SVG with no intrinsic size, which the browser resolves to
 * 113 × 150 rather than the 120 × 160 of its own `viewBox`, so the frame is not a round number
 * either.
 */
const SHAPES: CropVariant[] = [
    {
        name: 'thumbnail',
        label: 'Thumbnail',
        ratios: [
            { name: '1:1', label: '1:1', value: 1 },
            { name: '4:3', label: '4:3', value: 4 / 3 },
            { name: '3:4', label: '3:4', value: 3 / 4 },
        ],
        selection: {
            ratio: '1:1',
            rect: { x: 0.15, y: 0.25, width: 0.7, height: 0.5 },
            rotate: 0,
            flip: false,
            auto: false,
        },
    },
    { name: 'banner', label: 'Banner', ratios: [{ name: '16:9', label: '16:9', value: 16 / 9 }] },
    {
        name: 'detail',
        label: 'Detail',
        ratios: [
            { name: 'free', label: 'Free', value: null },
            { name: '3:2', label: '3:2', value: 3 / 2 },
        ],
    },
    { name: 'print', label: 'Print', ratios: [] },
];

const event = ref('nothing yet');
const saved = ref('none yet');
const logoSaid = ref('nothing yet');

/** What the interactive demos keep: the cropped picture to show, and the original to re-crop. */
interface Kept {
    preview: string;
    recrop: string;
}
const store = reactive<
    Record<'kept' | 'logo' | 'avatar' | 'customer' | 'shapes' | 'field', Kept | null>
>({
    kept: null,
    logo: null,
    avatar: null,
    customer: null,
    shapes: null,
    field: null,
});
type Slot = keyof typeof store;

/**
 * What an upload carried out beside the file, written by every select and every recrop on this
 * page. For the one upload that was given variants it is the dialog's own `crops`, minus the
 * files: the format a consumer stores and hands back as each shape's `selection`. Where no crops
 * came back the key is ABSENT from the payload rather than present and undefined, which is what
 * `in` reads here — and that is the case for an upload with no variants and for one whose
 * picture never loaded alike, so the line says what arrived and not why.
 */
const carried = ref('nothing picked yet');

/**
 * One emitted crop as a consumer stores it: everything a `CropResult` holds except its file,
 * whatever it holds tomorrow. Naming the members one by one would print today's shape for ever
 * and still look right the day the type grows one. `name` is moved back to the front because the
 * set reads better keyed by it.
 */
function withoutFile(crop: CropResult): Record<string, unknown> {
    const rest = Object.fromEntries(Object.entries(crop).filter(([key]) => key !== 'file'));

    return { name: crop.name, ...rest };
}

function carry(from: Slot, payload: { crops?: CropResult[] }): void {
    if (!('crops' in payload)) {
        carried.value = `${from}: no crops came back — the payload has no crops key`;
        return;
    }
    const stored = (payload.crops ?? []).map(withoutFile);
    carried.value = `${from}: ${JSON.stringify(stored, null, 2)}`;
}

function revoke(value: Kept | null): void {
    if (!value) return;
    URL.revokeObjectURL(value.preview);
    URL.revokeObjectURL(value.recrop);
}

function keep(slot: Slot, payload: { cropped: File; original: File; crops?: CropResult[] }): void {
    revoke(store[slot]);
    store[slot] = {
        preview: URL.createObjectURL(payload.cropped),
        recrop: URL.createObjectURL(payload.original),
    };
    event.value = `select: ${payload.cropped.name}, original ${payload.original.name}`;
    carry(slot, payload);
}

/** The logo upload's answer: the picked file itself after Use as is, or a new file. */
function keepLogo(payload: { cropped: File; original: File }): void {
    keep('logo', payload);
    logoSaid.value =
        payload.cropped === payload.original
            ? `the original, ${payload.cropped.name}`
            : `a crop, ${payload.cropped.name}`;
}

function recropped(slot: Slot, payload: { cropped: File; crops?: CropResult[] }): void {
    const current = store[slot];
    if (!current) return;
    URL.revokeObjectURL(current.preview);
    store[slot] = { ...current, preview: URL.createObjectURL(payload.cropped) };
    event.value = `recrop: ${payload.cropped.name}`;
    carry(slot, payload);
}

function removed(slot: Slot): void {
    revoke(store[slot]);
    store[slot] = null;
    event.value = 'remove';
}

onBeforeUnmount(() => {
    for (const slot of Object.keys(store) as Slot[]) revoke(store[slot]);
});

/** Turns a picked PDF into a picture after a moment, as a consumer's renderer would. */
const convert = async (): Promise<File> => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return svgFile('first-page.svg', decodeURIComponent(portrait.split(',')[1] ?? ''));
};

/**
 * A conversion that never finishes by itself, so the converting line stays on the page for as
 * long as the instrument needs it. The state ends it by rejecting, which is what a failed
 * conversion does: the upload says `error` and goes back to the dropzone.
 */
let abandon: ((reason: Error) => void) | null = null;
const convertSlowly = (): Promise<File> =>
    new Promise((_resolve, reject) => {
        abandon = reject;
    });

/**
 * What the page hands the contrast instrument on top of the resting page. The upload draws
 * three things only while something is going on, and the third is a whole dialog:
 *
 * - **A photo dropped**: the crop dialog opens on the picture the person picked. The state does
 *   what they do (a drop on the dropzone) and waits for the dialog's stage and its cropper.
 * - **A PDF being converted**: the dropzone is inactive and the "converting" line is drawn
 *   under it. The line is `--muted-foreground`, the ink every caption uses.
 * - **The stored picture re-cropped**: the thumbnail and its two buttons are the resting page,
 *   but the dialog over them is not, and it opens on the stored picture rather than on a pick.
 *
 * Each looks its surface up when driven and throws, naming it, when it is absent. The dialogs
 * close through the dialog's own Cancel, which is what a person does.
 *
 * No state of this page opens the dialog on a variant set, and that is on purpose rather than an
 * oversight: the strip, the ratio row and the footer's status line are the crop dialog's own
 * surfaces, and the crop dialog's page declares the state that paints them. What this page's
 * states measure is what the upload itself draws.
 */
const cropperDrawn = async (): Promise<void> => {
    await appears('crop-stage', 'opening the crop dialog');
    const drawn = (): boolean => need('crop-stage').querySelector('cropper-canvas') !== null;
    for (let tries = 0; tries < 60 && !drawn(); tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 16));
    }
    if (!drawn()) throw new Error('the crop stage has no cropper-canvas after the dialog opened');
};

const cancelCrop = async (): Promise<void> => {
    need('crop-cancel').click();
    await goes('crop-stage', 'cancelling the crop');
};

const openStates: OpenState[] = [
    {
        name: 'a photo dropped and the crop dialog open',
        open: async () => {
            dropFiles(dropzoneIn('image-upload-empty'), [
                svgFile('frame.svg', decodeURIComponent(portrait.split(',')[1] ?? '')),
            ]);
            await cropperDrawn();
        },
        close: cancelCrop,
    },
    {
        name: 'a PDF being converted',
        open: async () => {
            dropFiles(dropzoneIn('image-upload-pdf'), [
                fileOf('manual.pdf', 'application/pdf', 64),
            ]);
            await appears('image-upload-pdf-converting', 'dropping a PDF');
        },
        close: async () => {
            if (!abandon) throw new Error('no conversion is waiting to be ended');
            abandon(new Error('Ended by the measurement'));
            abandon = null;
            await goes('image-upload-pdf-converting', 'ending the conversion');
        },
    },
    {
        name: 'the stored picture re-cropped',
        open: async () => {
            const button = need('image-upload-stored').querySelector<HTMLElement>(
                '[data-testid="image-upload-recrop"]',
            );
            if (!button)
                throw new Error('no "image-upload-recrop" button in "image-upload-stored"');
            button.click();
            await cropperDrawn();
        },
        close: cancelCrop,
    },
];
</script>

<template>
    <FamilyPage
        family="image-upload"
        crumb="Files & media · Image upload"
        title="Image upload"
        :open-states="openStates"
        lead="Pick an image or a PDF, crop it, and hand both the crop and the original on: a
              dropzone while there is no file, and a thumbnail with a re-crop and a remove button
              once there is one. It is controlled, keeps no file of its own, and renders no glyph
              of its own. With `variants` it forwards a set of named shapes to the dialog and
              carries the whole set back out as `crops`."
    >
        <template #variants>
            <DemoBlock
                title="Pick, crop, keep"
                note="Drop or pick a picture and the crop dialog opens on it. Apply keeps the crop
                      as the thumbnail and the original for a later re-crop. A PDF is turned into a
                      picture first, by the function you pass; here it takes 0.4 seconds and gives
                      back a drawing. Its `accept` names SVG as well, because the drawing the page
                      drops for a photo is one."
            >
                <div class="max-w-xl">
                    <ImageUpload
                        data-testid="image-upload-empty"
                        accept="image/jpeg,image/png,image/svg+xml,application/pdf"
                        :has-file="store.kept !== null"
                        :preview-url="store.kept?.preview ?? null"
                        :recrop-url="store.kept?.recrop ?? null"
                        :convert-pdf="convert"
                        @select="keep('kept', $event)"
                        @recrop="recropped('kept', $event)"
                        @remove="removed('kept')"
                        @error="event = `error: ${$event}`"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">Last event: {{ event }}</p>
            </DemoBlock>

            <DemoBlock
                title="Use as is, for a logo"
                note="A company logo is often small and already right. With `allow-original` the
                      dialog of a fresh pick offers Use as is, and `select` then carries the picked
                      file itself as `cropped`: the same name, type and bytes. The line says which
                      of the two came back. With `initial-coverage` at 1 the crop box opens on the whole picture, so Apply cuts nothing off."
            >
                <div class="max-w-xl">
                    <ImageUpload
                        data-testid="image-upload-logo"
                        :has-file="store.logo !== null"
                        :preview-url="store.logo?.preview ?? null"
                        :recrop-url="store.logo?.recrop ?? null"
                        output-type="image/png"
                        allow-original
                        :initial-coverage="1"
                        label="Workshop logo"
                        @select="keepLogo"
                        @recrop="recropped('logo', $event)"
                        @remove="removed('logo')"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">Came back: {{ logoSaid }}</p>
            </DemoBlock>

            <DemoBlock
                title="Round, for an avatar"
                note="`round` makes the dropzone and the thumbnail circular. It does not touch the
                      crop: `aspect-ratio` still says what shape is cut, and 1 is a square."
            >
                <ImageUpload
                    :has-file="store.avatar !== null"
                    :preview-url="store.avatar?.preview ?? null"
                    :recrop-url="store.avatar?.recrop ?? null"
                    :convert-pdf="convert"
                    round
                    :aspect-ratio="1"
                    label="Photo"
                    hint=""
                    @select="keep('avatar', $event)"
                    @recrop="recropped('avatar', $event)"
                    @remove="removed('avatar')"
                />
            </DemoBlock>

            <DemoBlock
                title="Images only"
                note="With no `convert-pdf` the field takes JPEG and PNG alone, and a PDF dropped
                      on it anyway opens nothing: the dropzone says under itself that it does not
                      take that type. `aspect-ratio` is written as '1:1' text here."
            >
                <ImageUpload
                    data-testid="image-upload-images-only"
                    :has-file="store.customer !== null"
                    :preview-url="store.customer?.preview ?? null"
                    :recrop-url="store.customer?.recrop ?? null"
                    round
                    aspect-ratio="1:1"
                    label="Customer avatar"
                    hint=""
                    @select="keep('customer', $event)"
                    @recrop="recropped('customer', $event)"
                    @remove="removed('customer')"
                    @error="event = `error: ${$event}`"
                />
            </DemoBlock>

            <DemoBlock
                title="Named shapes, in one pick"
                note="`variants` is handed to the dialog as it was given, so one picked picture is
                      cut into four named shapes in one visit. What comes back is `crops` beside
                      `cropped` on `select`, and on `recrop` as well: `cropped` is the first
                      shape's file, the primary one, and `crops` is the whole set with each
                      shape's rectangle, chosen ratio, turn and mirror. `variants` supersedes
                      `aspect-ratio`, which is the single-crop caller's. The line below is written
                      by every upload on this page, and where no crops came back there is no
                      `crops` key in the payload at all — which it says in those words."
            >
                <div class="max-w-xl">
                    <ImageUpload
                        data-testid="image-upload-shapes"
                        :has-file="store.shapes !== null"
                        :preview-url="store.shapes?.preview ?? null"
                        :recrop-url="store.shapes?.recrop ?? null"
                        :convert-pdf="convert"
                        :variants="SHAPES"
                        @select="keep('shapes', $event)"
                        @recrop="recropped('shapes', $event)"
                        @remove="removed('shapes')"
                        @error="event = `error: ${$event}`"
                    />
                </div>
                <pre
                    class="bg-muted mt-2 max-h-72 overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>{{ carried }}</code></pre>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A stored picture, and a conversion under way"
                note="With a file the dropzone gives way to the thumbnail and two outline buttons.
                      The second upload is a conversion that never finishes: drop a PDF on it by hand
                      and it stays on the converting line with no error and no way out, until the
                      page is left. The instrument ends it for itself when it drives that state."
            >
                <div class="grid max-w-xl gap-4">
                    <!-- Carries the third open state: the dialog reopened on the stored picture. -->
                    <ImageUpload
                        data-testid="image-upload-stored"
                        has-file
                        :preview-url="portrait"
                        :recrop-url="portrait"
                        :convert-pdf="convert"
                    />
                    <!-- Carries the second open state: a conversion that does not finish. -->
                    <ImageUpload
                        data-testid="image-upload-pdf"
                        :has-file="false"
                        :preview-url="null"
                        :recrop-url="null"
                        :convert-pdf="convertSlowly"
                        @error="event = `error: ${$event}`"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Disabled and busy"
                note="Either one blocks every action: the dropzone no longer picks, and with a file
                      both buttons are disabled. The faded controls are reported as exempt."
            >
                <div class="grid max-w-xl gap-4">
                    <ImageUpload
                        disabled
                        :has-file="false"
                        :preview-url="null"
                        :recrop-url="null"
                        :convert-pdf="convert"
                    />
                    <ImageUpload
                        busy
                        has-file
                        :preview-url="portrait"
                        :recrop-url="portrait"
                        :convert-pdf="convert"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="An upload among its neighbours"
                note="The field's id and description fall through to the upload's root, which is a
                      plain container with no role. A label cannot point at a container, so the
                      label here is for the eye, and a description on a role-less container is
                      not carried to assistive technology; the controls inside name themselves."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField label="Bike photo">
                        <template #default="{ id, describedBy }">
                            <ImageUpload
                                :id="id"
                                :aria-describedby="describedBy"
                                :has-file="store.field !== null"
                                :preview-url="store.field?.preview ?? null"
                                :recrop-url="store.field?.recrop ?? null"
                                :convert-pdf="convert"
                                @select="keep('field', $event)"
                                @recrop="recropped('field', $event)"
                                @remove="removed('field')"
                            />
                        </template>
                        <template #note>Shown on the job's front page.</template>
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
                ><code>import { ImageUpload } from '@noix-dev/brix-vue/image-upload';

&lt;ImageUpload
  :has-file="!!url" :preview-url="url" :recrop-url="originalUrl"
  :convert-pdf="renderFirstPage"
  @select="store" @recrop="replace" @remove="clear"
/&gt;

&lt;ImageUpload :variants="shapes" @select="store" /&gt;   // payload: { cropped, original, crops }

The family is published on its own subpath, not through the root, because it brings the crop
dialog and with it the optional peer `cropperjs`. It carries no icon slot of its own: the
dropzone's glyphs belong to FileUpload and the dialog's to ImageCropDialog. `CropVariant` and
`CropResult` come from `@noix-dev/brix-core`, which pulls in no cropper.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
