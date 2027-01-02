import {
    claimDrop,
    claimedDrop,
    DROP_AREA_LABELS,
    dragHasFiles,
    dragRefusesAll,
    fileTooLarge,
    formatLabel,
    matchesAccept,
    readDroppedFiles,
    trackDragPresence,
} from '@noix-dev/brix-core';
import type { DragPresence, DroppedFile, DroppedFiles } from '@noix-dev/brix-core';
import {
    useEffect,
    useImperativeHandle,
    useRef,
    useState,
    type DragEvent as ReactDragEvent,
    type HTMLAttributes,
    type ReactNode,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { UPLOAD_SPINNER } from '../file-upload/readout';
import { BanIcon, LockIcon, TriangleAlertIcon, UploadIcon } from '../icon';
import {
    DROP_AREA,
    DROP_AREA_ANCHOR,
    DROP_AREA_EDGE,
    DROP_AREA_EDGE_REFUSED,
    DROP_AREA_HEADLINE,
    DROP_AREA_HINT,
    DROP_AREA_LAYER,
    DROP_AREA_MESSAGE,
    DROP_AREA_PLACE,
    DROP_AREA_REFUSAL,
    DROP_AREA_TILE,
    DROP_AREA_TILE_DISABLED,
    DROP_AREA_TILE_REFUSED,
} from './dropAreaClasses';
import type { DropAreaRefusal, DropAreaState } from './types';

/** How often the panel's count of files read is written while a drop is read. */
const READ_COUNT_MS = 200;

/** How many per-file lines the refusal region lists before it counts the rest. */
const REFUSAL_LINES = 5;

/** The refusals said under the area: the summary, the lines it lists, and the rest's count. */
interface Refusals {
    summary: string;
    lines: string[];
    more: string | null;
}

/** The edge drawn for a state: dashed `--primary` while files are over, muted when refused. */
function edgeFor(state: DropAreaState | null): string | null {
    return state === 'over' ? DROP_AREA_EDGE : state === 'refused' ? DROP_AREA_EDGE_REFUSED : null;
}

/** The panel's glyph tile for a state. */
function tileFor(state: DropAreaState | null): string {
    return state === 'refused'
        ? DROP_AREA_TILE_REFUSED
        : state === 'disabled'
          ? DROP_AREA_TILE_DISABLED
          : DROP_AREA_TILE;
}

export type DropAreaProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
    /** Filled with `{ clearRefusals }`, which takes the refusal lines away. */
    ref?: Ref<{ clearRefusals(): void }>;
    /** The file types the area takes, in the `<input accept>` syntax; every type when left out. */
    accept?: string;
    /** Whether a dropped folder is walked; `false` refuses it. */
    folders?: boolean;
    /** The largest file the area takes, in bytes; no limit when left out. */
    maxBytes?: number;
    /** How many files one drop may hand on; no limit when left out. */
    maxFiles?: number;
    /** What the files go into, for the panel's words ("… to {target}"). */
    target?: string;
    /** The panel's first line while files are over the area; the label contract's when left out. */
    label?: string;
    /** The panel's second line in every state but reading. */
    hint?: string;
    /** Takes nothing and draws nothing. */
    disabled?: boolean;
    /** Takes nothing, and says why in the panel while files are over the area; wins over `disabled`. */
    disabledReason?: string;
    /**
     * Files were dropped and taken: every one the area took, with the folders walked.
     * Called with an empty `files` for a drop that held only empty folders.
     */
    onFiles?: (dropped: DroppedFiles) => void;
    /** A drop held files the area refused: each with its name, its path and the reason. */
    onReject?: (refused: DropAreaRefusal[]) => void;
    /** Replaces the panel's contents in every state; the panel's box stays. */
    message?: ReactNode | ((context: { state: DropAreaState; name?: string }) => ReactNode);
    /** The region the area wraps. */
    children?: ReactNode;
};

const nameOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1) || path;

