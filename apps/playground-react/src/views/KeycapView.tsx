import { useId } from 'react';
import { cn, Keycap } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const shortcuts: { label: string; keys: string[] }[] = [
    { label: 'Open the job search', keys: ['Ctrl', 'K'] },
    { label: 'Save the job', keys: ['Ctrl', 'S'] },
    { label: 'Close the panel', keys: ['Esc'] },
    { label: 'Send the quote', keys: ['⌘', '⇧', '↵'] },
];

// The same arrangement as the Vue page, with the families that are not ported yet as plain markup
// carrying the Vue families' own class strings. Swap in `Button`, `FormField` and `Input` as each
// lands.
const BUTTON_BASE =
    'focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0';
const BUTTON_SIZE =
    'h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2';
const BUTTON_DEFAULT = 'bg-primary text-primary-foreground [a]:hover:bg-primary/80';
const BUTTON_OUTLINE =
    'border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground';
const INPUT =
    'dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50';
const LABEL =
    'gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed';

export function KeycapView() {
    const fieldId = useId();
    const noteId = `${fieldId}-note`;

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
                        <div data-slot="form-field" className="grid gap-1.5">
                            <label data-slot="label" htmlFor={fieldId} className={LABEL}>
                                Search the jobs
                            </label>
                            <input
                                id={fieldId}
                                data-slot="input"
                                defaultValue=""
                                aria-describedby={noteId}
                                className={INPUT}
                            />
                            <div id={noteId}>
                                <span className="inline-flex items-center gap-1.5">
                                    Focus this field from anywhere with{' '}
                                    <Keycap keys={['Ctrl', 'K']} />
                                </span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                data-slot="button"
                                className={cn(BUTTON_BASE, BUTTON_DEFAULT, BUTTON_SIZE, 'gap-2')}
                            >
                                Save <Keycap keys={['Ctrl', 'S']} />
                            </button>
                            <button
                                type="button"
                                data-slot="button"
                                className={cn(BUTTON_BASE, BUTTON_OUTLINE, BUTTON_SIZE)}
                            >
                                Cancel
                            </button>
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
