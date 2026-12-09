import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import { Callout } from './Callout';

afterEach(cleanup);

const TONES = ['neutral', 'info', 'success', 'warning', 'danger'] as const;

const part = (container: HTMLElement, name: string): HTMLElement | null =>
    container.querySelector(`[data-slot="${name}"]`);
const root = (container: HTMLElement): HTMLElement => part(container, 'callout')!;

/** The path data of the glyph, which is what tells one tone's drawing from another. */
const glyph = (container: HTMLElement): string =>
    [...part(container, 'callout-icon')!.querySelectorAll('path, circle')]
        .map((el) => el.getAttribute('d') ?? el.getAttribute('r'))
        .join('|');

describe('Callout', () => {
    it("draws each tone from the badge's maps", () => {
        for (const tone of TONES) {
            const { container } = render(<Callout tone={tone}>Body</Callout>);
            const classes = [...root(container).classList];
            for (const c of [
                ...stateToneClasses[tone].split(' '),
                ...stateToneEdgeClasses[tone].split(' '),
            ]) {
                expect(classes).toContain(c);
            }
            expect(root(container).getAttribute('data-tone')).toBe(tone);
            cleanup();
        }
    });

    it('defaults to info', () => {
        const { container } = render(<Callout>Body</Callout>);
        expect(root(container).getAttribute('data-tone')).toBe('info');
        expect(root(container).getAttribute('data-variant')).toBe('inline');
        expect(root(container).classList).toContain('text-primary-on-wash');
    });

    it('gives each tone its own glyph', () => {
        const drawn = TONES.map((tone) => {
            const { container } = render(<Callout tone={tone} />);
            const d = glyph(container);
            cleanup();
            return d;
        });
        expect(drawn.every(Boolean)).toBe(true);
        expect(new Set(drawn).size).toBe(TONES.length);
    });

    it('replaces the glyph from the icon slot', () => {
        const { container } = render(<Callout icon={<i data-testid="mine">!</i>} />);
        const icon = part(container, 'callout-icon')!;
        expect(icon.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(icon.querySelector('svg')).toBeNull();
    });

    it('hides the glyph', () => {
        const { container } = render(<Callout hideIcon>Body</Callout>);
        expect(part(container, 'callout-icon')).toBeNull();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('draws the title as the element titleAs names', () => {
        const heading = render(<Callout title="Heads up" titleAs="h2" />);
        const h = part(heading.container, 'callout-title')!;
        expect(h.tagName).toBe('H2');
        expect(h.textContent).toBe('Heads up');
        cleanup();
        const plain = render(<Callout title="Heads up" />);
        const d = part(plain.container, 'callout-title')!;
        expect(d.tagName).toBe('DIV');
        expect([...d.classList]).toEqual(expect.arrayContaining(['block', 'font-bold']));
    });

    it('draws a node title as given', () => {
        const { container } = render(<Callout title={<em>From a node</em>} />);
        expect(part(container, 'callout-title')!.querySelector('em')).not.toBeNull();
    });

    it('draws title, body and actions only when given', () => {
        const bare = render(<Callout />);
        for (const name of [
            'callout-title',
            'callout-body',
            'callout-actions',
            'callout-dismiss',
        ]) {
            expect(part(bare.container, name)).toBeNull();
        }
        cleanup();
        const nothing = render(
            <Callout title={null} actions={false}>
                {null}
            </Callout>,
        );
        for (const name of ['callout-title', 'callout-body', 'callout-actions']) {
            expect(part(nothing.container, name)).toBeNull();
        }
        cleanup();
        const full = render(
            <Callout title="T" actions={<a href="#a">Go</a>}>
                Body
            </Callout>,
        );
        expect(part(full.container, 'callout-title')).not.toBeNull();
        expect(part(full.container, 'callout-body')!.textContent).toBe('Body');
        expect(part(full.container, 'callout-actions')!.textContent).toBe('Go');
    });

    it('has no role unless the caller gives one', () => {
        expect(root(render(<Callout />).container).getAttribute('role')).toBeNull();
        cleanup();
        expect(root(render(<Callout role="alert" />).container).getAttribute('role')).toBe('alert');
    });

    it('draws the dismiss control only when dismissible', () => {
        expect(part(render(<Callout />).container, 'callout-dismiss')).toBeNull();
        cleanup();
        const dismiss = part(render(<Callout dismissible />).container, 'callout-dismiss')!;
        expect(dismiss.tagName).toBe('BUTTON');
        expect(dismiss.getAttribute('type')).toBe('button');
    });

    it('names the dismiss control from the label contract', () => {
        const plain = render(<Callout dismissible />);
        expect(part(plain.container, 'callout-dismiss')!.getAttribute('aria-label')).toBe(
            'Dismiss notice',
        );
        cleanup();
        const given = render(
            <UiLabelsProvider labels={{ dismiss: 'Hinweis schließen' }}>
                <Callout dismissible />
            </UiLabelsProvider>,
        );
        expect(part(given.container, 'callout-dismiss')!.getAttribute('aria-label')).toBe(
            'Hinweis schließen',
        );
    });

    it('reports a dismissal and keeps no state', () => {
        const onDismiss = vi.fn();
        const { container } = render(
            <Callout dismissible title="Still here" onDismiss={onDismiss} />,
        );
        fireEvent.click(part(container, 'callout-dismiss')!);
        expect(onDismiss).toHaveBeenCalledTimes(1);
        expect(onDismiss.mock.calls[0]![0].nativeEvent).toBeInstanceOf(MouseEvent);
        expect(part(container, 'callout-title')).not.toBeNull();
        expect(root(container)).not.toBeNull();
    });

    it('lets the caller hide it through its own state', () => {
        function Host() {
            const [open, setOpen] = useState(true);
            return open ? <Callout dismissible onDismiss={() => setOpen(false)} /> : null;
        }
        const { container } = render(<Host />);
        fireEvent.click(part(container, 'callout-dismiss')!);
        expect(part(container, 'callout')).toBeNull();
    });

    it('draws the banner as a strip with one edge', () => {
        const { container } = render(
            <Callout variant="banner" dismissible title="T" actions="Go">
                Body
            </Callout>,
        );
        expect(root(container).getAttribute('data-variant')).toBe('banner');
        expect([...root(container).classList]).toEqual(
            expect.arrayContaining(['rounded-none', 'border-x-0', 'border-t-0', 'items-center']),
        );
        expect(root(container).classList).not.toContain('rounded-lg');
        expect([...part(container, 'callout-content')!.classList]).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'items-center']),
        );
        expect(part(container, 'callout-actions')!.classList).toContain('mt-0');
        expect(part(container, 'callout-icon')!.classList).toContain('mt-0');
        expect(part(container, 'callout-dismiss')!.classList).toContain('mt-0');
    });

    it('wraps long content and keeps the dismiss its size', () => {
        const { container } = render(<Callout dismissible />);
        expect([...part(container, 'callout-content')!.classList]).toEqual(
            expect.arrayContaining(['min-w-0', '[overflow-wrap:anywhere]']),
        );
        expect(part(container, 'callout-dismiss')!.classList).toContain('shrink-0');
        expect(part(container, 'callout-icon')!.classList).toContain('shrink-0');
    });

    it("gives a link the callout's ink", () => {
        const classes = [...root(render(<Callout />).container).classList];
        expect(classes).toEqual(
            expect.arrayContaining([
                '[&_a:not([data-slot=button])]:text-current',
                '[&_a:not([data-slot=button])]:underline',
                '[&_a:not([data-slot=button])]:font-semibold',
            ]),
        );
        // Nothing restyles what Button draws: every link rule skips its data-slot.
        expect(
            classes
                .filter((c) => c.startsWith('[&_a'))
                .every((c) => c.includes(':not([data-slot=button])')),
        ).toBe(true);
    });

    it('uses the focus recipe on the dismiss control', () => {
        const classes = [
            ...part(render(<Callout dismissible />).container, 'callout-dismiss')!.classList,
        ];
        expect(classes).toEqual(
            expect.arrayContaining([
                'outline-none',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]),
        );
    });

    it('takes a className and the rest from its consumer', () => {
        const { container } = render(<Callout className="rounded-xl mb-4" id="n" />);
        expect([...root(container).classList]).toEqual(
            expect.arrayContaining(['rounded-xl', 'mb-4']),
        );
        expect(root(container).classList).not.toContain('rounded-lg');
        expect(root(container).id).toBe('n');
    });
});
