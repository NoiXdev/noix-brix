import { useEffect, useRef, useState } from 'react';
import { Button, FormField } from '@noix-dev/brix-react';
import type { CropResult, CropVariant } from '@noix-dev/brix-core';
import { ImageUpload } from '@noix-dev/brix-react/image-upload';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import {
    appears,
    dropFiles,
    dropzoneIn,
    fileOf,
    goes,
    need,
    svgFile,
} from '../../../playground/src/lib/mediaDrive';
import { portrait } from '../../../playground/src/lib/sampleImages';

/**
 * The named shapes one picked picture is cut into, handed to the dialog as given: the same four
 * as the Vue page, whose docblock says why Thumbnail's stored rectangle is not square on purpose.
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

/** What the interactive demos keep: the cropped picture to show, and the original to re-crop. */
interface Kept {
    preview: string;
    recrop: string;
}
type Slot = 'kept' | 'logo' | 'avatar' | 'customer' | 'shapes' | 'field';
type Store = Record<Slot, Kept | null>;

/**
 * One emitted crop as a consumer stores it: everything a `CropResult` holds except its file,
 * whatever it holds tomorrow, with `name` moved to the front.
 */
function withoutFile(crop: CropResult): Record<string, unknown> {
    const rest = Object.fromEntries(Object.entries(crop).filter(([key]) => key !== 'file'));
    return { name: crop.name, ...rest };
}

function revoke(value: Kept | null): void {
    if (!value) return;
    URL.revokeObjectURL(value.preview);
    URL.revokeObjectURL(value.recrop);
}

/** Turns a picked PDF into a picture after a moment, as a consumer's renderer would. */
const convert = async (): Promise<File> => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return svgFile('first-page.svg', decodeURIComponent(portrait.split(',')[1] ?? ''));
};

/**
 * A conversion that never finishes by itself, so the converting line stays on the page for as
 * long as the instrument needs it. The state ends it by rejecting, which is what a failed
 * conversion does: the upload calls `onError` and goes back to the dropzone.
 */
let abandon: ((reason: Error) => void) | null = null;
const convertSlowly = (): Promise<File> =>
    new Promise((_resolve, reject) => {
        abandon = reject;
    });

/**
 * What the page hands the contrast instrument on top of the resting page: the same three states,
 * under the same names, as the Vue page, whose docblock gives the reasoning for each. Each does
 * what a person does, looks its surface up and throws, naming it, when it is absent; the dialogs
 * close through the dialog's own Cancel.
 */
// A timer, not a frame poll: a hidden pane fires no frames.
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

