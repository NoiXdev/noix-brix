<script setup lang="ts">
import { FormField, Input, Label } from '@noix-dev/brix-vue';
import {
    RichEditor,
    type RichEditorAction,
    type RichEditorFeature,
    type RichEditorMentionItem,
    type RichEditorUpload,
} from '@noix-dev/brix-vue/rich-editor';
import { computed, defineComponent, h, nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import rearHub from '../assets/rear-hub.svg';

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
 * why they are the one pair nothing here declares.
 */
const wheelBuild = ref(
    [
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
    ].join(''),
);

const shortNote = ref('<p>Rear hub: cone pitted, replace. Waiting on the part from Tuesday.</p>');
const empty = ref('');
const linkDemo = ref('<p>The target is on the rim’s own sticker.</p>');

const formNotes = ref('<p>Rim tape last, then check the dish twice.</p>');

/**
 * An allowlist: these marks and nodes and nothing else. The seeded note carries an underline and
 * a top-level heading, which the list leaves out, so both arrive as plain text, and a link with
 * its own target and class, of which only the address is kept.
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
const allowlisted = ref(
    '<h1>Chain and cassette</h1><p>Swap the <u>chain</u> and the cassette together.</p>' +
        '<p>Check the <a href="https://workshop.test/wear" target="_self" class="wear">wear ' +
        'chart</a> first.</p>',
);

const CLEARABLE: readonly RichEditorFeature[] = [
    'bold',
    'italic',
    'underline',
    'heading2',
    'bulletList',
    'clearFormatting',
];
const formatted = ref(
    '<h2><strong>Brake pads</strong></h2><ul><li><em>Front</em>: worn to the indicator.</li></ul>',
);

/** A glyph drawn the way the toolbar's own are: a 24 grid, `currentColor`, hidden from readers. */
function glyph(paths: string[]) {
    return defineComponent({
        render: () =>
            h(
                'svg',
                {
                    xmlns: 'http://www.w3.org/2000/svg',
                    viewBox: '0 0 24 24',
                    fill: 'none',
                    stroke: 'currentColor',
                    'stroke-width': '2',
                    'stroke-linecap': 'round',
                    'stroke-linejoin': 'round',
                    'aria-hidden': 'true',
                    class: 'size-4',
                },
                paths.map((d) => h('path', { d })),
            ),
    });
}

const BracesGlyph = glyph([
    'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1',
    'M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1',
]);
const HashGlyph = glyph(['M4 9h16', 'M4 15h16', 'M10 3 8 21', 'M16 3l-2 18']);

const workshopNote = ref('<p>Dear , your bike is ready. Part 7701-11 was fitted.</p>');
const workshopEditor = ref<{ insertText: (text: string) => void } | null>(null);

/**
 * The workshop's own buttons. The first inserts a placeholder token through the handle's
 * `insertText`, which focuses the editor itself; the second toggles inline code for a part number
 * through `run`, and leaves the focus on the button: the toolbar does not focus for an action.
 */
const workshopActions = computed<RichEditorAction[]>(() => [
    {
        key: 'customer-name',
        label: 'Insert the customer’s name',
        icon: BracesGlyph,
        run: () => workshopEditor.value?.insertText('{customer_name}'),
    },
    {
        key: 'part-number',
        label: 'Mark as a part number',
        icon: HashGlyph,
        run: (editor) => editor.chain().toggleCode().run(),
        isActive: (editor) => editor.isActive('code'),
    },
]);

/** The bench's mechanics, answered after a short wait as a server would. */
const MECHANICS: readonly RichEditorMentionItem[] = [
    { id: 'jb', label: 'Jonas Brandt', secondary: 'Wheels' },
    { id: 'ml', label: 'Mara Linden', secondary: 'Wheels and brakes' },
    { id: 'mv', label: 'Marek Vogel', secondary: 'Suspension' },
    { id: 'th', label: 'Tilda Hahn', secondary: 'Front desk' },
];
const mentions = {
    items: (query: string, { signal }: { signal: AbortSignal }) =>
        new Promise<readonly RichEditorMentionItem[]>((resolve) => {
            const timer = setTimeout(() => {
                const wanted = query.toLowerCase();
                resolve(MECHANICS.filter((item) => item.label.toLowerCase().includes(wanted)));
            }, 120);
            signal.addEventListener('abort', () => clearTimeout(timer));
        }),
};
const handover = ref(
    '<p>Handed over to <span data-type="mention" data-id="ml" data-label="Mara Linden">@Mara Linden</span> for the brake bleed. Type @ to name someone else.</p>',
);

const partsTable = ref(
    '<p>Parts for job 1042:</p><table><tbody>' +
        '<tr><th><p>Part</p></th><th><p>Qty</p></th><th><p>Price</p></th></tr>' +
        '<tr><td><p>Freehub body</p></td><td><p>1</p></td><td><p>38.00</p></td></tr>' +
        '<tr><td><p>Spoke, 292 mm</p></td><td><p>4</p></td><td><p>6.40</p></td></tr>' +
        '</tbody></table>',
);

/**
 * A stand-in for a server: the bar fills over a second and a half, a file over 2 MB fails with
 * the server's own reason, and a picture comes back as the page's own drawing of a hub.
 */
const upload: RichEditorUpload = (file, { progress, signal }) =>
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
const crackReport = ref('<p>The crack runs along the flange. Paste or drop a photo here.</p>');

const workDone = ref('');
// An emptied editor still holds an empty paragraph, so the check reads the text, not the HTML.
const workDoneMissing = computed(() => workDone.value.replace(/<[^>]*>/g, '').trim() === '');
const jobName = ref('Wheel build · bench 3');

/**
 * What a field's slot hands a control, handed to the library's own editable area — which is the
 * control here, and the one element `id` and `aria-describedby` belong on. `contentAttributes`
 * is the way in, and it is the whole reason the prop exists: a consumer wires a field without
 * importing the editor's library.
 *
 * The name rides along with them rather than coming from the `<label for>`: HTML's label only
 * names a labelable control, and an editable `div` is not one, so the `for` makes the
 * association the field's contract asks for while `aria-label` is what a reader is told.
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
 * flag is the component's and the button is what a reader presses.
 */
const LINK_DEMO = 'rich-editor-link-demo';

const dialog = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="dialog"]');

