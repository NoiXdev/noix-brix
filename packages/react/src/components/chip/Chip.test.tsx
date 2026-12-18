import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { UiLabelsProvider } from '../../labels';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { Chip, type ChipProps } from './Chip';
import { CHIP_DISABLED, CHIP_REMOVE } from './chipClasses';
import { colourToneClasses, customToneClasses, stateToneClasses, type StateTone } from '../badge';
import { resetToneColourForTests } from '../../lib/toneColour';

afterEach(cleanup);

const TONES: StateTone[] = ['neutral', 'info', 'success', 'warning', 'danger'];
const chip = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="chip"]') as HTMLElement;
const slot = (container: HTMLElement, name: string): HTMLElement | null =>
    container.querySelector(`[data-slot="${name}"]`);

describe('Chip', () => {
    it('draws a static chip in each of the five tones', () => {
        for (const tone of TONES) {
            const { container, unmount } = render(<Chip label="Open" tone={tone} />);
            const root = chip(container);
            expect(root.tagName).toBe('SPAN');
            expect(root.getAttribute('data-kind')).toBe('static');
            expect(root.getAttribute('data-tone')).toBe(tone);
            expect(root.classList.contains('border-transparent')).toBe(true);
            for (const cls of stateToneClasses[tone].split(' '))
                expect(root.classList.contains(cls)).toBe(true);
            unmount();
        }
    });

    it('defaults to the neutral tone', () => {
        const { container } = render(<Chip label="Open" />);
        expect(chip(container).getAttribute('data-tone')).toBe('neutral');
        expect(chip(container).classList.contains('bg-muted')).toBe(true);
    });

    it('draws an icon and a count', () => {
        const { container } = render(
            <Chip label="Open" count={12} icon={<svg data-testid="glyph" />} />,
        );
        expect(slot(container, 'chip-icon')!.querySelector('[data-testid="glyph"]')).not.toBeNull();
        const count = slot(container, 'chip-count')!;
        expect(count.textContent).toBe('12');
        expect(count.classList.contains('tabular-nums')).toBe(true);
        expect(slot(container, 'chip-label')!.textContent).toBe('Open');
    });

    it('names the remove button from the label', () => {
        const { container } = render(<Chip label="road bike" kind="removable" />);
        const button = slot(container, 'chip-remove')!;
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('aria-label')).toBe('Remove road bike');
    });

    it('takes the remove wording from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ chipRemove: '{label} entfernen' }}>
                <Chip label="Rennrad" kind="removable" />
            </UiLabelsProvider>,
        );
        expect(slot(container, 'chip-remove')!.getAttribute('aria-label')).toBe(
            'Rennrad entfernen',
        );
    });

    it('takes a whole remove name when given', () => {
        const { container } = render(
            <Chip label="tubeless" kind="removable" removeLabel="Remove tag tubeless" />,
        );
        expect(slot(container, 'chip-remove')!.getAttribute('aria-label')).toBe(
            'Remove tag tubeless',
        );
    });

    it('asks to be removed on a press, on Delete and on Backspace', () => {
        const onRemove = vi.fn();
        const { container } = render(
            <Chip label="road bike" kind="removable" onRemove={onRemove} />,
        );
        const button = slot(container, 'chip-remove')!;
        fireEvent.click(button);
        fireEvent.keyDown(button, { key: 'Delete' });
        fireEvent.keyDown(button, { key: 'Backspace' });
        fireEvent.keyDown(button, { key: 'a' });
        expect(onRemove).toHaveBeenCalledTimes(3);
        expect(chip(container)).not.toBeNull();
    });

    it('does nothing when disabled', () => {
        const onRemove = vi.fn();
        const { container } = render(
            <Chip label="road bike" kind="removable" disabled onRemove={onRemove} />,
        );
        const button = slot(container, 'chip-remove') as HTMLButtonElement;
        expect(button.disabled).toBe(true);
        fireEvent.click(button);
        fireEvent.keyDown(button, { key: 'Delete' });
        expect(onRemove).not.toHaveBeenCalled();
        expect(chip(container).classList.contains('opacity-50')).toBe(true);
        expect(chip(container).hasAttribute('data-disabled')).toBe(true);
    });

    function List({ outside = false }: { outside?: boolean }) {
        const [items, setItems] = useState(['a', 'b', 'c']);
        return (
            <>
                {outside ? <input id="outside" /> : null}
                <div>
                    {items.map((label) => (
                        <Chip
                            key={label}
                            label={label}
                            kind="removable"
                            onRemove={() => setItems((all) => all.filter((i) => i !== label))}
                        />
                    ))}
                </div>
            </>
        );
    }
    const removeOf = (container: HTMLElement, label: string) =>
        container.querySelector(`[aria-label="Remove ${label}"]`) as HTMLElement;

    it('hands focus on when it is removed while focused', () => {
        const { container } = render(<List />, {
            container: document.body.appendChild(document.createElement('div')),
        });
        removeOf(container, 'b').focus();
        expect(document.activeElement).toBe(removeOf(container, 'b'));
        fireEvent.click(removeOf(container, 'b'));
        expect(document.activeElement).toBe(removeOf(container, 'c'));
        // The last one, focused: the previous one takes it.
        removeOf(container, 'c').focus();
        fireEvent.click(removeOf(container, 'c'));
        expect(document.activeElement).toBe(removeOf(container, 'a'));
    });

    it('moves no focus when the chip that goes did not hold it', () => {
        const { container } = render(<List outside />, {
            container: document.body.appendChild(document.createElement('div')),
        });
        const outside = container.querySelector('#outside') as HTMLElement;
        outside.focus();
        fireEvent.click(removeOf(container, 'a'));
        expect(document.activeElement).toBe(outside);
    });

    it('draws a locked chip with a lock and no remove button', () => {
        const { container } = render(<Chip label="warranty" kind="removable" locked />);
        expect(slot(container, 'chip-remove')).toBeNull();
        expect(slot(container, 'chip-lock')).not.toBeNull();
        expect(chip(container).classList.contains('opacity-50')).toBe(false);
    });

    it('says why a chip is locked', () => {
        const { container } = render(
            <Chip label="warranty" locked lockedReason="Added automatically" />,
        );
        const reason = slot(container, 'chip-locked-reason')!;
        expect(reason.textContent).toBe('Locked: Added automatically');
        expect(reason.classList.contains('sr-only')).toBe(true);
        const bare = render(<Chip label="warranty" locked />);
        expect(slot(bare.container, 'chip-locked-reason')!.textContent).toBe('Locked');
    });

    it('is a pressed toggle with aria-pressed', () => {
        const { container } = render(<Chip label="Repairs" kind="toggle" pressed />);
        const root = chip(container);
        expect(root.tagName).toBe('BUTTON');
        expect(root.getAttribute('type')).toBe('button');
        expect(root.getAttribute('aria-pressed')).toBe('true');
        for (const cls of [
            'border-primary',
            'bg-primary',
            'font-semibold',
            'text-primary-foreground',
        ])
            expect(root.classList.contains(cls)).toBe(true);
        expect(root.classList.contains('border-border')).toBe(false);
        const rest = chip(render(<Chip label="Repairs" kind="toggle" />).container);
        expect(rest.getAttribute('aria-pressed')).toBe('false');
        expect(rest.classList.contains('border-border')).toBe(true);
    });

    it('asks for the other pressed value, controlled', () => {
        const onPressedChange = vi.fn();
        const { container, rerender } = render(
            <Chip
                label="Repairs"
                kind="toggle"
                pressed={false}
                onPressedChange={onPressedChange}
            />,
        );
        fireEvent.click(chip(container));
        expect(onPressedChange).toHaveBeenLastCalledWith(true);
        // The parent refused: still as given.
        expect(chip(container).getAttribute('aria-pressed')).toBe('false');
        rerender(<Chip label="Repairs" kind="toggle" pressed onPressedChange={onPressedChange} />);
        fireEvent.click(chip(container));
        expect(onPressedChange).toHaveBeenLastCalledWith(false);
    });

    it('asks for the other pressed value, uncontrolled', () => {
        const { container } = render(<Chip label="Repairs" kind="toggle" defaultPressed />);
        expect(chip(container).getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(chip(container));
        expect(chip(container).getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(chip(container));
        expect(chip(container).getAttribute('aria-pressed')).toBe('true');
    });

    it('shows a pressed value set back to undefined as not pressed', () => {
        function Host() {
            const [pressed, setPressed] = useState<boolean | undefined>(undefined);
            return (
                <>
                    <Chip
                        label="Repairs"
                        kind="toggle"
                        pressed={pressed}
                        onPressedChange={setPressed}
                    />
                    <button type="button" onClick={() => setPressed(undefined)}>
                        Reset
                    </button>
                </>
            );
        }
        const { container, getByText } = render(<Host />);
        fireEvent.click(chip(container));
        expect(chip(container).getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(getByText('Reset'));
        expect(chip(container).getAttribute('aria-pressed')).toBe('false');
        expect(chip(container).classList.contains('bg-primary')).toBe(false);
    });

    function Neighbours({ toggleDisabled = false }: { toggleDisabled?: boolean }) {
        const [items, setItems] = useState(['a', 'b']);
        return (
            <div>
                {items.map((label) => (
                    <Chip
                        key={label}
                        label={label}
                        kind="removable"
                        disabled={label === 'b'}
                        onRemove={() => setItems((all) => all.filter((i) => i !== label))}
                    />
                ))}
                <Chip label="Repairs" kind="toggle" disabled={toggleDisabled} />
            </div>
        );
    }

    it('hands focus past a disabled neighbour to a toggle chip', () => {
        const { container } = render(<Neighbours />, {
            container: document.body.appendChild(document.createElement('div')),
        });
        removeOf(container, 'a').focus();
        fireEvent.click(removeOf(container, 'a'));
        expect(document.activeElement).toBe(container.querySelector('[data-kind="toggle"]'));
    });

    it('hands focus to nothing when every neighbour is disabled', () => {
        const { container } = render(<Neighbours toggleDisabled />, {
            container: document.body.appendChild(document.createElement('div')),
        });
        removeOf(container, 'a').focus();
        fireEvent.click(removeOf(container, 'a'));
        expect(document.activeElement).toBe(document.body);
    });

    it('does not toggle when disabled', () => {
        const onPressedChange = vi.fn();
        const { container } = render(
            <Chip label="Returns" kind="toggle" disabled onPressedChange={onPressedChange} />,
        );
        expect((chip(container) as HTMLButtonElement).disabled).toBe(true);
        fireEvent.click(chip(container));
        expect(onPressedChange).not.toHaveBeenCalled();
    });

    it('keeps the focus ring and its gap on a pressed toggle', () => {
        for (const pressed of [false, true]) {
            const { container, unmount } = render(
                <Chip label="x" kind="toggle" pressed={pressed} />,
            );
            for (const cls of [
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ])
                expect(chip(container).classList.contains(cls)).toBe(true);
            unmount();
        }
    });

    it('ignores the tone on a toggle', () => {
        const { container } = render(<Chip label="x" kind="toggle" tone="danger" />);
        expect(chip(container).hasAttribute('data-tone')).toBe(false);
        expect(chip(container).classList.contains('bg-destructive/10')).toBe(false);
    });

    it('merges a consumer class', () => {
        const { container } = render(<Chip label="x" className="max-w-24 px-4" />);
        const root = chip(container);
        expect(root.classList.contains('max-w-24')).toBe(true);
        expect(root.classList.contains('px-4')).toBe(true);
        expect(root.classList.contains('max-w-full')).toBe(false);
        expect(root.classList.contains('px-2.5')).toBe(false);
    });

    it("passes the consumer's onClick first", () => {
        const order: string[] = [];
        const { container } = render(
            <Chip
                label="Repairs"
                kind="toggle"
                onClick={() =>
                    order.push(`consumer:${chip(container).getAttribute('aria-pressed')}`)
                }
                onPressedChange={() => order.push('own')}
            />,
        );
        fireEvent.click(chip(container));
        expect(order).toEqual(['consumer:false', 'own']);
    });

    it('keeps a busy chip at full strength, with a spinner in its focused remove button', () => {
        const onRemove = vi.fn();
        const { container } = render(
            <Chip label="rush" kind="removable" busy onRemove={onRemove} />,
        );
        const button = slot(container, 'chip-remove') as HTMLButtonElement;
        button.focus();
        expect(button.getAttribute('aria-disabled')).toBe('true');
        expect(button.disabled).toBe(false);
        const spinner = button.querySelector('[data-slot="spinner"]')!;
        expect(spinner.getAttribute('class')).toContain('size-[11px]');
        expect(spinner.getAttribute('class')).not.toContain('size-3.5');
        expect(button.querySelectorAll('svg')).toHaveLength(1);
        fireEvent.click(button);
        fireEvent.keyDown(button, { key: 'Delete' });
        expect(onRemove).not.toHaveBeenCalled();
        expect(chip(container).hasAttribute('data-disabled')).toBe(false);
        expect(chip(container).className).not.toContain('opacity-50');
        expect(document.activeElement).toBe(button);
    });

    it('draws a chip that is not busy as it always has', () => {
        const a = render(<Chip label="rush" kind="removable" />).container.innerHTML;
        cleanup();
        const b = render(<Chip label="rush" kind="removable" busy={false} />).container.innerHTML;
        expect(b).toBe(a);
    });
});

describe('Chip consumer and colour tones', () => {
    let warn: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        resetToneColourForTests();
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => {
        warn.mockRestore();
    });
    const draw = (props: Partial<ChipProps>): HTMLElement =>
        chip(render(<Chip label="Brake service" {...props} />).container);

    it('draws a consumer pair', () => {
        const root = draw({ tone: { wash: '--rental', ink: '--rental-on-wash' } });
        expect(root.getAttribute('data-tone')).toBe('custom');
        for (const cls of customToneClasses.tone.split(' ')) expect(root.classList).toContain(cls);
        expect(root.style.getPropertyValue('--brix-tone-wash')).toBe('var(--rental)');
        expect(root.style.getPropertyValue('--brix-tone-ink')).toBe('var(--rental-on-wash)');
        expect(warn).not.toHaveBeenCalled();
    });

    it('draws a colour tone', () => {
        const root = draw({ kind: 'removable', tone: { colour: '#f97316' } });
        expect(root.getAttribute('data-tone')).toBe('colour');
        for (const cls of colourToneClasses.tone.split(' ')) expect(root.classList).toContain(cls);
        const derived = toneFromColour('#f97316', { grounds: toneGrounds() });
        expect(root.style.getPropertyValue('--brix-tone-wash')).toBe(derived.wash);
        expect(root.style.getPropertyValue('--brix-tone-ink')).toBe(derived.light.ink);
        expect(root.style.getPropertyValue('--brix-tone-ink-dark')).toBe(derived.dark.ink);
        expect(root.style.getPropertyValue('--brix-tone-mark')).toBe(derived.light.mark);
        expect(root.style.getPropertyValue('--brix-tone-mark-dark')).toBe(derived.dark.mark);
        expect(root.querySelector('[data-slot="chip-remove"]')!.getAttribute('class')).toBe(
            CHIP_REMOVE,
        );
        expect(warn).not.toHaveBeenCalled();
    });

    it('fades a disabled colour chip whole', () => {
        const root = draw({ kind: 'removable', tone: { colour: '#f97316' }, disabled: true });
        for (const cls of [...CHIP_DISABLED.split(' '), ...colourToneClasses.tone.split(' ')]) {
            expect(root.classList).toContain(cls);
        }
    });

    it('ignores any tone on a toggle, without a warning', () => {
        for (const tone of [
            { colour: '#f97316' },
            { wash: '--rental', ink: '--rental-on-wash' },
            { wash: 'rental', ink: '--x' },
        ]) {
            const root = draw({ kind: 'toggle', tone });
            expect(root.getAttribute('data-tone')).toBeNull();
            expect(root.getAttribute('style')).toBeNull();
        }
        expect(warn).not.toHaveBeenCalled();
    });

    it('draws neutral and warns once for a refused tone', () => {
        const refused: [unknown, string][] = [
            [
                { colour: '#fde68a80' },
                '[brix] Chip: the tone colour "#fde68a80" was not used: it is translucent, and a ' +
                    'tone is derived from an opaque colour. The chip is drawn in the neutral tone.',
            ],
            [
                { wash: 'rental', ink: '--x' },
                '[brix] Chip: the tone { wash: "rental", ink: "--x" } was not used: a consumer pair ' +
                    'names two custom properties starting with "--". The chip is drawn in the ' +
                    'neutral tone.',
            ],
            [
                'bogus',
                '[brix] Chip: the tone "bogus" was not used: it names no tone. The chip is drawn ' +
                    'in the neutral tone.',
            ],
        ];
        for (const [tone, message] of refused) {
            warn.mockClear();
            const root = draw({ tone: tone as ChipProps['tone'] });
            draw({ tone: tone as ChipProps['tone'] });
            expect(root.getAttribute('data-tone')).toBe('neutral');
            expect(root.getAttribute('style')).toBeNull();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn).toHaveBeenCalledWith(message);
        }
    });

    it('merges a consumer style, the consumer winning a clash', () => {
        const root = draw({
            tone: { colour: '#f97316' },
            style: { marginTop: '4px', ['--brix-tone-ink' as string]: '#000000' },
        });
        expect(root.style.marginTop).toBe('4px');
        expect(root.style.getPropertyValue('--brix-tone-ink')).toBe('#000000');
        expect(root.style.getPropertyValue('--brix-tone-wash')).toBe('#f97316');
    });

    it('keeps the touch rules: a removable colour chip grows, a static one does not', () => {
        // The rule in the tokens package's control-size.css keys on the chip's kind, not its tone.
        const grows =
            "[data-brix-control-size='touch'] [data-slot='chip']:is([data-kind='toggle'], [data-kind='removable'])";
        const { container } = render(
            <div data-brix-control-size="touch">
                <Chip label="Rental" kind="removable" tone={{ colour: '#f97316' }} />
                <Chip label="Rental" tone={{ colour: '#f97316' }} />
            </div>,
        );
        const [removable, fixed] = Array.from(
            container.querySelectorAll<HTMLElement>('[data-slot="chip"]'),
        );
        expect(removable!.matches(grows)).toBe(true);
        expect(fixed!.matches(grows)).toBe(false);
    });
});
