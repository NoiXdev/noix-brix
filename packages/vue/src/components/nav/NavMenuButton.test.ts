import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import NavMenuButton from './NavMenuButton.vue';

function description(button: Element): string {
    return (button.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? `#${id}`)
        .join(' ');
}

describe('NavMenuButton', () => {
    // Fails if: the dot is the only thing that says something waits, or the name says a number
    // nobody can see.
    it('names the menu button with the waiting count', () => {
        const waiting = mount(NavMenuButton, {
            props: { waiting: 3 },
            attachTo: document.body,
        });
        const button = waiting.get('button');
        expect(button.attributes('aria-label')).toBe('Menu, 3 waiting');
        expect(button.attributes('aria-describedby')).toBeUndefined();
        expect(button.attributes('type')).toBe('button');
        const dot = button.get('[aria-hidden="true"].rounded-full');
        expect(dot.classes()).toEqual(
            expect.arrayContaining(['bg-destructive', 'ring-background', 'size-2']),
        );
        waiting.unmount();
    });

    it('is named Menu and draws no dot when nothing waits', () => {
        for (const waiting of [undefined, 0, -1, Number.NaN]) {
            const button = mount(NavMenuButton, { props: { waiting } }).get('button');
            expect(button.attributes('aria-label')).toBe('Menu');
            expect(button.attributes('aria-describedby')).toBeUndefined();
            expect(button.find('span[aria-hidden="true"]').exists()).toBe(false);
        }
    });

    // Fails if: a consumer's aria-expanded or click does not reach the button it binds.
    it('hands attributes and listeners to the button', async () => {
        let pressed = 0;
        const wrapper = mount(NavMenuButton, {
            attrs: { 'aria-expanded': 'false', onClick: () => pressed++ },
        });
        await wrapper.get('button').trigger('click');
        expect(pressed).toBe(1);
        expect(wrapper.get('button').attributes('aria-expanded')).toBe('false');
    });

    // Fails if: a consumer's name replaces what waits, or the component's name replaces the
    // consumer's; the React button behaves the same.
    it('appends what waits to a consumer’s name and keeps their description', () => {
        const wrapper = mount(NavMenuButton, {
            props: { waiting: 3 },
            attrs: { 'aria-label': 'Workshop menu', 'aria-describedby': 'hint', type: 'submit' },
            attachTo: document.body,
        });
        const hint = document.createElement('span');
        hint.id = 'hint';
        hint.textContent = 'Opens the menu';
        document.body.append(hint);
        const button = wrapper.get('button');
        expect(button.attributes('aria-label')).toBe('Workshop menu, 3 waiting');
        expect(button.attributes('type')).toBe('button');
        expect(description(button.element)).toBe('Opens the menu');
        wrapper.unmount();
        hint.remove();
    });

    // Fails if: a consumer's data-slot replaces the button's own; the React button keeps it too.
    it('keeps the button’s own slot', () => {
        const button = mount(NavMenuButton, { attrs: { 'data-slot': 'x' } }).get('button');
        expect(button.attributes('data-slot')).toBe('button');
    });
});

describe('NavMenuButton types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof NavMenuButton>['$props']>[] = [
            // @ts-expect-error — the button is given `type="button"` after a consumer's attributes
            { type: 'submit' },
        ];
        expect(written).toHaveLength(1);
    });
});

describe('NavMenuButton link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof NavMenuButton>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
