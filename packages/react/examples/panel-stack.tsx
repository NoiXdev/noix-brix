import {
    Button,
    FormField,
    PanelStack,
    Textarea,
    type PanelStackPanel,
} from '@noix-dev/brix-react';
import { useState } from 'react';

const customers = ['Ida Brandt', 'Otto Lind'];

export function Example() {
    const [notes, setNotes] = useState<PanelStackPanel[]>([]);

    const without = (id: string) => notes.filter((note) => note.id !== id);
    const write = (id: string) => setNotes([...without(id), { id, title: `Note to ${id}` }]);
    // Ask here first when the note has a draft.
    const close = (id: string) => setNotes(without(id));

    return (
        <>
            {customers.map((name) => (
                <Button key={name} onClick={() => write(name)}>
                    Write to {name}
                </Button>
            ))}
            <PanelStack
                panels={notes}
                onClose={close}
                renderPanel={(note) => (
                    <FormField label="Message">
                        {({ id }) => <Textarea id={id} defaultValue={`Dear ${note.id},`} />}
                    </FormField>
                )}
            />
        </>
    );
}
