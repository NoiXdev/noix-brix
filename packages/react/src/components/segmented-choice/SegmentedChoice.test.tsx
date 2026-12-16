import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { normalise, splitTopLevel } from '../../../../tokens/src/css';
import { SegmentedChoice, type SegmentedChoiceProps } from './SegmentedChoice';
import type { SegmentedOption } from './segmentedOption';

afterEach(cleanup);

const options = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)' },
    { value: 'customer', label: 'Customer' },
];

const withOffOne = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)', disabled: true },
    { value: 'customer', label: 'Customer' },
];

const option = (container: HTMLElement, value: string, prefix = 'segmented'): HTMLElement =>
    container.querySelector(`[data-testid="${prefix}-${value}"]`) as HTMLElement;

const radios = (container: HTMLElement): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>('[role="radio"]'));

describe('SegmentedChoice', () => {
    // The point of the component: every option is on screen, so choosing one
    // means seeing what you are choosing against.
    it('shows every option at once', () => {
        const { container } = render(
            <SegmentedChoice value="shop" options={options} groupLabel="Visibility" />,
        );
        expect(radios(container).map((o) => o.textContent)).toEqual([
            'Workshop',
            'Everyone (internal)',
            'Customer',
        ]);
    });

    it('marks the chosen one and only that one', () => {
        const { container } = render(
            <SegmentedChoice value="all" options={options} groupLabel="Visibility" />,
        );
        expect(
            radios(container)
                .filter((o) => o.getAttribute('aria-checked') === 'true')
                .map((o) => o.textContent),
        ).toEqual(['Everyone (internal)']);
    });

    it('asks for the clicked option instead of choosing it itself', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SegmentedChoice
                value="shop"
                options={options}
                groupLabel="Visibility"
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(option(container, 'customer'));
        expect(onValueChange).toHaveBeenLastCalledWith('customer');
        // Still showing the old value: the caller owns it.
        expect(option(container, 'shop').getAttribute('aria-checked')).toBe('true');
    });

    it('follows the parent when the parent accepts the change', () => {
        function Parent() {
            const [value, setValue] = useState('shop');
            return (
                <SegmentedChoice
                    value={value}
                    onValueChange={setValue}
                    options={options}
                    groupLabel="Visibility"
                />
            );
        }
        const { container } = render(<Parent />);
        fireEvent.click(option(container, 'customer'));
        expect(option(container, 'customer').getAttribute('aria-checked')).toBe('true');
    });

    it('keeps its own choice when uncontrolled, starting from defaultValue', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SegmentedChoice
                defaultValue="all"
                options={options}
                groupLabel="Visibility"
                onValueChange={onValueChange}
            />,
        );
        expect(option(container, 'all').getAttribute('aria-checked')).toBe('true');
        fireEvent.click(option(container, 'customer'));
        expect(onValueChange).toHaveBeenLastCalledWith('customer');
        expect(option(container, 'customer').getAttribute('aria-checked')).toBe('true');
        expect(option(container, 'all').getAttribute('aria-checked')).toBe('false');
    });

    // A radiogroup, not a tab set: it picks a value, it does not swap panels.
    it('names the group, since it has no visible label', () => {
        const { container } = render(
            <SegmentedChoice value="shop" options={options} groupLabel="Visibility" />,
        );
        expect(container.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe(
            'Visibility',
        );
    });

    // Two choices on one page can share a value ("all"), so each can name its own options.
    it('prefixes the option test ids when asked to', () => {
        const { container } = render(
            <SegmentedChoice
                value="all"
                options={options}
                groupLabel="Visibility"
                testidPrefix="scope"
            />,
        );
        expect(container.querySelector('[data-testid="scope-all"]')).not.toBeNull();
        expect(container.querySelector('[data-testid="segmented-all"]')).toBeNull();
    });

    it('chooses nothing while disabled', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SegmentedChoice
                value="shop"
                options={options}
                groupLabel="Visibility"
                disabled
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(option(container, 'customer'));
        fireEvent.keyDown(option(container, 'shop'), { key: 'ArrowRight' });
        expect(onValueChange).not.toHaveBeenCalled();
        expect(radios(container).every((o) => (o as HTMLButtonElement).disabled)).toBe(true);
    });

    it('chooses nothing from a disabled option', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SegmentedChoice
                value="shop"
                options={withOffOne}
                groupLabel="Visibility"
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(option(container, 'all'));
        expect(onValueChange).not.toHaveBeenCalled();
    });

    describe('with the keyboard', () => {
        const choose = (value: string, key: string, from = 'shop', list = options) => {
            const onValueChange = vi.fn();
            const { container } = render(
                <SegmentedChoice
                    value={value}
                    options={list}
                    groupLabel="Visibility"
                    onValueChange={onValueChange}
                />,
            );
            fireEvent.keyDown(option(container, from), { key });
            return { container, onValueChange };
        };

        it('moves to the next option with the arrow keys and chooses it', () => {
            expect(choose('shop', 'ArrowRight').onValueChange).toHaveBeenCalledWith('all');
        });

        it('treats Down like Right and Up like Left', () => {
            expect(choose('all', 'ArrowDown', 'all').onValueChange).toHaveBeenCalledWith(
                'customer',
            );
            expect(choose('all', 'ArrowUp', 'all').onValueChange).toHaveBeenCalledWith('shop');
        });

        // Both ends wrap, which is what a radio group does and what a listbox does not.
        it('wraps from the last option to the first and back', () => {
            expect(choose('customer', 'ArrowRight', 'customer').onValueChange).toHaveBeenCalledWith(
                'shop',
            );
            cleanup();
            expect(choose('shop', 'ArrowLeft', 'shop').onValueChange).toHaveBeenCalledWith(
                'customer',
            );
        });

        it('wraps past a disabled option at either end', () => {
            const list = [
                { value: 'shop', label: 'Workshop', disabled: true },
                { value: 'all', label: 'Everyone (internal)' },
                { value: 'customer', label: 'Customer' },
            ];
            expect(
                choose('customer', 'ArrowRight', 'customer', list).onValueChange,
            ).toHaveBeenCalledWith('all');
            cleanup();
            expect(choose('all', 'ArrowLeft', 'all', list).onValueChange).toHaveBeenCalledWith(
                'customer',
            );
        });

        it('jumps to the ends with Home and End, and moves focus there', () => {
            // Each key starts on the far end, so a handler that did nothing could not pass.
            const end = choose('shop', 'End', 'shop');
            expect(end.onValueChange).toHaveBeenCalledWith('customer');
            expect(document.activeElement).toBe(option(end.container, 'customer'));
            cleanup();
            const home = choose('customer', 'Home', 'customer');
            expect(home.onValueChange).toHaveBeenCalledWith('shop');
            expect(document.activeElement).toBe(option(home.container, 'shop'));
        });

        it('lets Home and End skip a disabled end', () => {
            const list = [
                { value: 'shop', label: 'Workshop', disabled: true },
                { value: 'all', label: 'Everyone (internal)' },
                { value: 'customer', label: 'Customer', disabled: true },
            ];
            expect(choose('all', 'Home', 'all', list).onValueChange).toHaveBeenCalledWith('all');
            cleanup();
            expect(choose('all', 'End', 'all', list).onValueChange).toHaveBeenCalledWith('all');
        });

        it('steps over a disabled option', () => {
            expect(
                choose('shop', 'ArrowRight', 'shop', withOffOne).onValueChange,
            ).toHaveBeenCalledWith('customer');
        });

        it('prevents the default of the keys it handles, and ignores the rest', () => {
            const { container, onValueChange } = choose('shop', 'a');
            expect(onValueChange).not.toHaveBeenCalled();
            fireEvent.keyDown(option(container, 'shop'), { key: 'Tab' });
            expect(onValueChange).not.toHaveBeenCalled();
            expect(fireEvent.keyDown(option(container, 'shop'), { key: 'ArrowRight' })).toBe(false);
        });

        it('moves focus to the option it chose', () => {
            function Parent() {
                const [value, setValue] = useState('shop');
                return (
                    <SegmentedChoice
                        value={value}
                        onValueChange={setValue}
                        options={options}
                        groupLabel="Visibility"
                    />
                );
            }
            const { container } = render(<Parent />);
            option(container, 'shop').focus();
            fireEvent.keyDown(option(container, 'shop'), { key: 'ArrowRight' });
            expect(document.activeElement).toBe(option(container, 'all'));
        });

        // The caller owns the value and may not take it, so focus follows the key, not the prop.
        it('moves focus to the option the key pointed at when the parent refuses the change', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <SegmentedChoice
                    value="shop"
                    options={options}
                    groupLabel="Visibility"
                    onValueChange={onValueChange}
                />,
            );
            option(container, 'shop').focus();
            fireEvent.keyDown(option(container, 'shop'), { key: 'ArrowRight' });
            expect(onValueChange).toHaveBeenCalledWith('all');
            expect(document.activeElement).toBe(option(container, 'all'));
            expect(option(container, 'shop').getAttribute('aria-checked')).toBe('true');
            expect(option(container, 'all').getAttribute('aria-checked')).toBe('false');
        });

        it('is one tab stop: the chosen option, with the rest left to the arrow keys', () => {
            const { container } = render(
                <SegmentedChoice value="all" options={options} groupLabel="Visibility" />,
            );
            expect(
                radios(container).map((o) => [o.textContent, o.getAttribute('tabindex')]),
            ).toEqual([
                ['Workshop', '-1'],
                ['Everyone (internal)', '0'],
                ['Customer', '-1'],
            ]);
        });

        it('offers the first enabled option as the tab stop when nothing is chosen', () => {
            const list = [
                { value: 'shop', label: 'Workshop', disabled: true },
                { value: 'all', label: 'Everyone (internal)' },
                { value: 'customer', label: 'Customer' },
            ];
            const { container } = render(
                <SegmentedChoice value="" options={list} groupLabel="Visibility" />,
            );
            expect(radios(container).map((o) => o.getAttribute('tabindex'))).toEqual([
                '-1',
                '0',
                '-1',
            ]);
        });

        it('offers the first enabled option when the chosen one is disabled', () => {
            const { container } = render(
                <SegmentedChoice value="all" options={withOffOne} groupLabel="Visibility" />,
            );
            expect(radios(container).map((o) => o.getAttribute('tabindex'))).toEqual([
                '0',
                '-1',
                '-1',
            ]);
        });
    });

    // The wash behind the chosen option is 1.1-1.2:1 against the page, and its ink differs from
    // the others' by as little as 1.01:1 in one theme, so the wash alone does not say which is
    // chosen. The chosen option carries a primary edge, which clears 3:1 in every theme and mode.
    it('marks the chosen option with an edge as well as a wash', () => {
        const { container } = render(
            <SegmentedChoice value="all" options={options} groupLabel="Visibility" />,
        );
        expect(option(container, 'all').classList.contains('border-primary')).toBe(true);
        expect(option(container, 'shop').classList.contains('border-primary')).toBe(false);
    });

    it('keeps its focus ring apart from the chosen fill, and names roles once', () => {
        const { container } = render(
            <SegmentedChoice value="shop" options={options} groupLabel="Visibility" />,
        );
        const html = container.innerHTML;
        expect(html).toContain('focus-visible:ring-ring');
        expect(html).toContain('focus-visible:ring-offset-2');
        expect(html).toContain('focus-visible:ring-offset-background');
        expect(html).toContain('border-muted-foreground');
        // Any alpha, not just /50: a halved ring measures 1.79-3.92 against the page.
        expect(html).not.toMatch(/ring-ring\/\d/);
        // The one `dark:` variant is the invalid halo's alpha, which is measured.
        expect(html.match(/dark:[\w\-[\]./:]+/g)).toEqual([
            'dark:aria-invalid:ring-destructive/40',
        ]);
    });

    it('draws an invalid edge on the group, at full strength', () => {
        const { container } = render(
            <SegmentedChoice
                value="shop"
                options={options}
                groupLabel="Visible to"
                aria-invalid="true"
                aria-describedby="why"
                id="visible"
            />,
        );
        const group = container.querySelector('[role="radiogroup"]')!;
        expect(group.getAttribute('aria-invalid')).toBe('true');
        expect(group.getAttribute('aria-describedby')).toBe('why');
        expect(group.id).toBe('visible');
        expect(group.classList.contains('aria-invalid:border-destructive')).toBe(true);
        expect(group.classList.contains('aria-invalid:ring-3')).toBe(true);
        expect(
            Array.from(group.classList).filter((c) => c.includes('border-destructive/')),
        ).toEqual([]);
    });

    it('lets a consumer className win through tailwind-merge', () => {
        const { container } = render(
            <SegmentedChoice
                value="shop"
                options={options}
                groupLabel="Visibility"
                className="p-4 inline-block"
            />,
        );
        const group = container.querySelector('[role="radiogroup"]')!;
        expect(group.classList.contains('p-4')).toBe(true);
        expect(group.classList.contains('p-0.5')).toBe(false);
        expect(group.classList.contains('inline-block')).toBe(true);
        expect(group.classList.contains('inline-flex')).toBe(false);
    });

    it('takes the page head padding of the density axis when it sits directly in a head', () => {
        // The root's slot must not take the options out of density's head rule: with the touch
        // size off, compact and dense draw them at 5px and 4px of block padding, as before it.
        const css = normalise(
            readFileSync(
                resolve(import.meta.dirname, '../../../../tokens/src/density.css'),
                'utf8',
            ),
        );
        // Media preludes are not selectors; the head rule sits outside every media block.
        const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(
            ([, prelude]) => !prelude!.trim().startsWith('@'),
        );
        for (const [level, padding] of [
            ['compact', '0.3125rem'],
            ['dense', '0.25rem'],
        ] as const) {
            const { container, unmount } = render(
                <div data-brix-page-density={level}>
                    <div data-brix-page-shape="">
                        <header data-slot="page-head">
                            <SegmentedChoice
                                value="shop"
                                options={options}
                                groupLabel="Who sees it"
                            />
                        </header>
                    </div>
                </div>,
            );
            const button = container.querySelector('[data-slot="segmented-choice-option"]')!;
            const found = rules
                .filter(([, prelude]) =>
                    splitTopLevel(prelude!.trim()).some((selector) => button.matches(selector)),
                )
                .map(([, , body]) => body!);
            expect(found.join(';'), level).toContain(`padding-block: ${padding}`);
            unmount();
        }
    });

    // Fails to compile if: the value stops following the options' union, so a `useState` setter
    // of that union no longer fits `onValueChange`.
    it('takes a setter of the union its options are typed with', () => {
        type Bench = 'front' | 'back';
        const benches: SegmentedOption<Bench>[] = [
            { value: 'front', label: 'Front bench' },
            { value: 'back', label: 'Back bench' },
        ];
        const seen: Bench[] = [];
        function Host() {
            const [bench, setBench] = useState<Bench>('front');
            seen.push(bench);
            return (
                <SegmentedChoice
                    value={bench}
                    onValueChange={setBench}
                    options={benches}
                    groupLabel="Bench"
                />
            );
        }
        expectTypeOf<
            Parameters<NonNullable<SegmentedChoiceProps<Bench>['onValueChange']>>[0]
        >().toEqualTypeOf<Bench>();
        expectTypeOf<
            Parameters<NonNullable<SegmentedChoiceProps['onValueChange']>>[0]
        >().toEqualTypeOf<string>();

        const { container } = render(<Host />);
        fireEvent.click(option(container, 'back'));
        expect(seen.at(-1)).toBe('back');
    });
});
