import { BuildStamp, Button, FormField, Input, StatusDot } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { jobCategories } from '../../../playground/src/fixtures/jobCategories';

const tones = ['success', 'warning', 'danger', 'neutral', 'info'] as const;

export function StatusDotView() {
    const [tag, setTag] = useState('T-1042');
    return (
        <FamilyPage
            family="status-dot"
            crumb="Application · Status dot"
            title="Status dot"
            lead="A small dot in a tone beside a label, for the state of something the application
              depends on. The dot is decoration: the words say the state, aloud when it is fine and
              on screen when it is not."
            variants={
                <>
                    <DemoBlock
                        title="Tones"
                        note="Fine, slow, down, unknown and active. Only the fine state keeps one word on screen; its word is read, not printed. Unknown is the one hollow dot."
                    >
                        <div className="flex flex-wrap items-center gap-5 text-xs">
                            {tones.map((tone) => (
                                <StatusDot key={tone} label="Server" tone={tone} />
                            ))}
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="With a title"
                        note="A title makes the item a tab stop with the detail in a tooltip. Without one, nothing is focusable."
                    >
                        <div className="flex flex-wrap items-center gap-5 text-xs">
                            <StatusDot label="Server" tone="success" title="Checked 12 s ago" />
                            <StatusDot
                                label="Live updates"
                                tone="danger"
                                title="No answer since 14:02"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Colour tones"
                        note="The job categories, each in the colour stored for it, as a legend. A colour says no state, so no word follows the label; the dot is the colour's derived mark, always filled."
                    >
                        <ul aria-label="Job categories" className="grid gap-1.5 text-xs">
                            {jobCategories.map((category) => (
                                <li key={category.name}>
                                    <StatusDot
                                        label={category.name}
                                        tone={{ colour: category.colour }}
                                    />
                                </li>
                            ))}
                        </ul>
                    </DemoBlock>
                    <DemoBlock
                        title="A swatch beside large text"
                        note="At xl the dot is 20px, for a wall display that lists entries in 24px type. Colour tones, drawn decorative because the words beside them say what each one is."
                    >
                        <ul aria-label="Job categories, large" className="grid gap-2 text-2xl">
                            {jobCategories.map((category) => (
                                <li key={category.name} className="flex items-center gap-3">
                                    <StatusDot
                                        label=""
                                        decorative
                                        size="xl"
                                        tone={{ colour: category.colour }}
                                    />
                                    {category.name}
                                </li>
                            ))}
                        </ul>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="In a page footer"
                    note="On the page ground at the stamp's size, in the stamp's secondary ink, beside a build stamp."
                >
                    <div className="text-muted-foreground flex flex-wrap items-baseline gap-x-2.5 text-[10px]">
                        <BuildStamp version="1.8.2" commit="4f2a91c" />
                        <StatusDot label="Server" tone="success" size="sm" />
                        <StatusDot label="Live updates" tone="warning" size="sm" />
                        <StatusDot label="Printer" size="sm" />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a form's action"
                    note="A form that saves to the server says, beside its button, whether the server can be reached."
                >
                    <form
                        className="grid max-w-sm gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Tag number">
                            {({ id }) => <Input id={id} value={tag} onValueChange={setTag} />}
                        </FormField>
                        <div className="flex items-center gap-3">
                            <Button type="submit" size="sm">
                                Save
                            </Button>
                            <StatusDot label="Server" tone="success" className="text-xs" />
                        </div>
                    </form>
                </DemoBlock>
            }
        />
    );
}
