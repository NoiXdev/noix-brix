import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SegmentedChoiceView } from './SegmentedChoiceView';

afterEach(cleanup);

describe('the segmented choice page', () => {
    it('renders its sections and moves the choice with the keyboard', () => {
        const { container } = render(<SegmentedChoiceView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Three options, and two');
        expect(text).toContain('Focus, one option off, and all of it disabled');
        expect(text).toContain('Among its neighbours');
        expect(container.querySelectorAll('[role="radiogroup"]').length).toBe(6);

        const shop = container.querySelector<HTMLElement>('[data-testid="focus-shop"]')!;
        shop.focus();
        fireEvent.keyDown(shop, { key: 'ArrowRight' });
        const all = container.querySelector<HTMLElement>('[data-testid="focus-all"]')!;
        expect(all.getAttribute('aria-checked')).toBe('true');
        expect(document.activeElement).toBe(all);
    });
});
