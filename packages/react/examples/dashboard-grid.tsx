import type { DashboardItem } from '@noix-dev/brix-core';
import { Button, DashboardGrid, StatTile, SwitchField } from '@noix-dev/brix-react';
import { useState } from 'react';

type Widget = DashboardItem & { value: number };

export function Example() {
    const [editing, setEditing] = useState(false);
    const [layout, setLayout] = useState<Widget[]>([
        { id: 'bench', label: 'On the bench', value: 12, x: 0, y: 0, w: 4, h: 2 },
        { id: 'ready', label: 'Ready for pick-up', value: 5, x: 4, y: 0, w: 4, h: 2 },
        { id: 'turnaround', label: 'Average turnaround', value: 3, x: 8, y: 0, w: 4, h: 2 },
    ]);
    const remove = (id: string) => setLayout(layout.filter((widget) => widget.id !== id));

    return (
        <>
            <SwitchField value={editing} onValueChange={setEditing} label="Arrange widgets" />
            <DashboardGrid
                value={layout}
                onValueChange={setLayout}
                editing={editing}
                label="Workshop overview"
                item={(item) => <StatTile label={item.label} value={item.value} />}
                chrome={(item) => (
                    <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Remove ${item.label}`}
                        onClick={() => remove(item.id)}
                    >
                        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M18 6 6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" />
                        </svg>
                    </Button>
                )}
            />
        </>
    );
}
