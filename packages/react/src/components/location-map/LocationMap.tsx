// The map library's own stylesheet, which comes in with the door (the approved page's decision 7):
// this family module imports it and no other file does, never `styles.css` or the barrel, so an
// application that does not import the door carries none of it. It sits here rather than in the
// door's `index.ts`, which only re-exports: the packages mark only `.css` files as having side
// effects, so a bundler may skip a re-exporting module and its imports, but never this one, whose
// export is used. The library's code is still loaded with `import()` (`loadMap.ts`).
import 'leaflet/dist/leaflet.css';
import {
    attributionParts,
    formatLabel,
    formatMapPoint,
    holdableLocation,
    holdMapPoint,
    LOCATION_MAP_LABELS,
    stepMapPoint,
    subscribeAppearance,
    type AttributionPart,
    type LocationPoint,
    type MapStep,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useId,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
    type PointerEvent,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { CircleAlertIcon, LoaderCircleIcon, MinusIcon, PlusIcon } from '../icon';
import {
    LOCATION_MAP,
    LOCATION_MAP_ATTRIBUTION,
    LOCATION_MAP_ATTRIBUTION_LINK,
    LOCATION_MAP_CANVAS,
    LOCATION_MAP_CROSS,
    LOCATION_MAP_DISABLED,
    LOCATION_MAP_DRAGGING,
    LOCATION_MAP_EMPTY,
    LOCATION_MAP_INTERACTIVE,
    LOCATION_MAP_MARKER,
    LOCATION_MAP_MARKER_FIXED,
    LOCATION_MAP_MARKER_LIFTED,
    LOCATION_MAP_MARKER_MOVABLE,
    LOCATION_MAP_PIN,
    LOCATION_MAP_PIN_BODY,
    LOCATION_MAP_PIN_DOT,
    LOCATION_MAP_PIN_HAIRLINE,
    LOCATION_MAP_SHADOW,
    LOCATION_MAP_SPINNER,
    LOCATION_MAP_STATUS,
    LOCATION_MAP_STATUS_ICON,
    LOCATION_MAP_ZOOM,
    LOCATION_MAP_ZOOM_PLATE,
} from './locationMapClasses';
import { MARKER_HOLD_MS, MARKER_HOLD_SLOP, SAY_AFTER_MS, WHEEL_STEP } from './mapDriver';
import { useLeafletMap, type MapCallbacks } from './useLeafletMap';

export type LocationMapProps = Omit<
    ComponentProps<'div'>,
    'children' | 'defaultValue' | 'onChange' | 'role'
> & {
    /** The marker's point, `null` while there is none. Leave it out and the map keeps its own. */
    value?: LocationPoint | null;
    /** The point the map starts with while `value` is not given. */
    defaultValue?: LocationPoint | null;
    /** Called with the point a press, the end of a drag or a key set. */
    onValueChange?: (value: LocationPoint) => void;
    /** The tile template, such as `https://tiles.example/{z}/{x}/{y}.png`. */
    tileUrl: string;
    /** The tile template drawn while the map is in dark mode. */
    tileUrlDark?: string;
    /** The tile provider's credit: text, or parts of text and links. */
    attribution: string | readonly AttributionPart[];
    /** Where a map with no point opens; read once, when the map is built. */
    center?: LocationPoint;
    /** The zoom it opens at: 15 on a point, 3 without one, unless given; read once. */
    zoom?: number;
    /** The farthest the map zooms out; read once, when the map is built. */
    minZoom?: number;
    /** The farthest the map zooms in; read once, when the map is built. */
    maxZoom?: number;
    /** The map's name; a `LocationField` hands its own label in. */
    label?: string;
    /** Where the map is drawn: in a dialog the wheel zooms; inline it needs Ctrl or Meta. */
    layout?: 'dialog' | 'inline';
    /** Shows the point and sets nothing. */
    readOnly?: boolean;
    /** Sets nothing, stops panning and zooming, and fades the map, unless `readOnly` is set too. */
    disabled?: boolean;
    /** Called when the map library or the first tiles could not be loaded. */
    onLoadError?: (error: unknown) => void;
};

const STEPS: Record<string, MapStep> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
};

type Press = {
    id: number;
    from: LocationPoint;
    x: number;
    y: number;
    /** The pointer's distance from the pin's tip, kept while it is dragged. */
    dx: number;
    dy: number;
    up: boolean;
    /** Where the drag has taken the point so far. */
    last: LocationPoint | null;
};

