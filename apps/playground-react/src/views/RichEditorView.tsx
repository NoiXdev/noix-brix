import { type ComponentProps, useMemo, useRef, useState } from 'react';
import { Button, FormField, Input, Label } from '@noix-dev/brix-react';
import {
    RichEditor,
    type RichEditorAction,
    type RichEditorFeature,
    type RichEditorJson,
    type RichEditorMenuAction,
    type RichEditorMentionItem,
    type RichEditorUpload,
} from '@noix-dev/brix-react/rich-editor';
import { pickUpNotice, workshopFields } from '../../../playground/src/fixtures/mergeFields';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { pointerHighlight } from '../lib/pointerHighlight';
import rearHub from '../assets/rear-hub.svg';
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
const LINK_DEMO_TEXT =
    '<p>The target is on the rim’s own sticker, and on <a href="https://example.com/rims">the maker’s page</a>.</p>';
const FORM_NOTES = '<p>Rim tape last, then check the dish twice.</p>';

/**
 * An allowlist: these marks and nodes and nothing else. The seeded note carries an underline and
 * a top-level heading, which the list leaves out, so both arrive as plain text, and a link with
 * its own target and class, of which only the address is kept. The Vue page's.
 */
const ALLOWLIST: readonly RichEditorFeature[] = [
    'bold',
    'italic',
    'strike',
    'bulletList',
    'orderedList',
    'heading2',
    'heading3',
    'blockquote',
    'code',
    'link',
];
const ALLOWLISTED =
    '<h1>Chain and cassette</h1><p>Swap the <u>chain</u> and the cassette together.</p>' +
    '<p>Check the <a href="https://workshop.test/wear" target="_self" class="wear">wear ' +
    'chart</a> first.</p>';

const CLEARABLE: readonly RichEditorFeature[] = [
    'bold',
    'italic',
    'underline',
    'heading2',
    'bulletList',
    'clearFormatting',
];
const FORMATTED =
    '<h2><strong>Brake pads</strong></h2><ul><li><em>Front</em>: worn to the indicator.</li></ul>';

const WORKSHOP_NOTE = '<p>Dear , your bike is ready. Part 7701-11 was fitted.</p>';

/** A glyph drawn the way the toolbar's own are: a 24 grid, `currentColor`, hidden from readers. */
function glyph(paths: string[]) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-4"
        >
            {paths.map((d) => (
                <path key={d} d={d} />
            ))}
        </svg>
    );
}

const BRACES = glyph([
    'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1',
    'M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1',
]);
const HASH = glyph(['M4 9h16', 'M4 15h16', 'M10 3 8 21', 'M16 3l-2 18']);

type Handle = NonNullable<ComponentProps<typeof RichEditor>['ref']>;
type HandleValue = Extract<Handle, { current: unknown }>['current'];

/** An emptied editor still holds an empty paragraph, so the check reads the text, not the HTML. */
const isBlank = (html: string) => html.replace(/<[^>]*>/g, '').trim() === '';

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

/** The bench's mechanics, answered after a short wait as a server would. The Vue page's. */
const MECHANICS: readonly RichEditorMentionItem[] = [
    { id: 'jb', label: 'Jonas Brandt', secondary: 'Wheels' },
    { id: 'ml', label: 'Mara Linden', secondary: 'Wheels and brakes' },
    { id: 'mv', label: 'Marek Vogel', secondary: 'Suspension' },
    { id: 'th', label: 'Tilda Hahn', secondary: 'Front desk' },
];
const MENTIONS = {
    items: (query: string, { signal }: { signal: AbortSignal }) =>
        new Promise<readonly RichEditorMentionItem[]>((resolve) => {
            const wanted = query.toLowerCase();
            // A name asked for from its T takes long, so the list says that it is loading.
            const wait = wanted.startsWith('t') ? 1200 : 120;
            const timer = setTimeout(() => {
                resolve(MECHANICS.filter((item) => item.label.toLowerCase().includes(wanted)));
            }, wait);
            signal.addEventListener('abort', () => clearTimeout(timer));
        }),
};
const HANDOVER =
    '<p>Handed over to <span data-type="mention" data-id="ml" data-label="Mara Linden">@Mara Linden</span> for the brake bleed. Type @ to name someone else.</p>';

