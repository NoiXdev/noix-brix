import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Rating } from './Rating';

afterEach(cleanup);

/** Every class on every element of the rendered tree, as one flat list. */
function allClasses(container: HTMLElement): string[] {
    return [...container.querySelectorAll('*')].flatMap((el) => [...el.classList]);
}

const slider = (container: HTMLElement): HTMLElement =>
    container.querySelector('[role="slider"]') as HTMLElement;
const star = (container: HTMLElement, value: number): HTMLElement =>
    container.querySelector(`[data-star="${value}"]`) as HTMLElement;
const press = (container: HTMLElement, key: string): void => {
    fireEvent.keyDown(slider(container), { key });
};

describe('Rating', () => {
    it('reports the clicked star value (1-based)', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Rating value={3} onValueChange={onValueChange} />);
        fireEvent.click(star(container, 7));
        expect(onValueChange.mock.calls).toEqual([[7]]);
    });

    // The pointer's way back to none: the star that is already chosen is a toggle.
    it('clears the rating when the chosen star is clicked again', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Rating value={3} onValueChange={onValueChange} />);
        fireEvent.click(star(container, 3));
        expect(onValueChange.mock.calls).toEqual([[null]]);
    });

    it('rates, rather than clears, when the first star is clicked on an unrated control', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Rating value={null} onValueChange={onValueChange} />);
        fireEvent.click(star(container, 1));
        expect(onValueChange.mock.calls).toEqual([[1]]);
    });

    it('renders the correct filled count and reports nothing when readonly', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Rating value={8} stars={10} readonly onValueChange={onValueChange} />,
        );
        expect(container.querySelectorAll('[data-filled="true"]')).toHaveLength(8);
        expect(container.querySelector('[role="slider"]')).toBeNull();
        fireEvent.click(star(container, 3));
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('renders zero filled stars for a null value', () => {
        const { container } = render(<Rating value={null} stars={10} />);
        expect(container.querySelectorAll('[data-filled="true"]')).toHaveLength(0);
        expect(container.querySelectorAll('[data-star]')).toHaveLength(10);
    });

    it('defaults to ten stars', () => {
        const { container } = render(<Rating value={null} />);
        expect(container.querySelectorAll('[data-star]')).toHaveLength(10);
    });

    describe('state', () => {
        it('shows the parent value when the parent ignores the change', () => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating value={4} onValueChange={onValueChange} />);
            press(container, 'ArrowRight');
            expect(onValueChange.mock.calls).toEqual([[5]]);
            expect(slider(container).getAttribute('aria-valuenow')).toBe('4');
            expect(slider(container).getAttribute('aria-valuetext')).toBe('4 of 10');
        });

        it('follows the parent when the parent accepts the change', () => {
            function Parent() {
                const [value, setValue] = useState<number | null>(2);
                return <Rating value={value} onValueChange={setValue} />;
            }
            const { container } = render(<Parent />);
            press(container, 'ArrowRight');
            expect(slider(container).getAttribute('aria-valuenow')).toBe('3');
        });

        it('keeps its own value from defaultValue, and reports changes', () => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating defaultValue={2} onValueChange={onValueChange} />);
            expect(slider(container).getAttribute('aria-valuenow')).toBe('2');
            press(container, 'End');
            expect(slider(container).getAttribute('aria-valuenow')).toBe('10');
            expect(onValueChange.mock.calls).toEqual([[10]]);
        });

        it('starts unrated without a value or a default', () => {
            const { container } = render(<Rating />);
            expect(slider(container).getAttribute('aria-valuenow')).toBe('0');
            expect(slider(container).getAttribute('aria-valuetext')).toBe('Not rated');
        });

        it('lets a consumer className win through tailwind-merge, on both branches', () => {
            const editable = render(<Rating value={3} className="rounded-xl" />);
            expect(slider(editable.container).classList).toContain('rounded-xl');
            expect(slider(editable.container).classList).not.toContain('rounded-md');
            cleanup();
            const ro = render(<Rating value={3} readonly className="gap-4" />);
            const root = ro.container.querySelector('[role="img"]')!;
            expect(root.classList).toContain('gap-4');
            expect(root.classList).not.toContain('gap-0.5');
        });

        it('lands other DOM props on the root of whichever branch renders', () => {
            const editable = render(<Rating value={3} data-testid="r" id="one" />);
            expect(slider(editable.container).getAttribute('data-testid')).toBe('r');
            expect(slider(editable.container).id).toBe('one');
            cleanup();
            const ro = render(<Rating value={3} readonly data-testid="r" id="two" />);
            const root = ro.container.querySelector('[role="img"]')!;
            expect(root.getAttribute('data-testid')).toBe('r');
            expect(root.id).toBe('two');
        });
    });

    describe('with the keyboard', () => {
        it('is one tab stop: the slider is focusable and the stars inside it are not', () => {
            const { container } = render(<Rating value={3} />);
            expect(slider(container).getAttribute('tabindex')).toBe('0');
            for (const s of container.querySelectorAll('button[data-star]')) {
                expect(s.getAttribute('tabindex')).toBe('-1');
            }
        });

        it.each(['ArrowRight', 'ArrowUp'])('%s adds a star', (key) => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Rating value={5} stars={10} onValueChange={onValueChange} />,
            );
            press(container, key);
            expect(onValueChange.mock.calls).toEqual([[6]]);
        });

        it.each(['ArrowLeft', 'ArrowDown'])('%s takes a star away', (key) => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Rating value={5} stars={10} onValueChange={onValueChange} />,
            );
            press(container, key);
            expect(onValueChange.mock.calls).toEqual([[4]]);
        });

        it('Home goes to none, as the slider minimum, and End to the last star', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Rating value={5} stars={10} onValueChange={onValueChange} />,
            );
            press(container, 'Home');
            press(container, 'End');
            expect(onValueChange.mock.calls).toEqual([[null], [10]]);
        });

        it.each(['ArrowLeft', 'ArrowDown', 'Backspace', 'Delete', 'Home'])(
            'takes one star back to none on %s',
            (key) => {
                const onValueChange = vi.fn();
                const { container } = render(<Rating value={1} onValueChange={onValueChange} />);
                press(container, key);
                expect(onValueChange.mock.calls).toEqual([[null]]);
            },
        );

        it.each(['Backspace', 'Delete'])('%s clears a rating from anywhere in the range', (key) => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating value={7} onValueChange={onValueChange} />);
            press(container, key);
            expect(onValueChange.mock.calls).toEqual([[null]]);
        });

        it('says nothing when a key would not change the value', () => {
            const atNone = vi.fn();
            const none = render(<Rating value={null} onValueChange={atNone} />);
            for (const key of ['ArrowLeft', 'ArrowDown', 'Home', 'Backspace', 'Delete']) {
                press(none.container, key);
            }
            const atLastFn = vi.fn();
            const last = render(<Rating value={10} stars={10} onValueChange={atLastFn} />);
            press(last.container, 'ArrowRight');
            press(last.container, 'End');
            expect(atNone).not.toHaveBeenCalled();
            expect(atLastFn).not.toHaveBeenCalled();
        });

        // Walking left on a rating nobody has given must not hand it one star.
        it('does not rate an unrated control when walking left or down', () => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating value={null} onValueChange={onValueChange} />);
            press(container, 'ArrowLeft');
            press(container, 'ArrowDown');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('gives the first star to an unrated control on ArrowRight', () => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating value={null} onValueChange={onValueChange} />);
            press(container, 'ArrowRight');
            expect(onValueChange.mock.calls).toEqual([[1]]);
        });

        // An arrow key that the control uses must not also scroll the page; one it does not use
        // (Tab, a chorded arrow) must reach the browser untouched.
        it('claims its own keys and leaves every other one to the browser', () => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating value={5} onValueChange={onValueChange} />);
            // fireEvent returns false when the default was prevented.
            const send = (init: KeyboardEventInit): boolean =>
                !fireEvent.keyDown(slider(container), init);
            expect(send({ key: 'ArrowRight' })).toBe(true);
            expect(send({ key: 'Tab' })).toBe(false);
            expect(send({ key: 'a' })).toBe(false);
            expect(send({ key: 'ArrowRight', altKey: true })).toBe(false);
            expect(send({ key: 'ArrowRight', metaKey: true })).toBe(false);
            expect(send({ key: 'ArrowRight', ctrlKey: true })).toBe(false);
            expect(onValueChange.mock.calls).toEqual([[6]]);
        });

        it('hears the arrow keys from a star that a click has focused', () => {
            const onValueChange = vi.fn();
            const { container } = render(<Rating value={5} onValueChange={onValueChange} />);
            fireEvent.keyDown(star(container, 2), { key: 'ArrowRight' });
            expect(onValueChange.mock.calls).toEqual([[6]]);
        });

        it('has no key handler when readonly, and no tab stop either', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Rating value={5} readonly onValueChange={onValueChange} />,
            );
            const root = container.querySelector('[role="img"]') as HTMLElement;
            expect(root.getAttribute('tabindex')).toBeNull();
            expect(container.querySelector('button')).toBeNull();
            fireEvent.keyDown(root, { key: 'ArrowRight' });
            expect(onValueChange).not.toHaveBeenCalled();
        });

        // A consumer's handler runs first and the component's own always runs after it, with no
        // veto: the rule every ported family follows.
        it('calls a consumer onKeyDown before the change is requested, with the event', () => {
            const order: string[] = [];
            const { container } = render(
                <Rating
                    value={5}
                    onValueChange={() => order.push('change')}
                    onKeyDown={(event) => order.push(`key:${event.key}`)}
                />,
            );
            press(container, 'ArrowRight');
            expect(order).toEqual(['key:ArrowRight', 'change']);
        });

        it('does not let a consumer onKeyDown veto the change by preventing default', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <Rating
                    value={5}
                    onValueChange={onValueChange}
                    onKeyDown={(event) => event.preventDefault()}
                />,
            );
            press(container, 'ArrowRight');
            expect(onValueChange.mock.calls).toEqual([[6]]);
        });

        it('keeps a consumer onKeyDown on the readonly root, which handles no key itself', () => {
            const onKeyDown = vi.fn();
            const onValueChange = vi.fn();
            const { container } = render(
                <Rating value={5} readonly onKeyDown={onKeyDown} onValueChange={onValueChange} />,
            );
            fireEvent.keyDown(container.querySelector('[role="img"]')!, { key: 'ArrowRight' });
            expect(onKeyDown).toHaveBeenCalledTimes(1);
            expect(onValueChange).not.toHaveBeenCalled();
        });

        // Rating.vue calls preventDefault for every key it recognises, before it compares the
        // target with the current value, so a key that changes nothing is still claimed.
        it('claims a recognised key even when it would leave the value where it is', () => {
            const atMax = render(<Rating value={10} stars={10} />);
            expect(!fireEvent.keyDown(slider(atMax.container), { key: 'ArrowRight' })).toBe(true);
            cleanup();
            const atNone = render(<Rating value={null} />);
            expect(!fireEvent.keyDown(slider(atNone.container), { key: 'ArrowLeft' })).toBe(true);
        });

        it('announces its range, which starts at none', () => {
            const { container } = render(<Rating value={4} stars={7} />);
            expect(slider(container).getAttribute('aria-valuenow')).toBe('4');
            expect(slider(container).getAttribute('aria-valuemin')).toBe('0');
            expect(slider(container).getAttribute('aria-valuemax')).toBe('7');
            expect(slider(container).getAttribute('aria-valuetext')).toBe('4 of 7');
        });

        // The unrated state is inside the declared range and is named in words.
        it('reports an unrated value inside its range, as "Not rated"', () => {
            const { container } = render(<Rating value={null} stars={5} />);
            const min = Number(slider(container).getAttribute('aria-valuemin'));
            const now = Number(slider(container).getAttribute('aria-valuenow'));
            const max = Number(slider(container).getAttribute('aria-valuemax'));
            expect(now).toBeGreaterThanOrEqual(min);
            expect(now).toBeLessThanOrEqual(max);
            expect(slider(container).getAttribute('aria-valuetext')).toBe('Not rated');
        });

        it('takes its value text from a caller', () => {
            const valueText = (value: number | null, stars: number): string =>
                value === null ? 'Nothing yet' : `${value}/${stars}`;
            const a = render(<Rating value={3} stars={5} valueText={valueText} />);
            expect(slider(a.container).getAttribute('aria-valuetext')).toBe('3/5');
            cleanup();
            const b = render(<Rating value={null} valueText={valueText} />);
            expect(slider(b.container).getAttribute('aria-valuetext')).toBe('Nothing yet');
        });
    });

    describe('colour', () => {
        it('uses no fixed palette colour anywhere', () => {
            for (const props of [{ value: 4 }, { value: 4, readonly: true }, { value: null }]) {
                const { container } = render(<Rating {...props} />);
                expect(
                    allClasses(container).filter((c) =>
                        /(^|:)(bg|text|border|ring|fill|stroke)-(white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)/.test(
                            c,
                        ),
                    ),
                ).toEqual([]);
                cleanup();
            }
        });

        // The roles already flip between light and dark, so a `dark:` twin beside one is a
        // role restated as a rung, which is exactly what the role was meant to replace.
        it('carries no dark: variant, editable or readonly', () => {
            for (const readonly of [false, true]) {
                const { container } = render(<Rating value={4} readonly={readonly} />);
                expect(allClasses(container).filter((c) => c.startsWith('dark:'))).toEqual([]);
                cleanup();
            }
        });

        it('draws a given star in the accent and a star not yet given in muted ink', () => {
            const { container } = render(<Rating value={2} stars={3} />);
            expect(star(container, 2).classList).toContain('text-brand-alt');
            expect(star(container, 3).classList).toContain('text-muted-foreground');
            expect(star(container, 3).classList).not.toContain('text-brand-alt');
        });

        it('tells a given star from one not yet given by shape as well as colour', () => {
            const { container } = render(<Rating value={1} stars={2} readonly />);
            expect(star(container, 1).querySelector('svg')!.getAttribute('fill')).toBe(
                'currentColor',
            );
            expect(star(container, 2).querySelector('svg')!.getAttribute('fill')).toBe('none');
        });

        it('sizes the glyph per branch: size-3.5 read-only, the default size editable', () => {
            const ro = render(<Rating value={1} stars={1} readonly />);
            expect(ro.container.querySelector('svg')!.classList).toContain('size-3.5');
            cleanup();
            const ed = render(<Rating value={1} stars={1} />);
            expect(ed.container.querySelector('svg')!.classList).not.toContain('size-3.5');
            expect(ed.container.querySelector('svg')!.classList).toContain('size-4');
        });

        it('rings the slider in the ring role, on a gap of the page background', () => {
            const classes = [...slider(render(<Rating value={3} />).container).classList];
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain('focus-visible:ring-2');
            expect(classes).toContain('focus-visible:ring-offset-2');
            expect(classes).toContain('focus-visible:ring-offset-background');
            expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
        });
    });

    describe('the star glyph', () => {
        it('is drawn by an internal icon, as an outline or filled', () => {
            const { container } = render(<Rating value={1} stars={2} />);
            const svgs = container.querySelectorAll('svg');
            expect(svgs).toHaveLength(2);
            expect(svgs[0]!.getAttribute('aria-hidden')).toBe('true');
        });

        it('can be replaced through icon, which is told which star it is drawing', () => {
            const { container } = render(
                <Rating
                    value={2}
                    stars={3}
                    icon={({ value, filled }) => <i data-custom={value} data-on={String(filled)} />}
                />,
            );
            expect(container.querySelectorAll('svg')).toHaveLength(0);
            expect(container.querySelectorAll('[data-custom]')).toHaveLength(3);
            expect(container.querySelector('[data-custom="2"]')!.getAttribute('data-on')).toBe(
                'true',
            );
            expect(container.querySelector('[data-custom="3"]')!.getAttribute('data-on')).toBe(
                'false',
            );
        });

        it('reaches the readonly stars as well', () => {
            const { container } = render(
                <Rating
                    value={1}
                    stars={2}
                    readonly
                    icon={({ value }) => <i data-custom={value} />}
                />,
            );
            expect(container.querySelectorAll('[data-custom]')).toHaveLength(2);
        });
    });

    describe('aria labels', () => {
        // The score is the slider's value text; naming the slider with it too would say it twice.
        it('names the editable slider without its score', () => {
            const { container } = render(<Rating value={4} stars={10} />);
            expect(slider(container).getAttribute('aria-label')).toBe('Rating');
            expect(slider(container).getAttribute('aria-valuetext')).toBe('4 of 10');
        });

        it('defaults the group label on the readonly image root', () => {
            const { container } = render(<Rating value={8} stars={10} readonly />);
            expect(container.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
                'Rating 8 of 10',
            );
        });

        it('treats a null value as 0 in the readonly group label', () => {
            const { container } = render(<Rating value={null} stars={5} readonly />);
            expect(container.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
                'Rating 0 of 5',
            );
        });

        it('defaults each star button label', () => {
            const { container } = render(<Rating value={2} stars={5} />);
            expect(star(container, 1).getAttribute('aria-label')).toBe('1 of 5');
            expect(star(container, 5).getAttribute('aria-label')).toBe('5 of 5');
        });

        it('lets a visible label name the slider through aria-labelledby', () => {
            const { container } = render(<Rating value={2} aria-labelledby="service-label" />);
            expect(slider(container).getAttribute('aria-labelledby')).toBe('service-label');
        });

        it('applies a custom groupLabel to the editable slider', () => {
            const groupLabel = (current: number, stars: number): string =>
                `Stars ${current} out of ${stars}`;
            const { container } = render(<Rating value={4} stars={10} groupLabel={groupLabel} />);
            expect(slider(container).getAttribute('aria-label')).toBe('Stars 4 out of 10');
        });

        it('applies a custom groupLabel to the readonly image root', () => {
            const groupLabel = (current: number, stars: number): string =>
                `Stars ${current} out of ${stars}`;
            const { container } = render(
                <Rating value={8} stars={10} readonly groupLabel={groupLabel} />,
            );
            expect(container.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
                'Stars 8 out of 10',
            );
        });

        it('applies a custom starLabel to every star button', () => {
            const starLabel = (value: number, stars: number): string => `Star ${value} of ${stars}`;
            const { container } = render(<Rating value={2} stars={3} starLabel={starLabel} />);
            const labels = [...container.querySelectorAll('button[data-star]')].map((s) =>
                s.getAttribute('aria-label'),
            );
            expect(labels).toEqual(['Star 1 of 3', 'Star 2 of 3', 'Star 3 of 3']);
        });

        /**
         * ARIA 1.2 marks `slider` Children Presentational: True, so a conforming screen
         * reader prunes the star buttons and never reads the names above. `aria-hidden`
         * states the pruning rather than relying on it.
         */
        it('hides the star buttons from assistive technology, which prunes them anyway', () => {
            const { container } = render(<Rating value={2} stars={3} />);
            const stars = container.querySelectorAll('button[data-star]');
            expect(stars).toHaveLength(3);
            for (const s of stars) {
                expect(s.getAttribute('aria-hidden')).toBe('true');
                // Hiding a focusable element would hide a tab stop; these are not ones.
                expect(s.getAttribute('tabindex')).toBe('-1');
            }
        });

        it('routes starLabel to the root, which is the element a reader does announce', () => {
            const starLabel = (value: number, stars: number): string => `Star ${value} of ${stars}`;
            const a = render(<Rating value={2} stars={3} starLabel={starLabel} />);
            expect(slider(a.container).getAttribute('aria-valuetext')).toBe('Star 2 of 3');
            cleanup();
            // "None" keeps its own wording rather than asking starLabel for a nought.
            const b = render(<Rating value={null} stars={3} starLabel={starLabel} />);
            expect(slider(b.container).getAttribute('aria-valuetext')).toBe('Not rated');
            cleanup();
            // And an explicit valueText still wins over both.
            const c = render(
                <Rating value={2} stars={3} starLabel={starLabel} valueText={() => 'two'} />,
            );
            expect(slider(c.container).getAttribute('aria-valuetext')).toBe('two');
        });

        it('lets a consumer aria-label win over the computed one, on both branches', () => {
            const editable = render(<Rating value={4} aria-label="Mine" />);
            expect(slider(editable.container).getAttribute('aria-label')).toBe('Mine');
            cleanup();
            const ro = render(<Rating value={4} readonly aria-label="Mine" />);
            expect(ro.container.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
                'Mine',
            );
        });

        it('does not let a consumer overwrite the state attributes, on both branches', () => {
            // role and tabIndex are not props, so a stray one can only arrive through a spread.
            const stray: object = { role: 'button', tabIndex: 5 };
            const editable = render(
                <Rating value={4} {...stray} aria-valuenow={9} aria-valuemax={99} />,
            );
            const root = slider(editable.container);
            expect(root).not.toBeNull();
            expect(root.getAttribute('tabindex')).toBe('0');
            expect(root.getAttribute('aria-valuenow')).toBe('4');
            expect(root.getAttribute('aria-valuemax')).toBe('10');
            cleanup();
            const ro = render(<Rating value={4} readonly {...stray} />);
            expect(ro.container.querySelector('[role="img"]')).not.toBeNull();
        });

        it('lets a static label win over groupLabel', () => {
            const groupLabel = (): string => 'from groupLabel';
            const editable = render(
                <Rating value={4} label="Service quality" groupLabel={groupLabel} />,
            );
            expect(slider(editable.container).getAttribute('aria-label')).toBe('Service quality');
            cleanup();
            const ro = render(
                <Rating value={4} readonly label="Service quality" groupLabel={groupLabel} />,
            );
            expect(ro.container.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
                'Service quality',
            );
        });
    });
});