/**
 * A region that takes files and folders dropped from the desktop, with a message while they are
 * over it. It wraps whatever the caller puts in it (a table of documents, a whole page beside a
 * navigation column) and draws nothing of its own at rest.
 *
 * WHILE FILES ARE OVER IT the area draws a 2px dashed `--primary` edge inside its own box and an
 * opaque message panel near its visible bottom: "Drop files to upload them" (with `target`, "… to
 * {target}"), and the caller's `hint` as the second line. There is no wash over the region. Only
 * a drag that carries files reacts: a drag of brix items (a table row, a tree row), a link or
 * text passes through untouched, with no `preventDefault`. Crossing the region's children does not
 * flicker: the area counts the drag's entries and leaves (core's `trackDragPresence`), and a drag
 * the engine lost is let go after `DRAG_WATCHDOG_MS` without a `dragover`.
 *
 * AN INNER TARGET WINS. A part inside the area that takes the drag (a folder row whose `canDrop`
 * says yes) claims it with core's `claimDrop`, from a React handler or a native listener alike.
 * The area reads the claim after every inner target has run, in a listener on the document, and
 * stands back: no edge, and the panel says "Drop to upload into “{name}”". A claimed drop is the
 * inner target's; the area calls nothing for it. An area claims every drag of files over it for
 * itself, named by its `target` (else its `label`), unless a target inside it claimed the drag
 * first, so an area round it stands back; an outer area that reads an unnamed area's claim draws
 * nothing at all.
 *
 * REFUSING. While hovering only the files' types are known, so with an `accept` of type tokens
 * only (no `.ext`) a drag whose every item is a typed file `accept` does not name is refused at
 * once: the edge turns `--muted-foreground`, the panel shows the "no" glyph and "These files can't
 * be uploaded here", and the drop effect is `none`. A folder has no type and is never refused
 * while hovering. After a drop every file is sorted: of a type `accept` does not name, over
 * `maxBytes`, past `maxFiles`, a folder with `folders: false`, or one that could not be read. What
 * was taken is handed on once through `onFiles`, and what was refused once through `onReject`.
 * A drop of empty folders alone is handed on through `onFiles` too, with an empty `files` and its
 * `folders`. The refusals are said under the area in one `role="alert"` region, a summary first and
 * then one line each for the first five, with "And {count} more" for the rest, until the next drop
 * or `clearRefusals()` on the `ref`. An item the engine gave neither a path nor a file for is said
 * as "A dropped item could not be read."
 *
 * READING. A dropped folder is walked before anything is handed on. Meanwhile the panel shows the
 * spinner, "Reading folders…" and the running count of files read (written at most every 200 ms),
 * and a visually hidden `role="status"` line, always rendered and empty at rest, says "Reading
 * folders…" once. A drag of files over the area while it reads keeps that panel and its drop
 * effect is `none`, and a second drop then is prevented and taken by nobody: the panel's
 * "Reading folders…" is the reason, and nothing is handed on or refused for it.
 *
 * DISABLED. `disabled` takes nothing and draws nothing: a drop is prevented, so the engine does
 * not open the file in the tab, and the drop effect is `none`. With `disabledReason` (which wins
 * over `disabled`) the panel shows the lock, "You can't upload here" (with `target`, "… to
 * {target}") and the reason. Nothing fades: the region is the caller's. A target inside the area
 * that claims the drag still takes it, in both cases: with `disabledReason` the panel names that
 * target, as it does in an area that takes files, and shows the lock everywhere else.
 *
 * THE MESSAGE PROP replaces the panel's contents (the tile and the two lines) in every state: a
 * node, or a function of `{ state, name }`; the panel's box stays.
 *
 * BUTTONS. Uploading by click or by keyboard is the caller's own buttons, calling core's
 * `pickFiles`, which gives the shape `onFiles` gets. Their words are the label contract's
 * `uploadFiles` and `uploadFolder`, read through `useUiLabels()`; the area draws neither.
 *
 * ATTRIBUTES. `className` and every other prop land on the root, whose own `onDragEnter`,
 * `onDragOver`, `onDragLeave` and `onDrop` run after a consumer's handler for the same event. Each
 * hands core the native event. The document listeners are added by the first drag only.
 */
