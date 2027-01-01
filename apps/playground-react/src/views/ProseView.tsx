import {
    Button,
    Card,
    CardContent,
    FormField,
    Input,
    Prose,
    ProseTable,
} from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { pickUpNotice, workshopFields } from '../../../playground/src/fixtures/mergeFields';

// A README as an application would store it, drawn through `dangerouslySetInnerHTML` with its
// `h1` offset by one.
const readme = [
    '<h1>Wheel truing stand</h1>',
    '<p>The stand holds wheels from 16 to 29 inches. Read the <a href="#safety">safety notes</a> ',
    'before the first use, and keep the gauge arms <s>oiled</s> clean and dry.</p>',
    '<h2>Setting up</h2>',
    '<ol><li>Fit the wheel with the axle in both jaws.</li>',
    '<li>Close the gauge to 1 mm from the rim.</li>',
    '<li>Spin the wheel and listen for the <code>tick</code> of a high spot.</li></ol>',
    '<blockquote>Tighten in quarter turns. A spoke that takes more than a full turn is a spoke ',
    'to replace.</blockquote>',
    '<ul><li>Rim brake wheels: true to 0.5 mm.</li><li>Disc wheels: true to 1 mm.</li></ul>',
    '<hr><h3>Tension table</h3>',
    '<table><thead><tr><th>Rim</th><th>Spokes</th><th>Front (kgf)</th>',
    '<th>Rear, drive side (kgf)</th><th>Rear, other side (kgf)</th><th>Gauge</th></tr></thead>',
    '<tbody><tr><td>700c road</td><td>28</td><td>100–120</td><td>120–130</td><td>60–75</td>',
    '<td>2.0 mm</td></tr><tr><td>29in trail</td><td>32</td><td>90–110</td><td>110–120</td>',
    '<td>65–80</td><td>2.0 mm</td></tr></tbody></table>',
    '<pre><code>stand set --gauge 1.0 --rim 700c\nstand zero</code></pre>',
].join('');

const narrow = [
    '<p>Spoke tension for the common rims:</p>',
    '<table><thead><tr><th>Rim</th><th>Spokes</th><th>Front (kgf)</th>',
    '<th>Rear, drive side (kgf)</th><th>Rear, other side (kgf)</th><th>Gauge</th></tr></thead>',
    '<tbody><tr><td>700c road</td><td>28</td><td>100–120</td><td>120–130</td><td>60–75</td>',
    '<td>2.0 mm</td></tr></tbody></table>',
    '<table><tbody><tr><th><p>Step</p></th><th><p>What to look for</p></th></tr><tr><td><p>1</p></td>',
    '<td><p>Spin the wheel slowly and watch the gap on both sides before you touch a spoke.</p></td></tr>',
    '</tbody></table>',
    '<pre><code>stand set --gauge 1.0 --rim 700c --log ./truing.log</code></pre>',
].join('');

export function ProseView() {
    const [name, setName] = useState('');
    return (
        <FamilyPage
            family="prose"
            crumb="Display · Prose"
            title="Prose"
            lead="A container that draws stored text, rendered Markdown or a description kept as HTML,
              the way the rich editor draws it. It does not sanitise: what reaches it is drawn as
              given."
            variants={
                <>
                    <DemoBlock
                        title="On a card"
                        note="A README through dangerouslySetInnerHTML with an offset of one: its h1 is announced and drawn as a level 2, and the h3 as a level 4. The table and the code block scroll inside the container when they are wider than it; switch the page density in the appearance picker to see the rhythm tighten, since the card carries the page-shape marker."
                    >
                        <Card data-brix-page-shape className="max-w-3xl">
                            <CardContent>
                                <Prose
                                    headingOffset={1}
                                    dangerouslySetInnerHTML={{ __html: readme }}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="On the page"
                        note="The same container with no card, its content as children. The link is the editor's --primary, underlined, and keeps the browser's behaviour. A table written as a child goes in a ProseTable, its scroll box; Prose moves no node React placed, so a bare child table is drawn as a plain table."
                    >
                        <Prose>
                            <h3>Customer note</h3>
                            <p>
                                Collects on <b>Friday</b> after 16:00. Prefers a text message:{' '}
                                <a href="tel:+442079460181">+44 20 7946 0181</a>.
                            </p>
                            <ul>
                                <li>Keep the old chain, she wants it back.</li>
                                <li>Quote before replacing the cassette.</li>
                            </ul>
                            <ProseTable>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Part</th>
                                            <th>Shelf</th>
                                            <th>Price</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td>Chain, 11-speed</td>
                                            <td>B2</td>
                                            <td>£34.00</td>
                                        </tr>
                                        <tr>
                                            <td>Cassette, 11–32</td>
                                            <td>B4</td>
                                            <td>£62.00</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </ProseTable>
                        </Prose>
                    </DemoBlock>
                    <DemoBlock
                        title="Merge fields"
                        note="The pick-up notice as stored, with plain {{token}} text. Given the field list, each token outside code is drawn as the rich editor draws it: a chip with the field's label, and frame_size, which the list does not name, in --destructive. Given true, each token is drawn raw, in a monospace chip. Without the option the text is drawn as written."
                    >
                        <div className="grid max-w-3xl gap-3">
                            <Card>
                                <CardContent>
                                    <Prose
                                        mergeFields={workshopFields}
                                        dangerouslySetInnerHTML={{ __html: pickUpNotice }}
                                    />
                                </CardContent>
                            </Card>
                            <Prose mergeFields dangerouslySetInnerHTML={{ __html: pickUpNotice }} />
                            <Prose dangerouslySetInnerHTML={{ __html: pickUpNotice }} />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="At 375px"
                    note="A cell wraps, so a sentence stays readable. The first table and the code block are wider than the box all the same and scroll on their own; the page does not. Each is a focus stop while it overflows, named by its caption or by the label contract (Table, Code), so the arrows scroll it."
                >
                    <div className="border-border w-[375px] max-w-full rounded-lg border p-4">
                        <Prose dangerouslySetInnerHTML={{ __html: narrow }} />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Above a form's fields"
                    note="The workshop's terms, kept as stored text, read before the customer signs for the job."
                >
                    <form
                        className="grid max-w-md gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <Prose>
                            <h3>Before we start</h3>
                            <p>
                                We quote before any part is replaced. A wheel left for more than{' '}
                                <b>30 days</b> after it is ready is stored at a charge.
                            </p>
                        </Prose>
                        <FormField label="Your name">
                            {({ id }) => <Input id={id} value={name} onValueChange={setName} />}
                        </FormField>
                        <Button type="submit" size="sm" className="justify-self-start">
                            Accept
                        </Button>
                    </form>
                </DemoBlock>
            }
        />
    );
}
