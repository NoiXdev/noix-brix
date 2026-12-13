import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { CommentComposer } from './CommentComposer';

/**
 * Ctrl/Cmd+Enter sends, under the Send button's own guard, and a disabled composer makes its
 * editor read-only; the Vue suite's cases. The real editor: the key is dispatched on the editable
 * area it builds.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

type Props = Partial<ComponentProps<typeof CommentComposer>>;

async function at(props: Props = {}) {
    const onSubmit = vi.fn();
    const view = render(
        <CommentComposer value="<p>the chain was slipping</p>" onSubmit={onSubmit} {...props} />,
    );
    await settle();
    return {
        ...view,
        onSubmit,
        area: () => view.container.querySelector<HTMLElement>('[role="textbox"]')!,
        rerender: async (next: Props) => {
            view.rerender(
                <CommentComposer
                    value="<p>the chain was slipping</p>"
                    onSubmit={onSubmit}
                    {...next}
                />,
            );
            await settle();
        },
    };
}

function sendKey(target: HTMLElement): void {
    act(() => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'Enter',
                ctrlKey: true,
                bubbles: true,
                cancelable: true,
            }),
        );
    });
}

describe('CommentComposer keys', () => {
    it('sends on Ctrl+Enter with the body and the level, as the button does', async () => {
        const { area, onSubmit } = await at();
        sendKey(area());
        expect(onSubmit.mock.calls).toEqual([
            [{ body: '<p>the chain was slipping</p>', level: undefined }],
        ]);
    });

    it('latches with the button: a second key sends nothing until the body changes', async () => {
        const { area, onSubmit, container, rerender } = await at();
        sendKey(area());
        act(() => {
            container.querySelector<HTMLButtonElement>('[data-testid="comment-send"]')!.click();
        });
        sendKey(area());
        expect(onSubmit).toHaveBeenCalledTimes(1);
        await rerender({ value: '<p>the chain was slipping badly</p>' });
        sendKey(area());
        expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it('sends nothing while busy, or for a blank body', async () => {
        const busy = await at({ busy: true });
        sendKey(busy.area());
        expect(busy.onSubmit).not.toHaveBeenCalled();
        busy.unmount();
        const blank = await at({ value: '<p></p>' });
        sendKey(blank.area());
        expect(blank.onSubmit).not.toHaveBeenCalled();
    });

    it('makes its editor read-only while disabled, and editable again after', async () => {
        const { area, onSubmit, rerender } = await at({ disabled: true });
        expect(area().getAttribute('contenteditable')).toBe('false');
        sendKey(area());
        expect(onSubmit).not.toHaveBeenCalled();
        await rerender({ disabled: false });
        expect(area().getAttribute('contenteditable')).toBe('true');
    });
});