export function DropArea({
    ref,
    accept,
    folders = true,
    maxBytes,
    maxFiles,
    target,
    label,
    hint,
    disabled = false,
    disabledReason,
    onFiles,
    onReject,
    message,
    children,
    className,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    ...rest
}: DropAreaProps) {
    const labels = useFamilyLabels(DROP_AREA_LABELS);
    const rootRef = useRef<HTMLDivElement>(null);
    const [state, setState] = useState<DropAreaState | null>(null);
    const [claimName, setClaimName] = useState<string | undefined>(undefined);
    const [readCount, setReadCount] = useState(0);
    const [status, setStatus] = useState('');
    const [refusals, setRefusals] = useState<Refusals | null>(null);

    // What the document listeners read: the latest props and state, and the drag's bookkeeping.
    const latest = useRef({
        accept,
        folders,
        maxBytes,
        maxFiles,
        disabled,
        disabledReason,
        onFiles,
        onReject,
        labels,
    });

    const drag = useRef<{
        seen: WeakSet<Event>;
        /** The events this area claimed for itself, never read as an inner target's claim. */
        ownClaims: WeakSet<Event>;
        /** Whether a drop is being read, apart from what a later drag over the area shows. */
        reading: boolean;
        listening: boolean;
        presence: DragPresence | null;
        readTimer: ReturnType<typeof setTimeout> | undefined;
        latestCount: number;
        stop: () => void;
    }>({
        seen: new WeakSet(),
        ownClaims: new WeakSet(),
        reading: false,
        listening: false,
        presence: null,
        readTimer: undefined,
        latestCount: 0,
        stop: () => undefined,
    });

    function reset(): void {
        presenceOf().reset();
        setState(drag.current.reading ? 'reading' : null);
        setClaimName(undefined);
        drag.current.stop();
    }
    const resetRef = useRef(reset);
    useEffect(() => {
        latest.current = {
            accept,
            folders,
            maxBytes,
            maxFiles,
            disabled,
            disabledReason,
            onFiles,
            onReject,
            labels,
        };
        resetRef.current = reset;
    });

    function presenceOf(): DragPresence {
        drag.current.presence ??= trackDragPresence(() => resetRef.current());
        return drag.current.presence;
    }

    function startListening(): void {
        const own = drag.current;
        if (own.listening) return;
        own.listening = true;
        const onDocumentDrag = (event: Event) => documentDrag(event as DragEvent);
        const onDocumentDrop = (event: Event) => documentDrop(event as DragEvent);
        const onDocumentEnd = () => resetRef.current();
        const onDocumentDropCapture = (event: Event) => {
            // A drop inside is sorted by the bubble listener, which a reset here would remove.
            const at = event.target as Node | null;
            if (at && rootRef.current?.contains(at)) return;
            resetRef.current();
        };
        document.addEventListener('dragenter', onDocumentDrag);
        document.addEventListener('dragover', onDocumentDrag);
        document.addEventListener('drop', onDocumentDrop);
        document.addEventListener('dragend', onDocumentEnd, true);
        document.addEventListener('drop', onDocumentDropCapture, true);
        own.stop = () => {
            own.listening = false;
            own.stop = () => undefined;
            own.seen = new WeakSet();
            own.ownClaims = new WeakSet();
            document.removeEventListener('dragenter', onDocumentDrag);
            document.removeEventListener('dragover', onDocumentDrag);
            document.removeEventListener('drop', onDocumentDrop);
            document.removeEventListener('dragend', onDocumentEnd, true);
            document.removeEventListener('drop', onDocumentDropCapture, true);
        };
    }

    /** The claim a target inside the area made on `event`, never the area's own. */
    function innerClaim(event: DragEvent): { name: string } | null {
        return drag.current.ownClaims.has(event) ? null : claimedDrop(event);
    }

    /** Claims `event` for this area unless a target inside it already did. */
    function claimOwn(event: DragEvent): void {
        if (claimedDrop(event) !== null) return;
        claimDrop(event, target ?? label ?? '');
        drag.current.ownClaims.add(event);
    }

    // ---- The document's, after every inner target ----------------------------------------------

    function documentDrag(event: DragEvent): void {
        if (!drag.current.seen.has(event)) return;
        const now = latest.current;
        const transfer = event.dataTransfer;
        const withReason = now.disabledReason !== undefined;
        if (drag.current.reading) {
            setState('reading');
            if (transfer) transfer.dropEffect = 'none';
            return;
        }
        // A target inside that takes the files does so whatever this area takes itself.
        const claim = innerClaim(event);
        if (now.disabled && !withReason) {
            setState(null);
            if (claim) return;
            if (transfer) transfer.dropEffect = 'none';
            return;
        }
        if (withReason && !claim) {
            setState('disabled');
            setClaimName(undefined);
            if (transfer) transfer.dropEffect = 'none';
            return;
        }
        if (claim) {
            // An unnamed claim is another area's: this one draws nothing over it.
            setState(claim.name === '' ? null : 'into');
            setClaimName(claim.name);
            return;
        }
        setClaimName(undefined);
        if (now.accept && dragRefusesAll(event, now.accept)) {
            setState('refused');
            if (transfer) transfer.dropEffect = 'none';
            return;
        }
        setState('over');
        if (transfer) transfer.dropEffect = 'copy';
    }

    function documentDrop(event: DragEvent): void {
        if (!drag.current.seen.has(event)) return;
        const claimed = innerClaim(event) !== null;
        resetRef.current();
        if (claimed) return;
        event.preventDefault();
        const now = latest.current;
        // A drop while one is still read is refused: the reading panel stays, and says why.
        if (now.disabled || now.disabledReason !== undefined || drag.current.reading) return;
        // Taken synchronously, inside the drop: the engine empties the transfer once it returns.
        const walk = readDroppedFiles(event, { folders: now.folders, onProgress });
        drag.current.reading = true;
        setState('reading');
        setStatus(now.labels.dropAreaReading);
        setReadCount(0);
        drag.current.latestCount = 0;
        void walk.then(sort);
    }

    // ---- Reading and sorting a drop ------------------------------------------------------------

    function onProgress(filesRead: number): void {
        const own = drag.current;
        own.latestCount = filesRead;
        if (own.readTimer !== undefined) return;
        own.readTimer = setTimeout(() => {
            own.readTimer = undefined;
            if (own.reading) setReadCount(own.latestCount);
        }, READ_COUNT_MS);
    }

    function sort(dropped: DroppedFiles): void {
        const own = drag.current;
        clearTimeout(own.readTimer);
        own.readTimer = undefined;
        const now = latest.current;
        const words = now.labels;
        const refused: DropAreaRefusal[] = [];
        const lines: string[] = [];
        for (const path of dropped.unwalked) {
            refused.push({ name: nameOf(path), path, reason: 'folder' });
            lines.push(words.dropAreaFolder);
        }
        for (const path of dropped.unreadable) {
            refused.push({ name: nameOf(path), path, reason: 'unreadable' });
            lines.push(
                path === ''
                    ? words.dropAreaUnreadableItem
                    : formatLabel(words.dropAreaUnreadable, { name: path }),
            );
        }
        const taken: DroppedFile[] = [];
        for (const entry of dropped.files) {
            const { file, path } = entry;
            if (now.accept && !matchesAccept(file, now.accept)) {
                refused.push({ name: file.name, path, reason: 'type', file });
                lines.push(formatLabel(words.dropAreaWrongType, { name: file.name }));
                continue;
            }
            const tooLarge =
                now.maxBytes === undefined
                    ? null
                    : fileTooLarge(file, words.uploadTooLarge, now.maxBytes);
            if (tooLarge !== null) {
                refused.push({ name: file.name, path, reason: 'size', file });
                lines.push(tooLarge);
                continue;
            }
            if (now.maxFiles !== undefined && taken.length >= now.maxFiles) {
                refused.push({ name: file.name, path, reason: 'count', file });
                lines.push(
                    formatLabel(words.dropAreaTooMany, { name: file.name, max: now.maxFiles }),
                );
                continue;
            }
            taken.push(entry);
        }
        // The area is done with this drop before the caller hears of it, so a callback that throws
        // cannot leave it reading and refusing every later drop.
        own.reading = false;
        setRefusals(
            refused.length > 0
                ? {
                      summary: formatLabel(words.dropAreaNotUploaded, { count: refused.length }),
                      lines: lines.slice(0, REFUSAL_LINES),
                      more:
                          lines.length > REFUSAL_LINES
                              ? formatLabel(words.dropAreaMoreRefused, {
                                    count: lines.length - REFUSAL_LINES,
                                })
                              : null,
                  }
                : null,
        );
        setState(null);
        setStatus('');
        if (taken.length > 0 || (refused.length === 0 && dropped.folders.length > 0))
            now.onFiles?.({ ...dropped, files: taken });
        if (refused.length > 0) now.onReject?.(refused);
    }

    useImperativeHandle(ref, () => ({ clearRefusals: () => setRefusals(null) }), []);

    useEffect(
        () => () => {
            clearTimeout(drag.current.readTimer);
            drag.current.presence?.reset();
            drag.current.stop();
        },
        [],
    );

    // ---- The root's own handlers ---------------------------------------------------------------

    function handleDragEnter(event: ReactDragEvent<HTMLDivElement>) {
        onDragEnter?.(event);
        const native = event.nativeEvent;
        if (!dragHasFiles(native)) return;
        presenceOf().enter();
        event.preventDefault();
        drag.current.seen.add(native);
        startListening();
        claimOwn(native);
    }
    function handleDragOver(event: ReactDragEvent<HTMLDivElement>) {
        onDragOver?.(event);
        const native = event.nativeEvent;
        if (!dragHasFiles(native)) return;
        presenceOf().over();
        event.preventDefault();
        drag.current.seen.add(native);
        startListening();
        claimOwn(native);
    }
    function handleDragLeave(event: ReactDragEvent<HTMLDivElement>) {
        onDragLeave?.(event);
        if (!dragHasFiles(event.nativeEvent)) return;
        presenceOf().leave();
    }
    function handleDrop(event: ReactDragEvent<HTMLDivElement>) {
        onDrop?.(event);
        if (!dragHasFiles(event.nativeEvent)) return;
        drag.current.seen.add(event.nativeEvent);
        claimOwn(event.nativeEvent);
    }

    // ---- What is drawn -------------------------------------------------------------------------

    let headline: string;
    switch (state) {
        case 'into':
            headline = formatLabel(labels.dropAreaInto, { name: claimName ?? '' });
            break;
        case 'refused':
            headline = labels.dropAreaRefused;
            break;
        case 'disabled':
            headline =
                target === undefined
                    ? labels.dropAreaDisabled
                    : formatLabel(labels.dropAreaDisabledTo, { target });
            break;
        case 'reading':
            headline = labels.dropAreaReading;
            break;
        default:
            headline =
                label ??
                (target === undefined
                    ? labels.dropAreaDrop
                    : formatLabel(labels.dropAreaDropTo, { target }));
    }
    const second =
        state === 'reading'
            ? formatLabel(labels.dropAreaReadCount, { count: readCount })
            : state === 'disabled'
              ? disabledReason
              : hint;

    const own =
        message === undefined ? (
            <>
                <span className={tileFor(state)}>
                    {state === 'reading' ? (
                        <span className={UPLOAD_SPINNER} />
                    ) : state === 'refused' ? (
                        <BanIcon className="size-5" />
                    ) : state === 'disabled' ? (
                        <LockIcon className="size-5" />
                    ) : (
                        <UploadIcon className="size-5" />
                    )}
                </span>
                <span className="min-w-0">
                    <span className={cn('block', DROP_AREA_HEADLINE)}>{headline}</span>
                    {second ? <span className={cn('block', DROP_AREA_HINT)}>{second}</span> : null}
                </span>
            </>
        ) : typeof message === 'function' && state !== null ? (
            message({ state, name: claimName })
        ) : (
            (message as ReactNode)
        );

    return (
        <div
            {...rest}
            ref={rootRef}
            data-slot="drop-area"
            className={cn(DROP_AREA, className)}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            {children}
            {edgeFor(state) !== null ? (
                <div
                    data-slot="drop-area-layer"
                    aria-hidden="true"
                    className={cn(DROP_AREA_LAYER, edgeFor(state))}
                />
            ) : null}
            {state !== null ? (
                <div className={DROP_AREA_ANCHOR}>
                    <div className={DROP_AREA_PLACE}>
                        <div
                            data-slot="drop-area-message"
                            aria-hidden="true"
                            className={DROP_AREA_MESSAGE}
                        >
                            {own}
                        </div>
                    </div>
                </div>
            ) : null}
            <p data-slot="drop-area-status" role="status" className="sr-only">
                {status}
            </p>
            {refusals ? (
                <div data-slot="drop-area-refusals" role="alert">
                    <p data-slot="drop-area-refused" className={DROP_AREA_REFUSAL}>
                        {refusals.summary}
                    </p>
                    {refusals.lines.map((line, index) => (
                        <p
                            key={`${index}:${line}`}
                            data-slot="drop-area-refused"
                            className={DROP_AREA_REFUSAL}
                        >
                            <TriangleAlertIcon className="size-3.5 shrink-0" />
                            {line}
                        </p>
                    ))}
                    {refusals.more ? (
                        <p data-slot="drop-area-refused" className={DROP_AREA_REFUSAL}>
                            {refusals.more}
                        </p>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
