import { useState, type ReactElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { SwitchField } from './SwitchField';
import {
    SWITCH_FIELD_CONTROL_END,
    SWITCH_FIELD_DESCRIPTION_END,
    SWITCH_FIELD_LABEL_END,
    SWITCH_FIELD_REASON,
    SWITCH_FIELD_REASON_END,
    SWITCH_FIELD_ROW_END,
} from './switchClasses';

installDomShims();
afterEach(cleanup);

const control = (): HTMLElement => screen.getByRole('switch');
const description = (root: HTMLElement): HTMLElement =>
    root.querySelector('[data-slot="switch-field-description"]') as HTMLElement;

describe('SwitchField', () => {
    it('names the switch by its label', () => {
        render(<SwitchField label="Text the customer" />);
        expect(screen.getByRole('switch', { name: 'Text the customer' })).toBeTruthy();
    });

    it('is named by the label it draws now, after the label changes', () => {
        // The switch library writes no `aria-label` of its own, so the `<label for>` names the
        // switch live; this pins that, beside the Vue twin, whose engine copies the label once.
        const { rerender } = render(<SwitchField label="Text the customer" />);
        expect(control().getAttribute('aria-label')).toBeNull();
        rerender(<SwitchField label="Text the customer when the bike is ready" />);
        expect(
            screen.getByRole('switch', { name: 'Text the customer when the bike is ready' }),
        ).toBeTruthy();
    });

    it('is named by the label alone beside a description and a reason', () => {
        render(
            <SwitchField
                label="Text the customer"
                description="A message when the repair is done"
                disabledReason="No phone number on file"
            />,
        );
        const button = screen.getByRole('switch', { name: 'Text the customer' });
        const described = (button.getAttribute('aria-describedby') ?? '')
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim());
        expect(described).toEqual(['A message when the repair is done', 'No phone number on file']);
    });

    it("is named by a consumer's aria-label given beside the label", () => {
        // The two are exclusive and a development build warns; the button's own `aria-label`
        // outranks the `<label htmlFor>`, as it does on the Vue twin.
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(<SwitchField label="Text the customer" aria-label="Notify" />);
        expect(screen.getByRole('switch', { name: 'Notify' })).toBeTruthy();
        warn.mockRestore();
    });

    it('describes the switch with the description', () => {
        render(
            <SwitchField
                label="Text the customer"
                description="Sent once, when the job is marked done."
            />,
        );
        expect(
            screen.getByRole('switch', { description: 'Sent once, when the job is marked done.' }),
        ).toBeTruthy();
    });

    it("joins a consumer's aria-describedby", () => {
        render(
            <>
                <p id="sms-cost">Each text costs the workshop.</p>
                <SwitchField
                    label="Text the customer"
                    description="Sent once, when the job is marked done."
                    aria-describedby="sms-cost"
                />
            </>,
        );
        expect(control().getAttribute('aria-describedby')!.split(' ')[0]).toBe('sms-cost');
        expect(
            screen.getByRole('switch', {
                description:
                    'Each text costs the workshop. Sent once, when the job is marked done.',
            }),
        ).toBeTruthy();
    });

    it('toggles from the label', () => {
        const onValueChange = vi.fn();
        render(
            <SwitchField label="Text the customer" value={false} onValueChange={onValueChange} />,
        );
        fireEvent.click(screen.getByText('Text the customer'));
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    it('toggles from the description', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(description(container));
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    describe('the room beside short words', () => {
        const rect = (left: number, top: number, width: number, height: number) =>
            ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
        /** jsdom lays nothing out: a 700px row, its 20px switch and a 40px label at its start. */
        const layOut = (row: Element, rtl = false) => {
            const place = (part: Element, left: number, width: number) => {
                const start = rtl ? 700 - left - width : left;
                part.getBoundingClientRect = () => rect(start, 10, width, 20);
            };
            place(row.querySelector('[role="switch"]')!, 0, 20);
            place(row.querySelector('label')!, 30, 40);
        };
        const press = (row: Element, clientX: number, clientY = 20) => {
            fireEvent.click(row, { clientX, clientY });
        };

        it('does nothing beside the label or below it, in either direction', () => {
            for (const rtl of [false, true]) {
                const onValueChange = vi.fn();
                const { container } = render(
                    <SwitchField
                        side="start"
                        label="Short"
                        description="Sends an email when the job is done."
                        onValueChange={onValueChange}
                    />,
                );
                const row = container.querySelector('[data-slot="switch-field"]')!;
                layOut(row, rtl);
                const x = (left: number) => (rtl ? 700 - left : left);
                press(row, x(400));
                press(row, x(400), 38);
                press(row, x(50), 38);
                expect(onValueChange).toHaveBeenCalledTimes(0);
                // The gap between the switch and the label is theirs.
                press(row, x(25));
                expect(onValueChange).toHaveBeenCalledTimes(1);
                cleanup();
            }
        });

        it('keeps the row over and under a label that stands alone', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <SwitchField side="start" label="Short" onValueChange={onValueChange} />,
            );
            const row = container.querySelector('[data-slot="switch-field"]')!;
            layOut(row);
            press(row, 50, 2);
            press(row, 5, 38);
            expect(onValueChange).toHaveBeenCalledTimes(2);
            press(row, 400, 2);
            expect(onValueChange).toHaveBeenCalledTimes(2);
        });

        it('keeps the whole settings row', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <SwitchField
                    label="Short"
                    description="Sends an email."
                    onValueChange={onValueChange}
                />,
            );
            const row = container.querySelector('[data-slot="switch-field"]')!;
            layOut(row);
            press(row, 400);
            press(row, 400, 38);
            expect(onValueChange).toHaveBeenCalledTimes(2);
        });
    });

    it('does not toggle when a press ends a text selection in the description', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                onValueChange={onValueChange}
            />,
        );
        const selection = vi
            .spyOn(window, 'getSelection')
            .mockReturnValue({ toString: () => 'Sent' } as Selection);
        try {
            fireEvent.click(description(container));
            expect(onValueChange).not.toHaveBeenCalled();
        } finally {
            selection.mockRestore();
        }
    });

    it('does not toggle twice from the switch', () => {
        const onValueChange = vi.fn();
        render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(control());
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    it('does nothing when disabled', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                value={false}
                disabled
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(screen.getByText('Text the customer'));
        fireEvent.click(description(container));
        fireEvent.click(control());
        expect(onValueChange).not.toHaveBeenCalled();
        const label = container.querySelector('label')!;
        expect(label.className.split(/\s+/)).toEqual(
            expect.arrayContaining(['opacity-50', 'cursor-not-allowed']),
        );
    });

    it('keeps its own value when uncontrolled', () => {
        render(<SwitchField label="Text the customer" />);
        expect(control().getAttribute('aria-checked')).toBe('false');
        fireEvent.click(screen.getByText('Text the customer'));
        expect(control().getAttribute('aria-checked')).toBe('true');
    });

    it('follows the parent when it accepts the change', () => {
        function Parent() {
            const [on, setOn] = useState(true);
            return <SwitchField label="Text the customer" value={on} onValueChange={setOn} />;
        }
        render(<Parent />);
        fireEvent.click(control());
        expect(control().getAttribute('aria-checked')).toBe('false');
    });

    it('lands the id on the switch', () => {
        const { container } = render(
            <SwitchField label="Text the customer" id="notify-done" data-testid="notify" />,
        );
        expect(control().id).toBe('notify-done');
        expect(control().getAttribute('data-testid')).toBe('notify');
        expect(container.querySelector('label')!.getAttribute('for')).toBe('notify-done');
    });

    it('merges a consumer class on the row', () => {
        const { container } = render(
            <SwitchField label="Text the customer" className="max-w-sm" style={{ marginTop: 4 }} />,
        );
        const row = container.querySelector<HTMLElement>('[data-slot="switch-field"]')!;
        expect(row.className.split(/\s+/)).toEqual(expect.arrayContaining(['grid', 'max-w-sm']));
        expect(row.style.marginTop).toBe('4px');
        expect(control().className).not.toContain('max-w-sm');
    });

    it('sets the small switch on the label line', () => {
        const { unmount } = render(<SwitchField label="Text the customer" size="sm" />);
        expect(control().className.split(/\s+/)).toContain('mt-0.5');
        unmount();
        render(<SwitchField label="Text the customer" />);
        expect(control().className.split(/\s+/)).not.toContain('mt-0.5');
    });

    it("runs a consumer's onClick on the switch first and its own report after", () => {
        const order: string[] = [];
        render(
            <SwitchField
                label="Text the customer"
                onClick={() => order.push('consumer')}
                onValueChange={() => order.push('own')}
            />,
        );
        fireEvent.click(control());
        expect(order).toEqual(['consumer', 'own']);
    });

    describe('the settings row, a disabled reason and no visible label', () => {
        const row = (container: HTMLElement): HTMLElement =>
            container.querySelector('[data-slot="switch-field"]') as HTMLElement;
        const classes = (element: Element): string[] => element.className.split(/\s+/);

        it('keeps the leading row with side start', () => {
            // Pinned from the base revision: `side="start"` draws what the row drew before this
            // change, with one attribute added, the row's `data-side`, and the label and the
            // description only as wide as their words.
            const { container } = render(
                <SwitchField
                    id="sms"
                    side="start"
                    label="Text the customer"
                    description="Sent once, when the job is marked done."
                />,
            );
            expect(row(container).getAttribute('data-side')).toBe('start');
            const html = row(container)
                .outerHTML.replace(' data-side="start"', '')
                .replace(/id="[^"]*" data-slot="switch-field-description"/, 'data-slot="d"')
                .replace(/aria-describedby="[^"]*"/, 'aria-describedby="d"');
            expect(html).toBe(BASE_START);
        });

        it('defaults to the settings row', () => {
            const { container } = render(
                <SwitchField label="Text the customer" description="Sent once." />,
            );
            expect(row(container).getAttribute('data-side')).toBe('end');
            expect(classes(row(container))).toEqual([
                ...SWITCH_FIELD_ROW_END.split(' '),
                'cursor-pointer',
            ]);
        });

        it('draws the settings row with side end', () => {
            const { container } = render(
                <SwitchField side="end" label="Text the customer" description="Sent once." />,
            );
            expect(classes(row(container))).toEqual([
                ...SWITCH_FIELD_ROW_END.split(' '),
                'cursor-pointer',
            ]);
            expect(row(container).lastElementChild).toBe(control());
            expect(classes(control())).toEqual(
                expect.arrayContaining(SWITCH_FIELD_CONTROL_END.split(' ')),
            );
            expect(classes(container.querySelector('label')!)).toEqual(
                SWITCH_FIELD_LABEL_END.split(' '),
            );
            expect(classes(description(container))).toEqual(
                SWITCH_FIELD_DESCRIPTION_END.split(' '),
            );
            expect(screen.getByRole('switch', { name: 'Text the customer' })).toBeTruthy();
        });

        it('ignores presses with a reason', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <SwitchField
                    label="Add the safety check to every job"
                    disabledReason="Always on for warranty jobs."
                    value
                    onValueChange={onValueChange}
                />,
            );
            const sw = screen.getByRole('switch', { name: 'Add the safety check to every job' });
            expect(sw.getAttribute('aria-disabled')).toBe('true');
            expect((sw as HTMLButtonElement).disabled).toBe(false);
            fireEvent.click(sw);
            fireEvent.click(screen.getByText('Add the safety check to every job'));
            fireEvent.click(row(container));
            expect(onValueChange).not.toHaveBeenCalled();
            expect(sw.getAttribute('aria-checked')).toBe('true');
            expect(
                screen.getByRole('switch', { description: 'Always on for warranty jobs.' }),
            ).toBe(sw);
        });

        it('posts nothing when disabled with a reason, as a disabled one, and keeps the rest', () => {
            const posted = (props: Partial<Parameters<typeof SwitchField>[0]>) => {
                const { container, unmount } = render(
                    <form>
                        <SwitchField label="Text the customer" value name="reminder" {...props} />
                    </form>,
                );
                const form = container.querySelector('form')!;
                const sw = screen.getByRole('switch');
                const state = {
                    value: new FormData(form).get('reminder'),
                    focusable: !(sw as HTMLButtonElement).disabled,
                    described: sw.getAttribute('aria-describedby')
                        ? document.getElementById(sw.getAttribute('aria-describedby')!)?.textContent
                        : undefined,
                };
                unmount();
                return state;
            };
            const reason = 'Always on for warranty jobs.';
            expect(posted({ disabled: true, disabledReason: reason })).toEqual({
                value: null,
                focusable: true,
                described: reason,
            });
            expect(posted({ disabledReason: reason }).value).toBe('on');
            expect(posted({ disabled: true }).value).toBeNull();
            expect(posted({}).value).toBe('on');
        });

        it('keeps its own value unchanged with a reason when uncontrolled', () => {
            render(<SwitchField label="Text the customer" disabledReason="Always on." />);
            fireEvent.click(control());
            expect(control().getAttribute('aria-checked')).toBe('false');
        });

        it('fades the label and the switch, not the reason', () => {
            const { container, unmount } = render(
                <SwitchField
                    label="Text the customer"
                    description="Sent once."
                    disabledReason="Always on for warranty jobs."
                />,
            );
            expect(classes(container.querySelector('label')!)).toContain('opacity-50');
            // The fade is on the track's colour and the thumb, never on the button that draws
            // the focus ring, so a keyboard user lands on a ring at full strength.
            expect(classes(control())).not.toContain('opacity-50');
            expect(classes(control())).toEqual(
                expect.arrayContaining([
                    'bg-muted-foreground/50',
                    'data-[state=checked]:bg-primary/50',
                    '*:opacity-50',
                    'focus-visible:ring-2',
                    'focus-visible:ring-ring',
                ]),
            );
            expect(classes(control())).not.toContain('bg-muted-foreground');
            const reason = container.querySelector('[data-slot="switch-field-reason"]')!;
            expect(classes(reason)).toEqual(SWITCH_FIELD_REASON_END.split(' '));
            expect(classes(description(container))).not.toContain('opacity-50');
            expect(
                screen.getByRole('switch', {
                    description: 'Sent once. Always on for warranty jobs.',
                }),
            ).toBeTruthy();
            unmount();
            const start = render(
                <SwitchField side="start" label="Text the customer" disabledReason="Always on." />,
            );
            expect(
                classes(start.container.querySelector('[data-slot="switch-field-reason"]')!),
            ).toEqual(SWITCH_FIELD_REASON.split(' '));
        });

        it('draws no label with aria-label', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <SwitchField
                    aria-label="Put rush jobs first"
                    value={false}
                    onValueChange={onValueChange}
                />,
            );
            expect(container.querySelector('label')).toBeNull();
            expect(screen.getByRole('switch', { name: 'Put rush jobs first' })).toBeTruthy();
            fireEvent.click(row(container));
            expect(onValueChange).not.toHaveBeenCalled();
            fireEvent.click(control());
            expect(onValueChange.mock.calls).toEqual([[true]]);
        });

        it('draws a label-less row as a bare switch', () => {
            const { container } = render(<SwitchField aria-label="Put rush jobs first" value />);
            expect(classes(row(container))).toEqual(['inline-flex']);
            expect(classes(control()).filter((c) => /^(col|row)-/.test(c))).toEqual([]);
            cleanup();
            const described = render(
                <SwitchField aria-label="Put rush jobs first" description="Rush jobs go first." />,
            );
            expect(classes(row(described.container))).toEqual(SWITCH_FIELD_ROW_END.split(' '));
        });

        it('lets a reason win over disabled: focusable, inert, described', () => {
            const onValueChange = vi.fn();
            render(
                <SwitchField
                    label="Add the safety check to every job"
                    disabled
                    disabledReason="Always on for warranty jobs."
                    value
                    onValueChange={onValueChange}
                />,
            );
            const sw = control() as HTMLButtonElement;
            expect(sw.disabled).toBe(false);
            expect(sw.getAttribute('aria-disabled')).toBe('true');
            sw.focus();
            expect(document.activeElement).toBe(sw);
            fireEvent.keyDown(sw, { key: ' ' });
            fireEvent.keyDown(sw, { key: 'Enter' });
            fireEvent.click(sw);
            fireEvent.click(screen.getByText('Add the safety check to every job'));
            expect(onValueChange).not.toHaveBeenCalled();
            expect(sw.getAttribute('aria-checked')).toBe('true');
            expect(
                screen.getByRole('switch', { description: 'Always on for warranty jobs.' }),
            ).toBe(sw);
            expect(classes(sw)).not.toContain('opacity-50');
            cleanup();
            render(<SwitchField label="Text the customer" disabled />);
            expect((control() as HTMLButtonElement).disabled).toBe(true);
        });

        it('draws the settings row with the pointer, and a disabled one without', () => {
            const rowOf = (element: ReactElement) => {
                const { container, unmount } = render(element);
                const list = classes(row(container));
                unmount();
                return list;
            };
            expect(rowOf(<SwitchField label="Text the customer" />)).toContain('cursor-pointer');
            const off = rowOf(<SwitchField label="Text the customer" disabled />);
            expect(off).toContain('cursor-not-allowed');
            expect(off).not.toContain('cursor-pointer');
            expect(
                rowOf(<SwitchField label="Text the customer" disabledReason="Always on." />),
            ).toContain('cursor-not-allowed');
        });

        it('warns without a name', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { unmount } = render(<SwitchField />);
            expect(error).toHaveBeenCalledTimes(1);
            expect(String(error.mock.calls[0]?.[0])).toContain('no name');
            unmount();
            render(<SwitchField aria-labelledby="elsewhere" />);
            expect(error).toHaveBeenCalledTimes(1);
            error.mockRestore();
        });

        it('warns when label and aria-label meet', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            render(<SwitchField label="Text the customer" aria-label="Text them" />);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('exclusive');
            warn.mockRestore();
        });

        it('draws no hover fill', () => {
            for (const side of ['start', 'end'] as const) {
                const { container, unmount } = render(
                    <SwitchField side={side} label="Text the customer" description="Sent once." />,
                );
                expect(classes(row(container)).filter((c) => c.startsWith('hover:'))).toEqual([]);
                unmount();
            }
        });
    });
});

/**
 * The base revision's row, recorded before this change, with the description's generated id
 * normalised (and, there, the fallthrough of the then unknown `side` attribute removed).
 * The two `data-slot` values on the switch and its thumb were added on main since that revision.
 */
const BASE_START =
    '<div data-slot="switch-field" class="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 gap-y-px text-start text-[13.5px]"><button type="button" role="switch" aria-checked="false" data-state="unchecked" value="on" id="sms" aria-describedby="d" data-slot="switch" class="relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-muted-foreground transition-colors data-[state=checked]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 h-5 w-9"><span data-state="unchecked" data-slot="switch-thumb" class="pointer-events-none block rounded-full bg-background shadow transition-transform translate-x-0.5 data-[state=checked]:bg-primary-foreground h-4 w-4 data-[state=checked]:translate-x-4.5"></span></button><label for="sms" class="justify-self-start cursor-pointer font-medium leading-5 text-foreground">Text the customer</label><p data-slot="d" class="col-start-2 justify-self-start text-[12.5px] text-muted-foreground">Sent once, when the job is marked done.</p></div>';
