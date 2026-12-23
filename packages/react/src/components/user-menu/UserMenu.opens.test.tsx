import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { UserMenu } from '../../index';
import { MenuContent } from '../menu/MenuContent';
import { MenuRoot } from '../menu/MenuRoot';
import { MenuSub } from '../menu/MenuSub';
import { MenuSubTrigger } from '../menu/MenuSubTrigger';
import { MenuTrigger } from '../menu/MenuTrigger';
import type { UserMenuItem } from './userMenuItem';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function mountMenu(items: UserMenuItem[], onSelect?: (id: string) => void) {
    render(<UserMenu name="Mara Linden" items={items} onSelect={onSelect} />);
    await settle();
    fireEvent.pointerDown(document.body.querySelector('[data-slot="user-menu-trigger"]')!, {
        button: 0,
        ctrlKey: false,
        pointerType: 'mouse',
    });
    await settle();
}

const row = (id: string) =>
    document.body.querySelector<HTMLElement>(`[data-testid="user-menu-${id}"]`)!;
const chevron = (id: string) => row(id).querySelector('svg');

describe('UserMenu rows that open something', () => {
    it.each(['dialog', 'menu'] as const)(
        'says aria-haspopup="%s" and draws the chevron',
        async (opens) => {
            await mountMenu([{ id: 'status', label: 'Change status…', opens }]);

            expect(row('status').getAttribute('aria-haspopup')).toBe(opens);
            expect(chevron('status')?.getAttribute('aria-hidden')).toBe('true');
            expect(row('status').lastElementChild?.contains(chevron('status'))).toBe(true);
        },
    );

    it('draws the very chevron a sub-menu trigger draws', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…', opens: 'dialog' }]);

        expect(chevron('status')?.getAttribute('class')).toBe('size-4');
        expect(chevron('status')?.querySelector('path')?.getAttribute('d')).toBe('m9 18 6-6-6-6');
    });

    it('draws neither without opens', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…' }]);

        expect(row('status').hasAttribute('aria-haspopup')).toBe(false);
        expect(chevron('status')).toBe(null);
    });

    it('draws the hint, then the chevron, and still names the hint', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…', hint: 'Away', opens: 'dialog' }]);

        const hint = row('status').querySelector('[data-slot="user-menu-hint"]')!;
        expect(hint.textContent?.trim()).toBe('Away');
        expect(row('status').getAttribute('aria-describedby')).toBe(hint.id);
        expect(chevron('status')).not.toBe(null);
        expect(chevron('status')?.getAttribute('aria-hidden')).toBe('true');
        expect(hint.nextElementSibling).toBe(chevron('status'));
    });

    it('leaves a row with a hint alone unchanged', async () => {
        await mountMenu([{ id: 'status', label: 'Change status…', hint: 'Away' }]);

        expect(row('status').lastElementChild?.getAttribute('data-slot')).toBe('user-menu-hint');
        expect(chevron('status')).toBe(null);
    });

    it('draws exactly the glyph a sub-menu trigger draws, under a right-to-left page', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const sub = render(
                <MenuRoot defaultOpen modal={false}>
                    <MenuTrigger>open</MenuTrigger>
                    <MenuContent>
                        <MenuSub>
                            <MenuSubTrigger data-testid="sub">More</MenuSubTrigger>
                        </MenuSub>
                    </MenuContent>
                </MenuRoot>,
            );
            await settle();
            const expected = document.body.querySelector('[data-testid="sub"] svg')?.outerHTML;
            sub.unmount();
            document.body.innerHTML = '';
            expect(expected).toContain('m9 18 6-6-6-6');

            await mountMenu([{ id: 'status', label: 'Change status…', opens: 'dialog' }]);
            expect(chevron('status')?.outerHTML).toBe(expected);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('still calls onSelect when chosen', async () => {
        const onSelect = vi.fn();
        await mountMenu([{ id: 'status', label: 'Change status…', opens: 'dialog' }], onSelect);

        fireEvent.click(row('status'));
        await settle();
        expect(onSelect).toHaveBeenCalledWith('status');
    });
});
