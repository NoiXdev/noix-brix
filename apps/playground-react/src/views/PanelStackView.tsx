import {
    Button,
    ConfirmDialog,
    FormField,
    Input,
    PanelStack,
    type PanelStackPanel,
} from '@noix-dev/brix-react';
import { RichEditor } from '@noix-dev/brix-react/rich-editor';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const jobs = [
    { id: '1042', work: 'New rear tyre', name: 'Ida Brandt' },
    { id: '1043', work: 'Brakes bled', name: 'Otto Lind' },
    { id: '1044', work: 'Wheel trued', name: 'Lene Krog' },
    { id: '1045', work: 'Chain and cassette', name: 'Arne Voss' },
    { id: '1046', work: 'Bottom bracket', name: 'Mira Holt' },
    { id: '1047', work: 'Lights fitted', name: 'Jens Falk' },
    { id: '1048', work: 'Frame check', name: 'Tilda Rehm' },
];
const parts = Array.from({ length: 24 }, (_, index) => `Part ${index + 1}: on the bench`);
const idle = (): void => {};

/** A note's own form: a field, an editor and a list that scrolls. */
function NoteForm({ id, onSend }: { id: string; onSend: () => void }) {
    const job = jobs.find((other) => other.id === id)!;
    const [subject, setSubject] = useState(`Job ${job.id}: ${job.work}`);
    const [text, setText] = useState(`<p>Dear ${job.name},</p>`);
    return (
        <div className="grid gap-3 p-3.5">
            <FormField label="Subject">
                {({ id: fieldId }) => (
                    <Input id={fieldId} value={subject} onValueChange={setSubject} />
                )}
            </FormField>
            <RichEditor
                value={text}
                onValueChange={setText}
                contentAttributes={{ 'aria-label': 'Message' }}
            />
            <ul
                tabIndex={0}
                aria-label="Parts on this job"
                className="border-border focus-visible:ring-ring focus-visible:ring-offset-background h-28 overflow-y-auto rounded-md border p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >
                {parts.map((part) => (
                    <li key={part}>{part}</li>
                ))}
            </ul>
            <Button className="justify-self-end" onClick={onSend}>
                Send
            </Button>
        </div>
    );
}

export function PanelStackView() {
    const [notes, setNotes] = useState<PanelStackPanel[]>([]);
    const [minimised, setMinimised] = useState<string[]>([]);
    const [asked, setAsked] = useState<string | null>(null);
    const [frame, setFrame] = useState<HTMLElement | null>(null);
    const [shown, setShown] = useState<PanelStackPanel[]>(() =>
        jobs.slice(0, 6).map((job) => ({ id: job.id, title: `Note to ${job.name}` })),
    );

    function write(job: (typeof jobs)[number]): void {
        if (notes.some((note) => note.id === job.id)) {
            setMinimised((now) => now.filter((id) => id !== job.id));
            return;
        }
        setNotes((now) => [...now, { id: job.id, title: `Note to ${job.name}` }]);
    }
    function drop(id: string): void {
        setNotes((now) => now.filter((note) => note.id !== id));
        setAsked(null);
    }

    return (
        <FamilyPage
            family="panel-stack"
            crumb="Structure & overlays · Panel stack"
            title="Panel stack"
            lead="Panels side by side at the foot of the page, which stays in use beside them. Each folds to a small bar, or grows into a dialog, and stays as it was left."
            variants={
                <DemoBlock
                    title="Write to several customers"
                    note="Open more notes than fit: the one open longest folds to a bar, and the oldest bars go into the menu at the start. Escape in a note minimises it. Enlarge one and it is the same note in a dialog. Closing a note asks first; that question is this page's, not the stack's. F6 goes from the page to a note and back."
                >
                    <ul className="divide-border divide-y" data-testid="panel-stack-jobs">
                        {jobs.map((job) => (
                            <li key={job.id} className="flex items-center gap-3 py-2">
                                <span className="text-muted-foreground w-12 text-xs">{job.id}</span>
                                <span className="min-w-0 flex-1 truncate text-sm">{job.work}</span>
                                <Button size="sm" variant="outline" onClick={() => write(job)}>
                                    Write to {job.name}
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <PanelStack
                        panels={notes}
                        minimised={minimised}
                        onMinimisedChange={setMinimised}
                        onClose={setAsked}
                        renderPanel={(note) => (
                            <NoteForm id={note.id} onSend={() => drop(note.id)} />
                        )}
                    />
                    <ConfirmDialog
                        open={asked !== null}
                        onOpenChange={(open) => {
                            if (!open) setAsked(null);
                        }}
                        title="Discard this note?"
                        confirmLabel="Discard"
                        onConfirm={() => asked !== null && drop(asked)}
                    />
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Bars and the menu"
                    note="Drawn into a frame of its own, which the stack measures instead of the window. All six start as bars; open one, or take one from the menu, and enlarge it. The page draws a second line on each bar, and makes the panels 320 by 400."
                >
                    <div
                        ref={setFrame}
                        className="border-border relative h-[600px] transform-gpu overflow-hidden [--brix-panel-stack-panel-height:400px] [--brix-panel-stack-panel-width:320px] rounded-lg border"
                    >
                        {frame === null ? null : (
                            <PanelStack
                                panels={shown}
                                defaultMinimised={jobs.map((job) => job.id)}
                                portalTarget={frame}
                                onClose={(id) =>
                                    setShown((now) => now.filter((note) => note.id !== id))
                                }
                                renderPanel={(note) => (
                                    <p className="p-3.5 text-sm">
                                        {note.title}: the bike is ready.
                                    </p>
                                )}
                                renderBar={(note) => (
                                    <>
                                        <span className="block truncate">{note.title}</span>
                                        <span className="block truncate text-[11px]">
                                            {jobs.find((job) => job.id === note.id)?.work}
                                        </span>
                                    </>
                                )}
                            />
                        )}
                    </div>
                </DemoBlock>
            }
            form={
                <>
                    <FormField
                        label="Subject"
                        hint="A form goes inside a panel; the panel is no field itself."
                    >
                        {({ id, describedBy }) => (
                            <Input
                                id={id}
                                aria-describedby={describedBy}
                                defaultValue="Job 1042: New rear tyre"
                            />
                        )}
                    </FormField>
                    <Button onClick={idle}>Save</Button>
                </>
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>
                        {
                            '<PanelStack panels={notes} onClose={close} renderPanel={(note) => <NoteForm id={note.id} />} />'
                        }
                    </code>
                </pre>
            }
        />
    );
}
