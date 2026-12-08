import { parseBuild } from '@noix-dev/brix-core';
import { createUpdateCheck, UpdateNotice } from '@noix-dev/brix-react';
import { useEffect, useSyncExternalStore } from 'react';

const check = createUpdateCheck({
    build: { version: '1.4.2', commit: 'a3f9c21' },
    fetchVersion: async () => parseBuild(await (await fetch('/version.json')).json()),
});

export function Example() {
    const available = useSyncExternalStore(check.subscribe, () => check.available);
    useEffect(() => {
        check.start();
        return () => check.stop();
    }, []);
    return (
        <UpdateNotice
            available={available}
            onReload={() => window.location.reload()}
            onDismiss={() => check.dismiss()}
        />
    );
}
