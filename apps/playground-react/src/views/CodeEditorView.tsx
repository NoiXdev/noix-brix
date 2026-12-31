import { indentWithTab } from '@codemirror/commands';
import { html } from '@codemirror/lang-html';
import { keymap } from '@codemirror/view';
import { useEffect, useRef, useState } from 'react';
import { Button, FormField, Input, Label } from '@noix-dev/brix-react';
import {
    type CodeDiagnostic,
    CodeEditor,
    type CodeEditorHandle,
} from '@noix-dev/brix-react/code-editor';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

/**
 * The page has to draw all eight syntax roles, because a page of well-formed markup draws
 * only six of them and the walk that reads the painted colours can only read what is on the
 * screen. The fixture below carries one mark of every kind:
 *
 *   meta       the doctype, and the processing instruction under it
 *   tag        every element name and every angle bracket
 *   attribute  `class` and `data-stage`
 *   string     their quoted values
 *   keyword    the property names inside the style block
 *   number     the lengths beside them
 *   comment    the line above the section, drawn in italic
 *   invalid    the mismatched close tag at the end, which is the ONE thing in a shipped
 *              grammar that reaches this role: the HTML grammar tags a mismatched close tag's
 *              name `invalid` beside `tagName`, and nothing else it reports does.
 *
 * The plain text inside the elements is unstyled on purpose — it takes `--code-foreground`,
 * which is the ninth thing on the screen every syntax colour is told apart from first.
 *
 * The grammar is the PAGE's, not the package's: `@noix-dev/brix-react/code-editor` ships none,
 * which is why this view imports one and the component takes it through `extensions`. It is
 * built once, at module scope: the editor reads `extensions` when it is built and never again.
 */
const HTML = [html()];

const JOB_SHEET = [
    '<!doctype html>',
    '<?xml-stylesheet href="job-sheet.xsl"?>',
    '<style>',
    '    .job-sheet { padding: 12px; font-size: 14px }',
    '</style>',
    '<!-- Rides along with the bike until it is collected. -->',
    '<section class="job-sheet" data-stage="in-workshop">',
    '    <h2>Rear wheel truing</h2>',
    '    <p>Hours booked: 1.5</p>',
    '</div>',
].join('\n');

/** A job card's fields, with one of each kind of problem a server's check can answer. */
const JOB_CARD = '{\n  "bike": "Gravel, 54 cm",\n  "bkie": "Road",\n  "bench": 3,\n  "due": ""\n}';
const JOB_CARD_PROBLEMS: readonly CodeDiagnostic[] = [
    {
        line: 3,
        column: 3,
        severity: 'error',
        message: 'Unknown field "bkie". Did you mean "bike"?',
    },
    { line: 4, column: 12, severity: 'warning', message: 'Bench 3 is booked until Friday.' },
    { line: 5, column: 10, severity: 'hint', message: 'A due date helps the front desk.' },
];
/** Tab indentation, which the editor does not take by itself, and the hint that goes with it. */
const TAB_INDENT = [keymap.of([indentWithTab]), html()];
const TABBED = '<p>\n  Rear hub: cone pitted.\n</p>';

const PLAIN_NOTE = [
    'bench 3',
    'rear hub: cone pitted, replace',
    'wait on the part from Tuesday',
].join('\n');

const READ_ONLY_SHEET = [
    '<!-- The template as it was signed off. Read-only until it is reopened. -->',
    '<section class="job-sheet">',
    '    <p>Hours booked: 1.5</p>',
    '</section>',
].join('\n');

const FORM_TEMPLATE = [
    '<section class="job-sheet">',
    '    <h2>Brake bleed</h2>',
    '</section>',
].join('\n');

/**
 * What a field's render function hands a control, handed instead to the library's own content
 * element — which is the control here, and the one element `id` and `aria-describedby` belong
 * on. `contentAttributes` is the way in, and `FormField`'s contract is that BOTH are bound.
 *
 * The name comes with them rather than from the `<label htmlFor>`: HTML's label only names a
 * labelable control, and a content element with `role="textbox"` is not one, so the `htmlFor`
 * makes the association the field's contract asks for while `aria-label` is what a reader is told.
 */
function fieldAttributes(id: string, describedBy: string | undefined): Record<string, string> {
    return {
        id,
        'aria-label': 'Job sheet template',
        ...(describedBy === undefined ? {} : { 'aria-describedby': describedBy }),
    };
}

/**
 * The grammar in the live `language` slot: one value built once, so switching back hands the
 * editor the same grammar rather than a new one. The playground carries one grammar, so the
 * other choice is none at all, which is what a plain-text field is.
 */
