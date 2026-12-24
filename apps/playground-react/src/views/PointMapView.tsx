import { PointMap } from '@noix-dev/brix-react/point-map';
import { useRef, useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { need, until } from '../../../playground/src/lib/mediaDrive';
import {
    STAND_IN_ATTRIBUTION,
    STAND_IN_TILES,
    STAND_IN_TILES_DARK,
} from '../fixtures/standInTiles';
import { MARKERS, VANS } from '../fixtures/vans';

/** The workshop's door, where an empty map opens. */
const WORKSHOP = { lat: 50.937531, lng: 6.960279 };
/** A tile template no tile can be drawn from, for the failed state. */
const BROKEN_TILES = 'data:image/png;base64,{z}{x}{y}';

/** What the map's `ref` reaches: `fit()`. */
type MapHandle = { fit(): void };

const popup = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="point-map-popup"]');

/** Van 3's popup, opened by a press on its marker as a reader opens it. */
const openStates: OpenState[] = [
    {
        name: "Van 3's popup open",
        open: async () => {
            if (popup() !== null)
                throw new Error('a popup was already open: a state was left open');
            const marker = need('pm-vans').querySelector<HTMLElement>(
                '[data-slot="point-map-marker"][data-id="van-3"]',
            );
            if (marker === null)
                throw new Error('the map draws no marker for Van 3: it never loaded');
            marker.click();
            if (!(await until(() => popup() !== null))) {
                throw new Error("a press on Van 3's marker did not open its popup");
            }
        },
        close: async () => {
            const open = popup();
            if (open === null) return;
            open.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            if (!(await until(() => popup() === null))) {
                throw new Error('Escape did not close the popup');
            }
        },
    },
];

export function PointMapView() {
    const [chosen, setChosen] = useState('none');
    const [failure, setFailure] = useState('none');
    const map = useRef<MapHandle>(null);

    return (
        <FamilyPage
            family="point-map"
            openStates={openStates}
            crumb="Display · Point map"
            title="Point map"
            lead="A map of many places, each a marker in a state or a colour tone with a popup of its
              own, over tiles the application names. These maps draw stand-in tiles made on the
              page, so nothing is fetched."
            variants={
                <>
                    <DemoBlock
                        title="Five vans and a pick-up point"
                        note="Press a marker, or Tab to the markers and press Enter, to open its popup. The
                      arrows move between the markers in the list's order; Escape closes the
                      popup. The map fits the points once, and again on Show all."
                    >
                        <div className="grid max-w-xl gap-2">
                            <PointMap
                                ref={map}
                                data-testid="pm-vans"
                                label="Vans on the road"
                                tileUrl={STAND_IN_TILES}
                                tileUrlDark={STAND_IN_TILES_DARK}
                                attribution={STAND_IN_ATTRIBUTION}
                                points={VANS}
                                onSelect={setChosen}
                                popup={(point) => (
                                    <>
                                        <span>
                                            {"Job 1047 · cargo bike, at the customer's door"}
                                        </span>
                                        <a href={`#${point.id}`}>{"Open the van's jobs"}</a>
                                    </>
                                )}
                            />
                            <p className="text-muted-foreground text-xs">Chosen: {chosen}</p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The markers"
                        note="Each state tone with its glyph, a colour tone with a plain dot, and a point
                      with no tone, the location map's pin."
                    >
                        <PointMap
                            className="max-w-xl"
                            label="Markers"
                            tileUrl={STAND_IN_TILES}
                            tileUrlDark={STAND_IN_TILES_DARK}
                            attribution={STAND_IN_ATTRIBUTION}
                            points={MARKERS}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="One point"
                        note="Opens at zoom 15, as the location map opens."
                    >
                        <PointMap
                            className="max-w-xl"
                            label="The depot"
                            tileUrl={STAND_IN_TILES}
                            tileUrlDark={STAND_IN_TILES_DARK}
                            attribution={STAND_IN_ATTRIBUTION}
                            points={VANS.slice(4, 5)}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="No points"
                        note="The view at the centre and zoom 3, with a line on an opaque plate."
                    >
                        <PointMap
                            className="max-w-xl"
                            label="No vans"
                            tileUrl={STAND_IN_TILES}
                            tileUrlDark={STAND_IN_TILES_DARK}
                            attribution={STAND_IN_ATTRIBUTION}
                            center={WORKSHOP}
                            points={[]}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Tiles that cannot be drawn"
                        note="When no first tile can be drawn the map says so and reports it."
                    >
                        <div className="grid max-w-xl gap-2">
                            <PointMap
                                tileUrl={BROKEN_TILES}
                                attribution={STAND_IN_ATTRIBUTION}
                                label="Unreachable map"
                                points={VANS}
                                onLoadError={() => setFailure('reported')}
                            />
                            <p className="text-muted-foreground text-xs">Load error: {failure}</p>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Fit from outside"
                    note="The exposed fit() brings every point back."
                >
                    <button
                        type="button"
                        className="text-primary-on-wash text-sm underline"
                        onClick={() => map.current?.fit()}
                    >
                        Show every van
                    </button>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { PointMap } from '@noix-dev/brix-react/point-map';

<PointMap
    label="Vans on the road"
    tileUrl="https://tiles.example/{z}/{x}/{y}.png"
    attribution="Tiles © Example Maps"
    points={vans}
    onSelect={setOpen}
    popup={(point) => <Link to={\`/vans/\${point.id}\`}>Open the van's jobs</Link>}
/>

The map library is an optional peer: install leaflet. The tiles are always yours.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
