import {
    Avatar,
    AvatarGroup,
    Button,
    Card,
    CardContent,
    FormField,
    Input,
    PresenceChip,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    type Presence,
} from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const states: readonly Presence[] = [
    'available',
    'busy',
    'meeting',
    'away',
    'do-not-disturb',
    'unknown',
    'hidden',
];
const sizes = ['xs', 'sm', 'md', 'lg'] as const;
const bench = [
    { name: 'Nadia Kraus' },
    { name: 'Finn Weber' },
    { name: 'Lea Brandt' },
    { name: 'Ole Jansen' },
    { name: 'Mira Holm' },
    { name: 'Jonas Peters' },
];
const crew: { name: string; presence: Presence; until?: string; manual?: boolean }[] = [
    { name: 'Nadia Kraus', presence: 'available' },
    { name: 'Finn Weber', presence: 'busy', until: '14:30', manual: true },
    { name: 'Lea Brandt', presence: 'away', until: '15:00' },
    { name: 'Maximiliane Theodora von Hohenberg-Ellwangen', presence: 'meeting' },
];
const tableCrew = crew.slice(0, 3);
const densities = ['normal', 'compact', 'dense'] as const;

export function PresenceView() {
    const [mechanic, setMechanic] = useState('Finn Weber');
    return (
        <FamilyPage
            family="presence"
            crumb="Application · Presence"
            title="Presence"
            lead="A person's face with a badge that says whether they can be reached, a chip that says
              it in words, and a stack of faces for a group. The words carry the state; the badge
              and the dot are the second cue."
            variants={
                <>
                    <DemoBlock
                        title="Badges"
                        note="Available, busy, in a meeting, away, do not disturb, unknown, and hidden, which draws no badge at all. The face is cut out round the badge, so it reads on any ground."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            {states.map((state) => (
                                <Avatar key={state} name="Nadia Kraus" presence={state} />
                            ))}
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Sizes"
                        note="22, 28, 34 and 44px. At 22px the badge keeps fill against hollow and draws no glyph."
                    >
                        <div className="flex flex-wrap items-center gap-4">
                            {sizes.map((size) => (
                                <Avatar key={size} name="Finn Weber" size={size} presence="away" />
                            ))}
                            <Avatar
                                name="Finn Weber"
                                size="lg"
                                src="https://pictures.test/missing.jpg"
                                presence="busy"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Chips"
                        note="The dot, the word, an optional time and a pencil when the state was set by hand. With a name, a face and the name come first, and the name truncates."
                    >
                        <div className="flex max-w-md flex-col items-start gap-2">
                            {states.map((state) => (
                                <PresenceChip key={state} presence={state} />
                            ))}
                            <PresenceChip presence="busy" until="14:30" manual />
                            {crew.map((person) => (
                                <PresenceChip key={person.name} {...person} />
                            ))}
                            <PresenceChip
                                presence="away"
                                until="15:00"
                                title="Set at 09:12 by Lea Brandt"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Groups"
                        note="Three faces and a counter of the rest; with exactly one more, the last face instead. With summary the sentence is printed and read."
                    >
                        <div className="flex flex-col items-start gap-3">
                            <AvatarGroup people={bench} />
                            <AvatarGroup people={bench.slice(0, 4)} size="md" />
                            <AvatarGroup people={bench} summary />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="On a navigation row"
                        note="Resting on the column and on a hovered or current row's fill, which the cut-out shows round the badge. Each face is named by its person and its state."
                    >
                        <div className="bg-sidebar text-sidebar-foreground w-56 rounded-md p-2 text-sm">
                            <div className="flex items-center gap-2 rounded-md px-2 py-1.5">
                                <Avatar name="Nadia Kraus" size="xs" presence="available" />
                                Nadia Kraus
                            </div>
                            <div className="bg-sidebar-accent flex items-center gap-2 rounded-md px-2 py-1.5">
                                <Avatar name="Finn Weber" size="xs" presence="away" />
                                Finn Weber
                            </div>
                            <div className="bg-sidebar-accent flex items-center gap-2 rounded-md px-2 py-1.5">
                                <Avatar name="Lea Brandt" size="xs" presence="busy" />
                                Lea Brandt
                            </div>
                        </div>
                    </DemoBlock>
                    {densities.map((density) => (
                        <DemoBlock
                            key={density}
                            title={`In a table, ${density}`}
                            note="At compact and dense the chip is 20px high and the face folds to the dot before the name."
                        >
                            <div
                                data-brix-table-density={density === 'normal' ? undefined : density}
                            >
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Mechanic</TableHead>
                                            <TableHead>Job</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {tableCrew.map((person) => (
                                            <TableRow key={person.name}>
                                                <TableCell>
                                                    <PresenceChip {...person} />
                                                </TableCell>
                                                <TableCell>Rear wheel truing</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </DemoBlock>
                    ))}
                    <DemoBlock
                        title="On a card"
                        note="The chip on a card, beside the facts of a job."
                    >
                        <Card className="max-w-sm">
                            <CardContent className="flex items-center gap-3">
                                <Avatar name="Ole Jansen" size="md" presence="meeting" />
                                <PresenceChip presence="meeting" name="Ole Jansen" until="11:00" />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside an assignee field"
                    note="A form that hands a job to someone says beside the field whether they can be reached."
                >
                    <form
                        className="grid max-w-sm gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Mechanic">
                            {({ id }) => (
                                <Input id={id} value={mechanic} onValueChange={setMechanic} />
                            )}
                        </FormField>
                        <div className="flex items-center gap-3">
                            <Button type="submit" size="sm">
                                Assign
                            </Button>
                            <PresenceChip presence="busy" until="14:30" name={mechanic} />
                        </div>
                    </form>
                </DemoBlock>
            }
        />
    );
}
