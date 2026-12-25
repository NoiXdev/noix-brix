import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { TimePicker } from './TimePicker';

installDomShims();

/**
 * Issue 178: a container of the application's own that closes on a `document` keydown and skips a
 * cancelled key. Opening the panel puts focus on an hour. The engine claims Escape from the
 * document's capture phase, ahead of any bubble listener, so the panel closes alone; this holds
 * that it stays so.
 */
let containerClosed = 0;
const container = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
};

beforeEach(() => {
    containerClosed = 0;
    document.addEventListener('keydown', container);
});

afterEach(() => {
    document.removeEventListener('keydown', container);
    cleanup();
    document.body.innerHTML = '';
});

const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const escape = (from: Element) => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => void from.dispatchEvent(event));
    return event;
};
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('TimePicker Escape, under a container on the document', () => {
    it('is claimed on a time option and closes the panel alone', async () => {
        render(<TimePicker defaultValue="09:30" />);
        fireEvent.click(trigger());
        await settle();
        const option = document.activeElement as HTMLElement;
        expect(option.getAttribute('role')).toBe('option');

        const event = escape(option);
        await waitFor(() => expect(panel()).toBeNull());
        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(document.activeElement).toBe(trigger());
    });

    it('leaves Escape to the container while the panel is shut', () => {
        render(<TimePicker defaultValue="09:30" />);
        const event = escape(trigger());
        expect(event.defaultPrevented).toBe(false);
        expect(containerClosed).toBe(1);
    });
});
