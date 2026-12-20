import { useState } from 'react';
import {
    Button,
    ContextMenu,
    Dropdown,
    PortalTargetProvider,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    TimePicker,
    type DropdownItem,
    type PortalRotation,
} from '@noix-dev/brix-react';
import { DatePicker } from '@noix-dev/brix-react/date-picker';

const TURNS: PortalRotation[] = [0, 90, 180, 270];

/**
 * The booking screen of a kiosk mounted on its side, as a box turned by a quarter turn. Its
 * overlays go to `#turned-kiosk-target`, a frame inside the turned box, and the provider says how
 * far that frame is turned, so the select list, the date and time pickers' panels, the menu and
 * the context menu open beside their controls as the box sees them. Private to the playground.
 */
export function TurnedKiosk() {
    const [turn, setTurn] = useState<PortalRotation>(90);
    const [bench, setBench] = useState('2');
    const [day, setDay] = useState('');
    const [time, setTime] = useState('');
    const [status, setStatus] = useState('Not booked');
    const items: DropdownItem[] = [
        { kind: 'action', label: 'Book the slot', handler: () => setStatus('Booked') },
        { kind: 'action', label: 'Clear the form', handler: () => setStatus('Not booked') },
    ];
    const cardMenu = [
        { label: 'Call the mechanic', handler: () => setStatus('Mechanic called') },
        { label: 'Print a ticket', handler: () => setStatus('Ticket printed') },
    ];

    return (
        <PortalTargetProvider target="#turned-kiosk-target" rotation={turn}>
            <div className="grid gap-3">
                <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Turn the kiosk"
                >
                    {TURNS.map((value) => (
                        <Button
                            key={value}
                            size="sm"
                            variant={turn === value ? 'default' : 'outline'}
                            aria-pressed={turn === value}
                            data-testid={`turned-kiosk-${value}`}
                            onClick={() => setTurn(value)}
                        >
                            {value}°
                        </Button>
                    ))}
                </div>
                <div className="flex min-h-[34rem] items-center justify-center">
                    <div
                        data-testid="turned-kiosk"
                        className="border-border bg-card grid w-[26rem] gap-3 rounded-lg border p-4"
                        style={{ transform: `rotate(${turn}deg)` }}
                    >
                        <p className="text-sm font-medium">Book a repair slot</p>
                        <div className="flex flex-wrap items-center gap-2">
                            <Select value={bench} onValueChange={setBench}>
                                <SelectTrigger aria-label="Bench" className="w-32">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">Bench 1</SelectItem>
                                    <SelectItem value="2">Bench 2</SelectItem>
                                    <SelectItem value="3">Bench 3</SelectItem>
                                </SelectContent>
                            </Select>
                            <Dropdown label="Booking" items={items} />
                        </div>
                        <DatePicker value={day} onValueChange={setDay} aria-label="Day" />
                        <TimePicker value={time} onValueChange={setTime} label="Time" />
                        <ContextMenu actions={cardMenu}>
                            <div
                                data-testid="turned-kiosk-card"
                                tabIndex={0}
                                className="border-border focus-visible:ring-ring focus-visible:ring-offset-background rounded-md border border-dashed p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            >
                                Right-click for the bench tools. Status:{' '}
                                <b className="text-foreground">{status}</b>
                            </div>
                        </ContextMenu>
                        <div id="turned-kiosk-target" data-testid="turned-kiosk-target" />
                    </div>
                </div>
            </div>
        </PortalTargetProvider>
    );
}