/**
 * A map that sets a place by a press, a drag of its marker or the arrow keys, and shows it with a
 * marker; it fills a `LocationField`'s `map` render prop as it is. Its value is `{ lat, lng }` in
 * decimal degrees, or `null` while there is no marker.
 *
 * The tiles are always the application's: `tileUrl` (`{z}/{x}/{y}`) and `attribution` are
 * required, brix names no provider and fetches nothing of its own. `tileUrlDark` is drawn while
 * the map sits in dark mode; without it the same tiles are drawn in both modes. The attribution
 * is text, or parts of text and `http(s)` links, never markup.
 *
 * The map library is an optional peer, loaded with `import()` in an effect, so a server draws the
 * loading state. The map is one tab stop: the arrows move the marker by a twentieth of the view
 * (Shift: a quarter) and pan to keep it in view, plus and minus zoom, Enter with no marker puts
 * one in the middle and Home brings the marker back into view; the library's own keyboard is off.
 * Its place is said once the keys rest. A press on the map sets the point; a mouse or a pen drags
 * the marker at once, a finger after resting on it, and the point is set once, where it is
 * dropped. A point set while nothing is dragged is brought into view. Longitudes are wrapped into
 * -180 to 180, so a place past the date line is set as it is. With `layout="dialog"` the wheel
 * zooms and, with no point yet, a line above the map says how to set one; inline, the wheel
 * scrolls the page unless Ctrl or Meta is held.
 *
 * `readOnly` shows the marker and sets nothing: no press, no drag, no keys, and no tab stop; the
 * map still pans and zooms to look around. `disabled` also stops the panning and zooming and
 * fades the map; beside `readOnly` it is read-only that is drawn, so a field's render prop can
 * hand both on as they are. Attributes and `className` land on the map's box, a group whose role
 * description is "map", named by `label` unless the caller gives an `aria-label`; a caller's
 * `aria-describedby` is kept before the map's own description.
 */
