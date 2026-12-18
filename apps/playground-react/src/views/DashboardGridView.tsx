import type { DashboardItem } from '@noix-dev/brix-core';
import { useState } from 'react';
import { DashboardGrid, StatTile } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const LAYOUT: DashboardItem[] = [
    { id: 'bench', label: 'On the bench', x: 0, y: 0, w: 4, h: 2 },
    { id: 'ready', label: 'Ready for pick-up', x: 4, y: 0, w: 4, h: 2 },
    { id: 'turnaround', label: 'Average turnaround', x: 8, y: 0, w: 4, h: 2 },
];

export function DashboardGridView() {
    const [layout, setLayout] = useState(LAYOUT);

    return (
        <FamilyPage
            family="dashboard-grid"
            crumb="Data · Dashboard grid"
            title="Dashboard grid"
            lead="Widgets placed on a column grid with a fixed row height."
            variants={
                <DemoBlock
                    title="The workshop overview"
                    note="The plain view draws nothing of its own."
                >
                    <DashboardGrid
                        value={layout}
                        onValueChange={setLayout}
                        label="Workshop overview"
                        item={(item) => <StatTile label={item.label} value={3} />}
                    />
                </DemoBlock>
            }
            form={
                <DemoBlock title="In a form" note="Edit mode beside the switch that turns it on.">
                    <DashboardGrid
                        value={layout}
                        onValueChange={setLayout}
                        editing
                        label="Workshop overview"
                    />
                </DemoBlock>
            }
        />
    );
}
