import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditorTool } from './RichEditorTool';

installDomShims();
afterEach(cleanup);

async function draw(props: ComponentProps<typeof RichEditorTool>) {
    render(<RichEditorTool {...props} />);
}
const focus = () =>
    act(async () => {
        button().focus();
    });

const button = () => document.querySelector('button')!;
const tip = () => document.querySelector('[role="tooltip"]');

describe('RichEditorTool', () => {
    it('shows its name and keys on focus, and is not described by them', async () => {
        await draw({ label: 'Bold', shortcut: 'Mod-b' });
        await focus();
        expect(tip()?.textContent).toContain('Bold');
        expect(document.querySelectorAll('[data-slot="keycap"] kbd')).toHaveLength(2);
        expect(button().getAttribute('aria-label')).toBe('Bold');
        expect(button().hasAttribute('aria-describedby')).toBe(false);
    });

    it('shows the reason it is disabled instead, which does describe it', async () => {
        await draw({ label: 'Link', disabledReason: 'Links cannot be added here.' });
        await focus();
        expect(tip()?.textContent).toContain('Links cannot be added here.');
        expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1);
        expect(
            document.getElementById(button().getAttribute('aria-describedby')!)!.textContent,
        ).toBe('Links cannot be added here.');
    });
});
