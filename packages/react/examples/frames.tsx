import { FrameCentred, FrameInspector, FrameListDetail } from '@noix-dev/brix-react';
import { useState } from 'react';

const jobs = ['W-1042 · Drivetrain overhaul', 'W-1043 · Wheel build'];

export function Example() {
    const [chosen, setChosen] = useState<string | null>(null);
    const [details, setDetails] = useState(false);
    return (
        <>
            <FrameCentred bar="Cycle Workshop" footer="Open Monday to Saturday">
                <p>Three repair jobs are open.</p>
            </FrameCentred>
            <FrameListDetail
                open={chosen !== null}
                listLabel="Repair jobs"
                detailLabel={chosen ?? undefined}
                onBack={() => setChosen(null)}
                list={jobs.map((job) => (
                    <button key={job} type="button" onClick={() => setChosen(job)}>
                        {job}
                    </button>
                ))}
                detail={<p>{chosen} is on the bench.</p>}
            />
            <FrameInspector
                open={details}
                onOpenChange={setDetails}
                panelTitle="Chain, 11-speed"
                panel={<p>Fourteen on the shelf.</p>}
            >
                <button type="button" aria-expanded={details} onClick={() => setDetails(!details)}>
                    Details
                </button>
            </FrameInspector>
        </>
    );
}