const PARTS_TABLE =
    '<p>Parts for job 1042:</p><table><tbody>' +
    '<tr><th><p>Part</p></th><th><p>Qty</p></th><th><p>Price</p></th></tr>' +
    '<tr><td><p>Freehub body</p></td><td><p>1</p></td><td><p>38.00</p></td></tr>' +
    '<tr><td><p>Spoke, 292 mm</p></td><td><p>4</p></td><td><p>6.40</p></td></tr>' +
    '</tbody></table>';

/**
 * A stand-in for a server: the bar fills over a second and a half, a file over 2 MB fails with
 * the server's own reason, and a picture comes back as the page's own drawing of a hub.
 */
const UPLOAD: RichEditorUpload = (file, { progress, signal }) =>
    new Promise((resolve, reject) => {
        let done = 0;
        const timer = setInterval(() => {
            done += 0.1;
            progress(Math.min(done, 1));
            if (done < 1) return;
            clearInterval(timer);
            if (file.size > 2_000_000) reject(new Error('The file is larger than 2 MB.'));
            else if (file.type.startsWith('image/')) resolve({ src: rearHub, alt: file.name });
            else resolve({ src: `https://example.com/files/${encodeURIComponent(file.name)}` });
        }, 150);
        signal.addEventListener('abort', () => clearInterval(timer));
    });
const CRACK_REPORT = '<p>The crack runs along the flange. Paste or drop a photo here.</p>';

const tableMenu = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-testid="rich-editor-table-menu"]');

const SHEET_FEATURES: readonly RichEditorFeature[] = ['bold', 'orderedList', 'codeBlock'];

/**
 * A torque sheet as it is stored: the library's JSON, a numbered list that goes on from
 * step 3, and a code block at the end.
 */
const TORQUE_SHEET: RichEditorJson = {
    type: 'doc',
    content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Torque, cockpit:' }] },
        {
            type: 'orderedList',
            attrs: { start: 4 },
            content: [
                {
                    type: 'listItem',
                    content: [
                        {
                            type: 'paragraph',
                            content: [{ type: 'text', text: 'Set the stem, then the brakes.' }],
                        },
                    ],
                },
            ],
        },
        {
            type: 'codeBlock',
            attrs: { language: 'yaml' },
            content: [{ type: 'text', text: 'stem   5 Nm\nbrakes 6 Nm' }],
        },
    ],
};

const PEN = glyph(['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z']);
const SNIPPET = glyph(['M4 6h16', 'M4 12h16', 'M4 18h10']);

type RunningEditor = Parameters<RichEditorAction['run']>[0];

/** Whether the notice ends in the workshop's signature line, which the toggle adds and removes. */
function signed(editor: RunningEditor): boolean {
    return editor.state.doc.lastChild?.textContent.startsWith('— Bench 3') === true;
}

/**
 * The workshop's own toolbar: a toggle that signs the notice, and a menu of snippets. The last
 * snippet is refused, because no earlier visit is on file for this job. The Vue page's.
 */
