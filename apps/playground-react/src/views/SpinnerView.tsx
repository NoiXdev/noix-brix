import { Button, Spinner, Table, TableBody, TableCell, TableRow } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const jobs = [
    { id: 'J-1042', bike: 'Gravel bike, tubeless refit' },
    { id: 'J-1043', bike: 'E-bike, brake bleed' },
];

export function SpinnerView() {
    return (
        <FamilyPage
            family="spinner"
            crumb="Display · Spinner"
            title="Spinner"
            lead="A small turning arc that says work is under way. The drawing is always hidden from a
              screen reader; given words, the arc and the words become a status line that is
              announced. It takes the ink around it, so it names no colour of its own."
            variants={
                <DemoBlock
                    title="Sizes"
                    note="`default` is 16px, for a spinner on its own; `sm` is 14px. Inside a busy button
                      the spinner takes the box of the button's glyph instead."
                >
                    <div className="flex flex-wrap items-center gap-6">
                        <Spinner />
                        <Spinner size="sm" />
                        <span className="text-primary inline-flex items-center gap-2 text-sm">
                            <Spinner /> In the primary ink
                        </span>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <p className="text-muted-foreground max-w-3xl text-sm">
                        A spinner has no hover, focus or disabled state of its own. Under reduced
                        motion the arc stops turning and stays drawn; the words carry the state.
                    </p>
                    <DemoBlock
                        title="Inline status"
                        note="Words make it a `status` region, quiet secondary text at 12.5px. Keep it
                      mounted and let the words arrive: a change inside a region already there is
                      what a screen reader announces reliably."
                    >
                        <Spinner>Saving…</Spinner>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a form's buttons"
                    note="The form says what it is doing beside its actions, while the buttons keep
                      their labels."
                >
                    <form
                        className="flex flex-wrap items-center gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <Button type="submit">Save job</Button>
                        <Button type="button" variant="outline">
                            Cancel
                        </Button>
                        <Spinner>Saving…</Spinner>
                    </form>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="A table's loading row"
                        note="At the foot of the rows already shown, while the next page is fetched."
                    >
                        <Table>
                            <TableBody>
                                {jobs.map((job) => (
                                    <TableRow key={job.id}>
                                        <TableCell>{job.id}</TableCell>
                                        <TableCell>{job.bike}</TableCell>
                                    </TableRow>
                                ))}
                                <TableRow>
                                    <TableCell colSpan={2}>
                                        <Spinner>Loading more jobs…</Spinner>
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{'<Spinner>Saving…</Spinner>'}</code>
                    </pre>
                </>
            }
        />
    );
}
