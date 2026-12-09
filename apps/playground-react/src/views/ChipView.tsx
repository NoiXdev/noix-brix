import { useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Chip,
    FormField,
    Input,
    type StateTone,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const tones: { label: string; tone: StateTone }[] = [
    { label: 'Draft', tone: 'neutral' },
    { label: 'In workshop', tone: 'info' },
    { label: 'Ready', tone: 'success' },
    { label: 'Waiting for part', tone: 'warning' },
    { label: 'Overdue', tone: 'danger' },
];

const START = ['road bike', 'tubeless', 'e-bike'];

const filters = [
    { key: 'all', label: 'All', count: 63, disabled: false },
    { key: 'repairs', label: 'Repairs', count: 41, disabled: false },
    { key: 'services', label: 'Services', count: 17, disabled: false },
    { key: 'builds', label: 'Builds', count: 5, disabled: false },
    { key: 'returns', label: 'Returns', count: 0, disabled: true },
];

const GLYPH = 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10';

export function ChipView() {
    const [tags, setTags] = useState([...START]);
    const [chosen, setChosen] = useState('all');

    return (
        <FamilyPage
            family="chip"
            crumb="Display · Chip"
            title="Chip"
            lead="A small rounded label in three kinds. A static chip is a value to read, a removable one
              adds a remove button, and a toggle is a filter that is pressed or not. The first two
              take one of the five semantic tones; a toggle is outlined at rest and filled when
              pressed."
            variants={
                <>
                    <DemoBlock
                        title="Five tones"
                        note="Static chips, on the page and then on a card. A filled chip has no edge: the
                      fill is the fact."
                    >
                        <div className="grid gap-4">
                            <div className="flex flex-wrap items-center gap-2">
                                {tones.map((t) => (
                                    <Chip key={t.label} label={t.label} tone={t.tone} />
                                ))}
                            </div>
                            <Card className="max-w-xl">
                                <CardHeader>
                                    <CardTitle>On a card</CardTitle>
                                </CardHeader>
                                <CardContent className="flex flex-wrap items-center gap-2">
                                    {tones.map((t) => (
                                        <Chip key={t.label} label={t.label} tone={t.tone} />
                                    ))}
                                </CardContent>
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Icon and count"
                        note="A leading glyph at 13px, and a count after the label in bold figures."
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            {tones.map((t) => (
                                <Chip
                                    key={t.label}
                                    label={t.label}
                                    tone={t.tone}
                                    count={12}
                                    icon={
                                        <svg
                                            viewBox="0 0 24 24"
                                            fill="currentColor"
                                            aria-hidden="true"
                                        >
                                            <path d={GLYPH} />
                                        </svg>
                                    }
                                />
                            ))}
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Removable"
                        note="A live list of three tags. The chip never removes itself: the remove button
                      (press, Delete or Backspace) asks, and the list drops it. Tab to one and
                      remove it from the keyboard: focus moves on to the next chip, else the
                      previous one."
                    >
                        <div className="grid gap-3">
                            <div className="flex min-h-7 flex-wrap items-center gap-2">
                                {tags.map((tag) => (
                                    <Chip
                                        key={tag}
                                        label={tag}
                                        kind="removable"
                                        onRemove={() =>
                                            setTags((all) => all.filter((t) => t !== tag))
                                        }
                                    />
                                ))}
                            </div>
                            <div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setTags([...START])}
                                >
                                    Reset
                                </Button>
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Toggle"
                        note="A single-select filter: one chip is pressed at a time. A pressed chip is
                      filled with the primary colour, and the focus ring keeps its gap in both
                      states. `Returns` has nothing in it and is disabled."
                    >
                        <div
                            className="flex flex-wrap items-center gap-2"
                            role="group"
                            aria-label="Job type"
                        >
                            {filters.map((f) => (
                                <Chip
                                    key={f.key}
                                    label={f.label}
                                    count={f.count}
                                    disabled={f.disabled}
                                    kind="toggle"
                                    pressed={chosen === f.key}
                                    onPressedChange={() => setChosen(f.key)}
                                />
                            ))}
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Locked and disabled"
                    note="A locked chip has no remove button and keeps full strength; its reason is read
                      by assistive technology, in the chip's own text. A disabled chip fades and
                      takes its button out of use."
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <Chip
                            label="warranty"
                            kind="removable"
                            locked
                            lockedReason="Added automatically"
                        />
                        <Chip label="Archived" disabled />
                        <Chip label="Stale tag" kind="removable" disabled />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Tags under a field"
                    note="The tags a job already carries sit under the field that adds more; the first is
                      locked because the workshop system put it there."
                >
                    <div className="grid max-w-md gap-3">
                        <FormField label="Add a tag">
                            {({ id, describedBy }) => (
                                <Input id={id} defaultValue="" aria-describedby={describedBy} />
                            )}
                        </FormField>
                        <div className="flex flex-wrap items-center gap-2">
                            <Chip
                                label="warranty"
                                kind="removable"
                                locked
                                lockedReason="Added automatically"
                            />
                            <Chip label="road bike" kind="removable" />
                            <Chip label="tubeless" kind="removable" />
                        </div>
                    </div>
                </DemoBlock>
            }
        />
    );
}
