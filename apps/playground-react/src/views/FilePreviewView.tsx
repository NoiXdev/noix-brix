import { useState } from 'react';
import { Button, FilePreview, FileUpload, FormField, Input } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { portrait, transparentSticker } from '../../../playground/src/lib/sampleImages';

export function FilePreviewView() {
    const [caption, setCaption] = useState('Frame number, stamped on the head tube');
    // A picture just picked: the preview shows the file at once and swaps to the stored picture
    // when the pretend upload finishes.
    const [picked, setPicked] = useState<File | null>(null);
    const [storedUrl, setStoredUrl] = useState<string | null>(null);

    return (
        <FamilyPage
            family="file-preview"
            crumb="Controls · File preview"
            title="File preview"
            lead="The thumbnail of an uploaded file, or a frame that says one is on its way. It renders
              nothing when there is no file. It shows what a file looks like; it is not itself a
              control, so it takes no focus."
            variants={
                <>
                    <DemoBlock
                        title="A picture, rectangular and round"
                        note="The well behind a picture is `--muted`, a flat surface rather than a
                      chequerboard: this component never promised to show transparency, only to
                      hold a place. The second picture is a sticker with no background of its
                      own, and the well it is drawn on is 1.09:1 against the page in light and
                      1.26-1.31:1 in dark — so do not expect to see where it ends. What tells
                      you the file is there is the sticker."
                    >
                        <div className="flex items-end gap-4">
                            <FilePreview previewUrl={portrait} hasFile alt="A workshop customer" />
                            <FilePreview
                                previewUrl={transparentSticker}
                                hasFile
                                alt="A bicycle bell sticker, transparent"
                            />
                            <FilePreview
                                previewUrl={portrait}
                                hasFile
                                round
                                alt="A round portrait"
                            />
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
                        <div className="flex flex-wrap items-end gap-4">
                            <FilePreview previewUrl={portrait} hasFile size="sm" alt="Small" />
                            <FilePreview previewUrl={portrait} hasFile alt="Medium" />
                            <FilePreview previewUrl={portrait} hasFile size="lg" alt="Large" />
                            <FilePreview
                                previewUrl={portrait}
                                hasFile
                                round
                                size="sm"
                                alt="Round small"
                            />
                            <FilePreview
                                previewUrl={portrait}
                                hasFile
                                round
                                size="lg"
                                alt="Round large"
                            />
                            <FilePreview
                                previewUrl={null}
                                hasFile
                                size="sm"
                                label="Preparing the preview…"
                            />
                            <FilePreview
                                previewUrl={null}
                                hasFile
                                name="quote-job-1042.pdf"
                                size="sm"
                            />
                            <FilePreview
                                previewUrl={null}
                                hasFile
                                type="application/pdf"
                                size="lg"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Pending, failed to load, and no file"
                        note="The pending frame is a dashed `--muted-foreground` edge, its words in
                      `--foreground`, and a spinner whose head is `--primary`. A picture that fails to load
                      lands in the same frame, because a fresh link can answer with an error until the
                      thumbnail has been written. With no file there is nothing, not even a gap, which
                      the last cell shows by being empty."
                    >
                        <div className="flex items-end gap-4">
                            <FilePreview previewUrl={null} hasFile />
                            <FilePreview previewUrl="/no-such-thumbnail.jpg" hasFile />
                            <FilePreview
                                previewUrl={null}
                                hasFile
                                round
                                label="Waiting for the file…"
                            />
                            <FilePreview previewUrl={null} />
                            <span className="text-muted-foreground text-xs">← no file</span>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A picture just picked"
                        note="`file` takes the file the person just picked. An image shows at once, from an
                      object URL the preview makes and revokes again when the file changes or the
                      preview goes away; the stored picture replaces it when `previewUrl`
                      arrives. A file that is no image draws the pending frame."
                    >
                        <div className="flex max-w-xl items-start gap-4">
                            <FilePreview previewUrl={storedUrl} file={picked} alt="Part photo" />
                            <div className="grid flex-1 gap-3">
                                <FileUpload
                                    accept="image/*"
                                    label="Part photo"
                                    hint="Pick a photo of the part"
                                    onSelect={(file) => {
                                        setPicked(file);
                                        setStoredUrl(null);
                                    }}
                                />
                                <div>
                                    <Button
                                        variant="outline"
                                        disabled={picked === null}
                                        onClick={() => setStoredUrl(portrait)}
                                    >
                                        Pretend the upload finished
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside the fields of an upload"
                    note="The preview sits at the side of the fields that describe the file."
                >
                    <div className="flex max-w-xl items-start gap-4">
                        <FilePreview previewUrl={portrait} hasFile alt="Frame number stamp" />
                        <div className="grid flex-1 gap-3">
                            <FormField label="Caption">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        value={caption}
                                        onChange={(event) => setCaption(event.target.value)}
                                    />
                                )}
                            </FormField>
                            <div className="flex items-center gap-2">
                                <Button>Save</Button>
                                <Button variant="outline">Replace file</Button>
                            </div>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {
                                '<FilePreview previewUrl={photo.thumbnailUrl} hasFile={photo !== null} />'
                            }
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
