import { fileTooLarge, formatLabel, formatMegabytes, MAX_UPLOAD_BYTES } from '@noix-dev/brix-core';
import {
    useRef,
    useState,
    type ChangeEvent,
    type ComponentProps,
    type DragEvent,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { PlusIcon, TriangleAlertIcon } from '../icon';

type FileUploadProps = Omit<ComponentProps<'div'>, 'children' | 'onSelect'> & {
    /** Handed on, one file at a time, for every file that fits `maxBytes`. */
    onSelect?: (file: File) => void;
    /** The file types the picker offers, as for `<input type="file" accept>`. */
    accept?: string;
    /** Lets the picker/drop deliver several files — `onSelect` still fires once per file. */
    multiple?: boolean;
    /** An upload is running: the dropzone takes no new files. */
    loading?: boolean;
    /**
     * The file is being uploaded: the dropzone takes no new files, is busy, and its headline
     * and a status region say so.
     */
    uploading?: boolean;
    /** The headline while uploading; the contract's `uploadUploading` when left out. */
    uploadingLabel?: string;
    /** Greys the dropzone out; it takes no files. */
    disabled?: boolean;
    /** The dropzone's words; the labels contract's `uploadDropzone` when left out. */
    label?: string;
    /** The line under the label; the contract's `uploadHint`, with this limit, when left out. */
    hint?: string;
    /** Files above this size are not handed on; a message under the dropzone names them. */
    maxBytes?: number;
    /**
     * The plus in the dropzone. Anything that draws nothing (`undefined`, `null`, `false`, `true`,
     * an empty or whitespace-only string, an empty fragment) draws the default `PlusIcon`, as a
     * Vue slot that renders nothing falls back to its default; `0` is content.
     */
    icon?: ReactNode;
    /**
     * The triangle before each refusal message. Anything that draws nothing (`undefined`, `null`,
     * `false`, `true`, an empty or whitespace-only string, an empty fragment) draws the default
     * `TriangleAlertIcon`, as a Vue slot that renders nothing falls back to its default; `0` is
     * content.
     */
    warningIcon?: ReactNode;
};

/**
 * A dropzone: click it, press Enter or Space on it, or drop files onto it. It hands each
 * accepted file on through `onSelect` — once per file, never as a list — and says under itself
 * which files it refused for being over `maxBytes`.
 *
 * WORDING. The label and the hint come from the labels contract. The hint's limit is filled
 * from this component's own `maxBytes`, so it is true by construction: a hint that spelled
 * out 100 MB would promise what a smaller `maxBytes` then refuses. The accepted types stay
 * as wording in the contract's hint (turning `accept` into prose is editorial); pass `hint`
 * to say something else.
 *
 * UPLOADING. `uploading` blocks the dropzone exactly as `loading` does, and says so: the headline
 * shows `uploadingLabel` (the contract's `uploadUploading` when left out) while the hint line
 * stays, the dropzone carries `aria-busy="true"`, and a visually hidden `role="status"` region
 * after it, always rendered and empty at rest, holds the same words while the upload runs, so
 * the state is announced once. `loading` keeps its meaning and its look.
 *
 * ICONS. Both glyphs are node props (ADR 0013): `icon` is the plus in the dropzone and
 * `warningIcon` the triangle before each refusal message.
 *
 * COLOUR. Every colour is a role. The dropzone's own edge and its muted text are structure
 * (`border`, `muted-foreground`), and the hover and drag state is the `primary` accent, and
 * over that accent's wash the hint takes `--primary-on-wash` (see `hintClass`). The
 * refusal carries meaning and takes `destructive`, for the message and for the dropzone's
 * edge and halo while the field is invalid (a refusal is showing, or the host marked it). It is
 * `destructive` and not `warning` because the file
 * is refused outright, not let through with a caution: the component draws one kind of limit,
 * a hard one, so there is no soft limit for `warning` to name. Nothing here is a swatch.
 *
 * Attributes (data-testid & co.) belong on the dropzone, not on the wrapper that also holds
 * the size messages, and so does `className`. The consumer's spread sits before the
 * component's own attributes, so a consumer cannot overwrite `role`, `tabIndex`,
 * `aria-disabled` or the refusal's `aria-invalid`; a consumer's own event handler runs first
 * and the component's always runs after it.
 */
export function FileUpload({
    onSelect,
    accept,
    multiple,
    loading,
    uploading,
    uploadingLabel,
    disabled,
    label,
    hint,
    maxBytes = MAX_UPLOAD_BYTES,
    icon,
    warningIcon,
    className,
    onClick,
    onKeyDown,
    onDragOver,
    onDragLeave,
    onDrop,
    'aria-invalid': hostAriaInvalid,
    'aria-busy': hostAriaBusy,
    ...rest
}: FileUploadProps) {
    const labels = useUiLabels();
    const inputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    /** One message per file of the last pick that was too large. */
    const [tooLarge, setTooLarge] = useState<string[]>([]);

    const uploadingText = uploadingLabel ?? labels.uploadUploading;
    const shownLabel = uploading ? uploadingText : (label ?? labels.uploadDropzone);
    const shownHint = hint ?? formatLabel(labels.uploadHint, { max: formatMegabytes(maxBytes) });

    /** Hands on the files that fit and keeps a message for each one that does not. */
    function handOn(files: File[]): void {
        const messages: string[] = [];
        for (const file of files) {
            const message = fileTooLarge(file, labels.uploadTooLarge, maxBytes);
            if (message) {
                messages.push(message);
            } else {
                onSelect?.(file);
            }
        }
        setTooLarge(messages);
    }

    /**
     * The hint's ink. `--muted-foreground` is the caption ink on the page and on `--muted`, but the
     * hover and the drag lay a 5% `--primary` wash under it, and over that wash it measures 4.35 in
     * kingfisher light, under the 4.5 text needs (4.35 is `wash()`'s own arithmetic, which formats the
     * washed hex before taking the ratio; the rendered colour measured in a browser is 4.36, and both
     * are right). So while the wash is there (a drag, or a hover on a
     * dropzone that has not refused anything) the hint takes `--primary-on-wash`, the ink that role
     * exists for. Over the wash in the six theme and mode pairs it measures 5.40 to 12.50, while the
     * label above it (`--foreground`) measures 14.28 to 18.21, so the hint stays the quieter line.
     */
    const hintClass = cn(
        'text-muted-foreground text-xs',
        tooLarge.length === 0 && 'group-hover/dropzone:text-primary-on-wash',
        isDragging && 'text-primary-on-wash',
    );

    /**
     * Invalid is one state with two sources: this component's own refusal, and a host that marks the
     * field: a `FormField` hands its control `aria-invalid` through `attrs`, which lands here
     * through the rest props when the control binds it (`{...field.attrs}`).
     * The attribute is what draws the edge and the halo, so it is what the component's own refusal
     * has to set too; when nothing has been refused the host's value passes through untouched.
     */
    const hostInvalid = hostAriaInvalid === true || hostAriaInvalid === 'true';
    const isInvalid = tooLarge.length > 0 || hostInvalid;

    const isInactive = disabled === true || loading === true || uploading === true;

    function openPicker(): void {
        if (isInactive) {
            return;
        }
        inputRef.current?.click();
    }

    function pickedFiles(list: FileList | null | undefined): File[] {
        const all = Array.from(list ?? []);
        return multiple ? all : all.slice(0, 1);
    }

    function handleClick(event: MouseEvent<HTMLDivElement>): void {
        onClick?.(event);
        openPicker();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPicker();
        }
    }

    function handleDragOver(event: DragEvent<HTMLDivElement>): void {
        onDragOver?.(event);
        event.preventDefault();
        if (isInactive) {
            return;
        }
        setIsDragging(true);
    }

    function handleDragLeave(event: DragEvent<HTMLDivElement>): void {
        onDragLeave?.(event);
        event.preventDefault();
        // A dragleave also fires when the pointer passes from the dropzone onto one of its own
        // children (the glyph, the label); that is still over the zone, so it does not end the drag.
        const entered = event.relatedTarget;
        if (entered instanceof Node && event.currentTarget.contains(entered)) {
            return;
        }
        setIsDragging(false);
    }

    function handleDrop(event: DragEvent<HTMLDivElement>): void {
        onDrop?.(event);
        event.preventDefault();
        setIsDragging(false);
        if (isInactive) {
            return;
        }
        handOn(pickedFiles(event.dataTransfer?.files));
    }

    function handleChange(event: ChangeEvent<HTMLInputElement>): void {
        const input = event.target;
        const files = pickedFiles(input.files);
        // Reset so picking the same file again still fires a `change` event.
        input.value = '';
        if (isInactive) {
            return;
        }
        handOn(files);
    }

    return (
        <div>
            <div
                {...rest}
                role="button"
                tabIndex={0}
                aria-disabled={isInactive}
                aria-busy={uploading ? true : hostAriaBusy}
                aria-invalid={tooLarge.length > 0 ? true : hostAriaInvalid}
                className={cn(
                    'group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors',
                    !isInvalid &&
                        'hover:border-primary hover:bg-primary/5 hover:text-primary-on-wash',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    'border-border',
                    // The invalid pair of the control-state recipe (CLAUDE.md, Invalid): a
                    // full-strength edge and the halo, as `Input` and `SegmentedChoice` draw
                    // it. The edge measures 4.90-7.50 against the page; the halo is weight
                    // (1.38-1.44 against the page, dark 1.95-2.15), which is why the edge is
                    // not left to it. It follows the attribute, so a host's mark draws it too.
                    'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                    isDragging && 'border-primary bg-primary/5 text-primary-on-wash',
                    isInactive && 'pointer-events-none cursor-not-allowed opacity-50',
                    !isInactive && 'cursor-pointer',
                    className,
                )}
                onClick={handleClick}
                onKeyDown={handleKeyDown}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                <input
                    ref={inputRef}
                    type="file"
                    className="hidden"
                    accept={accept}
                    multiple={multiple}
                    disabled={isInactive}
                    onClick={(event) => event.stopPropagation()}
                    onChange={handleChange}
                />
                <span className="bg-primary/10 text-primary-on-wash flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                    {nodeOr(icon, <PlusIcon className="size-5" />)}
                </span>
                <div className="min-w-0">
                    <div className="text-foreground text-sm font-semibold">{shownLabel}</div>
                    <div className={hintClass}>{shownHint}</div>
                </div>
            </div>
            <p role="status" data-slot="file-upload-status" className="sr-only">
                {uploading ? uploadingText : ''}
            </p>
            {tooLarge.map((message, index) => (
                <p
                    key={`${index}:${message}`}
                    role="alert"
                    data-testid="file-upload-too-large"
                    className="text-destructive mt-1.5 flex items-center gap-1 text-xs"
                >
                    {nodeOr(warningIcon, <TriangleAlertIcon className="size-3.5 shrink-0" />)}
                    {message}
                </p>
            ))}
        </div>
    );
}
