import {
    Badge,
    Card,
    CardContent,
    ChangeDiff,
    FormField,
    Input,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    type ChangeEntry,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const rows: ChangeEntry[] = [
    { field: 'Status', before: 'Waiting for part', after: 'Ready' },
    { field: 'Quote', before: '84.00', after: '96.50' },
    { field: 'Pick-up note', before: 'Call before noon', after: null },
    { field: 'Mechanic', before: null, after: 'Pavel Idris' },
    {
        field: 'Parts',
        list: {
            kept: ['Chain, 11-speed'],
            removed: ['Brake pads, front'],
            added: ['Brake pads, rear', 'Inner tube 700c'],
        },
    },
    {
        field: 'Work done',
        before: 'Replaced the chain and indexed the gears.',
        after:
            'Replaced the chain, indexed the gears and trued the rear wheel, which had a lateral wobble ' +
            'of about two millimetres. Tightened the spokes on the drive side, then rode the bike round ' +
            'the block and checked the shifting under load.',
    },
];

const cellOne: ChangeEntry[] = [{ field: 'Status', before: 'Waiting for part', after: 'Ready' }];
const cellTwo: ChangeEntry[] = [
    { field: 'Quote', before: '84.00', after: '96.50' },
    { field: 'Pick-up note', before: 'Call before noon', after: null },
    { field: 'Mechanic', before: null, after: 'Pavel Idris' },
];

const badged: ChangeEntry[] = [{ field: 'Status', before: 'Waiting for part', after: 'Ready' }];

const unchanged: ChangeEntry[] = [
    { field: 'Status', before: 'Ready', after: 'Ready' },
    { field: 'Pick-up note', before: null, after: '' },
    { field: 'Parts', list: { kept: ['Chain, 11-speed'] } },
];

export function ChangeDiffView() {
    return (
        <FamilyPage
            family="change-diff"
            crumb="Display · Change diff"
            title="Change diff"
            lead="What a field was and what it is now, one row per field, for a history entry. The old
              value is struck through, an arrow separates the two, and a list change carries a plus
              and a minus. Nothing is told by colour alone."
            variants={
                <>
                    <DemoBlock
                        title="Rows"
                        note="The six changes of one history entry on a card: text, a number, a removed value, an added one, a list and a long text. The long text is cut to two lines and takes a Show more button, only while it is cut."
                    >
                        <Card className="max-w-xl">
                            <CardContent>
                                <ChangeDiff changes={rows} />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="In a table cell"
                        note="The inline form: the field before its values on one line, never cut. The second entry changed three fields and shows one, with a count of the rest."
                    >
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>When</TableHead>
                                    <TableHead>Who</TableHead>
                                    <TableHead>Change</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableRow>
                                    <TableCell>5 min ago</TableCell>
                                    <TableCell>Pavel Idris</TableCell>
                                    <TableCell>
                                        <ChangeDiff changes={cellOne} layout="inline" />
                                    </TableCell>
                                </TableRow>
                                <TableRow>
                                    <TableCell>3 h ago</TableCell>
                                    <TableCell>Hannah Voss</TableCell>
                                    <TableCell>
                                        <ChangeDiff changes={cellTwo} layout="inline" limit={1} />
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Values as nodes"
                        note="The `before` and `after` render props replace a drawn value: a status badge for each. One that renders nothing falls back to the text."
                    >
                        <Card className="max-w-xl">
                            <CardContent>
                                <ChangeDiff
                                    changes={badged}
                                    before={() => <Badge tone="warning">Waiting for part</Badge>}
                                    after={() => <Badge tone="success">Ready</Badge>}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Nothing changed"
                        note="Every entry below has equal values, both sides empty or a list with nothing removed and nothing added, so the component draws nothing: no element, between the lines of this note and the next block."
                    >
                        <ChangeDiff changes={unchanged} />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Above a form"
                    note="What the last edit changed sits above the fields that change it again."
                >
                    <ChangeDiff changes={cellTwo} />
                    <FormField label="Pick-up note">
                        {({ id, describedBy }) => (
                            <Input id={id} defaultValue="" aria-describedby={describedBy} />
                        )}
                    </FormField>
                </DemoBlock>
            }
        />
    );
}
