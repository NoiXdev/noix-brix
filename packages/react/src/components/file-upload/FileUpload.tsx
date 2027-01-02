import {
    displayFileName,
    FILE_UPLOAD_LABELS,
    fileIsImage,
    fileTypeLabel,
    formatBytes,
    formatLabel,
    matchesAccept,
    MAX_UPLOAD_BYTES,
    safeHref,
    uploadRefusal,
    type ByteUnit,
} from '@noix-dev/brix-core';
import {
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
    type ChangeEvent,
    type ComponentProps,
    type DragEvent,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { createConfirmGuard, type ConfirmGuard } from '../../lib/confirmGuard';
import { nodeOr } from '../../lib/slotContent';
import { Button } from '../button';
import { FilePreview } from '../file-preview';
import {
    DownloadIcon,
    ExternalLinkIcon,
    PlusIcon,
    Trash2Icon,
    TriangleAlertIcon,
    UploadIcon,
} from '../icon';
import {
    DROPZONE_SLIM,
    READOUT_ACTIONS,
    READOUT_LINK,
    READOUT_LIST,
    READOUT_META,
    READOUT_NAME,
    READOUT_SUB,
    readoutPreviewSize,
    readoutRowClass,
    rowKeys,
    storedKey,
    UPLOAD_SPINNER,
} from './readout';
import type { Refusal, StoredFile } from './readout';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type FileUploadProps = Omit<
    ComponentProps<'div'>,
    'children' | 'onSelect' | 'role' | 'tabIndex'
> & {
    /** Handed on, one file at a time, for every file `accept` and the limits let through. */
    onSelect?: (file: File) => void;
    /**
     * The file types the field takes, as for `<input type="file" accept>`: the picker offers them,
     * and a dropped or picked file of another type is refused with a message (core's
     * `matchesAccept`). A common extension stands in for a type the system left empty or made up,
     * and a file with no type and an uncommon extension is refused by type tokens alone, so name
     * its `.ext` beside them. Without `multiple` the first file of a pick or a drop that `accept`
     * names is taken.
     */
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
     * How many files the field may hold, the stored ones and the new ones together; unlimited when
     * left out. The files past it are not handed on, and a message names each. Without `multiple`
     * a new file replaces the stored one, so it counts alone.
     */
    maxFiles?: number;
    /**
     * How large the stored files and the new ones may be together, in bytes; unlimited when left
     * out. A file that would go past it is not handed on, and a message names it; a smaller one
     * after it in the same pick is still taken when it fits. A stored file with no `size` counts
     * as 0. Only `files` counts as stored, so keep a file you were handed in it while it uploads.
     */
    maxTotalBytes?: number;
    /**
     * The language the sizes and the size limit are written in; the provided language, else the page's `<html lang>`, when
     * not given. With none of them, and for a tag `Intl` refuses, the number takes a point.
     */
    locale?: string;
    /**
     * What a kilobyte counts in every size the field writes: 1000 bytes with `decimal`, 1024 with
     * `binary`. Give `binary` where the limit was set in 1024s, as a server's usually is:
     * `5 * 1024 * 1024` then reads `5 MB` rather than `5.2 MB`. It changes no limit.
     */
    byteUnit?: ByteUnit;
    /** The file the field holds, shown above the dropzone; picking or dropping replaces it. */
    file?: StoredFile | null;
    /** With `multiple`, the files the field holds, one row each above the dropzone. */
    files?: readonly StoredFile[];
    /** The headline while a stored file is shown; the contract's `uploadReplace` when left out. */
    replaceLabel?: string;
    /** Draws a remove button in each stored file's row; `false` leaves it out. */
    removable?: boolean;
    /**
     * Says "required" in the dropzone's description; an explicit `aria-required` attribute wins
     * over it. The attribute itself is never drawn on the dropzone.
     */
    required?: boolean;
    /**
     * The size of a stored file's thumbnail: `sm` is 40 × 40 with the row's parts centred on one
     * line, `md` is 120 × 160 and `lg` 180 × 240 (`FilePreview`'s frames), with the row aligned to
     * the top beside the frame. Nothing else in the row grows. Any other value is `sm`.
     */
    previewSize?: 'sm' | 'md' | 'lg';
    /** The remove button of a stored file was pressed; the field deletes nothing itself. */
    onRemove?: (file: StoredFile) => void;
    /** The stored file's own actions, before its remove button. */
    actions?: (file: StoredFile) => ReactNode;
    /**
     * The plus in the dropzone (the upload arrow while a stored file is replaced). Anything that draws nothing (`undefined`, `null`, `false`, `true`,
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
 * which files it refused: of a type `accept` does not name (dropped or picked alike), over `maxBytes`,
 * or past `maxFiles` or `maxTotalBytes`, which count the stored files with the new ones.
 *
 * WORDING. The label and the hint come from the labels contract. The hint's limit is filled
 * from this component's own `maxBytes`, or `maxTotalBytes` where that is smaller, so it is true
 * by construction, and it is written as the refusal and the stored rows write a size (core's
 * `formatBytes`: the default limit, 100 × 1024 × 1024 bytes, reads `104.9 MB`, and `100 MB` with
 * `byteUnit` `binary`, which all of them follow). The accepted types stay
 * as wording in the contract's hint (turning `accept` into prose is editorial); pass `hint`
 * to say something else.
 *
 * UPLOADING. `uploading` blocks picking and dropping as `loading` does, and says so: the headline
 * shows `uploadingLabel` (the contract's `uploadUploading` when left out) while the hint line
 * stays, the dropzone carries `aria-busy="true"` and `aria-disabled="true"`, and a visually hidden
 * `role="status"` region after it, always rendered and empty at rest, holds the same words while
 * the upload runs, so the state is announced once. Busy is drawn at full strength: nothing fades,
 * the tile's glyph becomes the pending frame's spinner, the cursor is `progress`, and the dropzone
 * stays focusable. `loading` keeps its meaning and its fade, and wins when both are set. The
 * family never uploads anything itself: the caller sends the file it was handed through
 * `onSelect`, sets `uploading` while it does, and gives the stored file back through `file`; the
 * status says `uploadDone` when a stored file the field did not hold arrives while `uploading` is
 * set or in the same render that clears it. A failed upload is the caller's to say (an
 * `aria-invalid` from a `FormField`, or its own message): the field keeps whatever `file` it is
 * given, and a picked file that never became a stored one leaves nothing behind. There is no
 * cancel control: an upload is the caller's request, so it is the caller's to cancel.
 *
 * THE STORED FILE. `file` (and, with `multiple`, `files`) is a file the field already holds,
 * shown as a card row above the dropzone: a small preview (decorative, `alt=""`: the name beside
 * it says what it is), the name, its type and size (the number in the page's language, or in
 * `locale`), "Open" in a new tab and "Download" when it
 * has an address, `actions`, and a remove button that calls `onRemove` with the file. The
 * component deletes nothing: once the caller drops the file the status says `uploadRemoved`, and
 * focus moves to the dropzone if it was still in the field (or nowhere); a press the caller
 * declines is forgotten at the next change of the stored files, and a file replaced by another
 * is not announced as removed. Remove follows the field: `disabled`, `loading` and `uploading`
 * disable it, while Open and Download stay. `removable: false` draws no remove button at all, and
 * the rest of the row stays as it is. While one is stored the dropzone is slim and, without
 * `multiple`, its headline is `replaceLabel` (the contract's `uploadReplace`) and its glyph the
 * upload arrow. The preview is 40px square by default; `previewSize` draws it larger, the
 * row then aligned to the top beside it.
 *
 * THE LOCAL PREVIEW. An image file just picked or dropped is shown at once in the thumbnail of the
 * stored row of the same name, from an object URL, so a caller that hands the file back with
 * `previewUrl: null` while the stored picture is written shows the picture rather than the
 * pending frame, and the second line drops its "creating" words. A `previewUrl` the caller gives
 * still wins, and the local picture comes back only if that one fails to load. The thumbnail
 * is `FilePreview`'s, which makes the object URL and revokes it when a new pick replaces the file,
 * when the row is removed or leaves, and on unmount. A file that is no image, and a pick with no
 * row of its name, make no object URL. Nothing is drawn for a pick that has no stored row: the
 * row is the caller's to give.
 *
 * ADDRESSES. `url`, `downloadUrl` and `previewUrl` come from a record, so each is drawn only when
 * core's `safeHref` lets it through: http, https or a relative path, a download also `blob:`, a
 * picture also `blob:` and `data:image/`. Anything else draws no link (the name stays as text) or
 * no picture (the type stands in its place), with a warning in development. Open carries
 * `target="_blank" rel="noopener noreferrer"`; so does Download, beside `download` with the
 * file's name, so a cross-origin address the browser will not save opens beside the form rather
 * than in place of it. The thumbnail spins only while `previewUrl` is `null`, which says a
 * picture is on its way, and the row's second line then says so; with no `previewUrl`, or one
 * that fails to load, the type stands in its place at once. The name is shown without the
 * characters that reorder text, isolated, and whole in its `title`.
 *
 * REQUIRED AND THE FIELD'S LABEL. `required`, or an `aria-required` attribute, which wins over the
 * prop either way, makes the field required. The dropzone is a `role="button"`, which takes no
 * `aria-required`, so that attribute is never drawn on it: a `hidden` sibling after the dropzone
 * holds the contract's `uploadRequired`, and its id is joined into the dropzone's
 * `aria-describedby` after the host's ids, which reads a hidden element all the same; being
 * hidden, the word is not read a second time as page text. The asterisk stays the `FormField`'s.
 * The dropzone is
 * named by its own words; a host's `aria-labelledby` is joined in front of them, so the name reads
 * as the field's label followed by those words (the element that holds them takes an id for it).
 * Spread a `FormField`'s whole `attrs` (`{...field.attrs}`): the id, the label, the description,
 * `aria-invalid`, the required word and `disabled` all arrive.
 *
 * A REFUSAL STANDS until the next pick, and each one's id joins the dropzone's `aria-describedby`
 * after the host's ids and the required word, so a reader who comes back to an invalid field hears
 * why. Once the field holds fewer stored files than before, the refusals about the number and the
 * total go, and the invalid edge with the last one; a refusal about a file's own size or type
 * stays. A stored file that only changes, or that another takes the place of, clears nothing.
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
    multiple = false,
    loading = false,
    uploading = false,
    uploadingLabel,
    disabled = false,
    label,
    hint,
    maxBytes = MAX_UPLOAD_BYTES,
    maxFiles,
    maxTotalBytes,
    file = null,
    files,
    replaceLabel,
    removable = true,
    required = false,
    previewSize = 'sm',
    locale,
    byteUnit = 'decimal',
    onRemove,
    actions,
    icon,
    warningIcon,
    className,
    ref,
    onClick,
    onKeyDown,
    onDragOver,
    onDragLeave,
    onDrop,
    'aria-invalid': hostAriaInvalid,
    'aria-busy': hostAriaBusy,
    'aria-required': hostAriaRequired,
    'aria-labelledby': hostLabelledBy,
    'aria-describedby': hostDescribedBy,
    ...rest
}: FileUploadProps) {
    const labels = useFamilyLabels(FILE_UPLOAD_LABELS);
    const provided = useUiLanguage();
    const language =
        locale ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '');
    /**
     * Required is the host's `aria-required` when it gives one, else the prop. The dropzone is a
     * `role="button"`, which takes no `aria-required`, so the word goes into its description.
     */
    const isRequired =
        hostAriaRequired !== undefined && hostAriaRequired !== null
            ? hostAriaRequired === true || hostAriaRequired === 'true'
            : required;
    const uid = useId();
    const requiredId = `${uid}-required`;
    const wordsId = `${uid}-words`;
    /** The host's label first, then the dropzone's own words, so the label does not replace them. */
    const labelledBy = hostLabelledBy ? `${hostLabelledBy} ${wordsId}` : undefined;
    /**
     * The name the row's controls and the status say: the shown name, so a direction control that
     * the row leaves out is not read out either, and the label contract's when nothing of it shows.
     */
    const spokenName = (name: string): string => displayFileName(name, labels.uploadUnnamed);
    const inputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    /**
     * One message per file of the last pick that was refused, for its type or a limit. The name
     * is older than the other checks and is kept with the `file-upload-too-large` test id it draws.
     */
    const [tooLarge, setTooLarge] = useState<Refusal[]>([]);

    const refusalId = (refusal: Refusal): string => `${uid}-refusal-${refusal.at}`;
    const describedBy =
        [hostDescribedBy, isRequired ? requiredId : undefined, ...tooLarge.map(refusalId)]
            .filter(Boolean)
            .join(' ') || undefined;

    const dropzoneRef = useRef<HTMLDivElement | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    /**
     * The family's own handle and the consumer's `ref`, both set from one callback. It returns a
     * cleanup, so React never calls it with `null`; the cleanup detaches the consumer's ref as
     * React would detach it alone: through the cleanup that ref returned, else with `null`.
     */
    const setDropzone = useCallback(
        (element: HTMLDivElement | null) => {
            dropzoneRef.current = element;
            const cleanup = typeof ref === 'function' ? ref(element) : undefined;
            if (ref && typeof ref !== 'function') ref.current = element;
            return () => {
                dropzoneRef.current = null;
                if (typeof cleanup === 'function') cleanup();
                else if (typeof ref === 'function') ref(null);
                else if (ref) ref.current = null;
            };
        },
        [ref],
    );

    /** The stored files shown above the dropzone: `files` with `multiple`, else `file`. */
    const stored: readonly StoredFile[] =
        multiple && files !== undefined ? files : file ? [file] : [];
    /** A single stored file: the dropzone then replaces it. */
    const replacing = !multiple && stored.length > 0;
    /** The stored files' thumbnail size: `md` or `lg` when given, and `sm` for anything else. */
    const thumbSize = readoutPreviewSize(previewSize);
    const keys = stored.map(storedKey);
    const busy = uploading === true;

    /**
     * The image files of the last pick, for THE LOCAL PREVIEW: each is handed to the thumbnail of
     * the stored row of its name, whose `FilePreview` makes and revokes the object URL. A file
     * leaves this list when a new pick replaces it, when its row is removed, and when the row it
     * was shown in leaves; `seen` says it has had a row. Worked out while rendering, from the names
     * the last render saw.
     */
    const [picked, setPicked] = useState<{ file: File; seen: boolean }[]>([]);
    const names = stored.map((entry) => entry.name);
    const namesKey = names.join('\n');
    const [pickedFor, setPickedFor] = useState(namesKey);
    if (pickedFor !== namesKey) {
        setPickedFor(namesKey);
        setPicked(
            picked
                .filter((entry) => !entry.seen || names.includes(entry.file.name))
                .map((entry) =>
                    entry.seen || !names.includes(entry.file.name)
                        ? entry
                        : { ...entry, seen: true },
                ),
        );
    }
    const localFile = (entry: StoredFile): File | null =>
        picked.find((one) => one.file.name === entry.name)?.file ?? null;

    const uploadingText = uploadingLabel ?? labels.uploadUploading;
    const shownLabel = uploading
        ? uploadingText
        : replacing
          ? (replaceLabel ?? labels.uploadReplace)
          : (label ?? labels.uploadDropzone);

    /**
     * What the status region says beyond the upload's own words: a removal the caller has carried
     * out, or a stored file that arrived from an upload; cleared when a new upload starts. It is
     * worked out while rendering, from the keys and the busy flag the last render saw, so the
     * announcement and the props it follows are drawn in the same commit.
     */
    const [seen, setSeen] = useState({ keys, busy });
    const [announced, setAnnounced] = useState<string | null>(null);
    /**
     * The file whose remove button was pressed, until the caller answers: it is forgotten at the
     * next change of the stored files or the busy flag, whether the file left, was replaced, or
     * was kept.
     */
    const [removing, setRemoving] = useState<StoredFile | null>(null);
    /** Counts the removals carried out, so the effect below moves focus once per removal. */
    const [removals, setRemovals] = useState(0);
    if (seen.busy !== busy || seen.keys.join('\n') !== keys.join('\n')) {
        // Fewer files, not a key that is gone: a record that changes its address keeps its room.
        if (keys.length < seen.keys.length && tooLarge.some((refusal) => refusal.whole)) {
            setTooLarge(tooLarge.filter((refusal) => !refusal.whole));
        }
        let next = announced;
        if (busy && !seen.busy) next = null;
        const gained = keys.some((key) => !seen.keys.includes(key));
        if (gained && (busy || seen.busy)) next = labels.uploadDone;
        if (removing !== null) {
            // Without `multiple` a file that leaves as another arrives was replaced, not removed.
            const left = !keys.includes(storedKey(removing)) && (multiple === true || !gained);
            if (left) {
                next = formatLabel(labels.uploadRemoved, { name: spokenName(removing.name) });
                setRemovals(removals + 1);
            }
            setRemoving(null);
        }
        setSeen({ keys, busy });
        if (next !== announced) setAnnounced(next);
    }
    const statusText = announced ?? (uploading ? uploadingText : '');

    // Focus is the one part that has to touch the document, so it is the one part in an effect.
    // It moves only when the field was holding it: the removed row took it with it (so it is on
    // `body`), or it is still inside the field. Focus the person put elsewhere stays there.
    useEffect(() => {
        if (removals === 0) return;
        const active = document.activeElement;
        if (active === null || active === document.body || rootRef.current?.contains(active)) {
            dropzoneRef.current?.focus();
        }
    }, [removals]);

    // The addresses this field will not draw, said once per address in development.
    const refused = stored.flatMap((entry) =>
        [
            entry.url !== undefined && safeHref(entry.url) === null ? entry.url : null,
            entry.downloadUrl !== undefined && safeHref(entry.downloadUrl, 'download') === null
                ? entry.downloadUrl
                : null,
            entry.previewUrl != null && safeHref(entry.previewUrl, 'picture') === null
                ? entry.previewUrl
                : null,
        ].filter((url): url is string => url !== null),
    );
    const refusedKey = refused.join('\n');
    useEffect(() => {
        if (process.env.NODE_ENV === 'production' || refusedKey === '') return;
        for (const url of refusedKey.split('\n')) {
            console.warn(`[brix] FileUpload: "${url}" is not drawn as a link or a picture.`);
        }
    }, [refusedKey]);

    function details(entry: StoredFile): string {
        return [
            fileTypeLabel(entry.name, entry.type),
            entry.size != null ? formatBytes(entry.size, language, byteUnit) : null,
        ]
            .filter((part) => part !== null)
            .join(' · ');
    }

    /**
     * One guard per stored file, so a double press on one Remove is handed on once; a file that
     * leaves takes its guard with it, so the same file stored again can be removed at once.
     */
    const guards = useRef(new Map<string, ConfirmGuard>());
    const keysKey = keys.join('\n');
    useEffect(() => {
        const held = keysKey.split('\n');
        for (const key of [...guards.current.keys()]) {
            if (!held.includes(key)) guards.current.delete(key);
        }
    }, [keysKey]);
    function remove(entry: StoredFile): void {
        const key = storedKey(entry);
        let guard = guards.current.get(key);
        if (guard === undefined) {
            guard = createConfirmGuard();
            guards.current.set(key, guard);
        }
        if (!guard.take()) return;
        setPicked((list) => list.filter((one) => one.file.name !== entry.name));
        setAnnounced(null);
        setRemoving(entry);
        onRemove?.(entry);
    }
    const shownHint =
        hint ??
        formatLabel(labels.uploadHint, {
            max: formatBytes(Math.min(maxBytes, maxTotalBytes ?? Infinity), language, byteUnit),
        });

    /**
     * Hands on the files `accept` names that fit and keeps a message for each one that does not:
     * a file of another type is named once, for its type, whatever its size. The limits on the
     * whole count what the field held before this pick, unless a new file replaces it, and each
     * file handed on.
     */
    function handOn(files: File[]): void {
        const refusals: Refusal[] = [];
        const refuse = (message: string, whole: boolean): void =>
            void refusals.push({ message, at: refusals.length, whole });
        const images: { file: File; seen: boolean }[] = [];
        const kept = multiple ? stored : [];
        let held = {
            count: kept.length,
            bytes: kept.reduce((sum, entry) => sum + (entry.size ?? 0), 0),
        };
        for (const file of files) {
            if (accept && !matchesAccept(file, accept)) {
                refuse(formatLabel(labels.fileUploadWrongType, { name: file.name }), false);
                continue;
            }
            const limits = { maxBytes, maxFiles, maxTotalBytes };
            const message = uploadRefusal(file, held, limits, labels, language, byteUnit);
            if (message) {
                // The file's own size is judged first, so a file within it broke a limit on the
                // whole.
                refuse(message, file.size <= maxBytes);
            } else {
                // A row of its name may already be there: the file replacing a stored one.
                if (file.type.startsWith('image/')) {
                    images.push({ file, seen: names.includes(file.name) });
                }
                held = { count: held.count + 1, bytes: held.bytes + file.size };
                onSelect?.(file);
            }
        }
        setTooLarge(refusals);
        if (files.length > 0) setPicked(images);
    }

    /**
     * The hint's ink. `--muted-foreground` is the caption ink on the page and on `--muted`, but the
     * hover and the drag lay a 5% `--primary` wash under it, and over that wash it measured 4.35 in
     * kingfisher light, under the 4.5 text needs, until that theme's light ink moved on 2026-12-25
     * (5.07 now; 4.35 is `wash()`'s own arithmetic, which formats the
     * washed hex before taking the ratio; the rendered colour measured in a browser is 4.36, and both
     * are right). So while the wash is there (a drag, or a hover on a
     * dropzone that has not refused anything) the hint takes `--primary-on-wash`, the ink that role
     * exists for. Over the wash in the six theme and mode pairs it measures 5.40 to 12.50, while the
     * label above it (`--foreground`) measures 14.28 to 18.21, so the hint stays the quieter line.
     */
    const hintClass = cn(
        'text-muted-foreground text-xs',
        tooLarge.length === 0 && !uploading && 'group-hover/dropzone:text-primary-on-wash',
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
    /** Disabled and loading fade; uploading alone is drawn at full strength. */
    const isFaded = disabled === true || loading === true;

    function openPicker(): void {
        if (isInactive) {
            return;
        }
        setAnnounced(null);
        inputRef.current?.click();
    }

    /**
     * The files of a pick or a drop this field looks at: all of them with `multiple`, else one,
     * the first whose type `accept` names, or the first when none is, so that one is refused by
     * name.
     */
    function pickedFiles(list: FileList | null | undefined): File[] {
        const all = Array.from(list ?? []);
        if (multiple) return all;
        const first = all.find((file) => !accept || matchesAccept(file, accept));
        return (first ? [first] : all).slice(0, 1);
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
        <div ref={rootRef}>
            {stored.length > 0 ? (
                <ul className={READOUT_LIST}>
                    {stored.map((entry, index) => {
                        const openUrl = safeHref(entry.url);
                        const downloadUrl = safeHref(entry.downloadUrl ?? entry.url, 'download');
                        const pictureUrl = safeHref(entry.previewUrl, 'picture');
                        // A picture is on its way only while `previewUrl` is `null` and the file
                        // may be one; the frame spins then, and the second line says so.
                        const pending =
                            entry.previewUrl === null &&
                            fileIsImage(entry.name, entry.type) !== false;
                        const local = localFile(entry);
                        const shownName = displayFileName(entry.name, labels.uploadUnnamed);
                        const spoken = spokenName(entry.name);
                        return (
                            <li key={rowKeys(stored)[index]} className={readoutRowClass(thumbSize)}>
                                <FilePreview
                                    previewUrl={pictureUrl}
                                    file={local}
                                    hasFile
                                    settled={!pending}
                                    name={entry.name}
                                    type={entry.type}
                                    size={thumbSize}
                                    alt=""
                                    label={labels.uploadPreviewPending}
                                    aria-hidden="true"
                                />
                                <div className={READOUT_META}>
                                    <span className={READOUT_NAME} title={shownName}>
                                        <bdi>{shownName}</bdi>
                                    </span>
                                    <span className={READOUT_SUB}>
                                        {pending && local === null ? (
                                            <span>{labels.uploadPreviewPending}</span>
                                        ) : null}
                                        {details(entry) !== '' ? (
                                            <span>{details(entry)}</span>
                                        ) : null}
                                        {openUrl !== null ? (
                                            <a
                                                href={openUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label={formatLabel(labels.uploadOpenName, {
                                                    name: spoken,
                                                })}
                                                className={READOUT_LINK}
                                            >
                                                <ExternalLinkIcon className="size-3" />
                                                {labels.uploadOpen}
                                            </a>
                                        ) : null}
                                        {downloadUrl !== null ? (
                                            <a
                                                href={downloadUrl}
                                                download={shownName}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label={formatLabel(labels.uploadDownloadName, {
                                                    name: spoken,
                                                })}
                                                className={READOUT_LINK}
                                            >
                                                <DownloadIcon className="size-3" />
                                                {labels.uploadDownload}
                                            </a>
                                        ) : null}
                                    </span>
                                </div>
                                <div className={READOUT_ACTIONS}>
                                    {actions?.(entry)}
                                    {removable ? (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            disabled={isInactive}
                                            aria-label={formatLabel(labels.uploadRemoveName, {
                                                name: spoken,
                                            })}
                                            onClick={() => remove(entry)}
                                        >
                                            <Trash2Icon />
                                        </Button>
                                    ) : null}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            ) : null}
            <div
                {...rest}
                aria-labelledby={labelledBy}
                aria-describedby={describedBy}
                ref={setDropzone}
                role="button"
                tabIndex={0}
                aria-disabled={isInactive}
                aria-busy={uploading ? true : hostAriaBusy}
                aria-invalid={tooLarge.length > 0 ? true : hostAriaInvalid}
                className={cn(
                    'group/dropzone bg-muted/50 text-muted-foreground flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-3.5 transition-colors',
                    !isInvalid &&
                        !uploading &&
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
                    isFaded && 'pointer-events-none cursor-not-allowed opacity-50',
                    // Busy is drawn at full strength (the recipe's busy sentence): the cursor
                    // says the field is working, and picking and dropping stay blocked.
                    uploading && !isFaded && 'cursor-progress',
                    !isInactive && 'cursor-pointer',
                    stored.length > 0 && DROPZONE_SLIM,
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
                    {uploading ? (
                        <span className={UPLOAD_SPINNER} />
                    ) : (
                        nodeOr(
                            icon,
                            replacing ? (
                                <UploadIcon className="size-5" />
                            ) : (
                                <PlusIcon className="size-5" />
                            ),
                        )
                    )}
                </span>
                <div id={hostLabelledBy ? wordsId : undefined} className="min-w-0">
                    <div className="text-foreground text-sm font-semibold">{shownLabel}</div>
                    <div className={hintClass}>{shownHint}</div>
                </div>
            </div>
            {isRequired ? (
                <span id={requiredId} data-slot="file-upload-required" hidden>
                    {labels.uploadRequired}
                </span>
            ) : null}
            <p role="status" data-slot="file-upload-status" className="sr-only">
                {statusText}
            </p>
            {tooLarge.map((refusal) => (
                <p
                    key={`${refusal.at}:${refusal.message}`}
                    id={refusalId(refusal)}
                    role="alert"
                    data-testid="file-upload-too-large"
                    className="text-destructive mt-1.5 flex items-center gap-1 text-xs"
                >
                    {nodeOr(warningIcon, <TriangleAlertIcon className="size-3.5 shrink-0" />)}
                    {refusal.message}
                </p>
            ))}
        </div>
    );
}
