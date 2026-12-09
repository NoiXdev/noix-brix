import { CodeSnippet, CopyField } from '@noix-dev/brix-react';

const commands = 'workshop-labels pair "bench-2"\nworkshop-labels print --job 1042';

export function Example() {
    return (
        <>
            <CopyField value="https://workshop.example.test/jobs/1042" label="Copy job link" />
            <CodeSnippet code={commands} />
        </>
    );
}
