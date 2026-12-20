import { useState } from 'react';
import {
    Button,
    FormField,
    LocationField,
    type LocationFieldMapSlotProps,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

type Point = { lat: number; lng: number } | null;

/** Two places of the workshop, which the stand-in map panel offers in place of a map. */
const PLACES = [
    { name: 'Workshop door', point: { lat: 50.937531, lng: 6.960279 } },
    { name: 'Supplier depot', point: { lat: 50.9413, lng: 6.9583 } },
];

const place = (value: Point) => (value === null ? 'empty' : `${value.lat}, ${value.lng}`);

/** The stand-in map panel: two buttons that set a place. */
function StandIn({ update, disabled }: LocationFieldMapSlotProps) {
    return (
        <div className="flex flex-wrap gap-2">
            {PLACES.map((entry) => (
                <Button
                    key={entry.name}
                    type="button"
                    variant="outline"
                    disabled={disabled}
                    onClick={() => update(entry.point)}
                >
                    {entry.name}
                </Button>
            ))}
        </div>
    );
}

export function LocationFieldView() {
    const [pickUp, setPickUp] = useState<Point>({ lat: 50.937531, lng: 6.960279 });
    const [pickUpRefusal, setPickUpRefusal] = useState<string | null>(null);
    const [dropOff, setDropOff] = useState<Point>(null);

    const [refused, setRefused] = useState<Point>(null);
    const [refusedRefusal, setRefusedRefusal] = useState<string | null>(null);
    const [rounded, setRounded] = useState<Point>(null);

    const [located, setLocated] = useState<Point>(null);
    const [locatedRefusal, setLocatedRefusal] = useState<string | null>(null);
    const [locateError, setLocateError] = useState('none');

    const [picked, setPicked] = useState<Point>(null);
    const [inline, setInline] = useState<Point>({ lat: 50.9413, lng: 6.9583 });

    const [booked, setBooked] = useState<Point>({ lat: 50.937531, lng: 6.960279 });
    const [bookedRefusal, setBookedRefusal] = useState<string | null>(null);
    const [saved, setSaved] = useState('none yet');

    return (
        <FamilyPage
            family="location-field"
            crumb="Controls · Location field"
            title="Location field"
            lead="Two typed boxes for a place's latitude and longitude in decimal degrees, usable with no
              map at all. A comma reads as a decimal mark, a pasted pair fills both boxes, and the
              value is written rounded to a precision once both boxes read and are in range. The
              model is { lat, lng }, or null while the field is empty."
            variants={
                <DemoBlock
                    title="Pick-up and drop-off"
                    note="Type 50,9375 or paste 50.937531, 6.960279 into either box. Leave the boxes, or
                      press Enter, and the point is written. Clear empties both boxes."
                >
                    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                        <FormField label="Pick-up point" error={pickUpRefusal ?? undefined}>
                            {(field) => (
                                <LocationField
                                    {...field.attrs}
                                    value={pickUp}
                                    onValueChange={setPickUp}
                                    onRefusalChange={setPickUpRefusal}
                                />
                            )}
                        </FormField>
                        <FormField label="Drop-off point" optional>
                            {(field) => (
                                <LocationField
                                    {...field.attrs}
                                    value={dropOff}
                                    onValueChange={setDropOff}
                                    placeholder={{ lat: '50.94', lng: '6.96' }}
                                />
                            )}
                        </FormField>
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs">
                        Pick-up point: {place(pickUp)} · Drop-off point: {place(dropOff)}
                    </p>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="Refused and rounded"
                        note="A refusal keeps the text as typed and the value as it was, draws the invalid
                      edge and hands the message to the form field. The rounding is said under the
                      boxes, never silent."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                            <FormField
                                label="Out of range"
                                hint="Try 91 as the latitude."
                                error={refusedRefusal ?? undefined}
                            >
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={refused}
                                        onValueChange={setRefused}
                                        onRefusalChange={setRefusedRefusal}
                                    />
                                )}
                            </FormField>
                            <FormField label="Two decimal places" hint="Try 50.93753.">
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={rounded}
                                        onValueChange={setRounded}
                                        precision={2}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Disabled and read-only"
                        note="Disabled fades the boxes to half; read-only draws a dashed edge and no actions."
                    >
                        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
                            <FormField label="Bench location" disabled>
                                {(field) => <LocationField {...field.attrs} value={pickUp} />}
                            </FormField>
                            <FormField label="Stored location">
                                {(field) => (
                                    <LocationField {...field.attrs} value={pickUp} readOnly />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Use my location"
                        note="Drawn only where the browser offers geolocation in a secure context. A fix
                      fills the boxes and says its accuracy; a failure says why and that typing
                      still works."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Breakdown point" error={locatedRefusal ?? undefined}>
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={located}
                                        onValueChange={setLocated}
                                        locate
                                        onRefusalChange={setLocatedRefusal}
                                        onLocateError={setLocateError}
                                    />
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">
                                Last locate error: {locateError}
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <DemoBlock
                        title="A map the application brings"
                        note="The map render prop is drawn behind Pick on map, in a dialog that edits a
                      draft. This stand-in offers two places instead of a map; Use this location
                      hands the draft back."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Collection point">
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={picked}
                                        onValueChange={setPicked}
                                        map={(props) => <StandIn {...props} />}
                                    />
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">
                                Collection point: {place(picked)}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Inline"
                        note="With mapLayout inline the map is drawn under the boxes, and the two are one
                      value."
                    >
                        <div className="grid max-w-md gap-2">
                            <FormField label="Delivery point">
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={inline}
                                        onValueChange={setInline}
                                        mapLayout="inline"
                                        map={(props) => <StandIn {...props} />}
                                    />
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">
                                Delivery point: {place(inline)}
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A place in a form"
                        note="Enter writes the point, as leaving the boxes does. The hidden inputs post
                      pickup[lat] and pickup[lng]."
                    >
                        <form
                            className="grid max-w-xl gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setSaved(place(booked));
                            }}
                        >
                            <FormField
                                label="Pick-up point"
                                required
                                error={bookedRefusal ?? undefined}
                            >
                                {(field) => (
                                    <LocationField
                                        {...field.attrs}
                                        value={booked}
                                        onValueChange={setBooked}
                                        name="pickup"
                                        onRefusalChange={setBookedRefusal}
                                    />
                                )}
                            </FormField>
                            <div className="flex items-center gap-2">
                                <Button type="submit">Save</Button>
                            </div>
                            <p className="text-muted-foreground text-xs">Last saved: {saved}</p>
                        </form>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { FormField, LocationField } from '@noix-dev/brix-react';

<FormField label="Pick-up point" error={refusal ?? undefined}>
    {(field) => (
        <LocationField {...field.attrs} value={point} onValueChange={setPoint}
            locate onRefusalChange={setRefusal} />
    )}
</FormField>

The value is { lat, lng } in decimal degrees, or null. The reader and the writer are core's
parseCoordinate and formatCoordinate. The map render prop is given value, update, disabled, readOnly, layout and label.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
