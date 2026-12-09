import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { Stepper } from './Stepper';
import type { StepperStep } from './index';

installDomShims();

const STEPS: StepperStep[] = [
    { label: 'Customer', description: 'Mara Linden', state: 'done' },
    { label: 'Bike', description: 'Gravel 700c, size 54', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', description: 'Labour and parts.', state: 'current' },
    { label: 'Confirm', description: 'Send it to the customer.', state: 'upcoming' },
];

/** A `ResizeObserver` whose callbacks the suite fires itself. */
const observers: Array<() => void> = [];
class Observer {
    constructor(callback: () => void) {
        observers.push(callback);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
});
afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    observers.length = 0;
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

type Props = Partial<ComponentProps<typeof Stepper>>;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function draw(props: Props = {}) {
    const result = render(<Stepper steps={STEPS} {...props} />);
    await settle();
    return result;
}

const steps = () => [...document.querySelectorAll<HTMLElement>('[data-slot="stepper-step"]')];
const marks = () =>
    steps().map((li) => li.querySelector<HTMLElement>('[data-slot="stepper-mark"]')!);
const labelOf = (li: HTMLElement) => li.querySelector<HTMLElement>('[data-slot="stepper-label"]')!;
const root = () => document.querySelector<HTMLElement>('[data-slot="stepper"]')!;

function setWidth(width: number) {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        get: () => width,
    });
}

