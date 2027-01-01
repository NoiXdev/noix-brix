import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page hands `FamilyPage` its family and its open states, so that is where they are read;
// the real page is rendered around them.
const handed: { current: FamilyPageProps | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            handed.current = props;
            return real.FamilyPage(props);
        },
    };
});

import { CommentsView } from './CommentsView';

/**
 * The Vue page's suite, case for case, with the real editors inside the composers. What is pinned
 * is the page's intent: its sections, no declared open state, the five-level switch, the double
 * press that logs one submit, and the three empty states side by side.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom lays nothing out, so a `Range` has no rectangles; the editor asks one for them when it
// scrolls a caret into view. Installed for this file only, and taken off after it.
const rangePrototype = Range.prototype as Partial<Range>;
const ownRects = rangePrototype.getClientRects;
beforeAll(() => {
    if (typeof ownRects !== 'function') {
        rangePrototype.getClientRects = () => [] as unknown as DOMRectList;
    }
});
afterAll(() => {
    if (typeof ownRects !== 'function') delete rangePrototype.getClientRects;
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('the comments page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<CommentsView />);

        expect(handed.current?.family).toBe('comments');

        const text = container.textContent ?? '';

        for (const title of [
            'Both densities, on the same comment',
            'A thread, with answers, an unread comment and marked levels',
            'Three empty states, which are three different facts',
            'No silent escalation',
            'The warning comes from the flag, never from the name',
            'Five levels, past what the switch was drawn for',
            "The composer, which is the family's one form control",
            'A message with attachments',
        ]) {
            expect(text, title).toContain(title);
        }
        expect(text).toContain(
            "import { CommentComposer } from '@noix-dev/brix-react/comment-composer';",
        );
    });

    it('draws an attachments row only under the thread comment that carries a photo', () => {
        const { container } = render(<CommentsView />);
        const thread = [...container.querySelectorAll('[data-slot="comment-message"]')].find(
            (message) => message.textContent?.includes('rear chain is stretched'),
        )!;
        const rows = thread.querySelectorAll('[data-slot="comment-attachments"]');

        expect(rows).toHaveLength(1);
        expect(rows[0]!.querySelector('img')?.alt).toBe('A photo of the worn chain');
        expect(thread.textContent).toContain('Order a cassette too.');
    });

    it('draws two file previews in a message’s attachments row', () => {
        const { container } = render(<CommentsView />);
        const row = container.querySelector('[data-slot="comment-attachments"]')!;

        expect([...row.querySelectorAll('img')].map((image) => image.alt)).toEqual([
            'A photo of the worn chain',
            'The parts quote',
        ]);
    });

    // Fails if: an open state is declared again. Every state of this family is drawn at rest,
    // and a driven filter adds no element, so the walk would refuse it.
    it('declares no open states, because every state is on the page at rest', () => {
        render(<CommentsView />);

        expect(handed.current?.openStates).toBeUndefined();
    });

    // Fails if: the page stops drawing five levels.
    it('draws a five-level switch, past what the control was drawn for', () => {
        const { container } = render(<CommentsView />);
        const groups = [...container.querySelectorAll('[data-testid="comment-levels"]')];

        expect(groups.length).toBeGreaterThan(0);
        expect(
            Math.max(...groups.map((group) => group.querySelectorAll('[role="radio"]').length)),
        ).toBe(5);
    });

    // Fails if: the composer stops being wired to the page's own submit, or the guard stops
    // holding. The line carries a COUNT, which is what a second submit would have to change.
    it('sends a refused text again, unchanged', async () => {
        const { container } = render(<CommentsView />);
        const line = container.querySelector('[data-testid="comments-refused"]')!;
        const send = line.previousElementSibling!.querySelector('[data-testid="comment-send"]')!;
        let now = 1000;
        const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
        for (const tries of [1, 2]) {
            now += 600;
            await act(async () => {
                fireEvent.click(send);
                fireEvent.click(send);
            });
            expect(line.textContent).toBe(`Not sent. Tries: ${tries}`);
        }
        clock.mockRestore();
    });

    it('logs one submit for a double press on the form section’s composer', () => {
        const { container } = render(<CommentsView />);
        const log = container.querySelector('[data-testid="comments-log"]')!;
        // The composer the log stands under.
        const send = log.previousElementSibling!.querySelector('[data-testid="comment-send"]')!;

        expect(log.textContent).toBe('nothing yet');

        fireEvent.click(send);

        expect(log.textContent).toContain('submit 1 · level');
        const once = log.textContent;

        fireEvent.click(send);

        expect(log.textContent).toBe(once);
        expect(log.textContent).not.toContain('submit 2');
    });

    // Fails if: the page stops clearing the draft after its pretend post, which is what lets
    // the composer's latch open again.
    it('clears the draft once the pretend post is done', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const { container } = render(<CommentsView />);
            const composer = container
                .querySelector('[data-testid="comments-log"]')!
                .parentElement!.querySelector('[data-slot="comment-composer"]')!;
            const send = composer.querySelector<HTMLButtonElement>('[data-testid="comment-send"]')!;

            fireEvent.click(send);
            expect(send.textContent).toBe('Sending…');

            await act(async () => {
                vi.advanceTimersByTime(400);
            });

            expect(send.textContent).toBe('Send');
            expect(composer.querySelector('[contenteditable="true"]')?.textContent).toBe('');
        } finally {
            vi.useRealTimers();
        }
    });

    // Fails if: the page stops showing all three empty states.
    it('shows the loading, empty and filtered-empty states together', () => {
        const { container } = render(<CommentsView />);
        const states = [...container.querySelectorAll('[data-slot="comment-thread-empty"]')].map(
            (one) => one.getAttribute('data-state'),
        );

        expect(states).toContain('loading');
        expect(states).toContain('empty');
        expect(states).toContain('filtered');
    });

    it('says nothing about comments beside events alone', () => {
        const { container } = render(<CommentsView />);
        const alone = [...container.querySelectorAll('[data-slot="comment-thread"]')]
            .filter((thread) => !thread.querySelector('[data-slot="comment-message"]'))
            .filter((thread) => thread.querySelector('[data-slot="comment-thread-event"]'));

        expect(alone).toHaveLength(1);
        expect(alone[0]!.querySelector('[role="status"]')?.textContent).toBe('');
    });

    it('marks a note in the warning tone of the theme', () => {
        const { container } = render(<CommentsView />);
        const badge = [...container.querySelectorAll('[data-testid="comment-level"]')].find(
            (one) =>
                one.textContent === 'Workshop only' && one.getAttribute('data-tone') === 'warning',
        );
        expect(badge).toBeDefined();
    });

    it('jumps to the named answer and rings its item', () => {
        const { container } = render(<CommentsView />);
        const item = container.querySelector<HTMLElement>('#jump-answer')!;
        expect(item.querySelector('[role="article"]')?.getAttribute('aria-label')).toBe(
            'Answer by Mara Linden',
        );
        expect(item.classList).not.toContain('ring-2');

        fireEvent.click(
            [...container.querySelectorAll('button')].find(
                (one) => one.textContent === 'Go to the answer',
            )!,
        );

        expect(item.classList).toContain('ring-2');
        expect(document.activeElement).toBe(item);
    });

    it('draws events between the comments and the attachment boxes', () => {
        const { container } = render(<CommentsView />);
        expect(
            container.querySelectorAll('[data-slot="comment-thread-event"]').length,
        ).toBeGreaterThanOrEqual(4);
        const links = [...container.querySelectorAll('[data-slot="comment-attachment"] a')];
        expect(links.map((link) => link.getAttribute('aria-label'))).toEqual([
            'rear-hub-crack.jpg, 1.2 MB',
            'quote-freehub.pdf, 84 kB',
        ]);
    });
});