export function LocationMap({
    value: givenValue,
    defaultValue = null,
    onValueChange,
    tileUrl,
    tileUrlDark,
    attribution,
    center,
    zoom,
    minZoom,
    maxZoom,
    label,
    layout = 'inline',
    readOnly = false,
    disabled = false,
    onLoadError,
    className,
    onKeyDown,
    'aria-label': givenLabel,
    'aria-describedby': givenDescribedBy,
    ...rest
}: LocationMapProps) {
    const text = useFamilyLabels(LOCATION_MAP_LABELS);
    const describedId = useId();
    const emptyId = useId();
    const [current, setModel] = useControllableState<LocationPoint | null | undefined>({
        value: givenValue,
        defaultValue,
        latch: true,
    });
    const value = holdableLocation(current) ? current : null;
    const interactive = !readOnly && !disabled;
    /** Disabled and not read-only: a read-only map beside `disabled` is shown, not faded. */
    const off = disabled && !readOnly;

    const canvasRef = useRef<HTMLDivElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const [dark, setDark] = useState(false);

    // Read at the moment they are called, so the map built once always calls the latest.
    const latest = useRef({
        interactive,
        setPoint: (() => {}) as (point: LocationPoint) => void,
        onLoadError,
    });
    const callbacks = useRef<MapCallbacks>({
        press: (point) => {
            if (latest.current.interactive) latest.current.setPoint(point);
        },
        failed: (error) => latest.current.onLoadError?.(error),
    });

    /** The tiles the map draws now, from the moment it is built. */
    const drawnTiles = useRef<string | null>(null);
    const { driver, state, view, again } = useLeafletMap(
        canvasRef,
        boxRef,
        () => {
            const isDark = canvasRef.current?.closest('.dark') != null;
            drawnTiles.current = isDark && tileUrlDark ? tileUrlDark : tileUrl;
            return {
                center: value ?? center ?? { lat: 0, lng: 0 },
                zoom: zoom ?? (value ? 15 : 3),
                minZoom,
                maxZoom,
                tileUrl: drawnTiles.current,
                movable: !off,
            };
        },
        callbacks,
    );
    const ready = state === 'ready';

    // --- The point. ---

    /** Sets a point the map read off its projection: a press, a drop or the middle. */
    function setPoint(point: LocationPoint): void {
        commit(holdMapPoint(point));
    }
    /** Sets a point as it is: an arrow's step is held already, and keeps a typed latitude. */
    function commit(next: LocationPoint): void {
        setModel(next);
        onValueChange?.(next);
    }
    useEffect(() => {
        latest.current = { interactive, setPoint, onLoadError };
    });

    // --- The mode and the tiles. ---

    useEffect(() => {
        const read = () => setDark(canvasRef.current?.closest('.dark') != null);
        read();
        return subscribeAppearance(read);
    }, []);
    const tiles = dark && tileUrlDark ? tileUrlDark : tileUrl;
    useEffect(() => {
        // The map was built on the tiles of its own moment; only a later change is handed on.
        // Other tiles are a first round again, so a map whose tiles failed tries the new ones. A
        // map whose library failed to load has no driver to hand them to and stays failed.
        if (driver === null || drawnTiles.current === tiles) return;
        drawnTiles.current = tiles;
        again();
        driver.setTiles(tiles);
    }, [driver, tiles, again]);

    const builtMovable = useRef<boolean | null>(null);
    useEffect(() => {
        if (driver === null) return;
        if (builtMovable.current === null) {
            builtMovable.current = !off;
            return;
        }
        driver.setMovable(!off);
    }, [driver, off]);

    // --- Dragging the marker. ---

    const press = useRef<Press | null>(null);
    const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [lifted, setLifted] = useState<LocationPoint | null>(null);

    // A point set while nothing is dragged is brought into view: one typed into a box, set by a
    // press or a key, or where the marker was dropped. A press or a drop within 48px of an edge
    // therefore pans the map a little (docs/residuals.md). During a drag only the marker moves.
    const lat = value?.lat;
    const lng = value?.lng;
    const revealed = useRef<string | null>(null);
    useEffect(() => {
        if (driver === null || lat === undefined || lng === undefined) return;
        const at = `${lat},${lng}`;
        if (revealed.current === null) {
            revealed.current = at;
            return;
        }
        if (revealed.current === at) return;
        revealed.current = at;
        if (press.current === null) driver.reveal({ lat, lng });
    }, [driver, lat, lng]);

    function canvasPoint(event: PointerEvent): { x: number; y: number } {
        const rect = canvasRef.current?.getBoundingClientRect();
        return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
    }

    function endPress(): void {
        clearTimeout(holdTimer.current);
        press.current = null;
        setLifted(null);
    }

    function onMarkerDown(event: PointerEvent<HTMLSpanElement>): void {
        if (!interactive || driver === null || value === null || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        const at = canvasPoint(event);
        const tip = driver.project(value);
        const from = value;
        press.current = {
            id: event.pointerId,
            from,
            x: event.clientX,
            y: event.clientY,
            dx: at.x - tip.x,
            dy: at.y - tip.y,
            up: false,
            last: null,
        };
        const lift = () => {
            if (press.current === null) return;
            press.current.up = true;
            setLifted(from);
        };
        clearTimeout(holdTimer.current);
        if (event.pointerType === 'touch') holdTimer.current = setTimeout(lift, MARKER_HOLD_MS);
        else lift();
    }

    function onMarkerMove(event: PointerEvent<HTMLSpanElement>): void {
        const held = press.current;
        if (held === null || event.pointerId !== held.id || driver === null) return;
        if (!held.up) {
            // A finger that moves before it has rested is not picking the marker up.
            if (Math.hypot(event.clientX - held.x, event.clientY - held.y) > MARKER_HOLD_SLOP) {
                endPress();
            }
            return;
        }
        const at = canvasPoint(event);
        const point = driver.unproject(at.x - held.dx, at.y - held.dy);
        held.last = point;
        setLifted(point);
    }

    function onMarkerUp(event: PointerEvent<HTMLSpanElement>): void {
        const held = press.current;
        if (held === null || event.pointerId !== held.id) return;
        const point = held.last;
        endPress();
        if (held.up && point !== null) setPoint(point);
    }

    function onMarkerCancel(event: PointerEvent<HTMLSpanElement>): void {
        const held = press.current;
        if (held === null || event.pointerId !== held.id) return;
        // Nothing was set while the marker was carried, so there is nothing to put back.
        endPress();
    }

    // --- The keys and the wheel. ---

    const [announcement, setAnnouncement] = useState('');
    const sayTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const valueRef = useRef(value);
    useEffect(() => {
        valueRef.current = value;
    });
    useEffect(
        () => () => {
            clearTimeout(sayTimer.current);
            clearTimeout(holdTimer.current);
        },
        [],
    );

    function sayLater(): void {
        clearTimeout(sayTimer.current);
        sayTimer.current = setTimeout(() => {
            const point = valueRef.current;
            if (point === null) return;
            const line = formatLabel(text.locationMapMarkerAt, formatMapPoint(point));
            setAnnouncement((said) => (said === line ? `${line}\u00a0` : line));
        }, SAY_AFTER_MS);
    }

    function onBoxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        // Only the box's own keys: a zoom button or a link inside it keeps its own.
        if (event.target !== event.currentTarget) return;
        if (!interactive || driver === null || !ready) return;
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const step = STEPS[event.key];
        if (step !== undefined) {
            event.preventDefault();
            if (value === null) return;
            const next = stepMapPoint(value, driver.view(), step, event.shiftKey);
            if (next.lat === value.lat && next.lng === value.lng) return;
            commit(next);
            driver.reveal(next);
            sayLater();
        } else if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            driver.zoomIn();
        } else if (event.key === '-' || event.key === '_') {
            event.preventDefault();
            driver.zoomOut();
        } else if (event.key === 'Enter') {
            if (value !== null) return;
            event.preventDefault();
            setPoint(driver.middle());
            sayLater();
        } else if (event.key === 'Home') {
            if (value === null) return;
            event.preventDefault();
            driver.centre(value);
        }
    }

    // The wheel's listener is the element's own, not React's, because React's is passive and
    // could not keep the page from scrolling while the wheel zooms.
    const wheelState = useRef({ driver, off, ready, layout, turned: 0 });
    useEffect(() => {
        wheelState.current = { ...wheelState.current, driver, off, ready, layout };
    });
    useEffect(() => {
        const element = boxRef.current;
        if (element === null) return;
        const onWheel = (event: WheelEvent) => {
            const now = wheelState.current;
            if (now.driver === null || now.off || !now.ready) return;
            if (now.layout !== 'dialog' && !event.ctrlKey && !event.metaKey) return;
            event.preventDefault();
            now.turned += event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY;
            if (now.turned <= -WHEEL_STEP) {
                now.turned = 0;
                now.driver.zoomIn();
            } else if (now.turned >= WHEEL_STEP) {
                now.turned = 0;
                now.driver.zoomOut();
            }
        };
        element.addEventListener('wheel', onWheel, { passive: false });
        return () => element.removeEventListener('wheel', onWheel);
    }, []);

    // --- What is drawn over the map. ---

    void view;
    const shown = lifted ?? value;
    const place =
        shown !== null && driver !== null && ready
            ? (() => {
                  const at = driver.project(shown);
                  return { left: `${at.x}px`, top: `${at.y}px` };
              })()
            : null;
    const canZoomIn = driver?.canZoomIn() ?? false;
    const canZoomOut = driver?.canZoomOut() ?? false;
    // A zoom button at the end of the range stays a tab stop, `aria-disabled`, and refuses its
    // press, so the focus a key press left on it is not dropped; only a disabled map disables it
    // natively.
    const zoomIn = () => {
        if (!off && canZoomIn) driver?.zoomIn();
    };
    const zoomOut = () => {
        if (!off && canZoomOut) driver?.zoomOut();
    };
    const description = interactive
        ? text.locationMapHint
        : value
          ? formatLabel(text.locationMapMarkerAt, formatMapPoint(value))
          : '';
    const parts = attributionParts(attribution);
    const showEmpty = layout === 'dialog' && interactive && value === null;
    /** What the always-present polite region says: the failure, or the marker's place. */
    const spoken = state === 'failed' ? text.locationMapFailed : announcement;
    /** A caller's name wins over `label`. */
    const ariaLabel = givenLabel || label || undefined;
    /** A caller's description (a field's hint and error) first, then the map's own. */
    const describedBy =
        [givenDescribedBy?.trim() ?? '', showEmpty ? emptyId : '', description ? describedId : '']
            .filter((id) => id !== '')
            .join(' ') || undefined;

    return (
        <>
            {showEmpty ? (
                <p id={emptyId} data-slot="location-map-empty" className={LOCATION_MAP_EMPTY}>
                    {text.locationMapEmpty}
                </p>
            ) : null}
            <div
                {...rest}
                ref={boxRef}
                data-slot="location-map"
                role="group"
                aria-roledescription="map"
                aria-label={ariaLabel}
                aria-describedby={describedBy}
                aria-busy={state === 'loading' ? 'true' : undefined}
                aria-disabled={off ? 'true' : undefined}
                data-state={state}
                tabIndex={interactive && ready ? 0 : undefined}
                className={cn(
                    LOCATION_MAP,
                    interactive && LOCATION_MAP_INTERACTIVE,
                    lifted && LOCATION_MAP_DRAGGING,
                    off && LOCATION_MAP_DISABLED,
                    className,
                )}
                onKeyDown={onBoxKeyDown}
            >
                <div ref={canvasRef} aria-hidden="true" className={LOCATION_MAP_CANVAS} />
                {ready ? (
                    <>
                        {lifted && place ? (
                            <>
                                <span
                                    aria-hidden="true"
                                    className={LOCATION_MAP_SHADOW}
                                    style={place}
                                />
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 12 12"
                                    className={LOCATION_MAP_CROSS}
                                    style={place}
                                >
                                    <path d="M6 0v12M0 6h12" />
                                </svg>
                            </>
                        ) : null}
                        {place ? (
                            <span
                                data-slot="location-map-marker"
                                aria-hidden="true"
                                className={cn(
                                    LOCATION_MAP_MARKER,
                                    interactive
                                        ? LOCATION_MAP_MARKER_MOVABLE
                                        : LOCATION_MAP_MARKER_FIXED,
                                    lifted && LOCATION_MAP_MARKER_LIFTED,
                                )}
                                style={place}
                                onPointerDown={onMarkerDown}
                                onPointerMove={onMarkerMove}
                                onPointerUp={onMarkerUp}
                                onPointerCancel={onMarkerCancel}
                            >
                                <svg viewBox="0 0 30 40" className={LOCATION_MAP_PIN}>
                                    <path
                                        className={LOCATION_MAP_PIN_HAIRLINE}
                                        d="M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z"
                                    />
                                    <path
                                        className={LOCATION_MAP_PIN_BODY}
                                        d="M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z"
                                    />
                                    <circle
                                        className={LOCATION_MAP_PIN_DOT}
                                        cx="15"
                                        cy="15"
                                        r="4.5"
                                    />
                                </svg>
                            </span>
                        ) : null}
                        <div className={LOCATION_MAP_ZOOM_PLATE}>
                            <button
                                type="button"
                                data-slot="location-map-zoom"
                                aria-label={text.locationMapZoomIn}
                                disabled={off}
                                aria-disabled={!off && !canZoomIn ? 'true' : undefined}
                                className={LOCATION_MAP_ZOOM}
                                onClick={zoomIn}
                            >
                                <PlusIcon />
                            </button>
                            <button
                                type="button"
                                data-slot="location-map-zoom"
                                aria-label={text.locationMapZoomOut}
                                disabled={off}
                                aria-disabled={!off && !canZoomOut ? 'true' : undefined}
                                className={LOCATION_MAP_ZOOM}
                                onClick={zoomOut}
                            >
                                <MinusIcon />
                            </button>
                        </div>
                        {parts.length > 0 ? (
                            <div
                                data-slot="location-map-attribution"
                                className={LOCATION_MAP_ATTRIBUTION}
                            >
                                {parts.map((part, index) => (
                                    <Fragment key={index}>
                                        {index > 0 ? ' ' : null}
                                        {part.href ? (
                                            <a
                                                href={part.href}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={LOCATION_MAP_ATTRIBUTION_LINK}
                                            >
                                                {part.text}
                                            </a>
                                        ) : (
                                            part.text
                                        )}
                                    </Fragment>
                                ))}
                            </div>
                        ) : null}
                    </>
                ) : state === 'loading' ? (
                    <div data-slot="location-map-status" className={LOCATION_MAP_STATUS}>
                        <LoaderCircleIcon className={LOCATION_MAP_SPINNER} />
                        <span>{text.locationMapLoading}</span>
                    </div>
                ) : (
                    <div data-slot="location-map-status" className={LOCATION_MAP_STATUS}>
                        <CircleAlertIcon className={LOCATION_MAP_STATUS_ICON} />
                        <span>{text.locationMapFailed}</span>
                    </div>
                )}
                {description ? (
                    <span id={describedId} className="sr-only">
                        {description}
                    </span>
                ) : null}
                <span role="status" aria-live="polite" className="sr-only">
                    {spoken}
                </span>
            </div>
        </>
    );
}
