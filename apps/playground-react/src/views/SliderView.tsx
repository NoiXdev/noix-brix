import { Button, Card, FormField, Slider } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const months = (value: number) => `${value} ${value === 1 ? 'month' : 'months'}`;
const days = (value: number) => `${value} ${value === 1 ? 'day' : 'days'}`;
const percent = (value: number) => `${value}%`;

export function SliderView() {
    const [tubes, setTubes] = useState(6);
    const [keep, setKeep] = useState(18);
    const [pickWindow, setPickWindow] = useState<[number, number]>([10, 40]);
    const [met, setMet] = useState<[number, number]>([30, 30]);
    const [discount, setDiscount] = useState(15);
    const [stock, setStock] = useState(25);
    const [invalid, setInvalid] = useState(2);
    const [focus, setFocus] = useState(40);
    const [keepJobs, setKeepJobs] = useState(12);
    const [pickUp, setPickUp] = useState<[number, number]>([2, 5]);
    const [lastCommit, setLastCommit] = useState('nothing yet');
    const [pressure, setPressure] = useState(4);
    const [priceBand, setPriceBand] = useState<[number, number]>([300, 1200]);

    return (
        <FamilyPage
            family="slider"
            crumb="Controls · Slider"
            title="Slider"
            lead="A number in a range, picked on a track: one thumb for a value, two for a range. The
              value is written with its unit beside the label, and the ends of the range under the
              track."
            variants={
                <DemoBlock
                    title="One thumb, two, and a marker"
                    note="The track is `--muted` and the filled part `--primary`; the thumb is a
                      `--background` face with a 2px `--primary` edge drawn inside it. Two thumbs
                      fill the track between them, may meet, and never pass each other. The marker
                      is a tick across the track at a value of note, with its caption under it; a
                      caption near an end hides that end's label rather than overlap it."
                >
                    <div className="grid max-w-md gap-6">
                        <Slider
                            value={tubes}
                            onValueChange={setTubes}
                            max={20}
                            aria-label="Spare tubes to keep"
                        />
                        <Slider
                            value={keep}
                            onValueChange={setKeep}
                            min={1}
                            max={24}
                            format={months}
                            marker={{ value: 12, label: 'Default: 12 months' }}
                            aria-label="Keep finished jobs for"
                        />
                        <Slider
                            value={pickWindow}
                            onValueChange={setPickWindow}
                            max={60}
                            format={days}
                            aria-label="Pick-up window"
                        />
                        <Slider
                            value={met}
                            onValueChange={setMet}
                            max={60}
                            format={days}
                            aria-label="Two thumbs that have met"
                        />
                        <Slider
                            value={discount}
                            onValueChange={setDiscount}
                            max={50}
                            step={5}
                            format={percent}
                            ticks
                            aria-label="Discount on parts"
                        />
                        <Slider
                            value={stock}
                            onValueChange={setStock}
                            format={percent}
                            marker={{ value: 0, label: 'Reorder at 0%' }}
                            aria-label="Shelf stock"
                        />
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Focus, invalid, disabled"
                    note="Tab to a thumb: it takes the recipe's `--ring` outside a gap of `--background`.
                      The arrows step, Page Up and Page Down and a shifted arrow take ten steps, Home
                      and End go to the ends. Under the pointer the thumb takes a 4px wash of
                      `--primary`, and a 6px one while it is dragged. Invalid, its edge turns
                      `--destructive` with the halo; disabled, the whole slider fades by half."
                >
                    <div className="grid max-w-md gap-6">
                        <Slider
                            value={focus}
                            onValueChange={setFocus}
                            aria-label="Focus me with the Tab key"
                        />
                        <Slider
                            value={invalid}
                            onValueChange={setInvalid}
                            max={10}
                            aria-invalid="true"
                            aria-label="Invalid: too few tubes"
                        />
                        <Slider value={30} disabled aria-label="Disabled" />
                        <Slider value={[20, 70]} disabled aria-label="Disabled range" />
                    </div>
                </DemoBlock>
            }
            form={
                <>
                    <DemoBlock
                        title="In a form field"
                        note="Inside a `FormField` the value moves to the end of the label's line, and the
                      thumb is named by the field's label and described by its hint. A range's two
                      thumbs are named From and To, and the field's label names the group."
                    >
                        <Card className="grid max-w-xl gap-5 p-5">
                            <FormField
                                label="Keep finished jobs for"
                                hint="Older jobs move to the archive."
                            >
                                {(field) => (
                                    <Slider
                                        {...field.attrs}
                                        value={keepJobs}
                                        onValueChange={setKeepJobs}
                                        min={1}
                                        max={24}
                                        format={months}
                                        marker={{ value: 12, label: 'Default: 12 months' }}
                                        onCommit={(value) => setLastCommit(String(value))}
                                    />
                                )}
                            </FormField>
                            <FormField label="Pick-up window">
                                {(field) => (
                                    <Slider
                                        {...field.attrs}
                                        value={pickUp}
                                        onValueChange={setPickUp}
                                        min={1}
                                        max={14}
                                        format={days}
                                        onCommit={(value) => setLastCommit(String(value))}
                                    />
                                )}
                            </FormField>
                            <p className="text-muted-foreground text-xs">
                                Last commit: {lastCommit}
                            </p>
                            <div className="flex items-center gap-2">
                                <Button>Save</Button>
                                <Button variant="outline">Cancel</Button>
                            </div>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Editable value"
                        note="With `editable` a number field takes the value's place at the end of the row,
                      for a person who knows the exact value. Typing reports nothing: Enter or
                      leaving the field commits, clamped and snapped to the step; Escape puts the
                      value back; the arrows step, Shift and the page keys by ten. A text that is
                      not a number is named once the field is left. A range draws From before the
                      track and To after it. `unit` is drawn in the field and read after the
                      number."
                    >
                        <Card className="grid max-w-xl gap-5 p-5">
                            <FormField label="Tyre pressure" hint="Lower for gravel.">
                                {(field) => (
                                    <Slider
                                        {...field.attrs}
                                        value={pressure}
                                        onValueChange={setPressure}
                                        min={2}
                                        max={8}
                                        step={0.5}
                                        unit="bar"
                                        editable
                                    />
                                )}
                            </FormField>
                            <FormField label="Price band">
                                {(field) => (
                                    <Slider
                                        {...field.attrs}
                                        value={priceBand}
                                        onValueChange={setPriceBand}
                                        max={3000}
                                        step={50}
                                        unit="EUR"
                                        editable
                                    />
                                )}
                            </FormField>
                        </Card>
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<FormField label="Keep finished jobs for">
  {(field) => <Slider {...field.attrs} value={months} onValueChange={setMonths} min={1} max={24} format={formatMonths} />}
</FormField>
<Slider value={window} onValueChange={setWindow} max={60} aria-label="Pick-up window" />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
