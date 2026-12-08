import { html } from '@codemirror/lang-html';
import { useState } from 'react';
import { FormField, Input, Label } from '@noix-dev/brix-react';
import { CodeEditor } from '@noix-dev/brix-react/code-editor';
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

export function CodeEditorView() {
    const [jobSheet, setJobSheet] = useState(JOB_SHEET);
    const [plainNote, setPlainNote] = useState(PLAIN_NOTE);
    const [readOnlySheet, setReadOnlySheet] = useState(READ_ONLY_SHEET);
    const [formTemplate, setFormTemplate] = useState(FORM_TEMPLATE);
    const [templateName, setTemplateName] = useState('Job sheet · workshop');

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
