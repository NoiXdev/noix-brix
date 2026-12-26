import { defineWorkflowCatalogue, emptyWorkflow, type WorkflowDocument } from '@noix-dev/brix-core';
import { WorkflowBuilder } from '@noix-dev/brix-react/workflow-builder';
import { useState } from 'react';

// What the workshop does when a repair job is done.
const workshop = defineWorkflowCatalogue({
    triggers: [{ type: 'job.done', label: 'A repair job is marked done' }],
    actions: [
        {
            type: 'text.send',
            label: 'Send a text',
            settings: [{ key: 'message', label: 'Message', type: 'template', required: true }],
        },
        { type: 'mail.send', label: 'Send an email' },
    ],
    fields: [{ key: 'customer.wantsText', label: 'Wants a text', type: 'boolean' }],
});

export function Example() {
    const [workflow, setWorkflow] = useState<WorkflowDocument>({
        ...emptyWorkflow(),
        trigger: { key: 't', kind: 'trigger', type: 'job.done' },
        steps: [{ key: 'text', kind: 'action', type: 'text.send', settings: { message: 'Ready' } }],
    });
    return (
        <>
            <WorkflowBuilder
                value={workflow}
                onValueChange={setWorkflow}
                catalogue={workshop}
                label="Pick-up messages"
            />
            <pre>{JSON.stringify(workflow, null, 2)}</pre>
        </>
    );
}
