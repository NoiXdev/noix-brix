import { useState } from 'react';
import { FormField, Input, Label } from '@noix-dev/brix-react';
import { RichEditor } from '@noix-dev/brix-react/rich-editor';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

/**
 * The page has to draw every rule the content styles carry, because the toolbar reaches six of
 * them and the walk that reads the painted result can only read what is on the screen. The
 * document below holds one of each:
 *
 *   headings     an `h2` and an `h3`, which a reset would otherwise draw at body size
 *   lists        both kinds, with their markers in the muted ink
 *   link         `--primary`, underlined
 *   inline code  a `--muted` chip with `--foreground` on it
 *   quote        a `--border` rule down its left side
 *   rule         a `--border` hairline
 *
 * Bold and italic are in there too, drawn by the reset rather than by a rule of ours, which is
 * why they are the one pair nothing here declares. The fixtures are the Vue page's.
 */
const WHEEL_BUILD = [
    '<h2>Wheel build, rear</h2>',
    '<p>Spokes are cut to length <strong>before</strong> lacing, and the <em>nipples</em> go in dry.</p>',
    '<h3>Order of work</h3>',
    '<ol><li>Lace the first side.</li><li>Bring every nipple to the same thread.</li><li>Tension in quarter turns.</li></ol>',
    '<ul><li>Rim tape last.</li><li>Check the dish twice.</li></ul>',
    '<p>The tension meter reads in <code>kgf</code>, and the target is on the ',
    '<a href="https://example.com/rim-tape" rel="noreferrer noopener" target="_blank">rim’s own sticker</a>.</p>',
    '<blockquote>A wheel that is true and untensioned is a wheel that will not stay true.</blockquote>',
    '<hr>',
    '<p>Signed off at bench 3.</p>',
].join('');

const SHORT_NOTE = '<p>Rear hub: cone pitted, replace. Waiting on the part from Tuesday.</p>';
const LINK_DEMO_TEXT = '<p>The target is on the rim’s own sticker.</p>';
const FORM_NOTES = '<p>Rim tape last, then check the dish twice.</p>';

/**
 * What a field's render function hands a control, handed to the library's own editable area —
 * which is the control here, and the one element `id` and `aria-describedby` belong on.
 * `contentAttributes` is the way in, and it is the whole reason the prop exists: a consumer wires
 * a field without importing the editor's library.
 *
 * The name rides along with them rather than coming from the `<label htmlFor>`: HTML's label only
 * names a labelable control, and an editable `div` is not one.
 */
