import { useEffect, useRef, useState } from 'react';
import { applyTheme, asThemePreference, subscribeAppearance } from '@noix-dev/brix-core';
import {
    AppearancePicker,
    Button,
    FormField,
    Input,
    PresenceChip,
    UserMenu,
} from '@noix-dev/brix-react';
import type { UserMenuItem } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { portrait } from '../../../playground/src/lib/sampleImages';
import { followRow, hrefFor } from '../lib/navigation';
import { pointerHighlight } from '../lib/pointerHighlight';

const items = [
    { id: 'profile', label: 'Profile', hint: 'G P' },
    { id: 'settings', label: 'Settings', hint: 'G S' },
    { id: 'billing', label: 'Billing', disabled: true },
    { id: 'help', label: 'Help and shortcuts' },
];
const leave = { id: 'sign-out', label: 'Sign out' };
/** The rows beside a status line: the row that opens the caller's own status dialog among them. */
const statusItems = [
    { id: 'profile', label: 'Profile', hint: 'G P' },
    { id: 'status', label: 'Change status…', opens: 'dialog' as const },
    { id: 'settings', label: 'Settings', hint: 'G S' },
];

/** The key the header's appearance picker keeps the colour mode under (`storagePrefix="brix"`). */
const MODE_KEY = 'brix.mode';
function readMode(): string {
    try {
        return asThemePreference(window.localStorage.getItem(MODE_KEY));
    } catch {
        return 'light';
    }
}

/** The measured menu's rows: the action rows, then a link of each kind and the mode switch. */
function fullItems(mode: string): UserMenuItem[] {
    return [
        ...items,
        { kind: 'link', id: 'account', label: 'Account', to: hrefFor('/user-menu') },
        {
            kind: 'link',
            id: 'hub',
            label: 'Workshop hub',
            href: 'https://hub.example.test',
            target: '_blank',
        },
        {
            kind: 'link',
            id: 'statement',
            label: 'Download statement',
            href: '/statements/2026-11.pdf',
            download: 'statement-2026-11.pdf',
        },
        {
            kind: 'radio',
            id: 'mode',
            label: 'Colour mode',
            value: mode,
            options: [
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'System' },
            ],
        },
    ];
}

/** The row trigger's menu: the appearance recipe, a link to another site and one to a new tab. */
function footerItems(mode: string): UserMenuItem[] {
    return [
        {
            kind: 'radio',
            id: 'mode',
            label: 'Appearance',
            value: mode,
            options: [
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
                { value: 'system', label: 'Match the system' },
            ],
        },
        {
            kind: 'link',
            id: 'security',
            label: 'Account and security',
            href: 'https://accounts.example.org/security',
        },
        { kind: 'link', id: 'workshop-hub', label: 'Workshop hub', href: '/hub', target: '_blank' },
    ];
}

/** The menu the open states drive; its rows are named by id, `user-menu-<id>`. */
const MEASURED = 'usermenu-measured';
/** The menu with a slot under the identity and a line at its foot. */
const SLOTTED = 'usermenu-slots';
/** The menu with the person's availability in its head. */
const STATUSED = 'usermenu-status';
/** The themes the header's picker offers, which the slot's mode group sits beside. */
const themes = ['kingfisher', 'graphite', 'noix'];

const byTestid = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function need(id: string): HTMLElement {
    const found = byTestid(id);
    if (found === null) {
        throw new Error(`no element with data-testid "${id}" on the page`);
    }
    return found;
}