const NOTICE_ACTIONS: (RichEditorAction | RichEditorMenuAction)[] = [
    {
        key: 'signature',
        label: 'Insert signature',
        icon: PEN,
        isActive: (editor) => signed(editor),
        run: (editor) => {
            const { doc } = editor.state;
            if (signed(editor)) {
                const last = doc.lastChild!;
                editor
                    .chain()
                    .deleteRange({ from: doc.content.size - last.nodeSize, to: doc.content.size })
                    .run();
                return;
            }
            editor
                .chain()
                .insertContentAt(doc.content.size, {
                    type: 'paragraph',
                    content: [
                        { type: 'text', text: '— Bench 3, ' },
                        { type: 'mergeField', attrs: { token: 'workshop_name' } },
                    ],
                })
                .run();
        },
    },
    {
        key: 'snippets',
        label: 'Snippets',
        icon: SNIPPET,
        items: [
            {
                key: 'opening-hours',
                label: 'Opening hours paragraph',
                run: (editor) =>
                    editor
                        .chain()
                        .insertContent([
                            { type: 'text', text: 'We are open ' },
                            { type: 'mergeField', attrs: { token: 'opening_hours' } },
                            { type: 'text', text: '.' },
                        ])
                        .run(),
            },
            {
                key: 'warranty',
                label: 'Warranty note',
                hint: '12 months',
                run: (editor) =>
                    editor.chain().insertContent('Parts fitted carry a 12-month warranty.').run(),
            },
            {
                key: 'last-visit',
                label: 'Last visit summary',
                run: () => undefined,
                isDisabled: () => true,
            },
        ],
    },
];

const MERGE_DEMO = 'rich-editor-merge-demo';
const MENUS_DEMO = 'rich-editor-menus-demo';
const FIELDS = { fields: workshopFields };
const FIELDS_NO_TRIGGER = { fields: workshopFields, trigger: false as const };
// The notice's handle, for the state that types into it; the page draws it once.
const mergeHandle: { current: HandleValue } = { current: null };

const within = (scope: string, selector: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${scope}"] ${selector}`);
const menuPanel = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="menu-content"]');
const fieldList = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="rich-editor-mention-list"]');

