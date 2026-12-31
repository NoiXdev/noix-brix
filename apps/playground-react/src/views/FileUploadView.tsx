import { useEffect, useRef, useState } from 'react';
import { Button, FileUpload, FormField } from '@noix-dev/brix-react';
import type { StoredFile } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import {
    appears,
    dropFiles,
    fileOf,
    goes,
    need,
    until,
} from '../../../playground/src/lib/mediaDrive';
import { portrait } from '../../../playground/src/lib/sampleImages';

const describe = (file: File): string => `${file.name} (${file.size} bytes)`;

/** The uploading demo: a pick holds the dropzone busy for two seconds, then names the file. */
const UPLOAD_MS = 2000;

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
const quote: StoredFile = {
    name: 'quote-job-1042.pdf',
    size: 84_000,
    type: 'application/pdf',
    url: '#quote-job-1042',
};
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

/** The demo of the limits on all files together: what a message to a customer carries. */
const MESSAGE_FILES: StoredFile[] = [
    { name: 'invoice-1042.pdf', size: 1_800_000, type: 'application/pdf' },
    { name: 'service-plan.pdf', size: 1_200_000, type: 'application/pdf' },
];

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
        // check below is what stands in for the instrument's element count. The events bubble,
        // unlike the Vue page's: React hears them at the root, so one that stays on the element
        // never reaches a handler.
        addsNoElement: true,
        open: async () => {
            need('file-upload-drag').dispatchEvent(
                new Event('dragover', { bubbles: true, cancelable: true }),
            );
            const lit = (): boolean =>
                need('file-upload-drag').classList.contains('border-primary');
            if (!(await until(lit))) {
                throw new Error('the dropzone "file-upload-drag" did not take its drag edge');
            }
        },
        close: async () => {
            need('file-upload-drag').dispatchEvent(
                new Event('dragleave', { bubbles: true, cancelable: true }),
            );
            const lit = (): boolean =>
                need('file-upload-drag').classList.contains('border-primary');
            if (!(await until(() => !lit()))) {
                throw new Error('the dropzone "file-upload-drag" kept its drag edge');
            }
        },
    },
];

