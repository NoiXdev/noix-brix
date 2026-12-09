<script setup lang="ts">
import { Button, FormField } from '@noix-dev/brix-vue';
import type { CropPixelRect, CropResult, CropVariant } from '@noix-dev/brix-core';
import { ImageCropDialog } from '@noix-dev/brix-vue/image-crop-dialog';
import { onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { appears, goes, need } from '../lib/mediaDrive';
import { portrait, transparentSticker } from '../lib/sampleImages';

/** A source that is not an image, so the dialog shows its own load error on the stage. */
const BROKEN = 'data:image/png;base64,AAAA';

/**
 * The named shapes one picture is cut into, and four shapes of ratio list beside them: several
 * ratios to choose from, exactly one (which the row states as a chip instead of asking), a free
 * box among a fixed one, and no ratios at all — which is free, and leaves the row off the dialog
 * because there is nothing to choose.
 *
 * Two carry a `selection`: the format `apply` hands back, minus the file, which is what a
 * consumer stores and gives again on the next visit. A rectangle is fractions of the image AS
 * DISPLAYED — turn by `rotate`, mirror if `flip`, then cut — and not of the original, so the two
 * here agree about the turn and the mirror on purpose: the dialog reads them off the first
 * variant that carries a selection and writes them onto the whole set, because one picture cannot
 * be the right way up for one shape and not for another. `auto: false` is what says somebody drew
 * the box, and it is what puts the check mark on the tile. The two that carry nothing are the ones
 * the footer names as pending and the strip draws with a dashed edge.
 *
 * A stored rectangle is re-fitted to its own ratio against the frame's aspect rather than taken
 * on trust, so these are near enough to 3:4 and free to show what they mean and not exactly what
 * the strip will draw: this page's picture is an SVG with no intrinsic size, which the browser
 * resolves to 113 × 150 rather than the 120 × 160 of its own `viewBox`.
 */
const SHAPES: CropVariant[] = [
    {
        name: 'portrait',
        label: 'Portrait',
        ratios: [
            { name: '3:4', label: '3:4', value: 3 / 4 },
            { name: '2:3', label: '2:3', value: 2 / 3 },
            { name: '1:1', label: '1:1', value: 1 },
        ],
        selection: {
            ratio: '3:4',
            rect: { x: 0.08, y: 0.04, width: 0.84, height: 0.84 },
            rotate: 0,
            flip: false,
            auto: false,
        },
    },
    {
        name: 'banner',
        label: 'Veranstaltungsbanner',
        ratios: [{ name: '16:9', label: '16:9', value: 16 / 9 }],
    },
    {
        name: 'thumbnail',
        label: 'Thumbnail',
        ratios: [
            { name: 'free', label: 'Free', value: null },
            { name: '1:1', label: '1:1', value: 1 },
        ],
        selection: {
            ratio: 'free',
            rect: { x: 0.15, y: 0.55, width: 0.7, height: 0.4 },
            rotate: 0,
            flip: false,
            auto: false,
        },
    },
    {
        name: 'print',
        label: 'Print',
        ratios: [],
    },
];

/**
 * The German catalogue's own word for `auto`, on this one dialog and nowhere else on the site.
 * Every other page renders the English defaults, so none of them has ever shown what a long word
 * does to an 84 × 58 tile or to the narrow row under its label — and `Veranstaltungsbanner`
 * above is the other half of the same question, since a variant's label is consumer data and can
 * be any length. Both appear in the footer's pending sentence as well.
 */
const LONG_WORDS = { auto: 'automatisch' };

const free = ref(false);
const square = ref(false);
const sticker = ref(false);
const broken = ref(false);
const shapesOpen = ref(false);
const avatarOpen = ref(false);
const rectOpen = ref(false);
const wholeOpen = ref(false);
const wholeResult = ref('nothing applied yet');
/** The pixel rectangle the server-side crop last received, as JSON. */
const pixelRect = ref('nothing applied yet');

function applyRect(rect: CropPixelRect): void {
    pixelRect.value = JSON.stringify(rect, null, 2);
    rectOpen.value = false;
}

const result = ref('nothing applied yet');
const saved = ref('none yet');
const avatar = ref<string | null>(null);

/** One line per exported file, the first `apply` argument first. */
const exported = ref('nothing applied yet');
/** The emitted set as a consumer stores it: every `CropResult` minus its `file`. */
const storedSet = ref('nothing applied yet');

function apply(file: File, close: () => void): void {
    result.value = `${file.name} · ${file.type} · ${file.size} bytes`;
    close();
}

/**
 * One emitted crop as a consumer stores it: everything a `CropResult` holds except its file,
 * whatever it holds tomorrow. Naming the members one by one would print today's shape for ever
 * and still look right the day the type grows one — on a page whose whole job is to show that
 * shape. `name` is moved back to the front because the set reads better keyed by it.
 */
function withoutFile(crop: CropResult): Record<string, unknown> {
    const rest = Object.fromEntries(Object.entries(crop).filter(([key]) => key !== 'file'));

    return { name: crop.name, ...rest };
}

/**
 * What a consumer does with the set. The files are named on their own lines because a `File` does
 * not survive `JSON.stringify`, and the rest is written out as it is stored: the variant's `name`
 * beside the whole selection. The second argument is absent — not an empty list — whenever no
 * crops came back, which is the single-crop caller above and also a variants dialog whose
 * picture never loaded: both emit the one argument, so the line says what arrived rather than
 * guessing why.
 */
function applySet(file: File, crops?: CropResult[]): void {
    exported.value = [
        `apply(file): ${file.name} · ${file.type} · ${file.size} bytes`,
        ...(crops ?? []).map(
            (crop) => `apply(crops) ${crop.name}: ${crop.file.name} · ${crop.file.size} bytes`,
        ),
    ].join('\n');
    storedSet.value = crops
        ? JSON.stringify(crops.map(withoutFile), null, 2)
        : 'no crops came back: apply carried the file and no second argument';
    shapesOpen.value = false;
}

function keep(file: File): void {
    if (avatar.value) URL.revokeObjectURL(avatar.value);
    avatar.value = URL.createObjectURL(file);
    avatarOpen.value = false;
}

onBeforeUnmount(() => {
    if (avatar.value) URL.revokeObjectURL(avatar.value);
});

/**
 * What the page hands the contrast instrument on top of the resting page. The dialog draws
 * nothing until it is open and reka teleports it to `document.body`: its panel is `--popover`,
 * the toolbar band is `--muted`, and the stage is the one fixed-palette ground of the family.
 *
 * - **Open on a picture**: the shell, the toolbar and the footer, with the cropper mounted on
 *   the stage. The state waits for the cropper's own canvas, not only for the stage, because
 *   the stage is there a tick before the library has drawn into it.
 * - **Open on a source that fails to load**: the stage's error overlay, the white ink the
 *   component's docblock gives three figures for. It is on the page only when the image has
 *   failed, so only this state reaches it.
 * - **Open on a variant set**: the strip's four tiles, the ratio row above the stage, and the
 *   footer's status line. It waits for the strip rather than only for the cropper, because
 *   everything the set paints waits on the frame having a size — and the footer's line is gated
 *   on the same thing, so waiting for the strip is what puts it on the measured surface. It is
 *   named here because its pairing is nobody else's: 12px `--muted-foreground` on the dialog's
 *   `--popover`, where the figure this family documents is that ink on `--muted` at the 3:1 a
 *   graphic is held to. One state carries all three surfaces; it does not switch the open
 *   variant, so the row is measured in its radio-group form (the first shape allows three
 *   ratios) and the chip form the single-ratio shape draws is not reached by any state.
 *
 * The strip's confirmation check mark is on the page under that state — the two shapes that
 * carry a stored selection draw it — and the walk still takes no reading of it: it is an `<svg>`
 * with no text node, and the walk reads elements that paint text of their own. Its ink is not
 * the problem: the mark strokes `currentColor`, so `readContrast` handed the element by hand
 * answers like any other. Nothing hands it one.
 *
 * A fourth state, the processing one, is not declared, and that is a limit of the family rather
 * than a gap in the figures: Apply is `disabled` while it exports and only its label changes,
 * so the one element that state paints is faded, which the walk already exempts.
 *
 * Each closes through the dialog's own Cancel, as a person would, and waits until the stage is
 * gone. A surface that does not appear throws, naming it.
 */
async function opened(flag: { value: boolean }, ready: () => Promise<void>): Promise<void> {
    flag.value = true;
    await appears('crop-stage', 'opening the crop dialog');
    await ready();
}

async function cancelled(flag: { value: boolean }): Promise<void> {
    flag.value = false;
    await goes('crop-stage', 'closing the crop dialog');
}

const cropperDrawn = async (): Promise<void> => {
    const drawn = (): boolean => need('crop-stage').querySelector('cropper-canvas') !== null;
    for (let tries = 0; tries < 60 && !drawn(); tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 16));
    }
    if (!drawn()) throw new Error('the crop stage has no cropper-canvas after the dialog opened');
};

