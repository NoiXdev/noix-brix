import { useState } from 'react';
import { Button, FormField, Input, RecordAvatar } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { portrait } from '../../../playground/src/lib/sampleImages';

export function RecordAvatarView() {
    const [name, setName] = useState('Noelia Hermann');
    const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]!.toUpperCase())
        .join('');

    return (
        <FamilyPage
            family="record-avatar"
            crumb="Display · Record avatar"
            title="Record avatar"
            lead="The square that opens a record's page: its picture, or its initials on a wash of the
              theme's two accents when it has none. It stands for a record, which is as often a
              customer or a repair job as a person, so it is a rounded square and not a circle."
            variants={
                <DemoBlock
                    title="Initials, and a picture"
                    note="The initials are `--primary-foreground` on a gradient that starts at `--primary`
                      and runs 35% of the way to `--brand-alt`. All the way to the accent would put
                      the ink at 2.3:1 in the dark mode of Noix; at this mix it stays at 4.5:1 or
                      better in every theme and mode."
                >
                    <div className="flex items-center gap-4">
                        <RecordAvatar initials="NH" />
                        <RecordAvatar initials="B" />
                        <RecordAvatar src={portrait} initials="NH" alt="Photo of Noelia Hermann" />
                        <span className="text-muted-foreground text-xs">
                            initials, one letter, picture
                        </span>
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="No picture, an empty one, and a size of your own"
                    note="`null`, `undefined` and the empty string all count as no picture. A caller's
                      `class` replaces the default 44px, as the dense page head does. It is
                      presentational: it takes no focus."
                >
                    <div className="flex items-center gap-4">
                        <RecordAvatar src={null} initials="NH" />
                        <RecordAvatar src="" initials="NH" />
                        <RecordAvatar initials="NH" className="size-8 text-xs" />
                        <RecordAvatar initials="NH" className="size-16 text-xl" />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="At the head of an edit form"
                    note="The initials follow the name as it is typed."
                >
                    <div className="grid max-w-xl gap-3">
                        <div className="flex items-center gap-3">
                            <RecordAvatar initials={initials || '?'} />
                            <span className="text-muted-foreground text-xs">Customer</span>
                        </div>
                        <FormField label="Name">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={name}
                                    onChange={(event) => setName(event.target.value)}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{'<RecordAvatar src={customer.photo} initials="NH" />'}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