export function FileUploadView() {
    const [received, setReceived] = useState('nothing yet');
    const [saved, setSaved] = useState('none yet');
    const [uploading, setUploading] = useState(false);
    const [uploaded, setUploaded] = useState('none yet');
    const uploadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(uploadTimer.current), []);
    const [storedPhoto, setStoredPhoto] = useState<StoredFile | null>(damagePhoto);
    const [replacing, setReplacing] = useState(false);
    const [jobFiles, setJobFiles] = useState<StoredFile[]>([damagePhoto, quote]);
    const [messageFiles, setMessageFiles] = useState<StoredFile[]>(MESSAGE_FILES);
    const [mediumFiles, setMediumFiles] = useState<StoredFile[]>(largerFiles);
    const [largeFiles, setLargeFiles] = useState<StoredFile[]>(largerFiles);
    const replaceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(replaceTimer.current), []);
    function pretendReplace(file: File): void {
        setReplacing(true);
        replaceTimer.current = setTimeout(() => {
            setReplacing(false);
            // Stored, with its thumbnail still being written: the row shows the picked image.
            const written: StoredFile = {
                name: file.name,
                size: file.size,
                type: file.type,
                url: portrait,
                previewUrl: null,
            };
            setStoredPhoto(written);
            replaceTimer.current = setTimeout(() => {
                setStoredPhoto((now) =>
                    now === written ? { ...written, previewUrl: portrait } : now,
                );
            }, UPLOAD_MS);
        }, UPLOAD_MS);
    }
    function pretendUpload(file: File): void {
        setUploading(true);
        uploadTimer.current = setTimeout(() => {
            setUploading(false);
            setUploaded(file.name);
        }, UPLOAD_MS);
    }

    return (
        <FamilyPage
            family="file-upload"
            crumb="Files & media · File upload"
            title="File upload"
            openStates={openStates}
            lead="A dropzone: click it, press Enter or Space on it, or drop files onto it. It hands each
              accepted file on once, never as a list, and says under itself which files it refused
              for being over the limit. Its words come from the labels contract, and the size in
              the hint is filled from its own limit."
            variants={
                <>
                    <DemoBlock
                        title="The default dropzone, and one with its own words"
                        note="The edge is `--border`, the text `--muted-foreground`, and hover or a drag
                      over it turns the edge and the ink to `--primary`. `label` and `hint`
                      replace the contract's two lines; the hint's size follows `maxBytes`."
                    >
                        <div className="grid max-w-xl gap-4">
                            <FileUpload onSelect={(file) => setReceived(describe(file))} />
                            <FileUpload
                                label="Drop the service sheet here"
                                hint="PDF or a photo of it"
                                accept="application/pdf,image/*"
                                onSelect={(file) => setReceived(describe(file))}
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">
                            Last file handed on: {received}
                        </p>
                    </DemoBlock>

                    <DemoBlock
                        title="Several files at once"
                        note="`multiple` lets one pick or drop deliver several files. `onSelect` still
                      fires once per file, so the handler never sees a list."
                    >
                        <div className="max-w-xl">
                            <FileUpload multiple onSelect={(file) => setReceived(describe(file))} />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Over the limit, and dragged over"
                        note="A file above `maxBytes` is not handed on. The message under the dropzone is
                      `--destructive`, and so is the dropzone's edge while it shows. Drop a file
                      over 1 KB on the first one to see it; the second is held in its drag state
                      by the instrument while the open-state switch is on."
                    >
                        <div className="grid max-w-xl gap-4">
                            {/* Carries the first open state: the refusal. */}
                            <FileUpload
                                data-testid="file-upload-limit"
                                maxBytes={1024}
                                hint="Anything up to 1 KB"
                                onSelect={(file) => setReceived(describe(file))}
                            />
                            {/* Carries the second open state: the drag accent. */}
                            <FileUpload
                                data-testid="file-upload-drag"
                                onSelect={(file) => setReceived(describe(file))}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A limit on all files together"
                        note="`maxFiles` and `maxTotalBytes` count the stored files with the new ones, so a
                      message to a customer stays under what a mailbox takes. The files that still
                      fit are handed on, and each one that does not is named with the limit it would
                      break. Here three files and 5 MB, two of them taken."
                    >
                        <div className="max-w-xl">
                            <FileUpload
                                data-testid="file-upload-together"
                                multiple
                                label="Add files to the message"
                                hint="Up to 3 files, 5 MB together"
                                maxFiles={3}
                                maxTotalBytes={5_000_000}
                                files={messageFiles}
                                onSelect={({ name, size, type }) =>
                                    setMessageFiles((list) => [...list, { name, size, type }])
                                }
                                onRemove={(gone) =>
                                    setMessageFiles((list) => list.filter((f) => f !== gone))
                                }
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Disabled and loading"
                        note="Either one takes the dropzone out of the tab order of use: no pick, no drop,
                      and half the opacity, which the contrast walk reports as exempt."
                    >
                        <div className="grid max-w-xl gap-4">
                            <FileUpload disabled />
                            <FileUpload loading />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Uploading"
                        note="`uploading` blocks picking and dropping as `loading` does, and says so: the
                      headline reads the contract's `uploadUploading` (or `uploadingLabel`), the
                      hint stays, the dropzone is `aria-busy` and `aria-disabled`, and a visually
                      hidden status region announces it once. Busy is drawn at full strength: no
                      fade, a spinner in the tile, the `progress` cursor. Pick a file: the upload
                      is pretended for two seconds."
                    >
                        <div className="max-w-xl">
                            <FileUpload
                                data-testid="file-upload-uploading"
                                label="Invoice scan"
                                uploading={uploading}
                                onSelect={pretendUpload}
                            />
                        </div>
                        <p className="text-muted-foreground mt-2 text-xs">Uploaded: {uploaded}</p>
                    </DemoBlock>

                    <DemoBlock
                        title="The stored file"
                        note="`file` is the file the field already holds, drawn above a slim dropzone that
                      now says it replaces it: a small decorative preview, the name, its type and
                      size, Open in a new tab and Download, `actions` and Remove. Remove calls
                      `onRemove` and deletes nothing; once the caller drops the file, focus moves to
                      the dropzone and the status says so. Pick a file: the upload is pretended for
                      two seconds and the status says Uploaded; for two more the stored thumbnail
                      is still being written, and the row shows the picked image itself from a
                      local object URL until it arrives. With `multiple`, `files` is a row each and
                      the dropzone keeps its words."
                    >
                        <div className="grid max-w-xl gap-6">
                            <FileUpload
                                data-testid="file-upload-stored"
                                accept="image/*"
                                file={storedPhoto}
                                uploading={replacing}
                                replaceLabel="Replace the photo"
                                onSelect={pretendReplace}
                                onRemove={() => setStoredPhoto(null)}
                                actions={() => (
                                    <Button type="button" variant="outline" size="sm">
                                        Crop
                                    </Button>
                                )}
                            />
                            <FileUpload
                                data-testid="file-upload-stored-many"
                                multiple
                                label="Add files to the job"
                                files={jobFiles}
                                onRemove={(gone) =>
                                    setJobFiles((list) => list.filter((f) => f !== gone))
                                }
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A larger thumbnail"
                        note="`previewSize` draws a stored file's thumbnail in `FilePreview`'s larger
                      frames, `md` at 120 × 160 and `lg` at 180 × 240, and aligns the row to the top:
                      the name, the line and the links sit beside the frame, Remove at the top end.
                      A file with no picture draws its type in the frame. The default, `sm`, is the
                      40px row above."
                    >
                        <div className="grid max-w-2xl gap-6">
                            <FileUpload
                                data-testid="file-upload-stored-md"
                                multiple
                                previewSize="md"
                                label="Add photos of the frame"
                                files={mediumFiles}
                                onRemove={(gone) =>
                                    setMediumFiles((list) => list.filter((f) => f !== gone))
                                }
                            />
                            <FileUpload
                                data-testid="file-upload-stored-lg"
                                multiple
                                previewSize="lg"
                                label="Add photos of the frame"
                                files={largeFiles}
                                onRemove={(gone) =>
                                    setLargeFiles((list) => list.filter((f) => f !== gone))
                                }
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A dropzone among its neighbours"
                    note="The field hands the dropzone its whole wiring: the id, the description, the
                      invalid state and, on a required field, a hidden required word land on the
                      dropzone itself. The label is joined in front of the dropzone's own words, so
                      its name reads as the field's label followed by them, and the description is
                      read through it."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            setSaved('Saved');
                        }}
                    >
                        <FormField label="Service sheet" note="Attached to the job when you save.">
                            {(field) => (
                                <FileUpload
                                    {...field.attrs}
                                    accept="application/pdf"
                                    hint="PDF only"
                                    onSelect={(file) => setReceived(describe(file))}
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
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`import { FileUpload } from '@noix-dev/brix-react';

<FileUpload accept="application/pdf" maxBytes={5_000_000} onSelect={attach} />

Attributes land on the dropzone, not on the wrapper that also holds the refusal.
The glyphs are the \`icon\` and \`warningIcon\` props.`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
