import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Select } from './Select';
import { SelectContent } from './SelectContent';
import { SelectItem } from './SelectItem';
import { SelectScrollDownButton } from './SelectScrollDownButton';
import { SelectScrollUpButton } from './SelectScrollUpButton';

// The library's scroll buttons only render once the list overflows, and an overflow needs layout,
// which jsdom does not have. The library's own button is replaced by a pass-through so the glyph
// each one draws can be checked on its own; `Select.test.tsx` brings the real one up with a
// layout stub, so the replacement is not the only evidence the buttons exist.
vi.mock('radix-ui', async (importOriginal) => {
    const real = await importOriginal<typeof import('radix-ui')>();
    // It writes `aria-hidden` before the props it is given, as the library's own button does.
    const passThrough = ({ children, ...props }: { children?: React.ReactNode }) => (
        <div aria-hidden {...props}>
            {children}
        </div>
    );
    return {
        ...real,
        Select: { ...real.Select, ScrollDownButton: passThrough, ScrollUpButton: passThrough },
    };
});

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe.each([
    ['SelectScrollDownButton', SelectScrollDownButton, 'select-scroll-down-button'],
    ['SelectScrollUpButton', SelectScrollUpButton, 'select-scroll-up-button'],
])('%s', (_name, Button, slot) => {
    it('draws the package chevron by default', () => {
        const { container } = render(<Button />);
        expect(container.querySelectorAll('svg')).toHaveLength(1);
        expect(container.querySelector('svg path')).not.toBeNull();
        expect(container.querySelector(`[data-slot="${slot}"]`)).not.toBeNull();
    });

    it('lets a consumer replace the glyph it draws', () => {
        const { container } = render(<Button icon={<svg data-testid="mine" />} />);
        expect(container.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(container.querySelectorAll('svg')).toHaveLength(1);
        expect(container.querySelector('svg path')).toBeNull();
    });

    it('draws on the popover ground, one layer above the rows, and takes a consumer className over it', () => {
        const { container } = render(<Button className="py-3" />);
        const tokens = container.querySelector(`[data-slot="${slot}"]`)!.className.split(/\s+/);
        expect(tokens).toEqual(
            expect.arrayContaining(['bg-popover', 'z-10', 'flex', 'cursor-default', 'py-3']),
        );
        expect(tokens).not.toContain('py-1');
    });

    it('does not let a consumer overwrite the slot or what the library reports', () => {
        const { container } = render(
            <Button {...({ 'data-slot': 'mine', 'aria-hidden': 'false' } as object)} />,
        );
        const el = container.querySelector(`[data-slot="${slot}"]`)!;
        expect(el).not.toBeNull();
        expect(el.getAttribute('aria-hidden')).toBe('true');
        expect(container.querySelector('[data-slot="mine"]')).toBeNull();
    });

    it('does not let an undefined aria-hidden erase what the library reports', () => {
        const { container } = render(<Button {...({ 'aria-hidden': undefined } as object)} />);
        expect(container.querySelector(`[data-slot="${slot}"]`)!.getAttribute('aria-hidden')).toBe(
            'true',
        );
    });
});

describe('the two chevrons', () => {
    it('point opposite ways', () => {
        const down = render(<SelectScrollDownButton />).container.querySelector('path')!;
        const up = render(<SelectScrollUpButton />).container.querySelector('path')!;
        expect(down.getAttribute('d')).not.toBe(up.getAttribute('d'));
    });
});

// The buttons are only ever mounted by `SelectContent`, so that is where the props have to be
// reachable. Mounting the bare button above proves the button; this proves the way in.
describe('SelectContent scroll glyphs', () => {
    const open = async (props: {
        scrollUpIcon?: React.ReactNode;
        scrollDownIcon?: React.ReactNode;
    }) => {
        render(
            <Select open>
                <SelectContent {...props}>
                    <SelectItem value="a">A</SelectItem>
                </SelectContent>
            </Select>,
        );
        await settle();
    };
    const button = (which: 'up' | 'down') =>
        document.body.querySelector(`[data-slot="select-scroll-${which}-button"]`)!;

    it('draws one package chevron on each button by default', async () => {
        await open({});
        for (const which of ['up', 'down'] as const) {
            expect(button(which).querySelectorAll('svg')).toHaveLength(1);
            expect(button(which).querySelector('svg path')).not.toBeNull();
        }
    });

    it('replaces each chevron with the caller glyph, and only that one', async () => {
        await open({
            scrollUpIcon: <svg data-testid="mine-up" />,
            scrollDownIcon: <svg data-testid="mine-down" />,
        });
        for (const which of ['up', 'down'] as const) {
            expect(button(which).querySelector(`[data-testid="mine-${which}"]`)).not.toBeNull();
            expect(button(which).querySelectorAll('svg')).toHaveLength(1);
            expect(button(which).querySelector('svg path')).toBeNull();
        }
    });

    it('replaces one chevron and leaves the other alone', async () => {
        await open({ scrollUpIcon: <svg data-testid="mine-up" /> });
        expect(button('up').querySelector('[data-testid="mine-up"]')).not.toBeNull();
        expect(button('down').querySelector('svg path')).not.toBeNull();
    });
});