describe('Stepper', () => {
    it('draws an ordered list named Progress, one item per step', async () => {
        await draw();
        expect(root().tagName).toBe('OL');
        expect(root().getAttribute('aria-label')).toBe('Progress');
        expect(steps()).toHaveLength(5);
        expect(steps().map((li) => li.getAttribute('data-state'))).toEqual([
            'done',
            'done',
            'error',
            'current',
            'upcoming',
        ]);
    });

    it('draws nothing for an empty list', async () => {
        await draw({ steps: [] });
        expect(document.querySelector('[data-slot="stepper"]')).toBeNull();
    });

    it('takes the list name from the label prop and the label contract', async () => {
        await draw({ label: 'Intake' });
        expect(root().getAttribute('aria-label')).toBe('Intake');
        cleanup();
        render(
            <UiLabelsProvider labels={{ stepperLabel: 'Fortschritt' }}>
                <Stepper steps={STEPS} />
            </UiLabelsProvider>,
        );
        expect(root().getAttribute('aria-label')).toBe('Fortschritt');
    });

    it('draws a distinct mark for each of the four states', async () => {
        await draw();
        const [done, , error, current, upcoming] = marks();
        expect(done!.querySelector('svg')).not.toBeNull();
        expect(done!.querySelector('svg')!.getAttribute('stroke-width')).toBe('3');
        expect(done!.textContent).toBe('');
        expect(done!.className).toContain('bg-primary');
        expect(error!.textContent).toBe('!');
        expect(error!.className).toContain('border-destructive');
        expect(current!.textContent).toBe('4');
        expect(current!.className).toContain('border-2');
        expect(upcoming!.textContent).toBe('5');
        expect(upcoming!.className).toContain('border-muted-foreground');
        expect(marks().every((mark) => mark.getAttribute('aria-hidden') === 'true')).toBe(true);
    });

    it('prefixes every label with its state as hidden text', async () => {
        await draw();
        const prefixes = steps().map(
            (li) => labelOf(li).querySelector<HTMLElement>('.sr-only')!.textContent,
        );
        expect(prefixes).toEqual([
            'Done: ',
            'Done: ',
            'Needs attention: ',
            'Current: ',
            'Upcoming: ',
        ]);
        expect(labelOf(steps()[3]!).textContent).toBe('Current: Quote');
    });

    it('marks only the first current step with aria-current="step"', async () => {
        await draw({
            steps: [
                { label: 'A', state: 'done' },
                { label: 'B', state: 'current' },
                { label: 'C', state: 'current' },
            ],
        });
        const list = steps();
        expect(list.map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null]);
        expect(list[2]!.querySelector('[data-slot="stepper-mark"]')!.className).toContain(
            'border-2',
        );
    });

    it('prints the error word visibly and hides it from assistive technology', async () => {
        await draw();
        const description = steps()[2]!.querySelector<HTMLElement>(
            '[data-slot="stepper-description"]',
        )!;
        const word = description.querySelector<HTMLElement>('[aria-hidden="true"]')!;
        expect(word.textContent).toBe('Needs attention.');
        expect(word.className).toContain('font-semibold');
        expect(description.className).toContain('text-destructive');
        expect(description.textContent).toBe('Needs attention. One part has no price.');
        const other = steps()[3]!.querySelector('[data-slot="stepper-description"]')!;
        expect(other.querySelector('[aria-hidden]')).toBeNull();
    });

    it('draws no description element for a step without one', async () => {
        await draw({ steps: [{ label: 'A', state: 'done' }] });
        expect(document.querySelector('[data-slot="stepper-description"]')).toBeNull();
    });

    it('takes no focus without onStepSelect', async () => {
        await draw();
        expect(document.querySelectorAll('button')).toHaveLength(0);
        expect(labelOf(steps()[0]!).tagName).toBe('SPAN');
    });

    it('makes done and error steps buttons only when onStepSelect is given', async () => {
        await draw({ onStepSelect: () => undefined });
        const kinds = steps().map((li) => labelOf(li).tagName);
        expect(kinds).toEqual(['BUTTON', 'BUTTON', 'BUTTON', 'SPAN', 'SPAN']);
        expect(labelOf(steps()[0]!).getAttribute('type')).toBe('button');
    });

    it('never makes current or upcoming steps focusable', async () => {
        await draw({ onStepSelect: () => undefined });
        const focusable = [...document.querySelectorAll<HTMLElement>('button, a, [tabindex]')];
        expect(focusable.map((el) => steps().findIndex((li) => li.contains(el)))).toEqual([
            0, 1, 2,
        ]);
    });

    it('calls onStepSelect with the index and the step', async () => {
        const onStepSelect = vi.fn();
        await draw({ onStepSelect });
        fireEvent.click(labelOf(steps()[2]!));
        expect(onStepSelect).toHaveBeenCalledTimes(1);
        expect(onStepSelect).toHaveBeenCalledWith(2, STEPS[2]);
    });

    it('draws the done connector in --primary and the rest in --border, none after the last step', async () => {
        await draw();
        const connectors = steps().map((li) =>
            li.querySelector<HTMLElement>('[data-slot="stepper-connector"]'),
        );
        expect(connectors.map((el) => el !== null)).toEqual([true, true, true, true, false]);
        const done = connectors.slice(0, 2).map((el) => el!.className);
        expect(done.every((c) => c.includes('bg-primary') && !c.includes('bg-border'))).toBe(true);
        const rest = connectors.slice(2, 4).map((el) => el!.className);
        expect(rest.every((c) => c.includes('bg-border') && !c.includes('bg-primary'))).toBe(true);
        expect(connectors[0]!.getAttribute('aria-hidden')).toBe('true');
        expect(connectors[0]!.className).toContain('start-[11px]');
    });

    it('draws a horizontal layout with optional descriptions', async () => {
        await draw({
            layout: 'horizontal',
            steps: [
                { label: 'Customer', state: 'done' },
                { label: 'Parts', description: 'One part has no price.', state: 'error' },
                { label: 'Quote', state: 'current' },
            ],
        });
        expect(root().className).toContain('grid-flow-col');
        expect(steps()[0]!.className).toContain('pe-3');
        expect(steps()[0]!.className).not.toContain('grid-cols-[24px');
        const connector = steps()[0]!.querySelector('[data-slot="stepper-connector"]')!;
        expect(connector.className).toContain('top-[11px]');
        expect(labelOf(steps()[0]!).className).toContain('leading-[1.3]');
        expect(document.querySelectorAll('[data-slot="stepper-description"]')).toHaveLength(1);
    });

    it('draws the vertical layout by default', async () => {
        await draw();
        expect(root().className).not.toContain('grid-flow-col');
        expect(steps()[0]!.className).toContain('grid-cols-[24px_minmax(0,1fr)]');
        expect(steps()[0]!.className).toContain('pb-[22px]');
        expect(steps()[0]!.querySelector('[data-slot="stepper-description"]')!.className).toContain(
            'col-start-2',
        );
    });

    describe('compact', () => {
        it('names the step and the count and fills the bar by index', async () => {
            await draw({
                layout: 'compact',
                steps: STEPS.map((step, at) => ({
                    ...step,
                    state: at < 3 ? 'done' : at === 3 ? 'current' : 'upcoming',
                })),
            });
            expect(root().tagName).toBe('DIV');
            expect(root().getAttribute('role')).toBe('group');
            expect(root().getAttribute('aria-label')).toBe('Progress');
            expect(root().querySelector('[data-slot="stepper-count"]')!.textContent).toBe(
                'Step 4 of 5',
            );
            expect(root().textContent).toContain('Step 4 of 5 · Current: Quote');
            const track = root().querySelector<HTMLElement>('[data-slot="stepper-track"]')!;
            expect(track.getAttribute('aria-hidden')).toBe('true');
            const bar = root().querySelector<HTMLElement>('[data-slot="stepper-bar"]')!;
            expect(bar.style.width).toBe('80%');
            expect(bar.className).toContain('bg-primary');
            expect(document.querySelector('ol')).toBeNull();
        });

        it('reads Step 5 of 5 with a full bar when every step is done', async () => {
            await draw({
                layout: 'compact',
                steps: STEPS.map((step) => ({ ...step, state: 'done' as const })),
            });
            expect(root().textContent).toContain('Step 5 of 5 · Done: Confirm');
            expect(
                root().querySelector<HTMLElement>('[data-slot="stepper-bar"]')!.style.width,
            ).toBe('100%');
        });

        it('takes the destructive bar and prints the reason for an error', async () => {
            await draw({
                layout: 'compact',
                steps: [
                    { label: 'Customer', state: 'done' },
                    { label: 'Bike', state: 'done' },
                    { label: 'Parts', description: 'One part has no price.', state: 'error' },
                    { label: 'Quote', state: 'upcoming' },
                    { label: 'Confirm', state: 'upcoming' },
                ],
            });
            const bar = root().querySelector<HTMLElement>('[data-slot="stepper-bar"]')!;
            expect(bar.className).toContain('bg-destructive');
            expect(bar.className).not.toContain('bg-primary');
            expect(bar.style.width).toBe('60%');
            expect(root().textContent).toContain('Step 3 of 5 · Needs attention: Parts');
            expect(root().textContent).toContain('One part has no price.');
            expect(root().querySelector('svg')).not.toBeNull();
        });

        // Fails if: the compact form stops saying the state of the step it names in words, so
        // assistive technology hears a count and a name and nothing about done or needing attention.
        it('names the state of the step in words, from the label contract', async () => {
            const cases: Array<[StepperStep['state'][], string]> = [
                [['done', 'current', 'upcoming'], 'Current: '],
                [['done', 'done', 'done'], 'Done: '],
                [['upcoming', 'upcoming', 'upcoming'], 'Upcoming: '],
                [['done', 'error', 'upcoming'], 'Needs attention: '],
            ];
            for (const [states, word] of cases) {
                await draw({
                    layout: 'compact',
                    steps: states.map((state, at) => ({ label: `Step ${at}`, state })),
                });
                const name = root().querySelector<HTMLElement>('b')!;
                const hidden = name.querySelector<HTMLElement>('.sr-only')!;
                expect(hidden.textContent).toBe(word);
                expect(name.firstElementChild).toBe(hidden);
                document.body.innerHTML = '';
            }
        });

        // Fails if: an error step without a description differs from the current one by the
        // bar's colour alone: it draws the alert glyph and the error word, as a current one does not.
        it('draws the glyph and the error word for an error without a description', async () => {
            await draw({
                layout: 'compact',
                steps: [
                    { label: 'Customer', state: 'done' },
                    { label: 'Parts', state: 'error' },
                    { label: 'Quote', state: 'upcoming' },
                ],
            });
            const line = root().querySelector<HTMLElement>('[data-slot="stepper-description"]')!;
            expect(line).not.toBeNull();
            expect(line.querySelector('svg')).not.toBeNull();
            expect(line.textContent!.trim()).toBe('Needs attention.');
            expect(line.querySelector('[aria-hidden="true"].font-semibold')!.textContent).toBe(
                'Needs attention.',
            );
        });

        it('prints no reason line when the position is not an error', async () => {
            await draw({ layout: 'compact' });
            // The first current step wins over the error before it.
            expect(root().textContent).toContain('Step 4 of 5 · Current: Quote');
            expect(root().querySelector('svg')).toBeNull();
        });
    });

    it('draws an error step after the current one and makes it selectable', async () => {
        const onStepSelect = vi.fn();
        const later: StepperStep[] = [
            { label: 'Customer', state: 'done' },
            { label: 'Quote', state: 'current' },
            { label: 'Parts', description: 'One part has no price.', state: 'error' },
        ];
        await draw({ steps: later, onStepSelect });
        expect(marks()[2]!.textContent).toBe('!');
        expect(labelOf(steps()[2]!).tagName).toBe('BUTTON');
        fireEvent.click(labelOf(steps()[2]!));
        expect(onStepSelect).toHaveBeenCalledWith(2, later[2]);
        expect(steps()[1]!.getAttribute('aria-current')).toBe('step');
    });

    it('switches to compact below compactBelow', async () => {
        setWidth(320);
        await draw({ compactBelow: 400 });
        expect(root().tagName).toBe('DIV');
        setWidth(500);
        await act(async () => observers.forEach((callback) => callback()));
        expect(root().tagName).toBe('OL');
    });

    it('stays as laid out without a compactBelow', async () => {
        setWidth(100);
        await draw();
        expect(observers).toHaveLength(0);
        expect(root().tagName).toBe('OL');
    });

    it('stays as laid out without a ResizeObserver', async () => {
        vi.stubGlobal('ResizeObserver', undefined);
        setWidth(100);
        await draw({ compactBelow: 400 });
        expect(root().tagName).toBe('OL');
    });

    it('lands the attributes and class on the root', async () => {
        await draw({ className: 'custom', 'data-testid': 'stp' } as Props);
        expect(root().className).toContain('custom');
        expect(root().getAttribute('data-testid')).toBe('stp');
    });

    it('draws one list under StrictMode', async () => {
        render(
            <StrictMode>
                <Stepper steps={STEPS} compactBelow={400} />
            </StrictMode>,
        );
        await settle();
        expect(document.querySelectorAll('[data-slot="stepper"]')).toHaveLength(1);
    });
});
