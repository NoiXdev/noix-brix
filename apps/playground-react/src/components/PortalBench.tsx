import { useState } from 'react';
import {
    Button,
    Dialog,
    Dropdown,
    PortalTargetProvider,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Tooltip,
    type DropdownItem,
} from '@noix-dev/brix-react';

/**
 * One repair bench whose overlays go where `PortalTargetProvider` says, so the other shells can
 * be looked at in a frame and in place: a dialog, a dropdown menu, a select list and a tooltip.
 * `kind="target"` provides `#portal-bench-target`, the frame drawn under the controls;
 * `kind="in-place"` provides `null`, so every overlay is drawn inside `#portal-bench-in-place`,
 * the frame around the controls. Private to the playground.
 */
export function PortalBench({ kind }: { kind: 'target' | 'in-place' }) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [status, setStatus] = useState('In workshop');
    const items: DropdownItem[] = [
        { kind: 'action', label: 'Mark as ready', handler: () => setStatus('Ready') },
        { kind: 'action', label: 'Order a part', handler: () => setStatus('Waiting for a part') },
    ];
    const inPlace = kind === 'in-place';

    return (
        <PortalTargetProvider target={inPlace ? null : '#portal-bench-target'}>
            <div
                id={inPlace ? 'portal-bench-in-place' : undefined}
                data-testid={inPlace ? 'portal-bench-in-place' : 'portal-bench-target-controls'}
                className={
                    inPlace
                        ? 'border-border relative grid gap-3 rounded-lg border border-dashed p-3'
                        : 'grid gap-3'
                }
            >
                {inPlace && (
                    <p className="text-muted-foreground text-xs">
                        The front bench, where every overlay is drawn in place
                    </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" onClick={() => setDialogOpen(true)}>
                        Show job 1042
                    </Button>
                    <Dialog open={dialogOpen} onOpenChange={setDialogOpen} title="Repair job 1042">
                        New rear tyre and a brake adjustment.
                    </Dialog>
                    <Dropdown label="Job actions" items={items} />
                    <Select defaultValue="28">
                        <SelectTrigger aria-label="Wheel size" className="w-36">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="26">26 inch</SelectItem>
                            <SelectItem value="28">28 inch</SelectItem>
                            <SelectItem value="29">29 inch</SelectItem>
                        </SelectContent>
                    </Select>
                    <Tooltip
                        trigger={<Button variant="outline">Delete</Button>}
                        content="Removes repair job 1042 from the bench"
                    />
                    <p className="text-muted-foreground text-sm">
                        Status: <b className="text-foreground">{status}</b>
                    </p>
                </div>
                {!inPlace && (
                    <div
                        id="portal-bench-target"
                        data-testid="portal-bench-target"
                        className="border-border relative min-h-16 rounded-lg border border-dashed p-3"
                    >
                        <p className="text-muted-foreground text-xs">
                            The back bench, where every overlay above is drawn
                        </p>
                    </div>
                )}
            </div>
        </PortalTargetProvider>
    );
}
