import { Button, FormField, TimeZoneSelect } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

/** The workshop's partner shops, in four zones, read on a fixed winter day. */
const shops = [
    'Europe/Berlin',
    'Europe/Lisbon',
    'Europe/London',
    'Europe/Helsinki',
    'America/New_York',
];
const winter = new Date('2026-01-15T12:00:00Z');
const summer = new Date('2026-07-15T12:00:00Z');

export function TimeZoneSelectView() {
    const [any, setAny] = useState<string | null>(null);
    const [shop, setShop] = useState<string | null>('Europe/Lisbon');
    const [inSummer, setInSummer] = useState<string | null>('Europe/Lisbon');
    const [lost, setLost] = useState<string | null>('Atlantis/Harbour');
    const [pickup, setPickup] = useState<string | null>('Europe/Berlin');
    return (
        <FamilyPage
            family="time-zone-select"
            crumb="Controls · Time zone select"
            title="Time zone select"
            lead="A search select of time zones, grouped by region and named by city, each with its
              generic name and its offset now. The device's own zone comes first."
            variants={
                <>
                    <DemoBlock
                        title="Every zone the browser knows"
                        note="Type a city, a name or an offset: +2, UTC-5 and new york all find zones."
                    >
                        <div className="grid max-w-md gap-3">
                            <TimeZoneSelect value={any} onValueChange={setAny} />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A few zones, in winter and in summer"
                        note="The offset is read for a date, so Lisbon is UTC+00:00 in January and UTC+01:00
                      in July."
                    >
                        <div className="grid max-w-md gap-3">
                            <TimeZoneSelect
                                value={shop}
                                onValueChange={setShop}
                                zones={shops}
                                now={winter}
                            />
                            <TimeZoneSelect
                                value={inSummer}
                                onValueChange={setInSummer}
                                zones={shops}
                                now={summer}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="A stored zone the list does not hold"
                    note="Shown as stored and marked unavailable; nothing changes until a zone is picked."
                >
                    <div className="grid max-w-md gap-3">
                        <TimeZoneSelect
                            value={lost}
                            onValueChange={setLost}
                            zones={shops}
                            now={winter}
                        />
                        <TimeZoneSelect value={null} zones={shops} disabled />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock title="In a form" note="The field carries the form field's label.">
                    <form
                        className="grid max-w-sm gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Pick-up time zone">
                            {({ id }) => (
                                <TimeZoneSelect id={id} value={pickup} onValueChange={setPickup} />
                            )}
                        </FormField>
                        <div>
                            <Button type="submit" size="sm">
                                Save
                            </Button>
                        </div>
                    </form>
                </DemoBlock>
            }
        />
    );
}
