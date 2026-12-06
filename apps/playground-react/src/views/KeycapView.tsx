import { Button, FormField, Input, Keycap } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const shortcuts: { label: string; keys: string[] }[] = [
    { label: 'Open the job search', keys: ['Ctrl', 'K'] },
    { label: 'Save the job', keys: ['Ctrl', 'S'] },
    { label: 'Close the panel', keys: ['Esc'] },
    { label: 'Send the quote', keys: ['⌘', '⇧', '↵'] },
];

export function KeycapView() {
    return (
        <FamilyPage
            family="keycap"
            crumb="Display · Keycap"
            title="Keycap"
            lead="A keyboard shortcut drawn as keys: one cap per key, a plus between them. The keys are a
              list of strings and each is its own `<kbd>`, so a screen reader announces a key
              rather than a letter. There is no slot, because a key's text is its name."
            variants={
                <DemoBlock
                    title="One key, a pair, and a chord"
                    note="A single key draws no separator, and a separator is drawn between keys and
                      never after the last."
                >
                    <div className="flex flex-wrap items-center gap-6">
                        <Keycap keys={['Esc']} />
                        <Keycap keys={['Ctrl', 'K']} />
                        <Keycap keys={['Ctrl', 'Shift', 'P']} />
                        <Keycap keys={['⌘', '⇧', '↵']} />
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <p className="text-muted-foreground max-w-3xl text-sm">
                        A keycap has no hover, focus or disabled state of its own. What can change
                        is the surface under it, and that is what is checked here.
                    </p>
                    <DemoBlock
                        title="On the page, and on a muted surface"
                        note="The face is `--muted` under `--foreground`; the separator names no role and inherits
                      the surrounding ink. On a muted surface the face has nothing to stand out
                      from but its border, which is why it has one."
                    >
                        <div className="flex flex-wrap items-center gap-6">
                            <Keycap keys={['Ctrl', 'K']} />
                            <div className="bg-muted rounded-lg p-3">
                                <Keycap keys={['Ctrl', 'K']} />
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a field and a pair of buttons"
                    note="A hint under the field it belongs to, and the shortcut for the primary action
                      beside it."
                >
                    <div className="grid max-w-md gap-3">
                        <FormField
                            label="Search the jobs"
                            note={
                                <span className="inline-flex items-center gap-1.5">
                                    Focus this field from anywhere with{' '}
                                    <Keycap keys={['Ctrl', 'K']} />
                                </span>
                            }
                        >
                            {({ id, describedBy }) => (
                                <Input id={id} defaultValue="" aria-describedby={describedBy} />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button className="gap-2">
                                Save <Keycap keys={['Ctrl', 'S']} />
                            </Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="As a hint at the end of a row"
                        note="The shape the result window will use: a label at one end, the shortcut at the
                      other."
                    >
                        <ul className="divide-border divide-y text-sm">
                            {shortcuts.map((shortcut) => (
                                <li
                                    key={shortcut.label}
                                    className="flex items-center justify-between gap-3 py-1.5"
                                >
                                    <span>{shortcut.label}</span>
                                    <Keycap keys={shortcut.keys} />
                                </li>
                            ))}
                        </ul>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{"<Keycap keys={['Ctrl', 'K']} />"}</code>
                    </pre>
                </>
            }
        />
    );
}
