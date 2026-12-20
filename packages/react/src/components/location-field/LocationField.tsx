import {
    BREAKPOINTS,
    clampPrecision,
    formatCoordinate,
    formatLabel,
    holdableLocation,
    LOCATION_FIELD_LABELS,
    locateErrorCode,
    roundCoordinate,
    type LocateErrorCode,
    type LocationFieldLabels,
    type LocationPoint,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentPropsWithRef,
    type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { FormFieldContext, useFormFieldContext } from '../form-field/formFieldContext';
import { CheckIcon, CircleAlertIcon, LocateIcon, MapIcon, XIcon } from '../icon';
import { LocationBoxes, type LocationBoxesHandle } from './LocationBoxes';
import {
    LOCATION_FIELD,
    LOCATION_FIELD_ACTIONS,
    LOCATION_FIELD_DIALOG_BODY,
    LOCATION_FIELD_DIALOG_ERROR,
    LOCATION_FIELD_MAP,
    LOCATION_FIELD_SHEET_BUTTON,
    LOCATION_FIELD_STATUS,
    LOCATION_FIELD_STATUS_ERROR,
    LOCATION_FIELD_STATUS_ICON,
} from './locationFieldClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** What the `map` render prop is given. */
export interface LocationFieldMapSlotProps {
    /** The point the map shows: the draft in the dialog, the value inline. */
    value: LocationPoint | null;
    /** Sets that point; rounded to `precision`, and ignored when it is not a holdable point. */
    update: (value: LocationPoint | null) => void;
    /** Whether the map must not set a point: the field is disabled or read-only. */
    disabled: boolean;
    /** Whether the field is read-only, for a map that shows the point rather than fading. */
    readOnly: boolean;
    /** Where the map is drawn: in the field's dialog, or under its boxes. */
    layout: 'dialog' | 'inline';
    /** The field's label text, for the map's own name. */
    label: string;
}

export type LocationFieldProps = Omit<
    ComponentPropsWithRef<'div'>,
    'role' | 'defaultValue' | 'children'
> & {
    /** The place, `null` while empty. Leave it out and the field keeps its own. */
    value?: LocationPoint | null;
    /** The starting place while `value` is left out. */
    defaultValue?: LocationPoint | null;
    /** Called with the place, or `null`, when a commit writes a new one. */
    onValueChange?: (value: LocationPoint | null) => void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    onRefusalChange?: (message: string | null) => void;
    /** Called with the reason after the field drew its line for a failed "Use my location". */
    onLocateError?: (code: LocateErrorCode) => void;
    /** Decimal places written and emitted, 0 to 8. */
    precision?: number;
    /** Draws "Use my location" where the browser offers geolocation, after mount. */
    locate?: boolean;
    /** Handed to the browser's geolocation as they are; `timeout` is 10000 unless given. */
    locateOptions?: { timeout?: number; maximumAge?: number; highAccuracy?: boolean };
    /** Where `map` is drawn: behind a button in a dialog, or under the boxes. */
    mapLayout?: 'dialog' | 'inline';
    /** What draws the map; given the point, a way to set it, `disabled`, `readOnly`, `layout` and the label. */
    map?: ReactNode | ((props: LocationFieldMapSlotProps) => ReactNode);
    /** Greys the field out and draws its actions disabled. */
    disabled?: boolean;
    /** Shows the place without letting it change, and draws no actions. */
    readOnly?: boolean;
    /** Shown in an empty box. */
    placeholder?: { lat?: string; lng?: string };
    /** Posts `name[lat]` and `name[lng]` through hidden inputs. */
    name?: string;
    /** The form the hidden inputs post into, by its id. */
    form?: string;
    /** Replaces words of the label contract, member by member. */
    labels?: Partial<LocationFieldLabels>;
};

/** `map` as a node, or called with the slot's props. */
function MapDrawn({
    map,
    ...props
}: LocationFieldMapSlotProps & { map: LocationFieldProps['map'] }): ReactNode {
    return typeof map === 'function' ? map(props) : map;
}

/** Nothing to listen to: whether the browser offers geolocation does not change. */
const noSubscription = () => () => {};

/** Whether this page may ask for the position: geolocation in a secure context. */
function geolocationOffered(): boolean {
    return window.isSecureContext === true && 'geolocation' in navigator;
}

type LocateLine =
    | { kind: 'busy' }
    | { kind: 'found'; text: string }
    | { kind: 'failed'; first: string; second: string };

/**
 * The text a live region takes next: the same sentence twice in a row is told apart by a trailing
 * no-break space, so the region's text changes and the sentence is read again.
 */
function sayAgain(before: string, line: string): string {
    return before === line ? `${line}\u00a0` : line;
}

/**
 * A field for a place's coordinates: latitude and longitude as two typed boxes, usable with no
 * map at all. Its value is `{ lat, lng }` in decimal degrees, or `null` while it is empty. A box
 * reads a point or a lone comma as the decimal mark (`50,9375`) and always writes a point; a pair
 * pasted into either box (`50.937531, 6.960279`, or split by a semicolon, a tab or a space) fills
 * both and says so. The value is written on blur of a box after an edit and on Enter, only when
 * both boxes read and are in range (latitude -90 to 90, longitude -180 to 180), rounded to
 * `precision` decimal places (6 by default), which the status line says when it rounds.
 *
 * Text it cannot read, a coordinate out of range, and one box left empty beside the other when
 * focus leaves the boxes or Enter is pressed are refusals, as in the duration field: the text
 * stays, the value does not change, the box takes the invalid edge and `onRefusalChange` carries
 * the message for a `FormField`'s `error`. A value from the parent that is not two finite numbers
 * in range is drawn empty, with a development warning naming the prop.
 *
 * `locate` draws "Use my location" after mount, where the browser offers geolocation in a secure
 * context: a press asks for one fix (`locateOptions`), fills the boxes and says the accuracy, or
 * draws the failure's line and calls `onLocateError` with `denied`, `unavailable` or `timeout`.
 * Clear, drawn while there is something to clear, empties both boxes, calls `onValueChange` with
 * `null` and moves the focus to the latitude box.
 *
 * `map` draws a map the application brings: behind "Pick on map", in brix's `Dialog`, which edits
 * a draft with its own two boxes and hands it back with "Use this location" (the default,
 * `mapLayout="dialog"`; a bottom sheet below `sm`), or under the boxes, where the map and the
 * boxes are one value (`mapLayout="inline"`, in an `isolate` box so a map library's own layers
 * stay below the page's overlays). Without it neither is drawn. `LocationMap`, behind its own door
 * (`@noix-dev/brix-react/location-map`), fills it: `value` is its `value`, `update` its
 * `onValueChange`, and `disabled`, `readOnly`, `layout` and `label` its props.
 *
 * The root is a group, named by the `FormField`'s label through `{...field.attrs}`; its label
 * text also names the dialog and the Clear button. `id` goes on the latitude input, so the label
 * focuses it when pressed; `class`, `style`, `aria-labelledby` and every other prop land on the
 * root; `aria-describedby`, `aria-required` and `aria-invalid` go to both inputs. While a
 * refusal of the field's own stands, only the box it is about is invalid and the given
 * `aria-invalid` (which a `FormField` sets when its error is that refusal) is not read; with
 * none standing, it marks both. `name` posts `name[lat]` and `name[lng]` through hidden inputs,
 * each the written number or the empty string, and `form` goes on both. Announcements go through
 * one polite live region, and the map dialog has one of its own.
 */
export function LocationField({
    value: given,
    defaultValue = null,
    onValueChange,
    onRefusalChange,
    onLocateError,
    precision = 6,
    locate = false,
    locateOptions,
    mapLayout = 'dialog',
    map,
    disabled = false,
    readOnly = false,
    placeholder,
    name,
    form,
    labels,
    className,
    id: latId,
    'aria-describedby': givenDescribedBy,
    'aria-invalid': givenInvalidAttr,
    'aria-required': givenRequiredAttr,
    ...rest
}: LocationFieldProps) {
    const contract = useFamilyLabels(LOCATION_FIELD_LABELS);
    const text = useMemo<LocationFieldLabels>(
        () => ({
            ...contract,
            ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v !== undefined)),
        }),
        [contract, labels],
    );
    const field = useFormFieldContext();
    const statusId = useId();
    const places = clampPrecision(precision);
    const [current, setModel] = useControllableState<LocationPoint | null | undefined>({
        value: given,
        defaultValue,
        onChange: (next) => onValueChange?.(next ?? null),
        latch: true,
    });
    const value = holdableLocation(current) ? current : null;

    const warned = useRef(false);
    useEffect(() => {
        if (warned.current || current === null || current === undefined) return;
        if (holdableLocation(current) || process.env.NODE_ENV === 'production') return;
        warned.current = true;
        console.warn(
            "Warning: a `LocationField`'s `value` is not a latitude from -90 to 90 and a " +
                'longitude from -180 to 180; the field shows it empty.',
        );
    }, [current]);

    const labelText =
        field?.label ?? (typeof rest['aria-label'] === 'string' ? rest['aria-label'] : '');
    const locked = disabled || readOnly;
    const hasMap = map !== undefined && map !== null && map !== false;
    const givenInvalid = givenInvalidAttr === true || givenInvalidAttr === 'true';
    const givenRequired = givenRequiredAttr === true || givenRequiredAttr === 'true';

    const [boxLines, setBoxLines] = useState<string[]>([]);
    const [locateLine, setLocateLine] = useState<LocateLine | null>(null);
    const [announcement, setAnnouncementState] = useState('');
    const setAnnouncement = (line: string) =>
        setAnnouncementState((before) => sayAgain(before, line));
    const hasStatus = boxLines.length > 0 || locateLine !== null;
    const describedBy =
        [givenDescribedBy, hasStatus ? statusId : undefined].filter(Boolean).join(' ') || undefined;

    function onBoxStatus(lines: string[]): void {
        setBoxLines(lines);
        // The next edit ends a locate's line too, but not while the browser is still looking.
        if (lines.length === 0) setLocateLine((line) => (line?.kind === 'busy' ? line : null));
        if (lines.length > 0) setAnnouncement(lines.join(' '));
    }

    const hiddenLat = useRef<HTMLInputElement>(null);
    const hiddenLng = useRef<HTMLInputElement>(null);
    const posted = (point: LocationPoint | null, axis: 'lat' | 'lng') =>
        point ? formatCoordinate(point[axis], places) : '';

    function setValue(next: LocationPoint | null): void {
        if (value === next || (value && next && value.lat === next.lat && value.lng === next.lng)) {
            return;
        }
        // Written into the hidden inputs at once, so a submit in the same task posts the new value.
        if (hiddenLat.current) hiddenLat.current.value = posted(next, 'lat');
        if (hiddenLng.current) hiddenLng.current.value = posted(next, 'lng');
        setModel(next);
    }

    /** A point from a map or the browser, rounded; `undefined` when it is no holdable point. */
    function rounded(point: LocationPoint | null): LocationPoint | null | undefined {
        if (point === null) return null;
        if (!holdableLocation(point)) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(
                    "Warning: a `LocationField`'s map set a point out of range; it was ignored.",
                );
            }
            return undefined;
        }
        return { lat: roundCoordinate(point.lat, places), lng: roundCoordinate(point.lng, places) };
    }

    const boxes = useRef<LocationBoxesHandle>(null);
    const [filled, setFilled] = useState(false);

    // --- Use my location. ---

    // `false` on the server and in hydration, the browser's answer after it: drawn only after mount.
    const canLocate = useSyncExternalStore(noSubscription, geolocationOffered, () => false);
    const alive = useRef(true);
    const asked = useRef(0);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);

    function fail(code: LocateErrorCode): void {
        const first =
            code === 'denied'
                ? text.locationFieldDenied
                : code === 'timeout'
                  ? text.locationFieldTimeout
                  : text.locationFieldUnavailable;
        const second = hasMap ? text.locationFieldTypeOrPick : text.locationFieldTypeInstead;
        setLocateLine({ kind: 'failed', first, second });
        setAnnouncement(`${first} ${second}`);
        onLocateError?.(code);
    }

    function locateNow(): void {
        if (locked || locateLine?.kind === 'busy') return;
        const run = ++asked.current;
        setLocateLine({ kind: 'busy' });
        setBoxLines([]);
        setAnnouncement(text.locationFieldLocating);
        const options = { timeout: 10000, ...locateOptions };
        const asks: PositionOptions = { timeout: options.timeout };
        if (options.maximumAge !== undefined) asks.maximumAge = options.maximumAge;
        if (options.highAccuracy !== undefined) asks.enableHighAccuracy = options.highAccuracy;
        navigator.geolocation.getCurrentPosition(
            (position) => {
                if (!alive.current || run !== asked.current) return;
                const next = rounded({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                });
                if (next === undefined || next === null) {
                    fail('unavailable');
                    return;
                }
                const line = formatLabel(text.locationFieldLocated, {
                    accuracy: Math.round(position.coords.accuracy),
                });
                setLocateLine({ kind: 'found', text: line });
                setAnnouncement(line);
                setValue(next);
            },
            (error) => {
                if (!alive.current || run !== asked.current) return;
                fail(locateErrorCode(error.code));
            },
            asks,
        );
    }

    // --- Clear. ---

    const canClear = value !== null || filled;
    const clearName = labelText
        ? `${text.locationFieldClear}, ${labelText}`
        : text.locationFieldClear;

    function clearNow(): void {
        if (locked) return;
        // A locate still under way is dropped: its answer must not refill what was just cleared.
        asked.current += 1;
        boxes.current?.clear();
        setLocateLine(null);
        setValue(null);
        boxes.current?.focus();
        setAnnouncement(text.locationFieldCleared);
    }

    // --- The map dialog. ---

    const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.sm - 1}px)`);
    const [open, setOpen] = useState(false);
    const [draft, setDraftState] = useState<LocationPoint | null>(null);
    const [draftRefusal, setDraftRefusal] = useState<string | null>(null);
    const [draftLines, setDraftLines] = useState<string[]>([]);
    const [draftFilled, setDraftFilled] = useState(false);
    const draftBoxes = useRef<LocationBoxesHandle>(null);
    /** Apply waits for a point: one in the draft, or text in its boxes that Apply reads first. */
    const canApply = draftRefusal === null && (draft !== null || draftFilled);
    const pickButton = useRef<HTMLButtonElement>(null);
    const [guard] = useState(createConfirmGuard);
    const draftErrorId = useId();
    const draftStatusId = useId();
    const [draftAnnouncement, setDraftAnnouncement] = useState('');
    /** The dialog's inputs are described by its refusal and its lines, as the field's are by its. */
    const draftDescribedBy =
        [draftRefusal ? draftErrorId : undefined, draftLines.length > 0 ? draftStatusId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;
    function onDraftRefusal(message: string | null): void {
        setDraftRefusal(message);
        if (message) setDraftAnnouncement((before) => sayAgain(before, message));
    }
    function onDraftStatus(lines: string[]): void {
        setDraftLines(lines);
        if (lines.length > 0) setDraftAnnouncement((before) => sayAgain(before, lines.join(' ')));
    }

    // A field that turns disabled or read-only shuts its dialog and drops the draft, in render
    // rather than in an effect, so that unlocking it later opens nothing.
    const [wasLocked, setWasLocked] = useState(locked);
    if (wasLocked !== locked) {
        setWasLocked(locked);
        if (locked) {
            setOpen(false);
            setDraftState(null);
            setDraftRefusal(null);
            setDraftLines([]);
            setDraftFilled(false);
        }
    }

    function openDialog(): void {
        if (locked) return;
        setDraftState(value);
        setDraftRefusal(null);
        setDraftLines([]);
        setDraftFilled(false);
        setDraftAnnouncement('');
        guard.release();
        setOpen(true);
    }

    function setDraft(point: LocationPoint | null): void {
        const next = rounded(point);
        if (next === undefined) return;
        setDraftState(next);
    }

    function apply(): void {
        // A press takes no focus, so text typed into the dialog's boxes has not been read yet.
        const read = draftBoxes.current ? draftBoxes.current.commit() : draft;
        if (read === undefined || read === null || draftRefusal !== null) return;
        if (value && value.lat === read.lat && value.lng === read.lng) {
            setOpen(false);
            return;
        }
        if (!guard.take()) return;
        setOpen(false);
        setValue(read);
    }

    /** The dialog has no trigger of its own for the engine, so the focus goes back to the button. */
    function returnFocus(event: Event): void {
        event.preventDefault();
        pickButton.current?.focus();
    }

    function setFromMap(point: LocationPoint | null): void {
        if (locked) return;
        const next = rounded(point);
        if (next === undefined) return;
        setValue(next);
    }

    const showLocate = locate && canLocate;
    const showPick = hasMap && mapLayout === 'dialog';

    return (
        <div
            {...rest}
            role="group"
            data-slot="location-field"
            className={cn(LOCATION_FIELD, className)}
        >
            {/* The field's wiring reaches this control and no deeper: a control in `map` is not it. */}
            <FormFieldContext value={null}>
                <LocationBoxes
                    ref={boxes}
                    value={value}
                    precision={places}
                    text={text}
                    disabled={disabled}
                    readOnly={readOnly}
                    invalid={givenInvalid}
                    required={givenRequired}
                    latId={latId}
                    placeholder={placeholder}
                    describedBy={describedBy}
                    onValueChange={setValue}
                    onRefusalChange={(message) => onRefusalChange?.(message)}
                    onStatus={onBoxStatus}
                    onFilled={setFilled}
                />
                {!readOnly && (showLocate || showPick || canClear) ? (
                    <div className={LOCATION_FIELD_ACTIONS}>
                        {showLocate ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={disabled}
                                loading={locateLine?.kind === 'busy'}
                                onClick={locateNow}
                            >
                                <LocateIcon data-icon="inline-start" />
                                {text.locationFieldLocate}
                            </Button>
                        ) : null}
                        {showPick ? (
                            <Button
                                ref={pickButton}
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-haspopup="dialog"
                                disabled={disabled}
                                onClick={openDialog}
                            >
                                <MapIcon data-icon="inline-start" />
                                {text.locationFieldPickOnMap}
                            </Button>
                        ) : null}
                        {canClear ? (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={clearName}
                                disabled={disabled}
                                onClick={clearNow}
                            >
                                <XIcon data-icon="inline-start" />
                                {text.locationFieldClear}
                            </Button>
                        ) : null}
                    </div>
                ) : null}
                {hasStatus ? (
                    <div id={statusId} className="grid gap-1">
                        {boxLines.map((line) => (
                            <p
                                key={line}
                                data-slot="location-field-status"
                                className={LOCATION_FIELD_STATUS}
                            >
                                {line}
                            </p>
                        ))}
                        {locateLine?.kind === 'busy' ? (
                            <p data-slot="location-field-status" className={LOCATION_FIELD_STATUS}>
                                {text.locationFieldLocating}
                            </p>
                        ) : locateLine?.kind === 'found' ? (
                            <p data-slot="location-field-status" className={LOCATION_FIELD_STATUS}>
                                <CheckIcon className={LOCATION_FIELD_STATUS_ICON} />
                                <span>{locateLine.text}</span>
                            </p>
                        ) : locateLine?.kind === 'failed' ? (
                            <p
                                data-slot="location-field-status"
                                className={cn(LOCATION_FIELD_STATUS, LOCATION_FIELD_STATUS_ERROR)}
                            >
                                <CircleAlertIcon className={LOCATION_FIELD_STATUS_ICON} />
                                <span>
                                    <span>{locateLine.first}</span> <span>{locateLine.second}</span>
                                </span>
                            </p>
                        ) : null}
                    </div>
                ) : null}
                {hasMap && mapLayout === 'inline' ? (
                    <div data-slot="location-field-map" className={LOCATION_FIELD_MAP}>
                        <MapDrawn
                            map={map}
                            value={value}
                            update={setFromMap}
                            disabled={locked}
                            readOnly={readOnly}
                            layout="inline"
                            label={labelText}
                        />
                    </div>
                ) : null}
                <span role="status" aria-live="polite" className="sr-only">
                    {announcement}
                </span>
                {name !== undefined ? (
                    <>
                        <input
                            ref={hiddenLat}
                            type="hidden"
                            name={`${name}[lat]`}
                            form={form}
                            value={posted(value, 'lat')}
                            disabled={disabled || undefined}
                        />
                        <input
                            ref={hiddenLng}
                            type="hidden"
                            name={`${name}[lng]`}
                            form={form}
                            value={posted(value, 'lng')}
                            disabled={disabled || undefined}
                        />
                    </>
                ) : null}
                {showPick ? (
                    <Dialog
                        open={open}
                        onOpenChange={setOpen}
                        size="lg"
                        title={labelText || text.locationFieldPickOnMap}
                        sheet={narrow}
                        onCloseAutoFocus={returnFocus}
                        footer={
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className={narrow ? LOCATION_FIELD_SHEET_BUTTON : undefined}
                                    onClick={() => setOpen(false)}
                                >
                                    {text.cancel}
                                </Button>
                                <Button
                                    type="button"
                                    className={narrow ? LOCATION_FIELD_SHEET_BUTTON : undefined}
                                    disabled={!canApply}
                                    onClick={apply}
                                >
                                    {text.locationFieldApply}
                                </Button>
                            </>
                        }
                    >
                        <div
                            data-slot="location-field-dialog"
                            className={LOCATION_FIELD_DIALOG_BODY}
                        >
                            <LocationBoxes
                                ref={draftBoxes}
                                value={draft}
                                precision={places}
                                text={text}
                                disabled={false}
                                readOnly={false}
                                invalid={false}
                                placeholder={placeholder}
                                describedBy={draftDescribedBy}
                                onValueChange={setDraftState}
                                onRefusalChange={onDraftRefusal}
                                onStatus={onDraftStatus}
                                onFilled={setDraftFilled}
                            />
                            {draftRefusal ? (
                                <p id={draftErrorId} className={LOCATION_FIELD_DIALOG_ERROR}>
                                    {draftRefusal}
                                </p>
                            ) : null}
                            {draftLines.length > 0 ? (
                                <div id={draftStatusId} className="grid gap-1">
                                    {draftLines.map((line) => (
                                        <p key={line} className={LOCATION_FIELD_STATUS}>
                                            {line}
                                        </p>
                                    ))}
                                </div>
                            ) : null}
                            <span role="status" aria-live="polite" className="sr-only">
                                {draftAnnouncement}
                            </span>
                            <MapDrawn
                                map={map}
                                value={draft}
                                update={setDraft}
                                disabled={false}
                                readOnly={false}
                                layout="dialog"
                                label={labelText}
                            />
                        </div>
                    </Dialog>
                ) : null}
            </FormFieldContext>
        </div>
    );
}