const errorShown = async (): Promise<void> => {
    await appears('crop-load-error', 'the broken source was given to the crop dialog');
};

/**
 * The strip and the footer's line are both gated on the set being ready, so the strip appearing
 * is the frame having a size and every shape having a rectangle. The footer is waited for in its
 * own right anyway: it is the surface this state exists to put under the walk, and a wait that
 * names it fails saying so if that gate is ever split in two.
 */
const shapesShown = async (): Promise<void> => {
    await cropperDrawn();
    await appears('crop-variant-strip', 'the crop dialog opened on a variant set');
    await appears('crop-variants-line', 'the crop dialog opened on a variant set');
};

const openStates: OpenState[] = [
    {
        name: 'the crop dialog open on a picture',
        open: () => opened(free, cropperDrawn),
        close: () => cancelled(free),
    },
    {
        name: 'the crop dialog open on a source that fails to load',
        open: () => opened(broken, errorShown),
        close: () => cancelled(broken),
    },
    {
        name: 'the crop dialog open on a variant set',
        open: () => opened(shapesOpen, shapesShown),
        close: () => cancelled(shapesOpen),
    },
];
</script>

<template>
    <FamilyPage
        family="image-crop-dialog"
        crumb="Files & media · Image crop"
        title="Image crop"
        :open-states="openStates"
        lead="A modal that crops, rotates, flips and zooms a picture and hands the result back as a
              file. It is controlled, like the dialog it is built on: you hold the flag and the
              source, and it says `apply` with the file or `cancel`. Escape, the cross and Cancel
              all say `cancel`; it never closes itself. With `variants` the same dialog cuts one
              picture into several named shapes and hands back a file for each."
    >
        <template #variants>
            <DemoBlock
                title="Free, square, and a picture with no background"
                note="The stage is a fixed dark ground on purpose: a picture is judged against a
                      constant, not against the theme. A picture with transparency sits on the
                      cropper's own light chequerboard, so it stays visible. `aspect-ratio` fixes
                      the shape of the selection, and `output-type` picks the file it hands back."
            >
                <div class="flex flex-wrap gap-3">
                    <Button @click="free = true">Crop freely</Button>
                    <Button variant="outline" @click="square = true">Crop to a square</Button>
                    <Button variant="outline" @click="sticker = true">Crop a sticker to PNG</Button>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">Last crop: {{ result }}</p>

                <ImageCropDialog
                    :open="free"
                    :src="portrait"
                    @apply="apply($event, () => (free = false))"
                    @cancel="free = false"
                />
                <ImageCropDialog
                    :open="square"
                    :src="portrait"
                    :aspect-ratio="1"
                    @apply="apply($event, () => (square = false))"
                    @cancel="square = false"
                />
                <ImageCropDialog
                    :open="sticker"
                    :src="transparentSticker"
                    output-type="image/png"
                    @apply="apply($event, () => (sticker = false))"
                    @cancel="sticker = false"
                />
            </DemoBlock>

            <DemoBlock
                title="Use as is"
                note="`allow-original` offers a third button when the ratio is free and there are
                      no variants: it finishes with the whole picture. The dialog renders nothing
                      and says `apply-original`, because the caller already holds the file."
            >
                <Button variant="outline" @click="wholeOpen = true">Crop the bench photo</Button>
                <p class="text-muted-foreground mt-2 text-xs" data-testid="crop-whole-result">
                    Last result: {{ wholeResult }}
                </p>
                <ImageCropDialog
                    :open="wholeOpen"
                    :src="portrait"
                    allow-original
                    @apply="
                        (file: File) => {
                            wholeResult = `cropped · ${file.size} bytes`;
                            wholeOpen = false;
                        }
                    "
                    @apply-original="
                        () => {
                            wholeResult = 'the original, uncropped';
                            wholeOpen = false;
                        }
                    "
                    @cancel="wholeOpen = false"
                />
            </DemoBlock>

            <DemoBlock
                title="Four named shapes from one picture"
                note="`variants` cuts one picture into named shapes, one rectangle each, in one
                      dialog on one cropper. The strip right of the stage previews them all and
                      switches between them; the ratio row above the stage belongs to the shape
                      that is open, and offers only what that shape allows — a row of choices,
                      a chip where there is exactly one, and nothing at all where there are
                      none. Zoom and pan change no rectangle; a turn or a flip belongs to the
                      picture and moves the whole set, while the rectangle belongs to the shape.
                      Portrait and Thumbnail arrive with a stored `selection` and come back
                      framed, with a check mark; the other two are `auto`, drawn with a dashed
                      edge and named in the footer. Apply exports one file per shape and hands
                      the set over beside the first shape's file, which is the primary one. This
                      one dialog also carries a long label and the German wording for `auto`,
                      which is the only place on this site where either is longer than a word."
            >
                <Button @click="shapesOpen = true">Crop four shapes</Button>
                <p class="text-muted-foreground mt-2 text-xs whitespace-pre-line">
                    {{ exported }}
                </p>
                <p class="text-muted-foreground mt-3 text-xs">
                    The set as a consumer stores it, which is every emitted crop minus its file, and
                    what goes back in as each shape's selection:
                </p>
                <pre
                    class="bg-muted mt-1 max-h-72 overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>{{ storedSet }}</code></pre>

                <ImageCropDialog
                    :open="shapesOpen"
                    :src="portrait"
                    :variants="SHAPES"
                    :labels="LONG_WORDS"
                    @apply="applySet"
                    @cancel="shapesOpen = false"
                />
            </DemoBlock>

            <DemoBlock
                title="A rectangle for the server"
                note="`output=&quot;rect&quot;` renders no file: Apply hands back the crop in the
                      original's own pixels, with its natural size and the turn and mirror applied,
                      for a server that cuts the original itself. `aspect-ratio` reads '4:3' as
                      text, and `rotatable` and `flippable` false leave the rotate and flip
                      buttons out; the separators follow the groups that are left."
            >
                <Button data-testid="crop-rect-open" @click="rectOpen = true">
                    Frame the part photo for the server
                </Button>
                <pre
                    data-testid="crop-rect-result"
                    class="bg-muted mt-2 max-h-72 overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>{{ pixelRect }}</code></pre>

                <ImageCropDialog
                    :open="rectOpen"
                    :src="portrait"
                    output="rect"
                    aspect-ratio="4:3"
                    :rotatable="false"
                    :flippable="false"
                    @apply-rect="applyRect"
                    @cancel="rectOpen = false"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A source that cannot be loaded"
                note="An expired link or a preview not yet written would otherwise show the
                      cropper's own broken-image frame. The dialog says what happened on the
                      stage and blocks Apply. The stage's white ink is the family's one kept
                      fixed colour, with its three figures in the component's docblock."
            >
                <Button variant="outline" @click="broken = true">Open a broken picture</Button>
                <ImageCropDialog :open="broken" :src="BROKEN" @cancel="broken = false" />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A crop inside a form field"
                note="The field owns the label and the note; the dialog is opened from a button in
                      it and gives the cropped file back, which the form shows as a thumbnail."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField label="Profile picture">
                        <template #default="{ id, describedBy }">
                            <div class="flex items-center gap-3">
                                <img
                                    v-if="avatar"
                                    :src="avatar"
                                    alt="The cropped profile picture"
                                    class="bg-muted size-14 rounded-full object-cover"
                                />
                                <Button
                                    :id="id"
                                    type="button"
                                    variant="outline"
                                    :aria-describedby="describedBy"
                                    @click="avatarOpen = true"
                                >
                                    {{ avatar ? 'Change the picture' : 'Choose a picture' }}
                                </Button>
                            </div>
                        </template>
                        <template #note>Cropped to a square before it is saved.</template>
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
                <ImageCropDialog
                    :open="avatarOpen"
                    :src="portrait"
                    :aspect-ratio="1"
                    @apply="keep"
                    @cancel="avatarOpen = false"
                />
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { ImageCropDialog } from '@noix-dev/brix-vue/image-crop-dialog';

&lt;ImageCropDialog :open="open" :src="url" :aspect-ratio="1" @apply="save" @cancel="open = false" /&gt;

&lt;ImageCropDialog :open="open" :src="url" :variants="shapes" @apply="saveSet" @cancel="open = false" /&gt;

function saveSet(file: File, crops?: CropResult[]) {}   // file is the first variant's

The family is published on its own subpath, not through the root, because the cropper
is an optional peer (`cropperjs`). Every glyph sits behind a named slot. `CropVariant`,
`CropRatio` and `CropResult` come from `@noix-dev/brix-core`, so a consumer who types a
stored rectangle pulls in no cropper.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
