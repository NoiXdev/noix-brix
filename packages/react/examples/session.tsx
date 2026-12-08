import {
    createSessionMonitor,
    IdleTimer,
    SessionDialogs,
    useSessionMonitor,
} from '@noix-dev/brix-react';
import { useEffect } from 'react';

// The three requests are the application's own; each one here stands in for a call to the server.
const session = createSessionMonitor({
    storageKey: 'workshop.session',
    keepAlive: async () => 30,
    logout: async () => {},
    signInAgain: () => {},
});

export function Example() {
    const { phase, reason, remainingMs } = useSessionMonitor(session);
    useEffect(() => {
        session.start(30);
        return () => session.stop();
    }, []);
    return (
        <>
            <IdleTimer remainingMs={remainingMs} />
            <SessionDialogs
                phase={phase}
                remainingMs={remainingMs}
                reason={reason}
                onStay={() => session.stayLoggedIn()}
                onLogout={() => session.logoutNow()}
                onSignIn={() => session.signInAgain()}
            />
        </>
    );
}
