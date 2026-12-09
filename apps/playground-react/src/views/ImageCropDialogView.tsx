import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button, FormField } from '@noix-dev/brix-react';
import type { CropPixelRect, CropResult, CropVariant } from '@noix-dev/brix-core';
import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, goes, need } from '../../../playground/src/lib/mediaDrive';
import { portrait, transparentSticker } from '../../../playground/src/lib/sampleImages';

/** A source that is not an image, so the dialog shows its own load error on the stage. */
const BROKEN = 'data:image/png;base64,AAAA';

/**
 * The named shapes one picture is cut into, the same four as the Vue page: several ratios to
 * choose from, exactly one (which the row states as a chip instead of asking), a free box among a
 * fixed one, and no ratios at all, which is free and leaves the row off the dialog.
 *
 * Two carry a `selection`, the format `onApply` hands back minus the file, which is what a
 * consumer stores and gives again on the next visit. A rectangle is fractions of the image as
 * displayed (turn by `rotate`, mirror if `flip`, then cut), so the two agree about the turn and
 * the mirror on purpose: the dialog reads them off the first variant that carries a selection and
 * writes them onto the whole set. `auto: false` says somebody drew the box, and puts the check
 * mark on the tile.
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
 * The German catalogue's own word for `auto`, on this one dialog and nowhere else on the site, as
 * on the Vue page: a long word on an 84 × 58 tile, beside the long variant label above.
 */
const LONG_WORDS = { auto: 'automatisch' };

/**
 * One emitted crop as a consumer stores it: everything a `CropResult` holds except its file,
 * whatever it holds tomorrow, with `name` moved to the front.
 */
function withoutFile(crop: CropResult): Record<string, unknown> {
    const rest = Object.fromEntries(Object.entries(crop).filter(([key]) => key !== 'file'));
    return { name: crop.name, ...rest };
}

/** The three dialogs the open states drive, named as the page's flags are. */
type Flag = 'free' | 'broken' | 'shapes';

/**
 * The page keeps its flags in component state, so the open states below reach them through this
 * hook, which the page sets while it is mounted, as the confirm dialog page's `holdBatch` does.
 * The updates are flushed at once, as a click's are.
 */
let setFlag: ((flag: Flag, on: boolean) => void) | null = null;

function drive(flag: Flag, on: boolean): void {
    if (!setFlag) throw new Error('the image crop page is not mounted');
    setFlag(flag, on);
}

/**
 * What the page hands the contrast instrument on top of the resting page; the same three states,
 * under the same names, as the Vue page, whose docblock gives the reasoning for each. Each opens
 * its dialog, waits for the surface it exists to measure, and closes by lowering the flag, then
 * waits until the stage is gone. A surface that does not appear throws, naming it.
 */
async function opened(flag: Flag, ready: () => Promise<void>): Promise<void> {
    drive(flag, true);
    await appears('crop-stage', 'opening the crop dialog');
    await ready();
}

async function cancelled(flag: Flag): Promise<void> {
    drive(flag, false);
    await goes('crop-stage', 'closing the crop dialog');
}

// A timer, not a frame poll: a hidden pane fires no frames.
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

const shapesShown = async (): Promise<void> => {
    await cropperDrawn();
    await appears('crop-variant-strip', 'the crop dialog opened on a variant set');
    await appears('crop-variants-line', 'the crop dialog opened on a variant set');
};

const openStates: OpenState[] = [
    {
        name: 'the crop dialog open on a picture',
        open: () => opened('free', cropperDrawn),
        close: () => cancelled('free'),
    },
    {
        name: 'the crop dialog open on a source that fails to load',
        open: () => opened('broken', errorShown),
        close: () => cancelled('broken'),
    },
    {
        name: 'the crop dialog open on a variant set',
        open: () => opened('shapes', shapesShown),
        close: () => cancelled('shapes'),
    },
];