async function until(present: boolean): Promise<void> {
    await nextTick();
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

const tableMenu = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-testid="rich-editor-table-menu"]');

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
        name: 'the table menu open',
        open: async () => {
            document.querySelector<HTMLButtonElement>('[data-testid="rich-editor-table"]')?.click();
            for (let tries = 0; tries < 20 && tableMenu() === null; tries += 1) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
            if (tableMenu() === null) throw new Error('the table button opened no menu');
        },
        close: async () => {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            tableMenu()?.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
            );
            for (let tries = 0; tries < 20 && tableMenu() !== null; tries += 1) {
                await new Promise((resolve) => setTimeout(resolve, 10));
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="rich-editor"
        crumb="Editors · Rich editor"
        title="Rich editor"
        :open-states="openStates"
        lead="A text surface for prose: six actions on a toolbar over an editable area, bound to
              its model as HTML, behind its own entry point so an application that edits no prose
              carries no editor library. The content styles are brix's own — headings, both
              lists, links, inline code and quotes — and every colour in them is a role."
    >
        <template #variants>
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
                <RichEditor v-model="wheelBuild" class="max-w-2xl" />
            </DemoBlock>

            <DemoBlock
                title="A short note"
                note="The ordinary case, and the shape of most of what gets typed into one of
                      these: one paragraph, no structure, the box at its smallest."
            >
                <RichEditor v-model="shortNote" class="max-w-2xl" />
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
                <RichEditor v-model="allowlisted" :features="ALLOWLIST" class="max-w-2xl" />
            </DemoBlock>

            <DemoBlock
                title="Remove formatting"
                note="`clearFormatting` draws one more button, with no pressed state: it takes every
                      mark off the selection and turns its blocks back into paragraphs. Select the
                      heading and the list and press it."
            >
                <RichEditor v-model="formatted" :features="CLEARABLE" class="max-w-2xl" />
            </DemoBlock>

            <DemoBlock
                title="The workshop's own buttons"
                note="`toolbarActions` adds the application's buttons after the built-in ones,
                      behind one separator, with the toolbar's look: a glyph and a label. The braces
                      insert a `{customer_name}` token at the caret through the handle's
                      `insertText`; the hash marks a part number as inline code through `run`, and
                      its `isActive` makes it a toggle that shows when the caret is in one."
            >
                <RichEditor
                    ref="workshopEditor"
                    v-model="workshopNote"
                    :toolbar-actions="workshopActions"
                    class="max-w-2xl"
                />
            </DemoBlock>

            <DemoBlock
                title="Mentions"
                note="`mentions` opens a list under the caret on `@`, in the menu panel's look: a
                      22px avatar, the name and a second line. The text keeps the focus; the arrows
                      move through the list and stop at both ends, Enter or Tab inserts the name as
                      one atom in the info tone, Escape closes the list and leaves what was typed.
                      The list is a listbox the text names through `aria-activedescendant`, and its
                      count is said once in a polite region."
            >
                <RichEditor v-model="handover" :mentions="mentions" class="max-w-2xl" />
            </DemoBlock>

            <DemoBlock
                title="A table"
                note="`tables` adds a Table menu at the end of the toolbar: a 6 × 6 grid to pick a
                      size, a row for the default 3 × 3, the row and column commands, the header row
                      and Delete table, each disabled where it cannot run. The header row sits on a
                      50% `--muted` wash at weight 600; a selected cell takes a 10% `--primary` wash
                      and a 2px `--primary` edge."
            >
                <RichEditor v-model="partsTable" tables class="max-w-2xl" />
            </DemoBlock>

            <DemoBlock
                title="Pictures by upload"
                note="`upload` takes a pasted or dropped file to the caller's callback. While it
                      runs a block in the text shows its name, a spinner and a bar on the `--muted`
                      track, with a cancel button; a failed one keeps the server's reason with Try
                      again and Remove; a picture that arrives is placed where the block was. Files
                      over 2 MB fail here, on purpose."
            >
                <RichEditor v-model="crackReport" :upload="upload" class="max-w-2xl" />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Empty"
                note="With nothing typed the area keeps its own minimum room, so the box reads as
                      something to write in rather than as a one-line field. The box rests on
                      `--muted-foreground` like every other field and rings on `focus-within` with
                      the house recipe, because what takes focus is the editable area inside it."
            >
                <RichEditor v-model="empty" class="max-w-2xl" />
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
                <div :data-testid="LINK_DEMO">
                    <RichEditor v-model="linkDemo" class="max-w-2xl" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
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
                <div class="grid max-w-2xl gap-3">
                    <div class="grid gap-1.5">
                        <Label for="rich-editor-job">Job name</Label>
                        <Input id="rich-editor-job" v-model="jobName" />
                    </div>
                    <FormField label="Job notes">
                        <template #default="{ id, describedBy }">
                            <RichEditor
                                v-model="formNotes"
                                :content-attributes="fieldAttributes(id, describedBy)"
                            />
                        </template>
                        <template #note>
                            <p class="text-muted-foreground text-xs">
                                Printed on the tag that hangs off the handlebar.
                            </p>
                        </template>
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Invalid"
                note="`invalid` draws the control-state recipe's invalid edge on the box and puts
                      `aria-invalid` on the editable area. Bind it to the field's error, as an
                      `Input` is bound; it clears once something is written."
            >
                <div class="grid max-w-2xl gap-3">
                    <FormField
                        label="Work done"
                        :error="workDoneMissing ? 'Write what was done on the bike.' : undefined"
                    >
                        <template #default="{ id, describedBy }">
                            <RichEditor
                                v-model="workDone"
                                :invalid="workDoneMissing"
                                :content-attributes="{
                                    id,
                                    'aria-label': 'Work done',
                                    ...(describedBy === undefined
                                        ? {}
                                        : { 'aria-describedby': describedBy }),
                                }"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { RichEditor } from '@noix-dev/brix-vue/rich-editor';

&lt;RichEditor v-model="notes" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
