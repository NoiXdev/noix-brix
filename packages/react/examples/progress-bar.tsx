import { Card, CardContent, ProgressBar } from '@noix-dev/brix-react';

export function Example() {
    return (
        <Card>
            <CardContent>
                <ProgressBar
                    label="Uploading photos for job 1042"
                    value={31}
                    readout="9.6 MB of 31 MB"
                    share="31%"
                    detail="rear-hub-close-up.jpg"
                />
                <ProgressBar label="Importing the parts catalogue" readout="Reading the file…" />
                <ProgressBar label="Backing up the job archive" value={100} tone="success" />
            </CardContent>
        </Card>
    );
}
