// The map library's own stylesheet, which comes in with the door, as the location map's does: this
// family module imports it, so an application that does not import the door carries none of it.
// The library's code is loaded with `import()` by the location map's loader, the one module of the
// package that names it.
import 'leaflet/dist/leaflet.css';
import {
    attributionParts,
    formatLabel,
    holdableLocation,
    POINT_MAP_EMPTY_ZOOM,
    POINT_MAP_LABELS,
    POINT_MAP_ONE_ZOOM,
    pointMapFrame,
    subscribeAppearance,
    type AttributionPart,
    type LocationPoint,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CircleAlertIcon, LoaderCircleIcon, MinusIcon, PlusIcon, XIcon } from '../icon';
import {
    LOCATION_MAP,
    LOCATION_MAP_ATTRIBUTION,
    LOCATION_MAP_ATTRIBUTION_LINK,
    LOCATION_MAP_CANVAS,
    LOCATION_MAP_PIN,
    LOCATION_MAP_PIN_HAIRLINE,
    LOCATION_MAP_SPINNER,
    LOCATION_MAP_STATUS,
    LOCATION_MAP_STATUS_ICON,
    LOCATION_MAP_ZOOM,
    LOCATION_MAP_ZOOM_PLATE,
} from '../location-map/locationMapClasses';
import { WHEEL_STEP, type MapStart } from '../location-map/mapDriver';
import { useLeafletMap, type MapCallbacks } from '../location-map/useLeafletMap';
import {
    POINT_MAP_EMPTY,
    POINT_MAP_EMPTY_ICON,
    POINT_MAP_MARKER,
    POINT_MAP_MARKER_FOCUS,
    POINT_MAP_MARKER_OPEN,
    POINT_MAP_MARKERS,
    POINT_MAP_PIN_BODY,
    POINT_MAP_PIN_DOT,
    POINT_MAP_PIN_GLYPH,
    POINT_MAP_PIN_GLYPH_DOT,
    POINT_MAP_POPUP,
    POINT_MAP_POPUP_BODY,
    POINT_MAP_POPUP_CLOSE,
    POINT_MAP_POPUP_DOT,
    POINT_MAP_POPUP_HEAD,
    POINT_MAP_POPUP_STATUS,
    POINT_MAP_POPUP_TITLE,
} from './pointMapClasses';
import { FIT_ROOM, PAN_STEP, POPUP_ROOM, type PointMapPoint } from './pointMapPoint';
import { pointMapTone, type PointMapToneParts } from './pointMapTone';

/**
 * What the caller reaches through `ref`: the Vue family's `defineExpose({ fit })`. Not exported,
 * as the Vue family exports no name for it; a caller types its ref with
 * `ComponentProps<typeof PointMap>['ref']`.
 */
interface PointMapHandle {
    /** Brings every point into view again: the frame the map opened on, from the points as they are now. */
    fit(): void;
}

export type PointMapProps = Omit<
    ComponentProps<'div'>,
    'children' | 'defaultValue' | 'onChange' | 'onSelect' | 'ref' | 'role'
> & {
    /** The places, drawn and reached in this order. */
    points: readonly PointMapPoint[];
    /** The tile template, such as `https://tiles.example/{z}/{x}/{y}.png`. */
    tileUrl: string;
    /** The tile template drawn while the map is in dark mode. */
    tileUrlDark?: string;
    /** The tile provider's credit: text, or parts of text and links. */
    attribution: string | readonly AttributionPart[];
    /** Where a map with no points opens, at zoom 3. */
    center?: LocationPoint;
    /** The farthest the map zooms out; read once, when the map is built. */
    minZoom?: number;
    /** The farthest the map zooms in; read once, when the map is built. */
    maxZoom?: number;
    /** The map's name. */
    label?: string;
    /** What the popup draws under the label and the status, for the point it is open on. */
    popup?: (point: PointMapPoint) => ReactNode;
    /** Called with a point's id as its popup opens, by a press or a key on its marker. */
    onSelect?: (id: string) => void;
    /** Called when the map library or the first tiles could not be loaded. */
    onLoadError?: (error: unknown) => void;
    /** `fit()`, which brings every point into view again. */
    ref?: Ref<PointMapHandle>;
};

const PANS: Record<string, [number, number]> = {
    ArrowUp: [0, -PAN_STEP],
    ArrowDown: [0, PAN_STEP],
    ArrowLeft: [-PAN_STEP, 0],
    ArrowRight: [PAN_STEP, 0],
};

