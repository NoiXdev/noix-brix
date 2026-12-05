import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { DemoBlock } from './DemoBlock';

afterEach(cleanup);

describe('the demo block', () => {
    test('is an `h2` on a page with no sections of its own, and a given level wins', () => {
        const { rerender } = render(<DemoBlock title="Every tone">x</DemoBlock>);
        expect(screen.getByRole('heading', { name: 'Every tone' }).tagName).toBe('H2');

        rerender(
            <DemoBlock title="Every tone" level="h3">
                x
            </DemoBlock>,
        );
        expect(screen.getByRole('heading', { name: 'Every tone' }).tagName).toBe('H3');
    });

    test('renders its content inside the dashed frame', () => {
        render(
            <DemoBlock title="Every tone">
                <span>the content</span>
            </DemoBlock>,
        );
        const frame = screen.getByText('the content').parentElement;
        expect(frame?.className).toContain('border-dashed');
    });

    test('renders the code runs of a note as code, and no note when none is given', () => {
        const { rerender } = render(
            <DemoBlock title="Every tone" note="Set `tone` on the badge.">
                x
            </DemoBlock>,
        );
        expect(screen.getByText('tone', { selector: 'code' })).toBeTruthy();
        expect(screen.getByText(/Set/).textContent).toBe('Set tone on the badge.');

        rerender(<DemoBlock title="Every tone">x</DemoBlock>);
        expect(document.querySelector('p')).toBeNull();
    });
});