export function ImageUploadView() {
    const [event, setEvent] = useState('nothing yet');
    const [saved, setSaved] = useState('none yet');
    const [logoSaid, setLogoSaid] = useState('nothing yet');
    const [carried, setCarried] = useState('nothing picked yet');
    const [store, setStore] = useState<Store>({
        kept: null,
        logo: null,
        avatar: null,
        customer: null,
        shapes: null,
        field: null,
    });

    // The object URLs in force, revoked when they are replaced and when the page goes.
    const live = useRef(store);
    useEffect(() => {
        live.current = store;
    });
    useEffect(
        () => () => {
            for (const value of Object.values(live.current)) revoke(value);
        },
        [],
    );

    /**
     * What an upload carried out beside the file. Where no crops came back the key is ABSENT from
     * the payload rather than present and undefined, which is what `in` reads here.
     */
    function carry(from: Slot, payload: { crops?: CropResult[] }): void {
        if (!('crops' in payload)) {
            setCarried(`${from}: no crops came back — the payload has no crops key`);
            return;
        }
        const stored = (payload.crops ?? []).map(withoutFile);
        setCarried(`${from}: ${JSON.stringify(stored, null, 2)}`);
    }

    function keep(
        slot: Slot,
        payload: { cropped: File; original: File; crops?: CropResult[] },
    ): void {
        revoke(store[slot]);
        setStore((current) => ({
            ...current,
            [slot]: {
                preview: URL.createObjectURL(payload.cropped),
                recrop: URL.createObjectURL(payload.original),
            },
        }));
        setEvent(`select: ${payload.cropped.name}, original ${payload.original.name}`);
        carry(slot, payload);
    }

    /** The logo upload's answer: the picked file itself after Use as is, or a new file. */
    function keepLogo(payload: { cropped: File; original: File }): void {
        keep('logo', payload);
        setLogoSaid(
            payload.cropped === payload.original
                ? `the original, ${payload.cropped.name}`
                : `a crop, ${payload.cropped.name}`,
        );
    }

    function recropped(slot: Slot, payload: { cropped: File; crops?: CropResult[] }): void {
        const current = store[slot];
        if (!current) return;
        URL.revokeObjectURL(current.preview);
        setStore((all) => ({
            ...all,
            [slot]: { ...current, preview: URL.createObjectURL(payload.cropped) },
        }));
        setEvent(`recrop: ${payload.cropped.name}`);
        carry(slot, payload);
    }

    function removed(slot: Slot): void {
        revoke(store[slot]);
        setStore((current) => ({ ...current, [slot]: null }));
        setEvent('remove');
    }

    /** The props every interactive upload on the page takes from its slot. */
    const bound = (slot: Slot) => ({
        hasFile: store[slot] !== null,
        previewUrl: store[slot]?.preview ?? null,
        recropUrl: store[slot]?.recrop ?? null,
        convertPdf: convert,
        onSelect: (payload: { cropped: File; original: File; crops?: CropResult[] }) =>
            keep(slot, payload),
        onRecrop: (payload: { cropped: File; crops?: CropResult[] }) => recropped(slot, payload),
        onRemove: () => removed(slot),
    });

    return (
        <FamilyPage
            family="image-upload"
            crumb="Files & media · Image upload"
            title="Image upload"
            openStates={openStates}
            lead="Pick an image or a PDF, crop it, and hand both the crop and the original on: a
              dropzone while there is no file, and a thumbnail with a re-crop and a remove button
              once there is one. It is controlled, keeps no file of its own, and renders no glyph
              of its own. With `variants` it forwards a set of named shapes to the dialog and
              carries the whole set back out as `crops`."
            variants={
                <>
                    <DemoBlock
                        title="Pick, crop, keep"
                        note="Drop or pick a picture and the crop dialog opens on it. Apply keeps the crop
                          as the thumbnail and the original for a later re-crop. A PDF is turned into a
                          picture first, by the function you pass; here it takes 0.4 seconds and gives
                          back a drawing. Its `accept` names SVG as well, because the drawing the page
                          drops for a photo is one."
                    >
                        <div className="max-w-xl">
                            <ImageUpload
                                data-testid="image-upload-empty"
                                accept="image/jpeg,image/png,image/svg+xml,application/pdf"
                                {...bound('kept')}
                                onError={(message) => setEvent(`error: ${message}`)}
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">Last event: {event}</p>
                    </DemoBlock>

                    <DemoBlock
                        title="Use as is, for a logo"
                        note="A company logo is often small and already right. With `allowOriginal` the
                          dialog of a fresh pick offers Use as is, and `onSelect` then carries the
                          picked file itself as `cropped`: the same name, type and bytes. The line says
                          which of the two came back. With `initialCoverage` at 1 the crop box opens on the whole picture, so Apply cuts nothing off."
                    >
                        <div className="max-w-xl">
                            <ImageUpload
                                data-testid="image-upload-logo"
                                {...bound('logo')}
                                convertPdf={undefined}
                                outputType="image/png"
                                allowOriginal
                                initialCoverage={1}
                                label="Workshop logo"
                                onSelect={keepLogo}
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">Came back: {logoSaid}</p>
                    </DemoBlock>

                    <DemoBlock
                        title="Round, for an avatar"
                        note="`round` makes the dropzone and the thumbnail circular. It does not touch the
                          crop: `aspectRatio` still says what shape is cut, and 1 is a square."
                    >
                        <ImageUpload
                            {...bound('avatar')}
                            round
                            aspectRatio={1}
                            label="Photo"
                            hint=""
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Images only"
                        note="With no `convertPdf` the field takes JPEG and PNG alone, and a PDF dropped
                          on it anyway opens nothing: the dropzone says under itself that it does not
                          take that type. `aspectRatio` is written as '1:1' text here."
                    >
                        <ImageUpload
                            {...bound('customer')}
                            convertPdf={undefined}
                            data-testid="image-upload-images-only"
                            round
                            aspectRatio="1:1"
                            label="Customer avatar"
                            hint=""
                            onError={(message) => setEvent(`error: ${message}`)}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Named shapes, in one pick"
                        note="`variants` is handed to the dialog as it was given, so one picked picture is
                          cut into four named shapes in one visit. What comes back is `crops` beside
                          `cropped` on `onSelect`, and on `onRecrop` as well: `cropped` is the first
                          shape's file, the primary one, and `crops` is the whole set with each
                          shape's rectangle, chosen ratio, turn and mirror. `variants` supersedes
                          `aspectRatio`, which is the single-crop caller's. The line below is written
                          by every upload on this page, and where no crops came back there is no
                          `crops` key in the payload at all — which it says in those words."
                    >
                        <div className="max-w-xl">
                            <ImageUpload
                                data-testid="image-upload-shapes"
                                {...bound('shapes')}
                                variants={SHAPES}
                                onError={(message) => setEvent(`error: ${message}`)}
                            />
                        </div>
                        <pre className="bg-muted mt-2 max-h-72 overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>{carried}</code>
                        </pre>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="A stored picture, and a conversion under way"
                        note="With a file the dropzone gives way to the thumbnail and two outline buttons.
                          The second upload is a conversion that never finishes: drop a PDF on it by hand
                          and it stays on the converting line with no error and no way out, until the
                          page is left. The instrument ends it for itself when it drives that state."
                    >
                        <div className="grid max-w-xl gap-4">
                            {/* Carries the third open state: the dialog reopened on the stored picture. */}
                            <ImageUpload
                                data-testid="image-upload-stored"
                                hasFile
                                previewUrl={portrait}
                                recropUrl={portrait}
                                convertPdf={convert}
                            />
                            {/* Carries the second open state: a conversion that does not finish. */}
                            <ImageUpload
                                data-testid="image-upload-pdf"
                                hasFile={false}
                                previewUrl={null}
                                recropUrl={null}
                                convertPdf={convertSlowly}
                                onError={(message) => setEvent(`error: ${message}`)}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Disabled and busy"
                        note="Either one blocks every action: the dropzone no longer picks, and with a file
                          both buttons are disabled. The faded controls are reported as exempt."
                    >
                        <div className="grid max-w-xl gap-4">
                            <ImageUpload
                                disabled
                                hasFile={false}
                                previewUrl={null}
                                recropUrl={null}
                                convertPdf={convert}
                            />
                            <ImageUpload
                                busy
                                hasFile
                                previewUrl={portrait}
                                recropUrl={portrait}
                                convertPdf={convert}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="An upload among its neighbours"
                    note="The field's id and description land on the upload's root, which is a plain
                      container with no role. A label cannot point at a container, so the label here
                      is for the eye, and a description on a role-less container is not carried to
                      assistive technology; the controls inside name themselves."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(submitted) => {
                            submitted.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <FormField label="Bike photo" note="Shown on the job's front page.">
                            {({ id, describedBy }) => (
                                <ImageUpload
                                    id={id}
                                    aria-describedby={describedBy}
                                    {...bound('field')}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="submit">Save</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSaved('Cancelled')}
                            >
                                Cancel
                            </Button>
                        </div>
                        <p className="text-muted-foreground text-xs">Last action: {saved}</p>
                    </form>
                </DemoBlock>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>{`import { ImageUpload } from '@noix-dev/brix-react/image-upload';

<ImageUpload
  hasFile={!!url} previewUrl={url} recropUrl={originalUrl}
  convertPdf={renderFirstPage}
  onSelect={store} onRecrop={replace} onRemove={clear}
/>

<ImageUpload variants={shapes} onSelect={store} />   // payload: { cropped, original, crops }

The family is published on its own subpath, not through the root, because it brings the crop
dialog and with it the optional peer \`cropperjs\`. It carries no icon prop of its own: the
dropzone's glyphs belong to FileUpload and the dialog's to ImageCropDialog. \`CropVariant\` and
\`CropResult\` come from \`@noix-dev/brix-core\`, which pulls in no cropper.`}</code>
                </pre>
            }
        />
    );
}