export function ImageCropDialogView() {
    const [free, setFree] = useState(false);
    const [square, setSquare] = useState(false);
    const [sticker, setSticker] = useState(false);
    const [broken, setBroken] = useState(false);
    const [shapesOpen, setShapesOpen] = useState(false);
    const [avatarOpen, setAvatarOpen] = useState(false);
    const [rectOpen, setRectOpen] = useState(false);
    const [wholeOpen, setWholeOpen] = useState(false);
    const [wholeResult, setWholeResult] = useState('nothing applied yet');
    /** The pixel rectangle the server-side crop last received, as JSON. */
    const [pixelRect, setPixelRect] = useState('nothing applied yet');

    const [result, setResult] = useState('nothing applied yet');
    const [saved, setSaved] = useState('none yet');
    const [avatar, setAvatar] = useState<string | null>(null);
    const [exported, setExported] = useState('nothing applied yet');
    const [storedSet, setStoredSet] = useState('nothing applied yet');

    // The object URL in force, revoked when it is replaced and when the page goes.
    const avatarUrl = useRef<string | null>(null);
    useEffect(
        () => () => {
            if (avatarUrl.current) URL.revokeObjectURL(avatarUrl.current);
        },
        [],
    );

    useEffect(() => {
        const setters: Record<Flag, (on: boolean) => void> = {
            free: setFree,
            broken: setBroken,
            shapes: setShapesOpen,
        };
        setFlag = (flag, on) => flushSync(() => setters[flag](on));
        return () => {
            setFlag = null;
        };
    }, []);

    function apply(file: File, close: () => void): void {
        setResult(`${file.name} · ${file.type} · ${file.size} bytes`);
        close();
    }

    /**
     * What a consumer does with the set. The files are named on their own lines because a `File`
     * does not survive `JSON.stringify`. The second argument is absent, not an empty list,
     * whenever no crops came back.
     */
    function applySet(file: File, crops?: CropResult[]): void {
        setExported(
            [
                `apply(file): ${file.name} · ${file.type} · ${file.size} bytes`,
                ...(crops ?? []).map(
                    (crop) =>
                        `apply(crops) ${crop.name}: ${crop.file.name} · ${crop.file.size} bytes`,
                ),
            ].join('\n'),
        );
        setStoredSet(
            crops
                ? JSON.stringify(crops.map(withoutFile), null, 2)
                : 'no crops came back: apply carried the file and no second argument',
        );
        setShapesOpen(false);
    }

    function keep(file: File): void {
        if (avatarUrl.current) URL.revokeObjectURL(avatarUrl.current);
        avatarUrl.current = URL.createObjectURL(file);
        setAvatar(avatarUrl.current);
        setAvatarOpen(false);
    }

    return (
        <FamilyPage
            family="image-crop-dialog"
            crumb="Files & media · Image crop"
            title="Image crop"
            openStates={openStates}
            lead="A modal that crops, rotates, flips and zooms a picture and hands the result back as a
              file. It is controlled, like the dialog it is built on: you hold the flag and the
              source, and it calls `onApply` with the file or `onCancel`. Escape, the cross and
              Cancel all call `onCancel`; it never closes itself. With `variants` the same dialog
              cuts one picture into several named shapes and hands back a file for each."
            variants={
                <>
                    <DemoBlock
                        title="Free, square, and a picture with no background"
                        note="The stage is a fixed dark ground on purpose: a picture is judged against a
                          constant, not against the theme. A picture with transparency sits on the
                          cropper's own light chequerboard, so it stays visible. `aspectRatio` fixes
                          the shape of the selection, and `outputType` picks the file it hands back."
                    >
                        <div className="flex flex-wrap gap-3">
                            <Button onClick={() => setFree(true)}>Crop freely</Button>
                            <Button variant="outline" onClick={() => setSquare(true)}>
                                Crop to a square
                            </Button>
                            <Button variant="outline" onClick={() => setSticker(true)}>
                                Crop a sticker to PNG
                            </Button>
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">Last crop: {result}</p>

                        <ImageCropDialog
                            open={free}
                            src={portrait}
                            onApply={(file) => apply(file, () => setFree(false))}
                            onCancel={() => setFree(false)}
                        />
                        <ImageCropDialog
                            open={square}
                            src={portrait}
                            aspectRatio={1}
                            onApply={(file) => apply(file, () => setSquare(false))}
                            onCancel={() => setSquare(false)}
                        />
                        <ImageCropDialog
                            open={sticker}
                            src={transparentSticker}
                            outputType="image/png"
                            onApply={(file) => apply(file, () => setSticker(false))}
                            onCancel={() => setSticker(false)}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Use as is"
                        note="`allowOriginal` offers a third button when the ratio is free and there
                              are no variants: it finishes with the whole picture. The dialog
                              renders nothing and calls `onApplyOriginal`, because the caller
                              already holds the file."
                    >
                        <Button variant="outline" onClick={() => setWholeOpen(true)}>
                            Crop the bench photo
                        </Button>
                        <p
                            className="text-muted-foreground mt-2 text-xs"
                            data-testid="crop-whole-result"
                        >
                            Last result: {wholeResult}
                        </p>
                        <ImageCropDialog
                            open={wholeOpen}
                            src={portrait}
                            allowOriginal
                            onApply={(file) => {
                                setWholeResult(`cropped · ${file.size} bytes`);
                                setWholeOpen(false);
                            }}
                            onApplyOriginal={() => {
                                setWholeResult('the original, uncropped');
                                setWholeOpen(false);
                            }}
                            onCancel={() => setWholeOpen(false)}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Four named shapes from one picture"
                        note="`variants` cuts one picture into named shapes, one rectangle each, in one
                          dialog on one cropper. The strip right of the stage previews them all and
                          switches between them; the ratio row above the stage belongs to the shape
                          that is open, and offers only what that shape allows: a row of choices,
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
                        <Button onClick={() => setShapesOpen(true)}>Crop four shapes</Button>
                        <p className="text-muted-foreground mt-2 text-xs whitespace-pre-line">
                            {exported}
                        </p>
                        <p className="text-muted-foreground mt-3 text-xs">
                            The set as a consumer stores it, which is every emitted crop minus its
                            file, and what goes back in as each shape&apos;s selection:
                        </p>
                        <pre className="bg-muted mt-1 max-h-72 overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>{storedSet}</code>
                        </pre>

                        <ImageCropDialog
                            open={shapesOpen}
                            src={portrait}
                            variants={SHAPES}
                            labels={LONG_WORDS}
                            onApply={applySet}
                            onCancel={() => setShapesOpen(false)}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A rectangle for the server"
                        note="`output=&quot;rect&quot;` renders no file: Apply hands back the crop in the
                      original's own pixels, with its natural size and the turn and mirror applied,
                      for a server that cuts the original itself. `aspectRatio` reads '4:3' as
                      text, and `rotatable` and `flippable` false leave the rotate and flip
                      buttons out; the separators follow the groups that are left."
                    >
                        <Button data-testid="crop-rect-open" onClick={() => setRectOpen(true)}>
                            Frame the part photo for the server
                        </Button>
                        <pre
                            data-testid="crop-rect-result"
                            className="bg-muted mt-2 max-h-72 overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                        >
                            <code>{pixelRect}</code>
                        </pre>

                        <ImageCropDialog
                            open={rectOpen}
                            src={portrait}
                            output="rect"
                            aspectRatio="4:3"
                            rotatable={false}
                            flippable={false}
                            onApplyRect={(rect: CropPixelRect) => {
                                setPixelRect(JSON.stringify(rect, null, 2));
                                setRectOpen(false);
                            }}
                            onCancel={() => setRectOpen(false)}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="A source that cannot be loaded"
                    note="An expired link or a preview not yet written would otherwise show the
                      cropper's own broken-image frame. The dialog says what happened on the
                      stage and blocks Apply. The stage's white ink is the family's one kept
                      fixed colour, with its three figures in the component's docblock."
                >
                    <Button variant="outline" onClick={() => setBroken(true)}>
                        Open a broken picture
                    </Button>
                    <ImageCropDialog open={broken} src={BROKEN} onCancel={() => setBroken(false)} />
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A crop inside a form field"
                    note="The field owns the label and the note; the dialog is opened from a button in
                      it and gives the cropped file back, which the form shows as a thumbnail."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <FormField
                            label="Profile picture"
                            note="Cropped to a square before it is saved."
                        >
                            {({ id, describedBy }) => (
                                <div className="flex items-center gap-3">
                                    {avatar && (
                                        <img
                                            src={avatar}
                                            alt="The cropped profile picture"
                                            className="bg-muted size-14 rounded-full object-cover"
                                        />
                                    )}
                                    <Button
                                        id={id}
                                        type="button"
                                        variant="outline"
                                        aria-describedby={describedBy}
                                        onClick={() => setAvatarOpen(true)}
                                    >
                                        {avatar ? 'Change the picture' : 'Choose a picture'}
                                    </Button>
                                </div>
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
                    <ImageCropDialog
                        open={avatarOpen}
                        src={portrait}
                        aspectRatio={1}
                        onApply={keep}
                        onCancel={() => setAvatarOpen(false)}
                    />
                </DemoBlock>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>{`import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';

<ImageCropDialog open={open} src={url} aspectRatio={1} onApply={save} onCancel={() => setOpen(false)} />

<ImageCropDialog open={open} src={url} variants={shapes} onApply={saveSet} onCancel={() => setOpen(false)} />

function saveSet(file: File, crops?: CropResult[]) {}   // file is the first variant's

The family is published on its own subpath, not through the root, because the cropper
is an optional peer (\`cropperjs\`). Every glyph is a node prop. \`CropVariant\`,
\`CropRatio\` and \`CropResult\` come from \`@noix-dev/brix-core\`, so a consumer who types a
stored rectangle pulls in no cropper.`}</code>
                </pre>
            }
        />
    );
}
