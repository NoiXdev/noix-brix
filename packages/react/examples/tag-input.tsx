import { FormField, TagInput } from '@noix-dev/brix-react';
import { useState } from 'react';

function validate(tag: string): string | undefined {
    return /^[a-z0-9-]+$/.test(tag) ? undefined : 'Tags take lowercase letters, digits and dashes.';
}

export function Example() {
    const [tags, setTags] = useState<string[]>(['booked-online', 'warranty']);
    const [refusal, setRefusal] = useState<string | null>(null);

    return (
        <FormField label="Job tags" error={refusal ?? undefined}>
            {({ attrs }) => (
                <TagInput
                    {...attrs}
                    value={tags}
                    onValueChange={setTags}
                    validate={validate}
                    isLocked={(tag) => tag === 'booked-online'}
                    onRefusalChange={setRefusal}
                />
            )}
        </FormField>
    );
}
