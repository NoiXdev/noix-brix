import { useState } from 'react';
import { TimerChip, type TimerChipState } from '@noix-dev/brix-react';

export function Example() {
    const [state, setState] = useState<TimerChipState>('running');
    const [startedAt, setStartedAt] = useState(() => Date.now() - 60 * 60 * 1000);
    const [elapsed, setElapsed] = useState(0);

    const resume = () => {
        setStartedAt(Date.now());
        setState('running');
    };

    return (
        <TimerChip
            state={state}
            startedAt={startedAt}
            elapsed={elapsed}
            label="Job #1042"
            onStart={resume}
            onResume={resume}
            onPause={() => {
                setElapsed((e) => e + Date.now() - startedAt);
                setState('paused');
            }}
            onStop={() => {
                setElapsed(0);
                setState('idle');
            }}
        />
    );
}
