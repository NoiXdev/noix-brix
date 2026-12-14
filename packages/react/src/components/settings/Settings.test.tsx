import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Badge } from '../badge';
import { Switch } from '../switch';
import { SettingsCard } from './SettingsCard';
import { SettingsFigure } from './SettingsFigure';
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
            `"<div data-slot="card" data-size="default" class="ring-foreground/10 bg-card text-card-foreground rounded-xl text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[&gt;img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col gap-0 py-0 overflow-visible"><h2 data-slot="settings-card-title" class="px-[18px] pt-3.5 text-[15px] font-semibold">Opening hours</h2><p class="text-muted-foreground px-[18px] pt-0.5 text-[12.5px]">Shown on receipts.</p><div class="mt-2"></div></div>"`,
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
});
