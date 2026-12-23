import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Badge } from '../badge';
import { Switch } from '../switch';
import { SettingsCard } from './SettingsCard';
import { SettingsBlock } from './SettingsBlock';
import { SettingsFigure } from './SettingsFigure';
import { SettingsList } from './SettingsList';
import { SettingsListItem } from './SettingsListItem';
import { SettingsRow, type SettingsRowSlotProps } from './SettingsRow';

afterEach(cleanup);

describe('SettingsRow', () => {
    it('wires the label, the hint and the error', () => {
        const { container } = render(
            <SettingsRow
                label="Closing time"
                hint="The last booking slot ends here."
                error="Enter a time between 00:00 and 23:59."
                id="closing"
            >
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const input = container.querySelector('input')!;
        const label = container.querySelector('label')!;
        expect(label.getAttribute('for')).toBe(input.id);
        expect(input.id).toBe('closing');
        const hint = container.querySelector('p:not([role])')!;
        const error = container.querySelector('[role="alert"]')!;
        expect(hint.id).toBe('closing-hint');
        expect([...hint.classList]).toEqual(['text-muted-foreground', 'mt-0.5', 'text-xs']);
        expect(input.getAttribute('aria-describedby')).toBe(`${hint.id} ${error.id}`);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(error.textContent).toBe('Enter a time between 00:00 and 23:59.');
        expect([...error.classList]).toEqual(['text-destructive', 'mt-1', 'text-xs']);
    });

    it('hands a switch its label id', () => {
        const { container } = render(
            <SettingsRow label="Open on Saturdays" align="end">
                {(field) => <Switch aria-labelledby={field.labelId} id={field.id} />}
            </SettingsRow>,
        );
        const control = container.querySelector('[role="switch"]')!;
        expect(control.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id);
        expect(control.parentElement?.className).toContain('justify-end');
    });

    it('names a switch it binds whole', () => {
        const { container } = render(
            <SettingsRow
                label="Open on Saturdays"
                hint="Bookings on Saturday mornings."
                align="end"
            >
                {(field) => <Switch {...field.attrs} />}
            </SettingsRow>,
        );
        const control = container.querySelector('[role="switch"]')!;
        expect(control.getAttribute('aria-labelledby')).toBe(container.querySelector('label')!.id);
        expect(control.getAttribute('aria-describedby')).toBe(container.querySelector('p')!.id);
    });

    it('stacks below sm', () => {
        const { container } = render(
            <SettingsRow label="Workshop name">
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-slot')).toBe('settings-row');
        expect(root.classList.contains('grid-cols-1')).toBe(true);
        expect([...root.classList].some((name) => name.startsWith('sm:grid-cols-['))).toBe(true);
    });

    it("keeps today's nothing without hint or error", () => {
        let seen: SettingsRowSlotProps | undefined;
        const { container } = render(
            <SettingsRow label="Workshop name">
                {(field) => {
                    seen = field;
                    return <input {...field.attrs} />;
                }}
            </SettingsRow>,
        );
        expect(seen?.describedBy).toBeUndefined();
        expect(seen?.invalid).toBe(false);
        expect(Object.keys(seen!.attrs)).toEqual(['id', 'aria-labelledby']);
        expect(container.querySelector('p')).toBeNull();
        expect(container.querySelector('input')!.hasAttribute('aria-describedby')).toBe(false);
    });

    it('generates an id when given none', () => {
        const { container } = render(
            <SettingsRow label="Workshop name">
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const id = container.querySelector('input')!.id;
        expect(id).toBeTruthy();
        expect(container.querySelector('label')!.getAttribute('for')).toBe(id);
    });
});

describe('SettingsRow, a label aside and a hint node', () => {
    const plain = (labelAside?: ReactNode) => (
        <SettingsRow
            label="Recovery codes"
            hint="Each code works once."
            id="codes"
            labelAside={labelAside}
        >
            {(field) => <input {...field.attrs} />}
        </SettingsRow>
    );

    it("draws exactly today's markup with no aside and a string hint", () => {
        const { container } = render(plain());
        expect(container.innerHTML).toMatchInlineSnapshot(
            `"<div data-slot="settings-row" class="border-border grid grid-cols-1 items-start gap-x-8 gap-y-2 border-t px-[18px] py-3.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"><div><label id="codes-label" for="codes" data-slot="label" class="gap-2 leading-none group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed text-[13.5px] font-medium">Recovery codes</label><p id="codes-hint" class="text-muted-foreground mt-0.5 text-xs">Each code works once.</p></div><div class="min-w-0"><div class="flex min-w-0 items-center gap-2"><input id="codes" aria-labelledby="codes-label" aria-describedby="codes-hint"></div></div></div>"`,
        );
    });

    it('draws the same markup for an aside that is nothing', () => {
        const before = render(plain()).container.innerHTML;
        cleanup();
        const empty = render(plain(null)).container.innerHTML;
        expect(empty).toBe(before);
        expect(empty).not.toContain('settings-row-label-line');
    });

    it('puts the aside beside the label, outside it', () => {
        const { container } = render(
            <SettingsRow
                label="Two-step sign-in"
                id="two-step"
                labelAside={<Badge tone="neutral">Required</Badge>}
            >
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const line = container.querySelector('[data-slot="settings-row-label-line"]')!;
        expect([...line.classList]).toEqual([
            'flex',
            'flex-wrap',
            'items-center',
            'gap-x-2',
            'gap-y-1',
        ]);
        const label = line.querySelector('label')!;
        const aside = line.querySelector('[data-slot="settings-row-aside"]')!;
        expect(label.classList.contains('min-w-0')).toBe(true);
        expect(label.nextElementSibling).toBe(aside);
        expect([...aside.classList]).toEqual(['shrink-0']);
        expect(label.contains(aside)).toBe(false);
        expect(aside.textContent).toBe('Required');
        expect(screen.getByRole('textbox', { name: 'Two-step sign-in' })).toBe(
            container.querySelector('input'),
        );
    });

    it('draws a hint given as a node', () => {
        const { container } = render(
            <SettingsRow
                label="Recovery codes"
                error="Make new codes first."
                id="codes"
                hint={
                    <>
                        <SettingsFigure>3</SettingsFigure> of <SettingsFigure>10</SettingsFigure>{' '}
                        left.
                    </>
                }
            >
                {(field) => <input {...field.attrs} />}
            </SettingsRow>,
        );
        const hint = container.querySelector('#codes-hint')!;
        expect(hint.textContent).toBe('3 of 10 left.');
        expect(hint.querySelectorAll('[data-slot="settings-figure"]')).toHaveLength(2);
        expect(container.querySelector('input')!.getAttribute('aria-describedby')).toBe(
            'codes-hint codes-error',
        );
    });
});

describe('SettingsRow, a group control', () => {
    function groupRow(group: boolean | undefined, aside: boolean) {
        let seen: SettingsRowSlotProps | undefined;
        const { container } = render(
            <SettingsRow
                label="Wheel sizes"
                hint="The sizes the bench takes."
                id="wheels"
                group={group}
                labelAside={aside ? <Badge tone="neutral">New</Badge> : undefined}
            >
                {(field) => {
                    seen = field;
                    return (
                        <div
                            role="group"
                            aria-labelledby={field.attrs['aria-labelledby']}
                            aria-describedby={field.attrs['aria-describedby']}
                        />
                    );
                }}
            </SettingsRow>,
        );
        return { container, slot: () => seen! };
    }

    it.each([false, true])('draws the label without for, aside %s', (aside) => {
        const { container, slot } = groupRow(true, aside);
        const label = container.querySelector('label')!;
        expect(label.hasAttribute('for')).toBe(false);
        expect(label.id).toBe('wheels-label');
        expect(slot().attrs).toEqual({
            id: 'wheels',
            'aria-labelledby': 'wheels-label',
            'aria-describedby': 'wheels-hint',
        });
        expect(container.querySelector('[role="group"]')!.getAttribute('aria-labelledby')).toBe(
            'wheels-label',
        );
    });

    it.each([false, true])("keeps for on the slot's id by default, aside %s", (aside) => {
        const { container, slot } = groupRow(undefined, aside);
        expect(container.querySelector('label')!.getAttribute('for')).toBe(slot().attrs.id);
        expect(slot().attrs.id).toBe('wheels');
    });

    it('keeps the label working without for', () => {
        const { container } = groupRow(true, false);
        const label = container.querySelector('label')!;
        label.click();
        const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 });
        label.dispatchEvent(press);
        expect(press.defaultPrevented).toBe(true);
    });
});

describe('SettingsRow, a control that names itself', () => {
    function selfRow(
        props: { namesItself?: boolean; group?: boolean; error?: string },
        aside: boolean,
        onPress?: () => void,
    ) {
        let seen: SettingsRowSlotProps | undefined;
        const { container } = render(
            <SettingsRow
                label="Recovery codes"
                hint="Each code works once."
                id="codes"
                align="end"
                {...props}
                labelAside={aside ? <Badge tone="neutral">New</Badge> : undefined}
            >
                {(field) => {
                    seen = field;
                    return (
                        <button type="button" {...field.attrs} onClick={onPress}>
                            Make new codes
                        </button>
                    );
                }}
            </SettingsRow>,
        );
        return { container, slot: () => seen! };
    }

    it.each([false, true])('draws the label without for, aside %s', (aside) => {
        const { container, slot } = selfRow({ namesItself: true }, aside);
        const label = container.querySelector('label')!;
        expect(label.hasAttribute('for')).toBe(false);
        expect(label.id).toBe('codes-label');
        expect(slot().labelId).toBe('codes-label');
        expect(slot().attrs).toEqual({ id: 'codes', 'aria-describedby': 'codes-hint' });
        expect(slot().attrs).not.toHaveProperty('aria-labelledby');
    });

    it('leaves the button its own name and keeps the hint describing it', () => {
        const { container, slot } = selfRow({ namesItself: true, error: 'Try again.' }, false);
        const button = container.querySelector('button')!;
        expect(button.hasAttribute('aria-labelledby')).toBe(false);
        expect(button.textContent).toBe('Make new codes');
        expect(slot().describedBy).toBe('codes-hint codes-error');
        expect(button.getAttribute('aria-describedby')).toBe('codes-hint codes-error');
        expect(button.getAttribute('aria-invalid')).toBe('true');
    });

    it.each([
        [true, 0],
        [false, 1],
    ])('presses the button from the label only without it, namesItself %s', (on, count) => {
        let presses = 0;
        const { container } = selfRow({ namesItself: on }, false, () => presses++);
        container.querySelector('label')!.click();
        expect(presses).toBe(count);
    });

    it.each([false, true])('wins over group, aside %s', (aside) => {
        const { container, slot } = selfRow({ namesItself: true, group: true }, aside);
        expect(container.querySelector('label')!.hasAttribute('for')).toBe(false);
        expect(slot().attrs).toEqual({ id: 'codes', 'aria-describedby': 'codes-hint' });
    });

    it.each([false, true])('changes nothing without it, aside %s', (aside) => {
        const { container, slot } = selfRow({}, aside);
        expect(container.querySelector('label')!.getAttribute('for')).toBe('codes');
        expect(slot().attrs).toEqual({
            id: 'codes',
            'aria-labelledby': 'codes-label',
            'aria-describedby': 'codes-hint',
        });
    });
});

describe('SettingsFigure', () => {
    it('draws its class string and its children, and merges a class', () => {
        const { container } = render(
            <SettingsFigure className="ms-1" title="Codes left">
                3
            </SettingsFigure>,
        );
        const figure = container.firstElementChild!;
        expect(figure.tagName).toBe('SPAN');
        expect(figure.getAttribute('data-slot')).toBe('settings-figure');
        expect(figure.getAttribute('title')).toBe('Codes left');
        expect([...figure.classList]).toEqual([
            'font-mono',
            'text-[11.5px]',
            'font-semibold',
            'tabular-nums',
            'text-foreground',
            'ms-1',
        ]);
        expect(figure.textContent).toBe('3');
    });
});

describe('SettingsCard', () => {
    it('draws its heading, description, rows and footer on an unclipped card', () => {
        const { container } = render(
            <SettingsCard
                title="Opening hours"
                description="Shown on receipts."
                footer={<div data-testid="footer" />}
            >
                <SettingsRow label="Workshop name">{() => <input />}</SettingsRow>
            </SettingsCard>,
        );
        const card = container.firstElementChild!;
        expect(card.getAttribute('data-slot')).toBe('card');
        expect([...card.classList]).toEqual(
            expect.arrayContaining(['gap-0', 'py-0', 'overflow-visible']),
        );
        expect(card.classList.contains('overflow-hidden')).toBe(false);
        expect(container.querySelector('h2')!.textContent).toBe('Opening hours');
        expect(container.querySelector('p')!.textContent).toBe('Shown on receipts.');
        expect([...card.children].at(-1)?.getAttribute('data-testid')).toBe('footer');
        expect(container.querySelector('[data-slot="settings-row"]')).not.toBeNull();
    });

    it('takes another heading level', () => {
        const { container } = render(<SettingsCard title="Opening hours" titleAs="h3" />);
        expect(container.querySelector('h2')).toBeNull();
        expect(container.querySelector('h3')!.textContent).toBe('Opening hours');
    });

    it("draws exactly today's markup without a badge", () => {
        const { container } = render(
            <SettingsCard title="Opening hours" description="Shown on receipts." />,
        );
        expect(container.innerHTML).toMatchInlineSnapshot(
            `"<div data-slot="card" data-size="default" class="ring-foreground/10 bg-card text-card-foreground rounded-xl text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[&gt;img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl data-flush:gap-0 data-flush:py-0 data-[size=sm]:data-flush:gap-0 data-[size=sm]:data-flush:py-0 group/card flex flex-col gap-0 py-0 overflow-visible"><h2 data-slot="settings-card-title" class="px-[18px] pt-3.5 text-[15px] font-semibold">Opening hours</h2><p class="text-muted-foreground px-[18px] pt-0.5 text-[12.5px]">Shown on receipts.</p><div class="mt-2"></div></div>"`,
        );
    });

    it('draws the same markup for a badge that is nothing', () => {
        const plain = render(
            <SettingsCard title="Opening hours" description="Shown on receipts." />,
        ).container.innerHTML;
        cleanup();
        const empty = render(
            <SettingsCard title="Opening hours" description="Shown on receipts." badge={false} />,
        ).container.innerHTML;
        expect(empty).toBe(plain);
        expect(empty).not.toContain('settings-card-title-line');
    });

    describe('with a badge', () => {
        const badge = <Badge tone="success">On</Badge>;

        it('puts the badge beside the heading, outside its name', () => {
            const { container } = render(
                <SettingsCard
                    title="Two-step sign-in"
                    description="For every account."
                    badge={badge}
                />,
            );
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            const heading = line.querySelector('h2')!;
            const span = line.querySelector('[data-slot="settings-card-badge"]')!;
            expect(heading.textContent).toBe('Two-step sign-in');
            expect(heading.nextElementSibling).toBe(span);
            expect(span.querySelector('[data-slot="badge"]')!.textContent).toBe('On');
            expect(line.nextElementSibling?.tagName).toBe('P');
            expect([...line.classList]).toEqual([
                'flex',
                'flex-wrap',
                'items-center',
                'gap-x-2',
                'gap-y-1',
                'px-[18px]',
                'pt-3.5',
            ]);
            expect([...heading.classList]).toEqual([
                'min-w-0',
                'text-[15px]',
                'font-semibold',
                '[overflow-wrap:anywhere]',
            ]);
            expect(heading.getAttribute('data-slot')).toBe('settings-card-title');
            expect([...span.classList]).toEqual(['shrink-0']);
        });

        it('lets the badge follow the last word inline', () => {
            const { container } = render(
                <SettingsCard
                    title="Reminders for repair jobs"
                    badgeLayout="inline"
                    badge={badge}
                />,
            );
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            expect([...line.classList]).toEqual(['px-[18px]', 'pt-3.5']);
            expect([...line.querySelector('h2')!.classList]).toEqual([
                'inline',
                'text-[15px]',
                'font-semibold',
                '[overflow-wrap:anywhere]',
            ]);
            expect([...line.querySelector('[data-slot="settings-card-badge"]')!.classList]).toEqual(
                ['ms-2', 'align-[2px]'],
            );
        });

        it('keeps the heading level', () => {
            const { container } = render(
                <SettingsCard title="Two-step sign-in" titleAs="h3" badge={badge} />,
            );
            expect(container.querySelector('h2')).toBeNull();
            expect(
                container.querySelector('[data-slot="settings-card-title-line"] h3')!.textContent,
            ).toBe('Two-step sign-in');
        });
    });

    describe('with an action', () => {
        const badge = <Badge tone="neutral">3 of 5 seats</Badge>;
        const action = <button type="button">Add member</button>;

        it('draws the action at the end of the title line, outside the heading', () => {
            const { container } = render(<SettingsCard title="Workshop staff" action={action} />);
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            const heading = line.querySelector('h2')!;
            const part = line.querySelector('[data-slot="settings-card-action"]')!;
            expect(heading.textContent).toBe('Workshop staff');
            expect(heading.querySelector('button')).toBeNull();
            expect(heading.nextElementSibling).toBe(part);
            expect(line.lastElementChild).toBe(part);
            expect(part.querySelector('button')!.textContent).toBe('Add member');
            expect([...line.classList]).toEqual(TITLE_LINE_ACTION);
            expect([...heading.classList]).toEqual(TITLE_BESIDE);
            expect(heading.getAttribute('data-slot')).toBe('settings-card-title');
            expect([...part.classList]).toEqual(ACTION_PART);
        });

        it('draws the action after the badge', () => {
            const { container } = render(
                <SettingsCard title="Workshop staff" badge={badge} action={action} />,
            );
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            const heading = line.querySelector('h2')!;
            const span = line.querySelector('[data-slot="settings-card-badge"]')!;
            const part = line.querySelector('[data-slot="settings-card-action"]')!;
            expect(heading.textContent).toBe('Workshop staff');
            expect(heading.nextElementSibling).toBe(span);
            expect(span.nextElementSibling).toBe(part);
            expect([...line.classList]).toEqual(TITLE_LINE_ACTION);
            expect([...span.classList]).toEqual(['shrink-0']);
        });

        it('keeps the description under the line, at full width', () => {
            const { container } = render(
                <SettingsCard
                    title="Workshop staff"
                    description="Everyone who can book jobs."
                    badge={badge}
                    action={action}
                />,
            );
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            expect(line.nextElementSibling?.tagName).toBe('P');
            expect(line.nextElementSibling?.textContent).toBe('Everyone who can book jobs.');
            expect(line.querySelector('p')).toBeNull();
        });

        it('puts the flowing title and its badge first in the inline layout', () => {
            const { container } = render(
                <SettingsCard
                    title="Reminders for repair jobs"
                    badgeLayout="inline"
                    badge={badge}
                    action={action}
                />,
            );
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            expect([...line.classList]).toEqual(TITLE_LINE_ACTION);
            const [flow, part] = [...line.children];
            expect(part?.getAttribute('data-slot')).toBe('settings-card-action');
            expect([...(flow?.classList ?? [])]).toEqual(['min-w-0', 'flex-[1_1_12ch]']);
            const heading = line.querySelector('h2')!;
            expect(heading.parentElement).toBe(flow);
            expect(heading.textContent).toBe('Reminders for repair jobs');
            expect([...heading.classList]).toEqual([
                'inline',
                'text-[15px]',
                'font-semibold',
                '[overflow-wrap:anywhere]',
            ]);
            const span = line.querySelector('[data-slot="settings-card-badge"]')!;
            expect(span.parentElement).toBe(flow);
            expect([...span.classList]).toEqual(['ms-2', 'align-[2px]']);
            expect(part?.className).toBe(ACTION_PART.join(' '));
        });

        it('draws the inline layout with an action and no badge as the beside one', () => {
            const { container } = render(
                <SettingsCard
                    title="Reminders for repair jobs"
                    badgeLayout="inline"
                    action={action}
                />,
            );
            const line = container.querySelector('[data-slot="settings-card-title-line"]')!;
            expect([...line.classList]).toEqual(TITLE_LINE_ACTION);
            const [heading, part] = [...line.children];
            expect(heading?.tagName).toBe('H2');
            expect([...(heading?.classList ?? [])]).toEqual(TITLE_BESIDE);
            expect(part?.getAttribute('data-slot')).toBe('settings-card-action');
            expect(part?.className).toBe(ACTION_PART.join(' '));
            expect(line.children).toHaveLength(2);
            expect(line.querySelector('[data-slot="settings-card-badge"]')).toBeNull();
        });

        it('keeps the heading level', () => {
            const { container } = render(
                <SettingsCard title="Workshop staff" titleAs="h3" action={action} />,
            );
            expect(container.querySelector('h2')).toBeNull();
            expect(
                container.querySelector('[data-slot="settings-card-title-line"] h3')!.textContent,
            ).toBe('Workshop staff');
        });

        it("draws today's markup for an action that is nothing", () => {
            const plain = render(
                <SettingsCard title="Opening hours" description="Shown on receipts." />,
            ).container.innerHTML;
            cleanup();
            for (const nothing of [null, false, '']) {
                const empty = render(
                    <SettingsCard
                        title="Opening hours"
                        description="Shown on receipts."
                        action={nothing}
                    />,
                ).container.innerHTML;
                cleanup();
                expect(empty).toBe(plain);
                expect(empty).not.toContain('settings-card-action');
            }
            const withBadge = render(<SettingsCard title="Opening hours" badge={badge} />).container
                .innerHTML;
            cleanup();
            const withBadgeEmpty = render(
                <SettingsCard title="Opening hours" badge={badge} action={null} />,
            ).container.innerHTML;
            expect(withBadgeEmpty).toBe(withBadge);
        });
    });
});

const TITLE_LINE_ACTION = [
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-2',
    'gap-y-1',
    'px-[18px]',
    'pt-3.5',
    '@container/settings-card-title',
];
const TITLE_BESIDE = ['min-w-0', 'text-[15px]', 'font-semibold', '[overflow-wrap:anywhere]'];
const ACTION_PART = [
    'flex',
    'flex-none',
    'items-center',
    'gap-1.5',
    'ms-auto',
    '@max-2xs/settings-card-title:ms-0',
    '@max-2xs/settings-card-title:basis-full',
];

const ROWS_LIST = ['list-none', 'm-0', 'p-0', '[&:first-child>li:first-child]:border-t-0'];
const TRAY_LIST = ['list-none', 'mx-[18px]', '-mt-1', 'mb-3.5', 'rounded-lg', 'bg-muted/40', 'p-1'];
const ROWS_ITEM = [
    'border-border',
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-3',
    'gap-y-2',
    'border-t',
    'px-[18px]',
    'py-2.5',
    'sm:flex-nowrap',
];
const TRAY_ITEM = [
    'flex',
    'flex-wrap',
    'items-center',
    'gap-x-2.5',
    'gap-y-1.5',
    'px-2',
    'py-1.5',
    'sm:flex-nowrap',
];
const ACTIONS = ['flex', 'shrink-0', 'items-center', 'gap-1.5', 'max-sm:basis-full'];

function slotOf(root: Element, part: string): Element {
    return root.querySelector(`[data-slot="settings-list-item-${part}"]`)!;
}

describe('SettingsList', () => {
    it('draws a named list of rows by default', () => {
        const { container } = render(
            <SettingsList aria-label="Your passkeys" className="text-sm">
                <SettingsListItem title="Workshop laptop" />
            </SettingsList>,
        );
        const list = container.firstElementChild!;
        expect(list.tagName).toBe('UL');
        expect(list.getAttribute('data-slot')).toBe('settings-list');
        expect(list.getAttribute('data-variant')).toBe('rows');
        expect(list.getAttribute('role')).toBe('list');
        expect(list.getAttribute('aria-label')).toBe('Your passkeys');
        expect([...list.classList]).toEqual([...ROWS_LIST, 'text-sm']);
        const item = list.querySelector('li')!;
        expect(item.getAttribute('data-slot')).toBe('settings-list-item');
        expect([...item.classList]).toEqual(ROWS_ITEM);
    });

    it('draws a tray and tells its items', () => {
        const { container } = render(
            <SettingsList variant="tray" aria-label="Your passkeys" className="text-sm">
                <SettingsListItem title="Workshop laptop" icon={<svg />} />
            </SettingsList>,
        );
        const list = container.firstElementChild!;
        expect(list.getAttribute('data-variant')).toBe('tray');
        expect(list.getAttribute('role')).toBe('list');
        expect([...list.classList]).toEqual([...TRAY_LIST, 'text-sm']);
        expect([...list.querySelector('li')!.classList]).toEqual(TRAY_ITEM);
        expect([...slotOf(list, 'icon').classList]).toEqual([
            'grid',
            'shrink-0',
            'place-items-center',
            'text-muted-foreground',
            '[&_svg]:size-4',
        ]);
    });
});

// The rule above a list's first item is taken off by one variant on the list,
// `[&:first-child>li:first-child]:border-t-0`, which the browser reads as
// `ul:first-child > li:first-child`. jsdom draws no CSS, so these hold the class and the DOM
// positions the selector depends on.
describe("SettingsList's first-item rule", () => {
    const RULE_OFF = '[&:first-child>li:first-child]:border-t-0';
    const passkeys = (
        <SettingsList aria-label="Your passkeys">
            <SettingsListItem title="Workshop laptop" />
            <SettingsListItem title="Front desk tablet" />
        </SettingsList>
    );
    const listIn = (root: Element): Element => root.querySelector('[data-slot="settings-list"]')!;

    it("draws no rule above the first item of a list that is the card body's first child", () => {
        const { container } = render(<SettingsCard title="Passkeys">{passkeys}</SettingsCard>);
        const list = listIn(container);
        expect(list.classList).toContain(RULE_OFF);
        expect(list.matches(':first-child')).toBe(true);
        expect(list.parentElement!.querySelector(':scope > ul:first-child > li:first-child')).toBe(
            list.firstElementChild,
        );
    });

    it('keeps the rule above the first item of a list after a settings row', () => {
        const { container } = render(
            <SettingsCard title="Passkeys">
                <SettingsRow label="Allow passkeys">
                    {(field) => <input {...field.attrs} />}
                </SettingsRow>
                {passkeys}
            </SettingsCard>,
        );
        const list = listIn(container);
        expect(list.classList).toContain(RULE_OFF);
        expect(list.matches(':first-child')).toBe(false);
        expect(list.parentElement!.querySelector(':scope > ul:first-child > li:first-child')).toBe(
            null,
        );
        expect(list.firstElementChild!.classList).toContain('border-t');
    });
});

describe('SettingsListItem', () => {
    it('draws rows outside a list', () => {
        const { container } = render(<SettingsListItem title="Workshop laptop" />);
        const item = container.firstElementChild!;
        expect(item.tagName).toBe('LI');
        expect([...item.classList]).toEqual(ROWS_ITEM);
    });

    it('draws its title and meta', () => {
        const { container } = render(
            <SettingsListItem title="Workshop laptop" meta="Added 12 March" />,
        );
        const title = slotOf(container, 'title');
        const meta = slotOf(container, 'meta');
        expect(title.textContent).toBe('Workshop laptop');
        expect([...title.classList]).toEqual([
            'text-[13.5px]',
            'leading-[1.35]',
            'font-medium',
            '[overflow-wrap:anywhere]',
        ]);
        expect(meta.textContent).toBe('Added 12 March');
        expect([...meta.classList]).toEqual(['mt-px', 'text-xs', 'text-muted-foreground']);
        expect(title.parentElement?.className).toBe('min-w-0 flex-1');
    });

    it('takes the title and the meta as nodes', () => {
        const { container } = render(
            <SettingsListItem title={<b>Front desk tablet</b>} meta={<i>Never used</i>} />,
        );
        expect(slotOf(container, 'title').innerHTML).toBe('<b>Front desk tablet</b>');
        expect(slotOf(container, 'meta').innerHTML).toBe('<i>Never used</i>');
    });

    it('draws no meta, icon, actions or menu that is not given', () => {
        const { container } = render(
            <SettingsListItem title="Workshop laptop" meta={null} icon={false} />,
        );
        for (const part of ['meta', 'icon', 'actions', 'menu']) {
            expect(container.querySelector(`[data-slot="settings-list-item-${part}"]`)).toBeNull();
        }
    });

    it('puts icon, text, actions and menu in that order', () => {
        const { container } = render(
            <SettingsListItem
                title="Front desk tablet"
                icon={<svg />}
                actions={<button type="button">Remove</button>}
                menu={<button type="button" aria-label="More for Front desk tablet" />}
            />,
        );
        const item = container.firstElementChild!;
        const parts = [...item.children].map(
            (child) => child.getAttribute('data-slot') ?? child.className,
        );
        expect(parts).toEqual([
            'settings-list-item-icon',
            'min-w-0 flex-1',
            'settings-list-item-actions',
            'settings-list-item-menu',
        ]);
        const icon = slotOf(item, 'icon');
        expect(icon.getAttribute('aria-hidden')).toBe('true');
        expect([...icon.classList]).toEqual([
            'grid',
            'size-8',
            'shrink-0',
            'place-items-center',
            'rounded-lg',
            'bg-muted',
            'text-muted-foreground',
            '[&_svg]:size-4',
        ]);
        expect([...slotOf(item, 'actions').classList]).toEqual([
            ...ACTIONS,
            'max-sm:ps-11',
            'max-sm:order-last',
        ]);
        expect([...slotOf(item, 'menu').classList]).toEqual(['shrink-0']);
    });

    it('indents the actions to the text', () => {
        const actions = <button type="button">Remove</button>;
        const bare = render(<SettingsListItem title="Workshop laptop" actions={actions} />);
        expect([...slotOf(bare.container, 'actions').classList]).toEqual(ACTIONS);
        cleanup();
        const tray = render(
            <SettingsList variant="tray" aria-label="Your passkeys">
                <SettingsListItem title="Workshop laptop" icon={<svg />} actions={actions} />
            </SettingsList>,
        );
        expect([...slotOf(tray.container, 'actions').classList]).toEqual([
            ...ACTIONS,
            'max-sm:ps-[26px]',
        ]);
    });

    it('has no tab stop of its own', () => {
        const { container } = render(
            <SettingsList aria-label="Your passkeys">
                <SettingsListItem
                    title="Workshop laptop"
                    meta="Added 12 March"
                    icon={<svg />}
                    actions="x"
                    menu="y"
                />
            </SettingsList>,
        );
        expect(container.querySelector('[tabindex]')).toBeNull();
    });
});

describe('SettingsBlock', () => {
    it('draws its class string and its children', () => {
        const { container } = render(
            <SettingsBlock className="text-xs">
                <p>Making new codes ends the old ones.</p>
            </SettingsBlock>,
        );
        const block = container.firstElementChild!;
        expect(block.tagName).toBe('DIV');
        expect(block.getAttribute('data-slot')).toBe('settings-block');
        expect([...block.classList]).toEqual([
            'border-border',
            'border-t',
            'px-[18px]',
            'py-3.5',
            'first:border-t-0',
            'text-xs',
        ]);
        expect(block.textContent).toBe('Making new codes ends the old ones.');
    });
});
