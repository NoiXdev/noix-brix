import { cleanup, render, screen, within } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { ChoiceCards, RadioGroup } from '../radio-group';
import { FormField, type FormFieldSlotProps } from './FormField';
import { useFormFieldContext } from './formFieldContext';

afterEach(cleanup);

const root = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement;
const label = (container: HTMLElement): HTMLLabelElement =>
    container.querySelector('label') as HTMLLabelElement;

type Field = { id: string; describedBy: string | undefined };
const bound = ({ id, describedBy }: Field) => <input id={id} aria-describedby={describedBy} />;

describe('FormField', () => {
    it('renders the label linked to the field id and the control', () => {
        const { container } = render(
            <FormField id="tag" label="Tag number">
                {({ id }) => <input id={id} />}
            </FormField>,
        );
        expect(label(container).textContent).toBe('Tag number');
        expect(label(container).htmlFor).toBe('tag');
        expect(container.querySelector('input')).not.toBeNull();
    });

    it('packs its rows at the top when a parent grid stretches it (content-start)', () => {
        // A field beside a taller neighbour in a grid row is stretched to the row's height; with
        // `align-content: normal` the extra height would go to its own rows and push the label
        // down beside the neighbour.
        const { container } = render(
            <FormField id="bike" label="Bike">
                {() => null}
            </FormField>,
        );
        expect(root(container).className).toBe(
            'grid grid-cols-[minmax(0,1fr)] content-start gap-1.5',
        );
    });

    it('keeps its one column within the space it is given (minmax(0,1fr))', () => {
        // The implicit track is `auto`, which grows to the min-content width of a wide control
        // (a date field at the touch size, a select with a long chosen label) and pushes every
        // field of a stacked form past its container. A shrinkable track holds the column to
        // the field's width, and the control, the label, the hint and the error shrink or wrap
        // inside it.
        const { container } = render(
            <FormField id="bike" label="Bike" hint="The frame number" error="Required">
                {({ attrs }) => <input {...attrs} />}
            </FormField>,
        );
        expect(root(container).classList).toContain('grid-cols-[minmax(0,1fr)]');
        // Nothing in the field asks for a second column: every part is a direct child of the
        // root, one to a row, and none is kept from wrapping.
        for (const part of root(container).children) {
            expect(part.className).not.toMatch(/col-span|col-start|whitespace-nowrap|truncate/);
        }
    });

    it('marks its root and its label so the page-density styles can find them', () => {
        const { container } = render(
            <FormField id="bike" label="Bike">
                {() => null}
            </FormField>,
        );
        expect(root(container).getAttribute('data-slot')).toBe('form-field');
        expect(root(container).classList.contains('grid')).toBe(true);
        expect(root(container).classList.contains('gap-1.5')).toBe(true);
        expect(label(container).getAttribute('data-slot')).toBe('label');
        expect(root(container).querySelector(':scope > [data-slot="label"]')).not.toBeNull();
    });

    describe('root attributes', () => {
        it('lands className on the root and lets it win a conflict', () => {
            const { container } = render(
                <FormField label="Bike" className="gap-4 max-w-sm">
                    {() => null}
                </FormField>,
            );
            const classes = root(container).classList;
            expect(classes.contains('grid')).toBe(true);
            expect(classes.contains('max-w-sm')).toBe(true);
            expect(classes.contains('gap-4')).toBe(true);
            expect(classes.contains('gap-1.5')).toBe(false);
        });

        it('lands a data attribute on the root', () => {
            const { container } = render(
                <FormField label="Bike" data-testid="field">
                    {() => null}
                </FormField>,
            );
            expect(root(container).getAttribute('data-testid')).toBe('field');
        });

        it('does not let a consumer overwrite data-slot', () => {
            const { container } = render(
                <FormField label="Bike" data-slot="other">
                    {() => null}
                </FormField>,
            );
            expect(root(container).getAttribute('data-slot')).toBe('form-field');
        });
    });

    it('generates an id and hands it to the control when none is given', () => {
        const { container } = render(<FormField label="Bike">{bound}</FormField>);
        const target = label(container).htmlFor;
        expect(target).toBeTruthy();
        expect(container.querySelector('input')!.id).toBe(target);
    });

    it('gives two fields in one page two different ids, each bound by its control', () => {
        const { container } = render(
            <div>
                <FormField label="Tag number">{bound}</FormField>
                <FormField label="Customer name">{bound}</FormField>
            </div>,
        );
        const [first, second] = Array.from(container.querySelectorAll('label')).map(
            (l) => l.htmlFor,
        );
        expect(first).toBeTruthy();
        expect(first).not.toBe(second);
        for (const target of [first, second]) {
            expect(document.getElementById(target!)).not.toBeNull();
        }
    });

    it('points the label at the control the control binds the id on', () => {
        const { container } = render(<FormField label="Tag number">{bound}</FormField>);
        const control = container.querySelector('input')!;
        expect(label(container).htmlFor).toBe(control.id);
        expect(document.getElementById(label(container).htmlFor)).toBe(control);
    });

    it('leaves the label pointing at nothing when the control does not bind the id', () => {
        // The documented trap: the `id` prop only fixes the value the control receives. A control
        // that ignores it leaves the label dangling, and a check can see it.
        const { container } = render(
            <FormField id="tag" label="Tag number">
                {() => <input />}
            </FormField>,
        );
        expect(label(container).htmlFor).toBe('tag');
        expect(document.getElementById('tag')).toBeNull();
    });

    it('hands a caller-supplied id to the control as well', () => {
        const { container } = render(
            <FormField id="tag" label="Tag number">
                {bound}
            </FormField>,
        );
        expect(container.querySelector('input')!.id).toBe('tag');
    });

    it('renders the note between the control and the error', () => {
        const { container } = render(
            <FormField
                id="tag"
                label="Tag number"
                error="Required"
                note={<small>On the handlebar tag</small>}
            >
                {bound}
            </FormField>,
        );
        const order = root(container).children;
        expect(order[1]?.tagName).toBe('INPUT');
        // The note is wrapped, so that the wrapper can carry the id `describedBy` names; the
        // caller's own content is inside it, unchanged.
        expect(order[2]?.firstElementChild?.tagName).toBe('SMALL');
        expect(order[3]?.getAttribute('role')).toBe('alert');
    });

    it('shows the error message and marks it as an alert in the destructive colour', () => {
        const { container } = render(
            <FormField id="mail" label="Customer e-mail" error="Required">
                {() => null}
            </FormField>,
        );
        const error = container.querySelector('[role="alert"]')!;
        expect(error.textContent).toBe('Required');
        expect(error.classList.contains('text-destructive')).toBe(true);
    });

    it('renders no alert without an error', () => {
        const { container } = render(
            <FormField id="bike" label="Bike">
                {() => null}
            </FormField>,
        );
        expect(container.querySelector('[role="alert"]')).toBeNull();
    });

    describe('describedBy', () => {
        it('ties a control bound to describedBy to the error message', () => {
            const { container } = render(
                <FormField label="Customer e-mail" error="Not an e-mail address">
                    {bound}
                </FormField>,
            );
            const describedBy = container.querySelector('input')!.getAttribute('aria-describedby');
            expect(describedBy).toBeTruthy();
            const target = document.getElementById(describedBy!)!;
            expect(target.textContent).toBe('Not an e-mail address');
            expect(target.getAttribute('role')).toBe('alert');
        });

        it('derives the error id from the field id', () => {
            const { container } = render(
                <FormField id="mail" label="Customer e-mail" error="Required">
                    {bound}
                </FormField>,
            );
            expect(container.querySelector('[role="alert"]')!.id).toBe('mail-error');
            expect(container.querySelector('input')!.getAttribute('aria-describedby')).toBe(
                'mail-error',
            );
        });

        it('hands the control no describedBy while there is no error and no note', () => {
            let seen: Field | undefined;
            const { container } = render(
                <FormField label="Customer e-mail">
                    {(field) => {
                        seen = field;
                        return bound(field);
                    }}
                </FormField>,
            );
            expect(seen!.describedBy).toBeUndefined();
            expect(container.querySelector('input')!.hasAttribute('aria-describedby')).toBe(false);
        });

        // A visible hint that is never announced is a hint only sighted users get.
        it('names the note as well, so a hint is announced with the control', () => {
            const { container } = render(
                <FormField id="tag" label="Tag number" note={<small>On the handlebar tag</small>}>
                    {bound}
                </FormField>,
            );
            expect(container.querySelector('input')!.getAttribute('aria-describedby')).toBe(
                'tag-note',
            );
            expect(document.getElementById('tag-note')!.textContent).toBe('On the handlebar tag');
        });

        it('names the note before the error, which is reading order', () => {
            const { container } = render(
                <FormField
                    id="tag"
                    label="Tag number"
                    error="Required"
                    note={<small>On the handlebar tag</small>}
                >
                    {bound}
                </FormField>,
            );
            expect(container.querySelector('input')!.getAttribute('aria-describedby')).toBe(
                'tag-note tag-error',
            );
        });

        // Every id in `describedBy` has to resolve: a dangling IDREF describes nothing.
        it('names only ids that are in the document', () => {
            for (const note of [undefined, <small key="n">Hint</small>]) {
                const { container, unmount } = render(
                    <FormField id="tag" label="Tag number" error="Required" note={note}>
                        {bound}
                    </FormField>,
                );
                const named = container
                    .querySelector('input')!
                    .getAttribute('aria-describedby')!
                    .split(' ');
                for (const id of named) {
                    expect(document.getElementById(id), id).not.toBeNull();
                }
                unmount();
            }
        });

        it('renders no note wrapper, and names no note, for an empty note', () => {
            for (const note of [null, undefined, false, ''] as ReactNode[]) {
                const { container, unmount } = render(
                    <FormField id="tag" label="Tag number" note={note}>
                        {bound}
                    </FormField>,
                );
                expect(document.getElementById('tag-note')).toBeNull();
                expect(container.querySelector('input')!.hasAttribute('aria-describedby')).toBe(
                    false,
                );
                unmount();
            }
        });

        it('keeps a note given as zero, which is content', () => {
            const { container } = render(
                <FormField id="tag" label="Tag number" note={0}>
                    {bound}
                </FormField>,
            );
            expect(document.getElementById('tag-note')!.textContent).toBe('0');
            expect(container.querySelector('input')!.getAttribute('aria-describedby')).toBe(
                'tag-note',
            );
        });

        it('shows a control that ignores id and describedBy as unlabelled and undescribed', () => {
            // The contract is pinned, not assumed: nothing in the field can bind them for the
            // control, so a control that ignores them has no name and no description.
            const { container } = render(
                <FormField id="tag" label="Tag number" error="Required" note="Hint">
                    {() => <input />}
                </FormField>,
            );
            const control = container.querySelector('input')!;
            expect(control.id).toBe('');
            expect(control.labels?.length).toBe(0);
            expect(control.hasAttribute('aria-describedby')).toBe(false);
        });

        it('names a control that binds both: label for the name, note and error for the description', () => {
            const { container } = render(
                <FormField id="tag" label="Tag number" error="Required" note="Hint">
                    {bound}
                </FormField>,
            );
            const control = container.querySelector('input')!;
            expect(control.labels?.[0]).toBe(label(container));
            expect(control.getAttribute('aria-describedby')).toBe('tag-note tag-error');
        });
    });

    describe('labelVariant', () => {
        const capsClasses = [
            'text-[10.5px]',
            'font-extrabold',
            'tracking-[0.1em]',
            'uppercase',
            'text-muted-foreground',
        ];
        const classesOf = (el: Element) => Array.from(el.classList);

        it('keeps the sentence-case label by default', () => {
            const { container } = render(
                <FormField id="e" label="Bike">
                    {() => null}
                </FormField>,
            );
            const classes = classesOf(label(container));
            expect(classes).toEqual(expect.arrayContaining(['text-sm', 'font-medium']));
            for (const capsClass of capsClasses) expect(classes).not.toContain(capsClass);
        });

        it('renders the same markup for labelVariant="default" as for none', () => {
            const a = render(
                <FormField id="e" label="Bike" labelVariant="default">
                    {() => null}
                </FormField>,
            );
            const withVariant = a.container.innerHTML;
            a.unmount();
            const b = render(
                <FormField id="e" label="Bike">
                    {() => null}
                </FormField>,
            );
            expect(withVariant).toBe(b.container.innerHTML);
        });

        it('uppercases and widens the label for labelVariant="caps"', () => {
            const { container } = render(
                <FormField id="e" label="Customer name" labelVariant="caps">
                    {() => null}
                </FormField>,
            );
            expect(classesOf(label(container))).toEqual(expect.arrayContaining(capsClasses));
        });

        it('colours the caps label with the role and keeps no dark-mode twin of it', () => {
            const { container } = render(
                <FormField id="e" label="Customer name" labelVariant="caps">
                    {() => null}
                </FormField>,
            );
            const classes = classesOf(label(container));
            expect(classes).toContain('text-muted-foreground');
            expect(classes.filter((name) => name.startsWith('dark:'))).toEqual([]);
        });

        it('swaps the default label size and weight instead of stacking both', () => {
            const { container } = render(
                <FormField id="e" label="Customer name" labelVariant="caps">
                    {() => null}
                </FormField>,
            );
            const classes = classesOf(label(container));
            expect(classes).not.toContain('text-sm');
            expect(classes).not.toContain('font-medium');
        });

        it('keeps the label text as written and linked to the field', () => {
            const { container } = render(
                <FormField id="e" label="Customer name" labelVariant="caps">
                    {() => null}
                </FormField>,
            );
            expect(label(container).textContent).toBe('Customer name');
            expect(label(container).htmlFor).toBe('e');
        });

        it('does not leak labelVariant onto the wrapper element', () => {
            const { container } = render(
                <FormField id="e" label="Bike" labelVariant="caps">
                    {() => null}
                </FormField>,
            );
            expect(root(container).getAttribute('labelvariant')).toBeNull();
            expect(root(container).getAttribute('label-variant')).toBeNull();
        });
    });
    describe('required, invalid, hint, a hidden label and disabled', () => {
        type Captured = { current?: FormFieldSlotProps };
        const capture = (into: Captured) =>
            function Control(field: FormFieldSlotProps) {
                into.current = field;
                return <input {...field.attrs} />;
            };
        const input = (container: HTMLElement) =>
            container.querySelector('input') as HTMLInputElement;

        it("keeps today's slot props without the new props", () => {
            const into: Captured = {};
            render(
                <FormField id="f" label="Frame size">
                    {capture(into)}
                </FormField>,
            );
            expect(into.current).toMatchObject({
                id: 'f',
                describedBy: undefined,
                required: false,
                invalid: false,
                disabled: false,
            });
        });

        it("keeps today's label and error without the new props", () => {
            const { container } = render(
                <FormField id="f" label="Frame size" error="Enter a frame size">
                    {({ id }) => <input id={id} />}
                </FormField>,
            );
            expect(label(container).textContent).toBe('Frame size');
            expect(container.querySelector('[data-slot="form-field-required"]')).toBeNull();
            expect(container.querySelector('[data-slot="form-field-hint"]')).toBeNull();
            expect(label(container).classList.contains('sr-only')).toBe(false);
        });

        it('leaves attrs keys out when they do not apply', () => {
            const into: Captured = {};
            render(<FormField id="f">{capture(into)}</FormField>);
            expect(Object.keys(into.current!.attrs)).toEqual(['id']);
        });

        it('binds whole through attrs', () => {
            const into: Captured = {};
            const { container } = render(
                <FormField id="f" label="Frame size" required error="Enter a frame size">
                    {capture(into)}
                </FormField>,
            );
            const control = input(container);
            expect(control.id).toBe('f');
            expect(control.getAttribute('aria-required')).toBe('true');
            expect(control.hasAttribute('required')).toBe(false);
            expect(control.getAttribute('aria-invalid')).toBe('true');
            expect(control.getAttribute('aria-describedby')).toBe('f-error');
            expect(control.getAttribute('aria-labelledby')).toBe('f-label');
            expect(label(container).id).toBe('f-label');
            expect(into.current).toMatchObject({ required: true, invalid: true });
        });

        it("names a control by the label through attrs, over the control's own aria-label", () => {
            const { container } = render(
                <FormField id="f" label="Frame size">
                    {(field) => <input aria-label="Frame size in centimetres" {...field.attrs} />}
                </FormField>,
            );
            expect(within(container).getByRole('textbox', { name: 'Frame size' })).toBe(
                input(container),
            );
            // Bound without `aria-labelledby`, the control keeps the name it gives itself.
            cleanup();
            const own = render(
                <FormField id="f" label="Frame size">
                    {({ attrs }) => (
                        <input
                            {...attrs}
                            aria-labelledby={undefined}
                            aria-label="Frame size in centimetres"
                        />
                    )}
                </FormField>,
            );
            expect(
                within(own.container).getByRole('textbox', { name: 'Frame size in centimetres' }),
            ).toBe(input(own.container));
        });

        it('keeps the hint beside the error', () => {
            const into: Captured = {};
            const { container } = render(
                <FormField
                    id="f"
                    label="Frame size"
                    hint="As printed on the frame"
                    error="Enter a frame size"
                    note={<small>Measured seat tube</small>}
                >
                    {capture(into)}
                </FormField>,
            );
            const hint = container.querySelector('[data-slot="form-field-hint"]')!;
            expect(hint.textContent).toBe('As printed on the frame');
            expect(hint.getAttribute('role')).toBeNull();
            expect(container.querySelector('[role="alert"]')!.textContent).toBe(
                'Enter a frame size',
            );
            expect(input(container).getAttribute('aria-describedby')).toBe('f-hint f-note f-error');
            expect(into.current!.describedBy).toBe('f-hint f-note f-error');
            const order = [...root(container).children].map((el) => el.id || el.tagName);
            expect(order).toEqual(['f-label', 'f', 'f-hint', 'f-note', 'f-error']);
        });

        it('hands the hint and the error to a control that reads the context', () => {
            const seen: { current?: FormFieldSlotProps | null } = {};
            function Probe() {
                seen.current = useFormFieldContext();
                return null;
            }
            render(
                <FormField
                    id="f"
                    label="Frame size"
                    hint="As printed on the frame"
                    error="Enter a frame size"
                >
                    {() => <Probe />}
                </FormField>,
            );
            expect(seen.current?.describedBy).toBe('f-hint f-error');
            expect(seen.current?.attrs['aria-describedby']).toBe('f-hint f-error');
            expect(seen.current?.invalid).toBe(true);
        });

        it('names the hint, the note and the error in that order without the error', () => {
            const { container } = render(
                <FormField
                    id="f"
                    label="Frame size"
                    hint="As printed on the frame"
                    note={<small>Measured seat tube</small>}
                >
                    {capture({})}
                </FormField>,
            );
            expect(input(container).getAttribute('aria-describedby')).toBe('f-hint f-note');
            const hint = container.querySelector('[data-slot="form-field-hint"]')!;
            expect(hint.id).toBe('f-hint');
            expect([...hint.classList]).toEqual(['text-muted-foreground', 'text-xs']);
            const order = [...root(container).children].map((el) => el.tagName);
            expect(order).toEqual(['LABEL', 'INPUT', 'P', 'DIV']);
        });

        it("draws the marker in the label's ink, hidden from assistive technology", () => {
            const { container } = render(
                <FormField id="f" label="Frame size" required>
                    {capture({})}
                </FormField>,
            );
            const star = container.querySelector('[data-slot="form-field-required"]')!;
            expect(star.textContent).toBe('*');
            expect(star.getAttribute('aria-hidden')).toBe('true');
            expect([...star.classList]).toEqual(['font-semibold']);
            const named = [...label(container).childNodes]
                .filter((n) => !(n instanceof HTMLElement && n.getAttribute('aria-hidden')))
                .map((n) => n.textContent)
                .join('');
            expect(named).toBe('Frame size');
        });

        it('draws no label without one', () => {
            const into: Captured = {};
            const { container } = render(<FormField id="f">{capture(into)}</FormField>);
            expect(container.querySelector('label')).toBeNull();
            expect(into.current!.attrs['aria-labelledby']).toBeUndefined();
        });

        it('keeps a hidden label for the control', () => {
            const { container } = render(
                <FormField id="f" label="Frame size" labelHidden>
                    {capture({})}
                </FormField>,
            );
            expect(label(container).classList.contains('sr-only')).toBe(true);
            expect(label(container).htmlFor).toBe('f');
            expect(label(container).textContent).toBe('Frame size');
        });

        it('hands disabled to the control and fades the label', () => {
            const into: Captured = {};
            const { container } = render(
                <FormField id="f" label="Frame size" disabled>
                    {capture(into)}
                </FormField>,
            );
            expect(into.current!.disabled).toBe(true);
            expect(into.current!.attrs.disabled).toBe(true);
            expect(input(container).disabled).toBe(true);
            expect(label(container).classList.contains('opacity-50')).toBe(true);
        });
    });

    describe('around a group', () => {
        const options = [
            { value: 'pickup', label: 'Collect from the workshop' },
            { value: 'delivery', label: 'Deliver to the customer' },
        ];

        for (const [name, Group] of [
            ['RadioGroup', RadioGroup],
            ['ChoiceCards', ChoiceCards],
        ] as const) {
            it(`names a ${name} by the field's label through attrs`, () => {
                const { container } = render(
                    <FormField id="handover" label="Handover" required error="Choose one">
                        {(field) => (
                            <Group
                                {...field.attrs}
                                required={field.required}
                                groupLabel="Handover"
                                options={options}
                            />
                        )}
                    </FormField>,
                );
                const radiogroup = container.querySelector('[role="radiogroup"]')!;
                const labelledBy = radiogroup.getAttribute('aria-labelledby')!;
                expect(document.getElementById(labelledBy)?.tagName).toBe('LABEL');
                expect(document.getElementById(labelledBy)?.textContent).toBe('Handover*');
                expect(radiogroup.id).toBe('handover');
                expect(radiogroup.getAttribute('aria-describedby')).toBe('handover-error');
                expect(radiogroup.getAttribute('aria-invalid')).toBe('true');
                expect(radiogroup.getAttribute('aria-required')).toBe('true');
            });
        }
    });

    describe('optional, the marker, a faded label and the context', () => {
        const input = (field: FormFieldSlotProps) => <input {...field.attrs} />;

        it("keeps today's field without optional", () => {
            // Pinned from the base revision: without `optional`, `required` and `disabled` the
            // field renders byte for byte what it rendered before this change.
            const { container } = render(
                <FormField id="f" label="Frame number" hint="On the seat tube">
                    {input}
                </FormField>,
            );
            expect(container.innerHTML).toBe(BASE_HINT);
            cleanup();
            const errored = render(
                <FormField
                    id="f"
                    label="Frame number"
                    error="Enter a frame number"
                    labelVariant="caps"
                >
                    {input}
                </FormField>,
            );
            expect(errored.container.innerHTML).toBe(BASE_ERROR);
        });

        it('says optional', () => {
            render(
                <FormField id="f" label="Frame number" optional>
                    {input}
                </FormField>,
            );
            expect(screen.getByRole('textbox', { name: 'Frame number (optional)' })).toBeTruthy();
            const optional = document.querySelector('[data-slot="form-field-optional"]')!;
            expect(optional.textContent).toBe('(optional)');
            expect([...optional.classList]).toEqual(['font-normal', 'text-muted-foreground']);
            expect(optional.getAttribute('aria-hidden')).toBeNull();
        });

        it('takes the optional word from the label contract', () => {
            render(
                <UiLabelsProvider labels={{ formFieldOptional: '(freiwillig)' }}>
                    <FormField id="f" label="Frame number" optional>
                        {input}
                    </FormField>
                </UiLabelsProvider>,
            );
            expect(screen.getByRole('textbox', { name: 'Frame number (freiwillig)' })).toBeTruthy();
        });

        it('lets required win over optional', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container, rerender } = render(
                <FormField id="f" label="Frame number" optional required>
                    {input}
                </FormField>,
            );
            rerender(
                <FormField id="f" label="Frame number" optional required>
                    {input}
                </FormField>,
            );
            expect(container.querySelector('[data-slot="form-field-optional"]')).toBeNull();
            expect(container.querySelector('[data-slot="form-field-required"]')).not.toBeNull();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('exclusive');
            warn.mockRestore();
        });

        it("draws the marker in the label's ink", () => {
            const { container } = render(
                <FormField id="f" label="Frame number" required labelVariant="caps">
                    {input}
                </FormField>,
            );
            const star = container.querySelector('[data-slot="form-field-required"]')!;
            expect([...star.classList]).toEqual(['font-semibold']);
            expect(star.getAttribute('aria-hidden')).toBe('true');
        });

        it('fades the label of a disabled field and not its hint', () => {
            const { container } = render(
                <FormField
                    id="f"
                    label="Frame number"
                    disabled
                    hint="Given by the till"
                    note={<small>Printed on the receipt</small>}
                >
                    {input}
                </FormField>,
            );
            expect(label(container).classList.contains('opacity-50')).toBe(true);
            const hint = container.querySelector('[data-slot="form-field-hint"]')!;
            expect(hint.classList.contains('opacity-50')).toBe(false);
            expect(container.querySelector('#f-note')!.classList.contains('opacity-50')).toBe(
                false,
            );
        });

        it('provides its wiring to a descendant', () => {
            const seen: { current?: FormFieldSlotProps | null } = {};
            function Probe() {
                seen.current = useFormFieldContext();
                return null;
            }
            render(
                <FormField id="f" label="Frame number" required error="Enter a frame number">
                    {() => <Probe />}
                </FormField>,
            );
            expect(seen.current).toMatchObject({
                id: 'f',
                required: true,
                invalid: true,
                attrs: { id: 'f', 'aria-invalid': 'true', 'aria-labelledby': 'f-label' },
            });
        });

        it('provides nothing outside a field', () => {
            const seen: { current?: FormFieldSlotProps | null } = {};
            function Probe() {
                seen.current = useFormFieldContext();
                return null;
            }
            render(<Probe />);
            expect(seen.current).toBeNull();
        });
    });
    describe('the end of the label line', () => {
        it('draws labelEnd beside the label, in a line of its own', () => {
            const { container } = render(
                <FormField id="f" label="Keep finished jobs for" labelEnd="18 months">
                    {({ attrs }) => <input {...attrs} />}
                </FormField>,
            );
            const line = container.querySelector(
                '[data-slot="form-field-label-line"]',
            ) as HTMLElement;
            expect(line.parentElement).toBe(root(container));
            expect(line.className).toBe('flex min-w-0 items-baseline justify-between gap-3');
            const [first, end] = [...line.children];
            expect(first?.getAttribute('data-slot')).toBe('label');
            expect(end?.getAttribute('data-slot')).toBe('form-field-label-end');
            expect(end?.textContent).toBe('18 months');
            expect(end?.className).toBe(
                'ms-auto flex-none text-sm leading-none font-semibold text-foreground tabular-nums',
            );
            // Beside the label, not inside it: not part of the control's name.
            expect(label(container).textContent).toBe('Keep finished jobs for');
            expect(label(container).htmlFor).toBe('f');
            expect(screen.getByRole('textbox', { name: 'Keep finished jobs for' })).toBeTruthy();
        });

        it('fades the end with the label while the field is disabled', () => {
            const { container } = render(
                <FormField id="f" label="Photo size limit" labelEnd="20 MB" disabled>
                    {() => null}
                </FormField>,
            );
            expect(label(container).classList.contains('opacity-50')).toBe(true);
            const end = container.querySelector('[data-slot="form-field-label-end"]');
            expect(end?.classList.contains('opacity-50')).toBe(true);
        });

        it('draws the end without a label', () => {
            const { container } = render(<FormField labelEnd="30 days">{() => null}</FormField>);
            expect(container.querySelector('label')).toBeNull();
            const end = container.querySelector('[data-slot="form-field-label-end"]');
            expect(end?.textContent).toBe('30 days');
        });

        it('draws nothing for an empty labelEnd, and 0 as content', () => {
            const { container, rerender } = render(
                <FormField id="f" label="Spare tubes" labelEnd="">
                    {() => null}
                </FormField>,
            );
            expect(container.querySelector('[data-slot="form-field-label-line"]')).toBeNull();
            rerender(
                <FormField id="f" label="Spare tubes" labelEnd={0}>
                    {() => null}
                </FormField>,
            );
            const end = container.querySelector('[data-slot="form-field-label-end"]');
            expect(end?.textContent).toBe('0');
        });

        it('lets a control inside the field fill the place, and take it away again', () => {
            function Probe({ text }: { text?: string }) {
                const field = useFormFieldContext();
                const set = field?.setLabelEnd;
                useEffect(() => {
                    set?.(text);
                    return () => set?.(undefined);
                }, [set, text]);
                return null;
            }
            const draw = (text?: string) => (
                <FormField id="f" label="Spare tubes">
                    {() => <Probe text={text} />}
                </FormField>
            );
            const { container, rerender } = render(draw('25'));
            const line = container.querySelector('[data-slot="form-field-label-line"]');
            expect(line?.querySelector('label')?.textContent).toBe('Spare tubes');
            const end = line?.querySelector('[data-slot="form-field-label-end"]');
            expect(end?.textContent).toBe('25');
            rerender(draw(undefined));
            expect(container.querySelector('[data-slot="form-field-label-line"]')).toBeNull();
            expect(root(container).querySelector(':scope > [data-slot="label"]')).not.toBeNull();
        });

        it('keeps labelEnd over a value a control inside asks for', () => {
            function Probe() {
                const set = useFormFieldContext()?.setLabelEnd;
                useEffect(() => set?.('25'), [set]);
                return null;
            }
            const { container } = render(
                <FormField id="f" label="Spare tubes" labelEnd="Caller">
                    {() => <Probe />}
                </FormField>,
            );
            const end = container.querySelector('[data-slot="form-field-label-end"]');
            expect(end?.textContent).toBe('Caller');
        });
    });

    describe("a control's own error", () => {
        function Probe({ text }: { text?: string }) {
            const field = useFormFieldContext();
            const set = field?.setControlError;
            useEffect(() => {
                set?.(text);
            }, [set, text]);
            return <input {...field?.attrs} />;
        }
        const draw = (text?: string, error?: string) => (
            <FormField id="f" label="Tyre pressure" hint="In bar" error={error}>
                {() => <Probe text={text} />}
            </FormField>
        );

        it('is drawn and named as the error, and leaves the field valid', () => {
            const { container, rerender } = render(draw('Enter a number from 2 to 8.'));
            const error = container.querySelector('#f-error');
            expect(error?.textContent).toBe('Enter a number from 2 to 8.');
            expect(error?.getAttribute('role')).toBe('alert');
            const input = container.querySelector('input')!;
            expect(input.getAttribute('aria-describedby')).toBe('f-hint f-error');
            expect(input.getAttribute('aria-invalid')).toBeNull();
            rerender(draw(undefined));
            expect(container.querySelector('#f-error')).toBeNull();
            expect(container.querySelector('input')!.getAttribute('aria-describedby')).toBe(
                'f-hint',
            );
        });

        it("gives way to the caller's own error", () => {
            const { container } = render(draw('Enter a number from 2 to 8.', 'Set a pressure.'));
            expect(container.querySelector('#f-error')?.textContent).toBe('Set a pressure.');
            expect(container.querySelector('input')!.getAttribute('aria-invalid')).toBe('true');
        });
    });
});

/** The base revision's markup, recorded before this change. */
const BASE_HINT =
    '<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label id="f-label" for="f" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Frame number</label><input id="f" aria-labelledby="f-label" aria-describedby="f-hint"><p id="f-hint" data-slot="form-field-hint" class="text-muted-foreground text-xs">On the seat tube</p></div>';
const BASE_ERROR =
    '<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5"><label id="f-label" for="f" data-slot="label" class="gap-2 leading-none group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase">Frame number</label><input id="f" aria-labelledby="f-label" aria-describedby="f-error" aria-invalid="true"><p id="f-error" role="alert" class="text-destructive text-sm">Enter a frame number</p></div>';