const PIN = 'M15 38C15 38 3 24 3 15a12 12 0 0 1 24 0c0 9-12 23-12 23z';

/** The head of a pin: a glyph per semantic tone, a colour's plain dot, or none's dot. */
function PinHead({ tone }: { tone: PointMapToneParts }) {
    if (tone.name === 'none' || tone.name === 'colour') {
        return (
            <circle
                className={tone.name === 'colour' ? POINT_MAP_PIN_GLYPH_DOT : POINT_MAP_PIN_DOT}
                cx="15"
                cy="15"
                r="4.5"
            />
        );
    }
    return (
        <g strokeLinecap="round" strokeLinejoin="round">
            {tone.name === 'success' ? (
                <path className={POINT_MAP_PIN_GLYPH} d="M10.5 15.2l3 3 6-6.4" />
            ) : tone.name === 'warning' ? (
                <>
                    <path className={POINT_MAP_PIN_GLYPH} d="M15 9.8v5.6" />
                    <circle className={POINT_MAP_PIN_GLYPH_DOT} cx="15" cy="19.2" r="1.4" />
                </>
            ) : tone.name === 'danger' ? (
                <path className={POINT_MAP_PIN_GLYPH} d="M11.4 11.4l7.2 7.2M18.6 11.4l-7.2 7.2" />
            ) : tone.name === 'info' ? (
                <>
                    <circle className={POINT_MAP_PIN_GLYPH_DOT} cx="15" cy="10.8" r="1.4" />
                    <path className={POINT_MAP_PIN_GLYPH} d="M15 14.2v5.4" />
                </>
            ) : (
                <circle className={POINT_MAP_PIN_GLYPH} cx="15" cy="15" r="3.6" />
            )}
        </g>
    );
}

/**
 * A map of many places, each a marker in a state tone or a colour tone, over the application's
 * own tiles. A marker is the location map's pin with its body in the tone's fill and a glyph per
 * semantic tone, so a tone never rests on its colour alone; a press on it, or Enter, opens its
 * popup on `--popover` with the label, the status and what `popup` draws, and calls `onSelect`
 * with the point's id. One popup is open at a time; Escape, its close button or a press on the map
 * closes it.
 *
 * The tiles are always the application's: `tileUrl` (`{z}/{x}/{y}`) and `attribution` are
 * required, as on the location map, and `tileUrlDark` is drawn in dark mode. The map library is
 * the same optional peer, loaded with `import()` in an effect, so a server draws the loading
 * state.
 *
 * The view fits the points on its first draw, with room for a pin above and at the sides, and
 * again only on `fit()` (through `ref`) and on the zoom plate's Show all button, never by itself
 * when `points` changes. One place opens at zoom 15, and no place at `center` and zoom 3. A map whose
 * points arrive after it is built (fetched, say) opens with none, at `center` and zoom 3, and stays
 * there: call `fit()` once they have arrived.
 *
 * Two tab stops: the map box, whose arrows pan the view by 80px and whose plus and minus zoom,
 * and the markers, one stop with a roving `tabIndex` in the order of `points`, entered on the
 * marker focused last, else the first. Their arrows clamp at the ends (ArrowDown and ArrowRight go
 * to the next, ArrowUp and ArrowLeft to the one before), Home and End go to the first and the
 * last, and a marker outside the view is panned into it as it takes the focus. The popup is not
 * modal: Tab from its marker goes into it. The wheel scrolls the page unless Ctrl or Meta is held.
 * Attributes and `className` land on the box, a group whose role description is "map", named by
 * `label` unless the caller gives an `aria-label` and described by the markers' keys.
 */
