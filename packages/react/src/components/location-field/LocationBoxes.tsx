import {
    coordinateInRange,
    formatCoordinate,
    formatLabel,
    holdableLocation,
    parseCoordinate,
    parseCoordinatePair,
    roundTypedCoordinate,
    type CoordinateAxis,
    type CoordinateReading,
    type LocationFieldLabels,
    type LocationPoint,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useImperativeHandle,
    useRef,
    useState,
    type ClipboardEvent,
    type FocusEvent,
    type KeyboardEvent,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import {
    LOCATION_FIELD_ADORNMENT,
    LOCATION_FIELD_BOX,
    LOCATION_FIELD_BOX_READONLY,
    LOCATION_FIELD_INPUT,
    LOCATION_FIELD_ROW,
} from './locationFieldClasses';

/** What the host reaches through the boxes' `ref`. */
export interface LocationBoxesHandle {
    /** Moves the focus to the latitude input. */
    focus(): void;
    /** Empties both boxes and drops a refusal. */
    clear(): void;
    /**
     * Reads the boxes as Enter does and returns the point they hold, `null` when both are empty, or
     * `undefined` when they refuse: the map dialog's Apply calls it, as a press takes no focus.
     */
    commit(): LocationPoint | null | undefined;
}

interface LocationBoxesProps {
    /** The point the boxes show; anything that is not a holdable point shows empty boxes. */
    value: LocationPoint | null | undefined;
    /** Decimal places written, already held to 0..8. */
    precision: number;
    /** The family's labels, the caller's `labels` laid over them. */
    text: LocationFieldLabels;
    disabled: boolean;
    readOnly: boolean;
    /** Draws both boxes invalid, the caller's `aria-invalid`, while no refusal of theirs stands. */
    invalid: boolean;
    /** Puts `aria-required` on both inputs. */
    required?: boolean;
    /** The latitude input's `id`, so that a label pointing at the field focuses it. */
    latId?: string;
    placeholder?: { lat?: string; lng?: string };
    /** Ids handed to both inputs' `aria-describedby`. */
    describedBy?: string;
    onValueChange: (value: LocationPoint | null) => void;
    onRefusalChange: (message: string | null) => void;
    /** The lines that say what the last commit did (a paste, a rounding), `[]` on the next edit. */
    onStatus: (lines: string[]) => void;
    /** Whether either box holds text, said at once and on every change. */
    onFilled?: (filled: boolean) => void;
    ref?: Ref<LocationBoxesHandle>;
}

const AXES: CoordinateAxis[] = ['lat', 'lng'];

const held = (value: LocationPoint | null | undefined): LocationPoint | null =>
    holdableLocation(value) ? value : null;
const same = (a: LocationPoint | null, b: LocationPoint | null) =>
    a === b || (a !== null && b !== null && a.lat === b.lat && a.lng === b.lng);

/**
 * The location field's two boxes, latitude and longitude, private to the family: the field draws
 * them under its label and its map dialog draws a second pair bound to the draft. They read what
 * is typed, refuse what they cannot hold, round to `precision`, take a pasted pair into both and
 * write a point always; the host draws the refusal's message and the status lines they report.
 *
 * Only an edit writes: a blur or an Enter after text was typed reads both boxes. With one box
 * read and the other empty, a Tab to the other box refuses nothing, while Enter, or focus leaving
 * the two boxes, refuses with `locationFieldBoth` on the empty one. A value from the parent is
 * shown at once over typed text, but for the echo of the boxes' own last write.
 */
export function LocationBoxes({
    value,
    precision,
    text: words,
    disabled,
    readOnly,
    invalid,
    required = false,
    latId,
    placeholder,
    describedBy,
    onValueChange,
    onRefusalChange,
    onStatus,
    onFilled,
    ref,
}: LocationBoxesProps) {
    const writtenOf = (point: LocationPoint | null | undefined, axis: CoordinateAxis): string => {
        const kept = held(point);
        return kept ? formatCoordinate(kept[axis], precision) : '';
    };
    const [text, setText] = useState<Record<CoordinateAxis, string>>(() => ({
        lat: writtenOf(value, 'lat'),
        lng: writtenOf(value, 'lng'),
    }));
    // Read and written in handlers, in the same task, so they are refs and not state.
    const typed = useRef(text);
    const dirty = useRef(false);
    const lastWritten = useRef<{ value: LocationPoint | null } | null>(null);
    const refusalRef = useRef<{ axis: CoordinateAxis; message: string } | null>(null);
    const [refusal, setRefusal] = useState<{ axis: CoordinateAxis; message: string } | null>(null);
    const row = useRef<HTMLDivElement>(null);
    const inputs = useRef<Record<CoordinateAxis, HTMLInputElement | null>>({
        lat: null,
        lng: null,
    });
    const ids = {
        lat: { name: useId(), unit: useId() },
        lng: { name: useId(), unit: useId() },
    };

    function show(next: Record<CoordinateAxis, string>): void {
        typed.current = next;
        setText(next);
    }

    function refuse(next: { axis: CoordinateAxis; message: string } | null): void {
        // Set at once, not after a render: the submit an Enter starts reads it in the same task.
        for (const axis of AXES) {
            inputs.current[axis]?.setCustomValidity(next?.axis === axis ? next.message : '');
        }
        const before = refusalRef.current;
        if (before?.message === next?.message && before?.axis === next?.axis) return;
        refusalRef.current = next;
        setRefusal(next);
        if ((before?.message ?? null) !== (next?.message ?? null)) {
            onRefusalChange(next?.message ?? null);
        }
    }

    const shown = held(value);
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        const echo = lastWritten.current !== null && same(shown, lastWritten.current.value);
        lastWritten.current = null;
        if (refusalRef.current || (dirty.current && !echo)) {
            dirty.current = false;
            refuse(null);
        } else if (dirty.current) {
            return;
        }
        show({ lat: writtenOf(shown, 'lat'), lng: writtenOf(shown, 'lng') });
        // Keyed on the two numbers, as the Vue twin watches the held point.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shown?.lat, shown?.lng, shown === null]);

    const filled = text.lat !== '' || text.lng !== '';
    useEffect(() => {
        onFilled?.(filled);
    }, [filled, onFilled]);

    useEffect(
        () => () => {
            if (refusalRef.current) onRefusalChange(null);
        },
        // Once, on unmount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    function exampleOf(axis: CoordinateAxis): string {
        return placeholder?.[axis] || '12.5';
    }

    function refusalOf(axis: CoordinateAxis, reading: CoordinateReading): string | null {
        if (reading.kind === 'unreadable') {
            return formatLabel(words.locationFieldUnreadable, { example: exampleOf(axis) });
        }
        if (reading.kind === 'number' && !coordinateInRange(axis, reading.value)) {
            return axis === 'lat'
                ? words.locationFieldLatitudeRange
                : words.locationFieldLongitudeRange;
        }
        return null;
    }

    function setValue(next: LocationPoint | null): void {
        if (same(held(value), next)) return;
        lastWritten.current = { value: next };
        onValueChange(next);
    }

    function commit(
        from: CoordinateAxis,
        leaving: boolean,
        pasted = false,
    ): LocationPoint | null | undefined {
        if (!dirty.current || readOnly) return held(value);
        const now = typed.current;
        const readings = { lat: parseCoordinate(now.lat), lng: parseCoordinate(now.lng) };
        for (const axis of from === 'lat' ? AXES : [...AXES].reverse()) {
            const message = refusalOf(axis, readings[axis]);
            if (message) {
                refuse({ axis, message });
                if (pasted) onStatus([words.locationFieldPasted]);
                return undefined;
            }
        }
        const { lat, lng } = readings;
        if (lat.kind === 'empty' && lng.kind === 'empty') {
            dirty.current = false;
            show({ lat: '', lng: '' });
            refuse(null);
            setValue(null);
            return null;
        }
        if (lat.kind !== 'number' || lng.kind !== 'number') {
            if (!leaving) return undefined;
            refuse({
                axis: lat.kind === 'empty' ? 'lat' : 'lng',
                message: words.locationFieldBoth,
            });
            return undefined;
        }
        dirty.current = false;
        refuse(null);
        const lines: string[] = [];
        if (pasted) lines.push(words.locationFieldPasted);
        const roundedAxis = AXES.find(
            (axis) => (readings[axis] as { decimals: number }).decimals > precision,
        );
        if (roundedAxis) {
            lines.push(
                formatLabel(words.locationFieldRounded, {
                    precision,
                    typed: now[roundedAxis].trim(),
                }),
            );
        }
        const next = {
            // Rounded on the digits as typed, so the rounding line's typed text and its result agree.
            lat: roundTypedCoordinate(now.lat, precision) ?? lat.value,
            lng: roundTypedCoordinate(now.lng, precision) ?? lng.value,
        };
        show({
            lat: formatCoordinate(next.lat, precision),
            lng: formatCoordinate(next.lng, precision),
        });
        onStatus(lines);
        setValue(next);
        return next;
    }

    function onInput(axis: CoordinateAxis, given: string): void {
        show({ ...typed.current, [axis]: given });
        dirty.current = true;
        // A keystroke ends the echo: a parent value that arrives after it is the parent's, even
        // when it equals the boxes' last write, and it is shown over the typed text.
        lastWritten.current = null;
        refuse(null);
        onStatus([]);
    }

    function onBlur(axis: CoordinateAxis, event: FocusEvent<HTMLInputElement>): void {
        const next = event.relatedTarget as Node | null;
        commit(axis, !(next && row.current?.contains(next)));
    }

    function onKeyDown(axis: CoordinateAxis, event: KeyboardEvent<HTMLInputElement>): void {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) commit(axis, true);
    }

    function onPaste(axis: CoordinateAxis, event: ClipboardEvent<HTMLInputElement>): void {
        if (readOnly || disabled) return;
        const pair = parseCoordinatePair(event.clipboardData?.getData('text') ?? '');
        if (!pair) return;
        event.preventDefault();
        show({ lat: pair[0], lng: pair[1] });
        dirty.current = true;
        refuse(null);
        commit(axis, true, true);
    }

    useImperativeHandle(ref, () => ({
        focus: () => inputs.current.lat?.focus(),
        clear: () => {
            dirty.current = false;
            show({ lat: '', lng: '' });
            refuse(null);
            onStatus([]);
        },
        commit: () => commit('lat', true),
    }));

    // A refusal of the boxes' own wins over the given `aria-invalid`, which a `FormField` sets when
    // its error is that refusal: the edge goes on the box the refusal is about, never on both.
    const invalidOn = (axis: CoordinateAxis) => (refusal ? refusal.axis === axis : invalid);

    return (
        <div ref={row} data-slot="location-field-row" className={LOCATION_FIELD_ROW}>
            {AXES.map((axis) => {
                const name =
                    axis === 'lat' ? words.locationFieldLatitude : words.locationFieldLongitude;
                const short =
                    axis === 'lat'
                        ? words.locationFieldLatitudeShort
                        : words.locationFieldLongitudeShort;
                return (
                    <div
                        key={axis}
                        data-slot="location-field-box"
                        data-axis={axis}
                        aria-invalid={invalidOn(axis) ? 'true' : undefined}
                        className={cn(LOCATION_FIELD_BOX, readOnly && LOCATION_FIELD_BOX_READONLY)}
                    >
                        <span aria-hidden="true" className={LOCATION_FIELD_ADORNMENT}>
                            {short}
                        </span>
                        <input
                            ref={(element) => {
                                inputs.current[axis] = element;
                            }}
                            id={axis === 'lat' ? latId : undefined}
                            data-slot="location-field-input"
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            value={text[axis]}
                            placeholder={placeholder?.[axis]}
                            disabled={disabled || undefined}
                            readOnly={readOnly || undefined}
                            aria-labelledby={`${ids[axis].name} ${ids[axis].unit}`}
                            aria-describedby={describedBy}
                            aria-required={required ? 'true' : undefined}
                            aria-invalid={invalidOn(axis) ? 'true' : undefined}
                            className={LOCATION_FIELD_INPUT}
                            onChange={(event) => onInput(axis, event.target.value)}
                            onBlur={(event) => onBlur(axis, event)}
                            onKeyDown={(event) => onKeyDown(axis, event)}
                            onPaste={(event) => onPaste(axis, event)}
                        />
                        <span aria-hidden="true" className={LOCATION_FIELD_ADORNMENT}>
                            °
                        </span>
                        <span id={ids[axis].name} className="sr-only">
                            {name}
                        </span>
                        <span id={ids[axis].unit} className="sr-only">
                            {words.locationFieldUnit}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}