/** The engine mounts its content a tick or two after the open; wait for it, briefly. */
async function until(present: boolean, id: string): Promise<void> {
    for (let tries = 0; tries < 30 && (byTestid(id) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

async function openMeasured(container = MEASURED): Promise<void> {
    const trigger = need(container).querySelector<HTMLElement>('[data-slot="user-menu-trigger"]');
    if (trigger === null) {
        throw new Error(`no user menu trigger inside "${container}"`);
    }
    trigger.focus({ preventScroll: true });
    trigger.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    await until(true, 'user-menu-profile');
    if (byTestid('user-menu-profile') === null) {
        throw new Error(
            'no menu row "user-menu-profile" on the page after ArrowDown on the trigger',
        );
    }
}

async function closeMeasured(): Promise<void> {
    const row = byTestid('user-menu-profile');
    if (row === null) {
        return;
    }
    row.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await until(false, 'user-menu-profile');
}

/**
 * What the page hands the contrast instrument on top of the resting page. The panel is drawn
 * only while open and the engine portals it to `document.body`, so without these states the walk
 * would read a page with an avatar and no menu. Three, because the panel has three different
 * pairings: the identity and the resting rows on `--popover`; the highlighted ordinary row, on
 * the `--accent` wash; and the highlighted *leaving* row, which swaps the destructive ink for
 * the ordinary highlighted one because `--destructive` on that wash is 4.495 in kingfisher
 * light. The highlight is put there by the pointer, and the walk throws if it did not take.
 */
const openStates: OpenState[] = [
    {
        name: 'the user menu open, with its identity and rows',
        open: () => openMeasured(),
        close: closeMeasured,
    },
    {
        name: 'the user menu open, the first row highlighted',
        open: async () => {
            await openMeasured();
            await pointerHighlight(need('user-menu-profile'), 'data-highlighted', 'the first row');
        },
        close: closeMeasured,
    },
    {
        name: 'the user menu open, the leaving row highlighted',
        open: async () => {
            await openMeasured();
            await pointerHighlight(
                need('user-menu-sign-out'),
                'data-highlighted',
                'the leaving row "Sign out"',
            );
        },
        close: closeMeasured,
    },
    {
        name: 'the user menu open, with a mode group under the identity and a line at its foot',
        open: () => openMeasured(SLOTTED),
        close: closeMeasured,
    },
    {
        name: "the user menu open, with the person's availability under the quiet line",
        open: () => openMeasured(STATUSED),
        close: closeMeasured,
    },
];

export function UserMenuView() {
    const [chosen, setChosen] = useState('nothing yet');
    const [name, setName] = useState('Noelia Hermann');
    /** The colour mode as core holds it, followed while the page is open. */
    const [mode, setMode] = useState(readMode);
    useEffect(() => subscribeAppearance(() => setMode(readMode())), []);
    /** Whether the next pick in the slot's mode group is refused, to show the failed line. */
    const refuseNext = useRef(false);
    const [failed, setFailed] = useState(false);
    /** The slot's save: refused once when asked, so the picker rolls the pick back. */
    const persistMode = async (): Promise<void> => {
        if (refuseNext.current) {
            refuseNext.current = false;
            throw new Error('The workshop server did not answer.');
        }
        setFailed(false);
    };

    return (
        <FamilyPage
            family="user-menu"
            crumb="Application · User menu"
            title="User menu"
            openStates={openStates}
            lead="The person's account at the edge of the shell: a round avatar that opens a panel with
              who they are, a few rows, and, set apart at the bottom, the row for leaving. It
              is built from the menu parts, so it opens with ArrowDown onto the first row, moves
              with the arrow keys, Home and End, and returns focus to the avatar only when the
              menu closes from the inside. It reports the id of the row chosen and knows nothing
              of what that row does."
            variants={
                <DemoBlock
                    title="With a name, a quiet line and a way out"
                    note="The avatar is round, which is the one case `RecordAvatar`'s own note makes
                      room for: it stands for a person's account and not for a record. The
                      leaving row is the destructive ink and sits behind its own separator.
                      Account goes through the application's navigation, Workshop hub is a plain
                      link to another site, Download statement saves a file (`download`), and Colour
                      mode switches the mode through core."
                >
                    <div className="flex items-center gap-4">
                        <div data-testid={MEASURED}>
                            <UserMenu
                                name="Noelia Hermann"
                                secondary="Workshop lead"
                                items={fullItems(mode)}
                                leave={leave}
                                onSelect={setChosen}
                                onChoose={(id, value) => {
                                    if (id === 'mode')
                                        applyTheme(asThemePreference(value), MODE_KEY);
                                }}
                                onNavigate={followRow}
                            />
                        </div>
                        <span className="text-muted-foreground text-xs">
                            Chosen: <span data-testid="usermenu-chosen">{chosen}</span>
                        </span>
                    </div>
                </DemoBlock>
            }
            states={
                <>
                    <DemoBlock
                        title="A mode group under the identity, a version line at the foot"
                        note='`content` holds controls that are not rows: here the appearance mode group
                      (`AppearancePicker layout="segment"`) and the line the page draws
                      when a pick was not saved. The panel is then a dialog named by the person,
                      with the rows in a menu of their own; Tab moves between the group and the
                      rows, and Escape closes. `footer` is a quiet line under the leaving row.
                      Press Refuse the next save, then pick a mode, to see the failed line.'
                    >
                        <div className="flex items-center gap-4">
                            <div data-testid={SLOTTED}>
                                <UserMenu
                                    name="Mara Linden"
                                    secondary="Front desk"
                                    items={items}
                                    leave={leave}
                                    content={
                                        <>
                                            <AppearancePicker
                                                themes={themes}
                                                storagePrefix="brix"
                                                layout="segment"
                                                groups={['mode']}
                                                persist={persistMode}
                                                onPersistError={() => setFailed(true)}
                                            />
                                            {failed ? (
                                                <p
                                                    role="alert"
                                                    data-testid="usermenu-failed"
                                                    className="text-destructive mt-2 text-xs"
                                                >
                                                    Your choice was not saved, so the mode is back
                                                    to what it was.
                                                </p>
                                            ) : null}
                                        </>
                                    }
                                    footer="Version 1.4.2 · Connected to the bench"
                                />
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    refuseNext.current = true;
                                }}
                            >
                                Refuse the next save
                            </Button>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The person's availability in the head"
                        note="`status` is a line of its own under the quiet line in the open panel's head,
                      here the presence family's `PresenceChip`. It describes the panel, so the
                      availability is heard when the menu opens, and it is never drawn in a
                      trigger: the row trigger beside it has no quiet line and shows the name
                      alone, while its head shows the name and the status. A status that changes
                      while the panel is open is read on the next opening."
                    >
                        <div className="flex items-end gap-6">
                            <div data-testid={STATUSED}>
                                <UserMenu
                                    name="Mara Linden"
                                    secondary="Front desk"
                                    items={statusItems}
                                    leave={leave}
                                    status={<PresenceChip presence="available" />}
                                />
                            </div>
                            <div
                                data-testid="status-row-trigger"
                                className="bg-sidebar border-sidebar-border flex h-48 w-54 items-end rounded-xl border p-2"
                            >
                                <UserMenu
                                    trigger="row"
                                    name="Pavel Idris"
                                    items={statusItems}
                                    leave={leave}
                                    status={<PresenceChip presence="away" until="14:30" manual />}
                                />
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The row trigger, in a column's footer"
                        note="`trigger=&quot;row&quot;`: the avatar, the name, the quiet line and an up-down
                      chevron on the column's ground, named by the name and described by the
                      line, with the navigation row's inset focus ring. It opens upward. A link
                      to another site draws the external glyph; a link to a new tab says so to a
                      screen reader. The appearance switch is a radio row, the documented recipe."
                    >
                        <div
                            data-testid="footer-trigger"
                            className="bg-sidebar border-sidebar-border flex h-48 w-54 items-end rounded-xl border p-2"
                        >
                            <UserMenu
                                trigger="row"
                                name="Pavel Idris"
                                secondary="pavel@example.org"
                                items={footerItems(mode)}
                                leave={leave}
                                onChoose={(id, value) => {
                                    if (id === 'mode')
                                        applyTheme(asThemePreference(value), MODE_KEY);
                                }}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Opening upwards"
                        note="At the foot of a column the panel opens above the avatar and lines up with
                      its start, through `side` and `align`."
                    >
                        <div className="flex h-40 items-end">
                            <UserMenu
                                name="Noelia Hermann"
                                secondary="Workshop lead"
                                items={items}
                                leave={leave}
                                side="top"
                                align="start"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A picture, no quiet line, and nothing to leave"
                        note="The picture replaces the initials in the avatar and in the identity alike.
                      `secondary` and `leave` are both optional, and leaving the second out takes
                      its separator with it. The disabled row in the first menu reports nothing."
                    >
                        <div className="flex items-center gap-4">
                            <UserMenu name="Noelia Hermann" image={portrait} items={items} />
                            <UserMenu
                                name="Ben"
                                secondary="ben@workshop.test"
                                items={items.slice(0, 2)}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a field in a header"
                    note="Clicking the field while the menu is open closes it and leaves the focus in
                      the field, rather than pulling it back to the avatar."
                >
                    <div className="flex max-w-xl items-end gap-3">
                        <FormField label="Display name" className="flex-1">
                            {({ id }) => <Input id={id} value={name} onValueChange={setName} />}
                        </FormField>
                        <Button variant="outline">Save</Button>
                        <UserMenu name={name || 'Unnamed'} items={items} leave={leave} />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<UserMenu
  name={user.name}
  secondary={user.role}
  image={user.photo}
  items={[{ id: 'profile', label: 'Profile' }]}
  leave={{ id: 'sign-out', label: 'Sign out' }}
  onSelect={onChoose}
  status={<PresenceChip presence={user.presence} />}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
