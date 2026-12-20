import { FormField, LocationField, type LocationFieldMapSlotProps } from '@noix-dev/brix-react';
import { LocationMap } from '@noix-dev/brix-react/location-map';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    STAND_IN_ATTRIBUTION,
    STAND_IN_TILES,
    STAND_IN_TILES_DARK,
} from '../fixtures/standInTiles';

type Point = { lat: number; lng: number } | null;

/** The workshop's door, where the maps open. */
const WORKSHOP = { lat: 50.937531, lng: 6.960279 };
/** A tile template no tile can be drawn from, for the failed state. */
const BROKEN_TILES = 'data:image/png;base64,{z}{x}{y}';

const place = (value: Point) => (value === null ? 'empty' : `${value.lat}, ${value.lng}`);

/** The map a field's render prop draws, over the stand-in tiles. */
function FieldMap({
    value,
    update,
    disabled,
    readOnly,
    layout,
    label,
    center,
}: LocationFieldMapSlotProps & { center?: { lat: number; lng: number } }) {
    return (
        <LocationMap
            value={value}
            onValueChange={update}
            tileUrl={STAND_IN_TILES}
            tileUrlDark={STAND_IN_TILES_DARK}
            attribution={STAND_IN_ATTRIBUTION}
            center={center}
            disabled={disabled}
            readOnly={readOnly}
            layout={layout}
            label={label}
        />
    );
}

export function LocationMapView() {
    const [pickUp, setPickUp] = useState<Point>(null);
    const [delivery, setDelivery] = useState<Point>({ lat: 50.9413, lng: 6.9583 });
    const [bare, setBare] = useState<Point>(WORKSHOP);
    const [failure, setFailure] = useState('none');

    return (
        <FamilyPage
            family="location-map"
            crumb="Controls · Location map"
            title="Location map"
            lead="A map that sets a place with a press, a drag of its marker or the arrow keys, over
              tiles the application names. It fills a location field's map slot, behind Pick on
              map or under the boxes. These maps draw stand-in tiles made on the page, so nothing
              is fetched."
            variants={
                <>
                    <DemoBlock
                        title="In the field's dialog"
                        note="Pick on map opens the dialog. Press the map, drag the marker, or focus the map
                      and use the arrows; plus and minus zoom, and the wheel zooms here."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Pick-up point">
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={pickUp}
                                        onValueChange={setPickUp}
                                        map={(props) => <FieldMap {...props} center={WORKSHOP} />}
                                    />
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">
                                Pick-up point: {place(pickUp)}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Under the boxes"
                        note="Inline, the map and the boxes are one value. The wheel scrolls the page; hold
                      Ctrl or Command to zoom."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Delivery point">
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={delivery}
                                        onValueChange={setDelivery}
                                        mapLayout="inline"
                                        map={(props) => <FieldMap {...props} />}
                                    />
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">
                                Delivery point: {place(delivery)}
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Read-only"
                        note="Shows the place and sets nothing: no press, no drag, no keys and no tab stop.
                      The map still pans and zooms."
                    >
                        <LocationMap
                            className="max-w-md"
                            value={WORKSHOP}
                            tileUrl={STAND_IN_TILES}
                            tileUrlDark={STAND_IN_TILES_DARK}
                            attribution={STAND_IN_ATTRIBUTION}
                            label="Workshop"
                            readOnly
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Disabled"
                        note="Fades to half and stops the panning and zooming."
                    >
                        <LocationMap
                            className="max-w-md"
                            value={WORKSHOP}
                            tileUrl={STAND_IN_TILES}
                            tileUrlDark={STAND_IN_TILES_DARK}
                            attribution={STAND_IN_ATTRIBUTION}
                            label="Bench location"
                            disabled
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Tiles that cannot be drawn"
                        note="When no first tile can be drawn the map says so, and the boxes still take the
                      coordinates."
                    >
                        <div className="grid max-w-md gap-2">
                            <LocationMap
                                tileUrl={BROKEN_TILES}
                                attribution={STAND_IN_ATTRIBUTION}
                                label="Unreachable map"
                                onLoadError={() => setFailure('reported')}
                            />
                            <p className="text-muted-foreground text-xs">Load error: {failure}</p>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="On its own"
                    note="Without a field the map keeps a value of its own. The attribution may be
                      parts of text and web links."
                >
                    <div className="grid max-w-md gap-2">
                        <LocationMap
                            value={bare}
                            onValueChange={setBare}
                            tileUrl={STAND_IN_TILES}
                            tileUrlDark={STAND_IN_TILES_DARK}
                            attribution={[
                                { text: 'Stand-in tiles' },
                                {
                                    text: 'about the playground',
                                    href: 'https://example.test/about',
                                },
                            ]}
                            label="Supplier depot"
                        />
                        <p className="text-muted-foreground text-xs">Marker: {place(bare)}</p>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { LocationMap } from '@noix-dev/brix-react/location-map';

<LocationField value={point} onValueChange={setPoint}
    map={({ value, update, disabled, readOnly, layout, label }) => (
        <LocationMap value={value} onValueChange={update}
            tileUrl="https://tiles.example/{z}/{x}/{y}.png"
            attribution="Tiles © Example Maps"
            disabled={disabled} readOnly={readOnly} layout={layout} label={label} />
    )}
/>

The map library is an optional peer: install leaflet. The tiles are always yours.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
