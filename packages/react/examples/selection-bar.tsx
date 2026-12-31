import { Button, CheckboxField, SelectionBar, type RowMenuAction } from '@noix-dev/brix-react';
import { useRef, useState } from 'react';

const jobs = ['Courier bike', 'City bike', 'Cargo bike'];

export function Example() {
    const [chosen, setChosen] = useState([jobs[0]!]);
    const list = useRef<HTMLDivElement>(null);
    const actions: RowMenuAction[] = [
        { label: 'Print job cards', handler: () => {} },
        { label: 'Delete', danger: true, handler: () => setChosen([]) },
    ];

    const toggle = (job: string) =>
        setChosen(jobs.filter((name) => chosen.includes(name) !== (name === job)));

    return (
        <>
            <SelectionBar
                count={chosen.length}
                actions={actions}
                returnFocus={list}
                onClear={() => setChosen([])}
                onSelectAll={() => setChosen(jobs)}
            >
                <Button>New job</Button>
            </SelectionBar>
            <div ref={list}>
                {jobs.map((job) => (
                    <CheckboxField
                        key={job}
                        label={job}
                        value={chosen.includes(job)}
                        onValueChange={() => toggle(job)}
                    />
                ))}
            </div>
        </>
    );
}