function fieldAttributes(id: string, describedBy: string | undefined): Record<string, string> {
    return {
        id,
        'aria-label': 'Job notes',
        ...(describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
    };
}

/**
 * The link dialog is the family's one surface that is not on the page, so the contrast walk
 * would never see it. It is driven from the toolbar button rather than from a flag, because the
 * flag is the component's and the button is what a reader presses. The same state, under the
 * same name, as the Vue page.
 */
const LINK_DEMO = 'rich-editor-link-demo';

const dialog = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"]');

// A timer, not a frame poll: a hidden pane fires no frames.
async function until(present: boolean): Promise<void> {
    for (let tries = 0; tries < 20 && (dialog() !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

function press(testid: string): void {
    const scope = document.querySelector(`[data-testid="${LINK_DEMO}"]`);
    const button = scope?.querySelector<HTMLButtonElement>(`[data-testid="${testid}"]`);
    if (!button) {
        throw new Error(`no button with data-testid "${testid}" inside the link demo`);
    }
    button.click();
}

const openStates: OpenState[] = [
    {
        name: 'the link dialog open',
        open: async () => {
            press('rich-editor-link');
            await until(true);
            if (dialog() === null) {
                throw new Error('the link button opened no dialog');
            }
        },
        close: async () => {
            document
                .querySelector<HTMLButtonElement>('[data-testid="rich-editor-link-cancel"]')
                ?.click();
            await until(false);
        },
    },
];

export function RichEditorView() {
    const [wheelBuild, setWheelBuild] = useState(WHEEL_BUILD);
    const [shortNote, setShortNote] = useState(SHORT_NOTE);
    const [empty, setEmpty] = useState('');
    const [linkDemo, setLinkDemo] = useState(LINK_DEMO_TEXT);
    const [formNotes, setFormNotes] = useState(FORM_NOTES);
    const [jobName, setJobName] = useState('Wheel build · bench 3');

    return (
        <FamilyPage
            family="rich-editor"
            crumb="Editors · Rich editor"
            title="Rich editor"
            openStates={openStates}
            lead="A text surface for prose: six actions on a toolbar over an editable area, bound to
              its value as HTML, behind its own entry point so an application that edits no prose
              carries no editor library. The content styles are brix's own — headings, both
              lists, links, inline code and quotes — and every colour in them is a role."
            variants={
                <>
                    <DemoBlock
                        title="Everything the content styles draw"
                        note="One of each rule the editable area carries: headings a step above body text,
                      both lists indented with their markers in `--muted-foreground`, a link in
                      `--primary`, inline code on a `--muted` chip, a quote behind a `--border`
                      rule. None of it comes from a typography plugin — brix writes these rules
                      itself, as descendant variants on the area the library creates, which is how
                      `table` styles the elements it does not render either. Bold and italic are
                      the one pair with no rule of their own: the reset leaves them alone."
                    >
                        <RichEditor
                            value={wheelBuild}
                            onValueChange={setWheelBuild}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A short note"
                        note="The ordinary case, and the shape of most of what gets typed into one of
                      these: one paragraph, no structure, the box at its smallest."
                    >
                        <RichEditor
                            value={shortNote}
                            onValueChange={setShortNote}
                            className="max-w-2xl"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Empty"
                        note="With nothing typed the area keeps its own minimum room, so the box reads as
                      something to write in rather than as a one-line field. The box rests on
                      `--muted-foreground` like every other field and rings on `focus-within` with
                      the house recipe, because what takes focus is the editable area inside it."
                    >
                        <RichEditor value={empty} onValueChange={setEmpty} className="max-w-2xl" />
                    </DemoBlock>

                    <DemoBlock
                        title="Asking for a link"
                        note="The sixth action opens a dialog — brix's own `Dialog`, `FormField` and
                      `Input`, with every string from the label contract — in place of the
                      browser's `window.prompt`, which cannot be themed and blocks the page. The
                      selection stays where it was while the URL is typed: the command runs when
                      the dialog returns, so a cancel leaves both the words and the document
                      alone. Press the link button to see it."
                    >
                        <div data-testid={LINK_DEMO}>
                            <RichEditor
                                value={linkDemo}
                                onValueChange={setLinkDemo}
                                className="max-w-2xl"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside the fields it ships with"
                    note="The editable area is the library's element, so the `id` and
                      `aria-describedby` the field hands out go on it through
                      `contentAttributes` — the prop that lets a consumer wire a field without
                      importing the editor's library at all. The name rides along with them:
                      HTML's `label for` names a labelable control, which an editable `div` is
                      not, so the hint under the field is announced through
                      `aria-describedby` rather than through the label."
                >
                    <div className="grid max-w-2xl gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="rich-editor-job">Job name</Label>
                            <Input
                                id="rich-editor-job"
                                value={jobName}
                                onValueChange={setJobName}
                            />
                        </div>
                        <FormField
                            label="Job notes"
                            note={
                                <p className="text-muted-foreground text-xs">
                                    Printed on the tag that hangs off the handlebar.
                                </p>
                            }
                        >
                            {({ id, describedBy }) => (
                                <RichEditor
                                    value={formNotes}
                                    onValueChange={setFormNotes}
                                    contentAttributes={fieldAttributes(id, describedBy)}
                                />
                            )}
                        </FormField>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`import { RichEditor } from '@noix-dev/brix-react/rich-editor';

<RichEditor value={notes} onValueChange={setNotes} />`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