async function waitFor(found: () => unknown, what: string): Promise<void> {
    for (let tries = 0; tries < 30 && !found(); tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (!found()) throw new Error(what);
}

/** Opens a menu trigger on the pointer down, as every menu trigger of the package opens. */
function pointerDown(target: HTMLElement | null): void {
    target?.dispatchEvent(
        new PointerEvent('pointerdown', {
            bubbles: true,
            cancelable: true,
            button: 0,
            pointerType: 'mouse',
        }),
    );
}

async function closeMenu(): Promise<void> {
    menuPanel()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    for (let tries = 0; tries < 20 && menuPanel() !== null; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const ROW_FOCUS_NOTE =
    'the library takes a menu row’s highlight from a real focus event, so a document without focus cannot show it';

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
    {
        // The menu opens on the pointer down, as every menu trigger of the package does.
        name: 'the table menu open',
        open: async () => {
            document
                .querySelector<HTMLButtonElement>('[data-testid="rich-editor-table"]')
                ?.dispatchEvent(
                    new PointerEvent('pointerdown', {
                        bubbles: true,
                        cancelable: true,
                        button: 0,
                        pointerType: 'mouse',
                    }),
                );
            for (let tries = 0; tries < 20 && tableMenu() === null; tries += 1) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
            if (tableMenu() === null) throw new Error('the table button opened no menu');
        },
        close: async () => {
            tableMenu()?.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
            );
            for (let tries = 0; tries < 20 && tableMenu() !== null; tries += 1) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
        },
    },
    {
        name: 'the Field menu open, Total highlighted',
        open: async () => {
            pointerDown(within(MENUS_DEMO, '[data-testid="rich-editor-fields"]'));
            await waitFor(menuPanel, 'the Field button opened no menu');
            const total = [...menuPanel()!.querySelectorAll('[role="menuitem"]')].find((row) =>
                row.textContent?.startsWith('Total'),
            );
            if (total === undefined) throw new Error('the Field menu has no Total row');
            await pointerHighlight(total, 'data-highlighted', 'the Total row', ROW_FOCUS_NOTE);
        },
        close: closeMenu,
    },
    {
        name: 'the field list open on {{to',
        open: async () => {
            const editor = mergeHandle.current?.editor;
            if (editor == null) throw new Error('the merge field editor is not built');
            // Focused without a scroll, and typed at the end of the text: a state may not move
            // the page it is measured on.
            editor.view.dom.focus({ preventScroll: true });
            editor.commands.setTextSelection(editor.state.doc.content.size - 1);
            editor.commands.insertContent(' {{to');
            await waitFor(fieldList, 'typing {{to opened no field list');
        },
        close: async () => {
            within(MERGE_DEMO, '[contenteditable="true"]')?.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            for (let tries = 0; tries < 20 && fieldList() !== null; tries += 1) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
            mergeHandle.current?.editor?.commands.undo();
        },
    },
    {
        name: 'the Snippets menu open',
        open: async () => {
            pointerDown(within(MENUS_DEMO, '[data-action="snippets"]'));
            await waitFor(menuPanel, 'the Snippets button opened no menu');
        },
        close: closeMenu,
    },
];

export function RichEditorView() {
    const [wheelBuild, setWheelBuild] = useState(WHEEL_BUILD);
    const [shortNote, setShortNote] = useState(SHORT_NOTE);
    const [empty, setEmpty] = useState('');
    const [linkDemo, setLinkDemo] = useState(LINK_DEMO_TEXT);
    const [formNotes, setFormNotes] = useState(FORM_NOTES);
    const [jobName, setJobName] = useState('Wheel build · bench 3');
    const [allowlisted, setAllowlisted] = useState(ALLOWLISTED);
    const [formatted, setFormatted] = useState(FORMATTED);
    const [workshopNote, setWorkshopNote] = useState(WORKSHOP_NOTE);
    const [workDone, setWorkDone] = useState('');
    const [handover, setHandover] = useState(HANDOVER);
    const [partsTable, setPartsTable] = useState(PARTS_TABLE);
    const [crackReport, setCrackReport] = useState(CRACK_REPORT);
    const workshopEditor = useRef<HandleValue>(null);
    const [notice, setNotice] = useState(pickUpNotice);
    const [noticeHeld, setNoticeHeld] = useState(pickUpNotice);
    const [noticeEmpty, setNoticeEmpty] = useState('');
    const [noticeOwnRow, setNoticeOwnRow] = useState('<p>Hello , your bike is ready.</p>');
    const [noticeMenus, setNoticeMenus] = useState(pickUpNotice);
    const [torqueSheet, setTorqueSheet] = useState<RichEditorJson | null>(TORQUE_SHEET);
    const ownRowEditor = useRef<HandleValue>(null);

    /**
     * The workshop's own buttons. The first inserts a placeholder token through the handle's
     * `insertText`, which focuses the editor itself; the second toggles inline code for a part
     * number through `run`, and leaves the focus on the button: the toolbar does not focus for
     * an action.
     */
    const workshopActions = useMemo<RichEditorAction[]>(
        () => [
            {
                key: 'customer-name',
                label: 'Insert the customer’s name',
                icon: BRACES,
                run: () => workshopEditor.current?.insertText('{customer_name}'),
            },
            {
                key: 'part-number',
                label: 'Mark as a part number',
                icon: HASH,
                run: (editor) => editor.chain().toggleCode().run(),
                isActive: (editor) => editor.isActive('code'),
            },
        ],
        [],
    );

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

                    <DemoBlock
                        title="An allowlist"
                        note="`features` names what the editor allows, and the schema and the toolbar follow
                      it together: bold, italic, strikethrough, inline code, headings 2 and 3, both
                      lists, quotes and links. Underline, heading 1, the code block and the rule
                      are off, so their buttons are not drawn, their shortcuts do nothing and the
                      HTML that carries them arrives as plain text: the note below was seeded with
                      an underline and a heading 1. A link keeps only its address: the one in the
                      note was seeded to open in the same tab with a class of its own, and it opens
                      in a new tab with neither. A longer toolbar wraps inside the box."
                    >
                        <RichEditor
                            value={allowlisted}
                            onValueChange={setAllowlisted}
                            features={ALLOWLIST}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Remove formatting"
                        note="`clearFormatting` draws one more button, with no pressed state: it takes every
                      mark off the selection and turns its blocks back into paragraphs. Select the
                      heading and the list and press it."
                    >
                        <RichEditor
                            value={formatted}
                            onValueChange={setFormatted}
                            features={CLEARABLE}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="The workshop's own buttons"
                        note="`toolbarActions` adds the application's buttons after the built-in ones,
                      behind one separator, with the toolbar's look: a glyph and a label. The braces
                      insert a `{customer_name}` token at the caret through the handle's
                      `insertText`; the hash marks a part number as inline code through `run`, and
                      its `isActive` makes it a toggle that shows when the caret is in one. The
                      toolbar is one tab stop: the arrows, Home and End move along it, and each
                      button shows its name and its shortcut on hover and on focus."
                    >
                        <RichEditor
                            ref={workshopEditor}
                            value={workshopNote}
                            onValueChange={setWorkshopNote}
                            toolbarActions={workshopActions}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Mentions"
                        note="`mentions` opens a list under the caret on `@`, in the menu panel's look: a
                      22px avatar, the name and a second line. The text keeps the focus; the arrows
                      move through the list and stop at both ends, Enter or Tab inserts the name as
                      one atom in the info tone, Escape closes the list and leaves what was typed.
                      The list is a listbox the text names through `aria-activedescendant`, and its
                      count is said once in a polite region. A query that takes longer than a quarter
                      of a second says “Loading…” (type @t), and one that matches no one “No one
                      found” (type @xy) until the space."
                    >
                        <RichEditor
                            value={handover}
                            onValueChange={setHandover}
                            mentions={MENTIONS}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A table"
                        note="`tables` adds a Table menu at the end of the toolbar: a 6 × 6 grid to pick a
                      size, a row for the default 3 × 3, the row and column commands, the header row
                      and Delete table, each disabled where it cannot run. The header row sits on a
                      50% `--muted` wash at weight 600; a selected cell takes a 10% `--primary` wash
                      and a 2px `--primary` edge."
                    >
                        <RichEditor
                            value={partsTable}
                            onValueChange={setPartsTable}
                            tables
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Pictures by upload"
                        note="`upload` takes a pasted or dropped file to the caller's callback. While it
                      runs a block in the text shows its name, a spinner and a bar on the `--muted`
                      track, with a cancel button; a failed one keeps the server's reason with Try
                      again and Remove; a picture that arrives is placed where the block was. Files
                      over 2 MB fail here, on purpose."
                    >
                        <RichEditor
                            value={crackReport}
                            onValueChange={setCrackReport}
                            upload={UPLOAD}
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Merge fields"
                        note="`mergeFields` draws each `{{token}}` of the stored text as a chip: the field's
                      label on a `--muted` fill behind a braces glyph, one atom the arrows step over
                      and Backspace removes whole. The value stays plain text, so the server fills
                      the tokens as it always has. A token the list does not name, `frame_size`
                      here, is drawn in `--destructive` with an alert glyph and kept as typed.
                      Typing `{{` opens the field list under the caret; the Field menu on the
                      toolbar inserts a field at the caret."
                    >
                        <div data-testid={MERGE_DEMO}>
                            <RichEditor
                                ref={mergeHandle as never}
                                value={notice}
                                onValueChange={setNotice}
                                mergeFields={FIELDS}
                                className="max-w-2xl"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Merge fields, read-only"
                        note="The same notice with `readonly`: the chips are drawn, the toolbar's buttons
                      and the Field menu are disabled, and typing `{{` opens nothing."
                    >
                        <RichEditor
                            value={noticeHeld}
                            onValueChange={setNoticeHeld}
                            mergeFields={FIELDS}
                            readonly
                            className="max-w-2xl"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A chip row of the caller's own"
                        note="`trigger: false` keeps the braces as typed text with no list; the Field menu
                      stays. The row of buttons under the editor is the caller's own, and calls the
                      handle's `insertMergeField` at the caret."
                    >
                        <div className="grid max-w-2xl gap-2">
                            <RichEditor
                                ref={ownRowEditor}
                                value={noticeOwnRow}
                                onValueChange={setNoticeOwnRow}
                                mergeFields={FIELDS_NO_TRIGGER}
                            />
                            <div className="flex flex-wrap gap-1.5">
                                {workshopFields.slice(0, 4).map((field) => (
                                    <Button
                                        key={field.token}
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() =>
                                            ownRowEditor.current?.insertMergeField(field.token)
                                        }
                                    >
                                        {field.label}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A toolbar menu of the workshop's own"
                        note="An action with `items` opens a menu of its own rows instead of running: the
                      Snippets menu holds two rows, one with a hint, and a third that its
                      `isDisabled` refuses. Beside it, Insert signature is a toggle button, and the
                      Field and Table menus are the presets'. The menu's module is loaded the first
                      time such an action is given."
                    >
                        <div data-testid={MENUS_DEMO}>
                            <RichEditor
                                value={noticeMenus}
                                onValueChange={setNoticeMenus}
                                mergeFields={FIELDS}
                                toolbarActions={NOTICE_ACTIONS}
                                tables
                                className="max-w-2xl"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A document as JSON"
                        note="`format` set to `json` binds the library's own document instead of HTML, and
                      `trailingParagraph` false leaves the document ending where it was left: this
                      sheet ends in a code block, and an edit above it adds no empty paragraph
                      below. ArrowDown at the end of the block, or Enter three times, still starts
                      a line there. The list keeps the number it starts at and the
                      block its language, which HTML under `features` does not."
                    >
                        <RichEditor
                            format="json"
                            value={torqueSheet}
                            onValueChange={setTorqueSheet}
                            features={SHEET_FEATURES}
                            trailingParagraph={false}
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
                        title="Asking for a link, and editing one"
                        note="The sixth action opens a dialog — brix's own `Dialog`, `FormField` and
                      `Input`, with every string from the label contract — in place of the
                      browser's `window.prompt`, which cannot be themed and blocks the page. The
                      selection stays where it was while the URL is typed: the command runs when
                      the dialog returns, so a cancel leaves both the words and the document
                      alone. Press the link button to see it.
                      Inside the link the same button edits it: the dialog holds its target, saves the
                      whole link and can remove it. This editor's `isAllowedLink` takes `https`
                      targets only, in the dialog, in what is typed and in what is pasted."
                    >
                        <div data-testid={LINK_DEMO}>
                            <RichEditor
                                value={linkDemo}
                                onValueChange={setLinkDemo}
                                isAllowedLink={(href) => href.startsWith('https:')}
                                className="max-w-2xl"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <>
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

                    <DemoBlock
                        title="Invalid"
                        note="`invalid` draws the control-state recipe's invalid edge on the box and puts
                      `aria-invalid` on the editable area. Bind it to the field's error, as an
                      `Input` is bound; it clears once something is written."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <FormField
                                label="Work done"
                                error={
                                    isBlank(workDone)
                                        ? 'Write what was done on the bike.'
                                        : undefined
                                }
                            >
                                {({ id, describedBy }) => (
                                    <RichEditor
                                        value={workDone}
                                        onValueChange={setWorkDone}
                                        invalid={isBlank(workDone)}
                                        contentAttributes={{
                                            id,
                                            'aria-label': 'Work done',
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
                        title="Invalid, with merge fields"
                        note="The invalid edge on a notice editor left empty: the Field menu and the typed
                      trigger stay, and the chips take no colour from the edge."
                    >
                        <FormField
                            label="Pick-up notice"
                            className="max-w-2xl"
                            error={isBlank(noticeEmpty) ? 'Write the pick-up notice.' : undefined}
                        >
                            {({ id, describedBy }) => (
                                <RichEditor
                                    value={noticeEmpty}
                                    onValueChange={setNoticeEmpty}
                                    mergeFields={FIELDS}
                                    invalid={isBlank(noticeEmpty)}
                                    contentAttributes={{
                                        id,
                                        'aria-label': 'Pick-up notice',
                                        ...(describedBy === undefined
                                            ? {}
                                            : { 'aria-describedby': describedBy }),
                                    }}
                                />
                            )}
                        </FormField>
                    </DemoBlock>
                </>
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