export function PointMap({
    points,
    tileUrl,
    tileUrlDark,
    attribution,
    center,
    minZoom,
    maxZoom,
    label,
    popup,
    onSelect,
    onLoadError,
    ref,
    className,
    onKeyDown,
    'aria-label': givenLabel,
    'aria-describedby': givenDescribedBy,
    ...rest
}: PointMapProps) {
    const text = useFamilyLabels(POINT_MAP_LABELS);
    const describedId = useId();
    const popupId = useId();
    const shown = points.filter((point) => holdableLocation(point));

    const canvasRef = useRef<HTMLDivElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);
    const markersRef = useRef<HTMLDivElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const [dark, setDark] = useState(false);
    const [active, setActive] = useState<string | null>(null);
    const [open, setOpen] = useState<string | null>(null);

    /** Where the map opens, from the points as they are at the moment it is asked. */
    const frameOf = (now: readonly PointMapPoint[]): Pick<MapStart, 'center' | 'zoom' | 'fit'> => {
        const frame = pointMapFrame(now);
        if (frame.kind === 'bounds') {
            return {
                center: frame.southWest,
                zoom: POINT_MAP_EMPTY_ZOOM,
                fit: { ...frame, ...FIT_ROOM },
            };
        }
        if (frame.kind === 'one') return { center: frame.center, zoom: POINT_MAP_ONE_ZOOM };
        return { center: center ?? { lat: 0, lng: 0 }, zoom: POINT_MAP_EMPTY_ZOOM };
    };

    // Read at the moment they are called, so the map built once always calls the latest.
    const latest = useRef({ onLoadError, close: () => {} });
    const callbacks = useRef<MapCallbacks>({
        press: () => latest.current.close(),
        failed: (error) => latest.current.onLoadError?.(error),
    });
    useEffect(() => {
        latest.current = { onLoadError, close: () => setOpen(null) };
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
                ...frameOf(shown),
                minZoom,
                maxZoom,
                tileUrl: drawnTiles.current,
                movable: true,
            };
        },
        callbacks,
    );
    const ready = state === 'ready';

    // --- The mode and the tiles. ---

    useEffect(() => {
        const read = () => setDark(canvasRef.current?.closest('.dark') != null);
        read();
        return subscribeAppearance(read);
    }, []);
    const tiles = dark && tileUrlDark ? tileUrlDark : tileUrl;
    useEffect(() => {
        // The map was built on the tiles of its own moment; only a later change is handed on.
        if (driver === null || drawnTiles.current === tiles) return;
        drawnTiles.current = tiles;
        again();
        driver.setTiles(tiles);
    }, [driver, tiles, again]);

    // --- Fitting. ---

    const fit = () => {
        if (driver === null) return;
        const frame = frameOf(shown);
        if (frame.fit) driver.fit(frame.fit);
        else driver.show(frame.center, frame.zoom);
    };
    useImperativeHandle(ref, () => ({ fit }));

    // --- The markers. ---

    const ids = shown.map((point) => point.id);
    const stop = active !== null && ids.includes(active) ? active : (ids[0] ?? null);
    const openPoint = shown.find((point) => point.id === open) ?? null;
    // A point that leaves the list takes its popup with it, in the render that sees it go.
    if (open !== null && openPoint === null) setOpen(null);

    void view;
    const placeOf = (point: LocationPoint) => {
        if (driver === null || !ready) return null;
        const at = driver.project(point);
        return { left: `${at.x}px`, top: `${at.y}px` };
    };

    const markerOf = (id: string): HTMLElement | null => {
        const all = markersRef.current?.querySelectorAll<HTMLElement>(
            '[data-slot="point-map-marker"]',
        );
        return [...(all ?? [])].find((element) => element.dataset.id === id) ?? null;
    };

    /** Asked to keep the popup inside the box once it has been drawn. */
    const [keepInside, setKeepInside] = useState(0);
    const openOn = (point: PointMapPoint) => {
        setActive(point.id);
        setOpen(point.id);
        onSelect?.(point.id);
        setKeepInside((count) => count + 1);
    };
    /** Closes the popup; `focus` puts the focus back on its marker. */
    const close = (focus: boolean) => {
        if (open === null) return;
        const id = open;
        setOpen(null);
        if (focus) markerOf(id)?.focus({ preventScroll: true });
    };

    // Pans the map so the open popup lies inside the box, 8px in from its edges.
    useLayoutEffect(() => {
        if (keepInside === 0) return;
        const panel = popupRef.current;
        const element = boxRef.current;
        const point = openPoint;
        if (driver === null || panel === null || element === null || point === null) return;
        const width = element.clientWidth;
        const half = panel.offsetWidth / 2;
        if (width === 0 || half === 0) return;
        const at = driver.project(point);
        const above = panel.offsetHeight + POPUP_ROOM;
        let dx = 0;
        if (at.x - half < 8) dx = at.x - half - 8;
        else if (at.x + half > width - 8) dx = at.x + half - (width - 8);
        const dy = at.y < above ? at.y - above : 0;
        if (dx !== 0 || dy !== 0) driver.panBy(dx, dy);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening
    }, [keepInside]);

    function onMarkerKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
        if (event.key === 'Escape') {
            if (open === null) return;
            event.preventDefault();
            event.stopPropagation();
            close(true);
            return;
        }
        // A held Enter would press the marker again on every repeat; a press opens once.
        if ((event.key === 'Enter' || event.key === ' ') && event.repeat) {
            event.preventDefault();
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const last = shown.length - 1;
        let next: number;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight')
            next = Math.min(index + 1, last);
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft')
            next = Math.max(index - 1, 0);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = last;
        else return;
        event.preventDefault();
        const point = shown[next];
        if (point === undefined || next === index) return;
        setActive(point.id);
        markerOf(point.id)?.focus({ preventScroll: true });
    }

    function onPopupKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        close(true);
    }

    // --- The box's keys and the wheel. ---

    function onBoxKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        // Only the box's own keys: a marker, a zoom button or a link inside it keeps its own.
        if (event.target !== event.currentTarget) return;
        if (driver === null || !ready) return;
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const pan = PANS[event.key];
        if (pan !== undefined) {
            event.preventDefault();
            driver.panBy(pan[0], pan[1]);
        } else if (event.key === '+' || event.key === '=') {
            event.preventDefault();
            driver.zoomIn();
        } else if (event.key === '-' || event.key === '_') {
            event.preventDefault();
            driver.zoomOut();
        }
    }

    // The wheel's listener is the element's own, not React's, because React's is passive and
    // could not keep the page from scrolling while the wheel zooms.
    const wheelState = useRef({ driver, ready, turned: 0 });
    useEffect(() => {
        wheelState.current = { ...wheelState.current, driver, ready };
    });
    useEffect(() => {
        const element = boxRef.current;
        if (element === null) return;
        const onWheel = (event: WheelEvent) => {
            const now = wheelState.current;
            if (now.driver === null || !now.ready) return;
            if (!event.ctrlKey && !event.metaKey) return;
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

    // The box clips, so a browser scrolls it to bring a focused marker that has left the view into
    // sight, and the whole map shifts inside its frame. The map pans the marker into view itself
    // (`reveal`), so any scroll of the box is put straight back.
    useEffect(() => {
        const element = boxRef.current;
        if (element === null) return;
        const unscroll = () => {
            element.scrollLeft = 0;
            element.scrollTop = 0;
        };
        element.addEventListener('scroll', unscroll);
        return () => element.removeEventListener('scroll', unscroll);
    }, []);

    // --- The plate and what the box says. ---

    const canZoomIn = driver?.canZoomIn() ?? false;
    const canZoomOut = driver?.canZoomOut() ?? false;
    const parts = attributionParts(attribution);
    /** A caller's name wins over `label`. */
    const ariaLabel = givenLabel || label || undefined;
    /** A caller's description first, then the map's own. */
    const describedBy = [givenDescribedBy?.trim() ?? '', describedId]
        .filter((id) => id !== '')
        .join(' ');
    const openTone = openPoint ? pointMapTone(openPoint.tone) : null;
    const popupPlace = openPoint ? placeOf(openPoint) : null;
    const titleId = `${popupId}-title`;

    return (
        <div
            {...rest}
            ref={boxRef}
            data-slot="point-map"
            role="group"
            aria-roledescription="map"
            aria-label={ariaLabel}
            aria-describedby={describedBy}
            aria-busy={state === 'loading' ? 'true' : undefined}
            data-state={state}
            tabIndex={ready ? 0 : undefined}
            className={cn(LOCATION_MAP, className)}
            onKeyDown={onBoxKeyDown}
        >
            <div ref={canvasRef} aria-hidden="true" className={LOCATION_MAP_CANVAS} />
            {ready ? (
                <>
                    <div ref={markersRef} className={POINT_MAP_MARKERS}>
                        {shown.map((point, index) => {
                            const place = placeOf(point);
                            if (place === null) return null;
                            const tone = pointMapTone(point.tone);
                            const isOpen = open === point.id;
                            return (
                                <button
                                    key={point.id}
                                    type="button"
                                    data-slot="point-map-marker"
                                    data-id={point.id}
                                    data-tone={tone.name}
                                    aria-label={
                                        point.status
                                            ? formatLabel(text.pointMapMarker, {
                                                  label: point.label,
                                                  status: point.status,
                                              })
                                            : point.label
                                    }
                                    aria-haspopup="dialog"
                                    aria-expanded={isOpen ? 'true' : 'false'}
                                    aria-controls={isOpen ? popupId : undefined}
                                    tabIndex={stop === point.id ? 0 : -1}
                                    className={cn(
                                        POINT_MAP_MARKER,
                                        POINT_MAP_MARKER_FOCUS,
                                        isOpen && POINT_MAP_MARKER_OPEN,
                                    )}
                                    style={{ ...place, ...tone.style }}
                                    onClick={() => openOn(point)}
                                    onFocus={() => {
                                        setActive(point.id);
                                        driver?.reveal(point);
                                    }}
                                    onKeyDown={(event) => onMarkerKeyDown(event, index)}
                                >
                                    <svg
                                        viewBox="0 0 30 40"
                                        aria-hidden="true"
                                        className={LOCATION_MAP_PIN}
                                    >
                                        <path className={LOCATION_MAP_PIN_HAIRLINE} d={PIN} />
                                        <path
                                            className={cn(POINT_MAP_PIN_BODY, tone.fill)}
                                            d={PIN}
                                        />
                                        <PinHead tone={tone} />
                                    </svg>
                                </button>
                            );
                        })}
                    </div>
                    {openPoint && popupPlace && openTone ? (
                        <div
                            id={popupId}
                            ref={popupRef}
                            data-slot="point-map-popup"
                            role="dialog"
                            aria-labelledby={titleId}
                            className={POINT_MAP_POPUP}
                            style={popupPlace}
                            onKeyDown={onPopupKeyDown}
                        >
                            <div className={POINT_MAP_POPUP_HEAD}>
                                <span id={titleId} className={POINT_MAP_POPUP_TITLE}>
                                    {openPoint.label}
                                </span>
                                <button
                                    type="button"
                                    data-slot="point-map-close"
                                    aria-label={text.close}
                                    className={POINT_MAP_POPUP_CLOSE}
                                    onClick={() => close(true)}
                                >
                                    <XIcon />
                                </button>
                            </div>
                            {openPoint.status ? (
                                <span className={POINT_MAP_POPUP_STATUS}>
                                    {openTone.dot ? (
                                        <span
                                            aria-hidden="true"
                                            className={cn(POINT_MAP_POPUP_DOT, openTone.dot)}
                                            style={openTone.style}
                                        />
                                    ) : null}
                                    {openPoint.status}
                                </span>
                            ) : null}
                            {popup ? (
                                <div className={POINT_MAP_POPUP_BODY}>{popup(openPoint)}</div>
                            ) : null}
                        </div>
                    ) : null}
                    {shown.length === 0 ? (
                        <div data-slot="point-map-empty" className={POINT_MAP_EMPTY}>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                className={POINT_MAP_EMPTY_ICON}
                            >
                                <path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" />
                                <circle cx="12" cy="9" r="2.5" />
                            </svg>
                            <span>{text.pointMapEmpty}</span>
                        </div>
                    ) : null}
                    <div className={LOCATION_MAP_ZOOM_PLATE}>
                        <button
                            type="button"
                            data-slot="point-map-zoom"
                            aria-label={text.locationMapZoomIn}
                            aria-disabled={!canZoomIn ? 'true' : undefined}
                            className={LOCATION_MAP_ZOOM}
                            onClick={() => {
                                if (canZoomIn) driver?.zoomIn();
                            }}
                        >
                            <PlusIcon />
                        </button>
                        <button
                            type="button"
                            data-slot="point-map-zoom"
                            aria-label={text.locationMapZoomOut}
                            aria-disabled={!canZoomOut ? 'true' : undefined}
                            className={LOCATION_MAP_ZOOM}
                            onClick={() => {
                                if (canZoomOut) driver?.zoomOut();
                            }}
                        >
                            <MinusIcon />
                        </button>
                        <button
                            type="button"
                            data-slot="point-map-fit"
                            aria-label={text.pointMapFit}
                            className={LOCATION_MAP_ZOOM}
                            onClick={fit}
                        >
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                className="size-4"
                            >
                                <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
                            </svg>
                        </button>
                    </div>
                    {parts.length > 0 ? (
                        <div data-slot="point-map-attribution" className={LOCATION_MAP_ATTRIBUTION}>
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
                <div data-slot="point-map-status" className={LOCATION_MAP_STATUS}>
                    <LoaderCircleIcon className={LOCATION_MAP_SPINNER} />
                    <span>{text.locationMapLoading}</span>
                </div>
            ) : (
                <div data-slot="point-map-status" className={LOCATION_MAP_STATUS}>
                    <CircleAlertIcon className={LOCATION_MAP_STATUS_ICON} />
                    <span>{text.pointMapFailed}</span>
                </div>
            )}
            <span id={describedId} className="sr-only">
                {text.pointMapHint}
            </span>
            <span role="status" aria-live="polite" className="sr-only">
                {state === 'failed' ? text.pointMapFailed : ''}
            </span>
        </div>
    );
}