const HTML_GRAMMAR = html();

const SWITCHABLE = [
    '<section class="job-sheet">',
    '    <h2>Chain and cassette</h2>',
    '</section>',
].join('\n');

const OUTLINED = [
    'Intake',
    '  Customer: Robin',
    '  Bike: steel tourer, 2014',
    '  Complaint: chain skips under load',
    '',
    'Work done',
    '  Chain measured at 0.75 % wear',
    '  Cassette checked, two cogs hooked',
    '  Gears indexed',
    '',
    'Parts',
    '  Chain, 10-speed',
    '  Cassette, 11-32',
].join('\n');

const OUTLINE = [
    { title: 'Intake', line: 1 },
    { title: 'Work done', line: 6 },
    { title: 'Parts', line: 11 },
];

const REMINDER = [
    'Hello {customer_name},',
    '',
    'your bike is ready to collect from bench {bench_nmae}.',
    'The workshop is open until six.',
].join('\n');

const NOTE_LIMIT = 200;

/** What the page's stand-in for a server answers with. */
const SERVER_NOTE = 'Bench two: the chain and the cassette are replaced.';

export function CodeEditorView() {
    const [jobSheet, setJobSheet] = useState(JOB_SHEET);
    const [plainNote, setPlainNote] = useState(PLAIN_NOTE);
    const [jobCard, setJobCard] = useState(JOB_CARD);
    const [tabbed, setTabbed] = useState(TABBED);
    const [readOnlySheet, setReadOnlySheet] = useState(READ_ONLY_SHEET);
    const [formTemplate, setFormTemplate] = useState(FORM_TEMPLATE);
    const [templateName, setTemplateName] = useState('Job sheet · workshop');
    const [grammar, setGrammar] = useState<'html' | 'plain'>('html');
    const [switchable, setSwitchable] = useState(SWITCHABLE);
    const [outlined, setOutlined] = useState(OUTLINED);
    const outlineEditor = useRef<CodeEditorHandle>(null);
    const [reminder, setReminder] = useState(REMINDER);
    const checkedEditor = useRef<CodeEditorHandle>(null);
    const [problem, setProblem] = useState('');
    const [refreshed, setRefreshed] = useState('Bench two: the chain is stretched.');
    const refreshedEditor = useRef<CodeEditorHandle>(null);
    const checking = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const [customerNote, setCustomerNote] = useState('');
    const noteMissing = customerNote.trim() === '';

    useEffect(() => () => clearTimeout(checking.current), []);

    /**
     * A timer stands in for a server that checks the template and answers with a problem. The
     * page reaches the editor through `view`, the handle's escape hatch: it selects the misspelt
     * key and scrolls it into view. A consumer with a lint package of its own would push the same
     * answer in as a diagnostic through `view.dispatch`; this page installs none.
     */
    function checkWithServer(): void {
        setProblem('Checking…');
        clearTimeout(checking.current);
        checking.current = setTimeout(() => {
            const view = checkedEditor.current?.view;
            if (!view) return;
            const key = '{bench_nmae}';
            const from = view.state.doc.toString().indexOf(key);
            if (from < 0) {
                setProblem('No problems.');
                return;
            }
            const line = view.state.doc.lineAt(from).number;
            view.dispatch({
                selection: { anchor: from, head: from + key.length },
                scrollIntoView: true,
            });
            setProblem(
                `Line ${line}: ${key} is not a key the workshop knows. Did you mean {bench_name}?`,
            );
        }, 600);
    }

    return (
        <FamilyPage
            family="code-editor"
            crumb="Editors · Code editor"
            title="Code editor"
            lead="A text surface for editing code, with line numbers, undo history and syntax
              highlighting, behind its own entry point so an application that edits none carries no
              editor library. Its eight colours are roles, its surface is the theme's own dark card
              in both modes, and its language comes from the consumer."
            variants={
                <>
                    <DemoBlock
                        title="Every kind of mark"
                        note="One mark of each of the eight roles, over `--code-surface`. Each is handed to
                      the library as the string `var(--syntax-…)` and resolved by the cascade, so a
                      theme or mode change repaints this block with nothing told about it; the
                      gutter is a share of `--code-foreground`, the selection is
                      `--code-selection`, the caret the ink itself, and the active line paints no
                      ground at all: its line number in the full ink is its only cue. The mismatched
                      `</div>` at the end is deliberate: a mismatched close tag is the one thing
                      a shipped grammar reports that reaches `--syntax-invalid`. The text inside the
                      elements is unstyled, in `--code-foreground`, which is what every syntax colour
                      is told apart from first."
                    >
                        <CodeEditor
                            value={jobSheet}
                            onValueChange={setJobSheet}
                            extensions={HTML}
                            minHeight="260px"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="No grammar at all"
                        note="With no `extensions` the editor still edits — line numbers, undo history, the
                      active line's number and the caret are all there — and highlights nothing, because
                      nothing has parsed the text. That is what a consumer who brings no language
                      gets, and it is the reason no grammar is a dependency of the package."
                    >
                        <CodeEditor
                            value={plainNote}
                            onValueChange={setPlainNote}
                            minHeight="140px"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Switch the grammar"
                        note="`language` is the live slot for a grammar: a new value reconfigures the
                      running editor and keeps the document, the selection and the undo history.
                      Hold the grammar in a constant, because a new value is a change. This page
                      carries one grammar, so the other choice is plain text."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <div className="flex gap-2" role="group" aria-label="Grammar">
                                <Button
                                    size="sm"
                                    variant={grammar === 'html' ? 'default' : 'outline'}
                                    aria-pressed={grammar === 'html'}
                                    onClick={() => setGrammar('html')}
                                >
                                    HTML
                                </Button>
                                <Button
                                    size="sm"
                                    variant={grammar === 'plain' ? 'default' : 'outline'}
                                    aria-pressed={grammar === 'plain'}
                                    onClick={() => setGrammar('plain')}
                                >
                                    Plain text
                                </Button>
                            </div>
                            <CodeEditor
                                value={switchable}
                                onValueChange={setSwitchable}
                                language={grammar === 'html' ? HTML_GRAMMAR : undefined}
                                minHeight="120px"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Go to a line"
                        note="`revealLine(line)` puts the caret at the start of a line, scrolls it to the
                      centre and focuses the editor. A line past either end is clamped to the
                      first or the last. The outline beside it is the page's own. The box takes a
                      `height` of 180px, below the default least height, which yields to it, so
                      the job sheet scrolls inside."
                    >
                        <div className="grid max-w-2xl gap-3 sm:grid-cols-[10rem_1fr]">
                            <nav
                                aria-label="Job sheet outline"
                                className="flex flex-col items-start gap-1"
                            >
                                {OUTLINE.map((section) => (
                                    <Button
                                        key={section.title}
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                            outlineEditor.current?.revealLine(section.line)
                                        }
                                    >
                                        {section.title}
                                    </Button>
                                ))}
                            </nav>
                            <CodeEditor
                                ref={outlineEditor}
                                value={outlined}
                                onValueChange={setOutlined}
                                height="180px"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Problems from the server"
                        note="`view` is the running editor, the escape hatch for what the family does not
                      wrap. Here a timer stands in for a server: it answers with a problem, and the
                      page selects the misspelt key through `view.dispatch`. Live diagnostics from
                      a lint package of the consumer's own go in the same way; `diagnostics`, the
                      next block, is the family's own."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <CodeEditor
                                ref={checkedEditor}
                                value={reminder}
                                onValueChange={setReminder}
                                minHeight="120px"
                            />
                            <div className="flex items-center gap-3">
                                <Button size="sm" variant="outline" onClick={checkWithServer}>
                                    Check with the server
                                </Button>
                                <p role="status" className="text-muted-foreground text-sm">
                                    {problem}
                                </p>
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A new text from the server"
                        note="Undo takes back what a person did, never a value the page sets: edit the
                              note, take the server's, and undo does not bring the replaced text
                              back. `clearHistory()` on the handle also forgets the steps from
                              before it, for another document in the same editor."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <CodeEditor
                                ref={refreshedEditor}
                                value={refreshed}
                                onValueChange={setRefreshed}
                                minHeight="120px"
                            />
                            <div className="flex flex-wrap items-center gap-3">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setRefreshed(SERVER_NOTE)}
                                >
                                    Take the server&apos;s note
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => refreshedEditor.current?.clearHistory()}
                                >
                                    Forget the undo steps
                                </Button>
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Diagnostics"
                        note="`diagnostics` marks problems in the text: a cross, a triangle and a circle in a
                      column before the line numbers, in three of the syntax roles, a wavy line under
                      the span and the message on hover. With at least one, a list at the foot of
                      the surface names each by line and column, and a press takes the caret there."
                    >
                        <CodeEditor
                            value={jobCard}
                            onValueChange={setJobCard}
                            diagnostics={JOB_CARD_PROBLEMS}
                            minHeight="160px"
                            contentAttributes={{ 'aria-label': 'Job card' }}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Tab indents"
                        note="With Tab indentation passed through `extensions`, `tabHint` shows a quiet
                      line in the corner while the editor has the focus: Tab indents, Escape and
                      then Tab leave. The keys are chips in the code ink on a 10% wash of it."
                    >
                        <CodeEditor
                            value={tabbed}
                            onValueChange={setTabbed}
                            extensions={TAB_INDENT}
                            tabHint="focus"
                            minHeight="120px"
                            contentAttributes={{ 'aria-label': 'Tag text' }}
                            className="max-w-2xl"
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Read-only"
                        note="`readonly` takes the content element out of `contenteditable` and stops the
                      commands as well, and it is live: a consumer toggling it sees the editor
                      change rather than nothing happen."
                    >
                        <CodeEditor
                            value={readOnlySheet}
                            onValueChange={setReadOnlySheet}
                            extensions={HTML}
                            readonly
                            minHeight="120px"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A shorter box"
                        note="`minHeight` is the least room the box takes, and it is live. The editor
                      inherits it, so a short document still reads as an editor rather than as a
                      one-line field."
                    >
                        <CodeEditor
                            value={plainNote}
                            onValueChange={setPlainNote}
                            minHeight="80px"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Limits and states"
                        note="`placeholder` is drawn in the gutter's ink while the document is empty.
                      `maxLength` refuses an edit that would make the document longer, while a
                      deletion always passes. `invalid` draws the control-state recipe's invalid
                      edge and puts `aria-invalid` on the content element; bind it to the field's
                      error. `maxHeight` lets the box grow with the text and then scroll."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <FormField
                                label="Note for the customer"
                                error={noteMissing ? 'Write a note for the customer.' : undefined}
                                note={
                                    <p className="text-muted-foreground text-xs">
                                        {customerNote.length} of {NOTE_LIMIT} characters
                                    </p>
                                }
                            >
                                {({ id, describedBy }) => (
                                    <CodeEditor
                                        value={customerNote}
                                        onValueChange={setCustomerNote}
                                        placeholder="What should the customer know when they collect the bike?"
                                        maxLength={NOTE_LIMIT}
                                        invalid={noteMissing}
                                        minHeight="80px"
                                        maxHeight="200px"
                                        contentAttributes={{
                                            id,
                                            'aria-label': 'Note for the customer',
                                            ...(describedBy === undefined
                                                ? {}
                                                : { 'aria-describedby': describedBy }),
                                        }}
                                    />
                                )}
                            </FormField>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="When the editor cannot load"
                        note="With `textFallback`, a library that does not arrive (offline, a stale
                      deploy, a missing peer) leaves a plain text area in the box, in the text
                      field's look, holding the same value: it reports edits and honours
                      `readonly`, `maxLength`, `placeholder`, `invalid` and
                      `contentAttributes`. `onLoadError` is still called. A page cannot make a real
                      import fail, so this block shows the call and not the area; the package's
                      suite draws it."
                    >
                        <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>
                                {`<CodeEditor value={template} onValueChange={setTemplate} textFallback onLoadError={report} />`}
                            </code>
                        </pre>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside the fields it ships with"
                    note="The box rests on `--muted-foreground` like every other field and rings on
                      `focus-within` with the house recipe, because what takes focus is the
                      library's own content element inside it. That element is the control, so the
                      `id` and `aria-describedby` the field hands out go on it — through
                      `contentAttributes`, the prop that lets a consumer wire a field without
                      importing the editor's library at all. The name rides along with them:
                      HTML's `label for` names a labelable control, which a content element is
                      not."
                >
                    <div className="grid max-w-2xl gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="code-editor-name">Template name</Label>
                            <Input
                                id="code-editor-name"
                                value={templateName}
                                onValueChange={setTemplateName}
                            />
                        </div>
                        <FormField
                            label="Job sheet template"
                            note={
                                <p className="text-muted-foreground text-xs">
                                    Printed on the tag that hangs off the handlebar.
                                </p>
                            }
                        >
                            {({ id, describedBy }) => (
                                <CodeEditor
                                    value={formTemplate}
                                    onValueChange={setFormTemplate}
                                    extensions={HTML}
                                    contentAttributes={fieldAttributes(id, describedBy)}
                                    minHeight="120px"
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
                            {`import { CodeEditor } from '@noix-dev/brix-react/code-editor';
import { html } from '@codemirror/lang-html';

<CodeEditor value={template} onValueChange={setTemplate} extensions={[html()]} minHeight="260px" />`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
