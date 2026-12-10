import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageHeader } from './PageHeader';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

describe('PageHeader', () => {
    it('renders a real h1 by default', () => {
        const { container } = render(<PageHeader title="#1042 Brake service" />);
        const heading = container.querySelector('h1')!;
        expect(heading.textContent).toBe('#1042 Brake service');
        expect([...heading.classList]).toEqual(
            expect.arrayContaining(['text-[22px]', 'font-heading', 'font-bold', 'text-foreground']),
        );
    });

    it('renders the level it is given', () => {
        const { container } = render(<PageHeader title="Brake service" titleAs="h2" />);
        expect(container.querySelector('h1')).toBeNull();
        expect(container.querySelector('h2')!.textContent).toBe('Brake service');
    });

    it('takes a node as the title', () => {
        const { container } = render(
            <PageHeader
                title={
                    <>
                        <span>#1042</span> Brake service
                    </>
                }
            />,
        );
        expect(container.querySelector('h1')!.textContent).toBe('#1042 Brake service');
    });

    it('keeps the badges out of the heading', () => {
        const { container } = render(
            <PageHeader
                title="#1042 Brake service"
                badges={<span data-testid="badge">On the bench</span>}
            />,
        );
        const heading = container.querySelector('h1')!;
        expect(heading.textContent).toBe('#1042 Brake service');
        const badge = container.querySelector('[data-testid="badge"]')!;
        expect(heading.contains(badge)).toBe(false);
        expect(heading.parentElement).toBe(badge.parentElement);
    });

    it('keeps the density hooks', () => {
        const { container } = render(
            <PageHeader
                title="#1042 Brake service"
                backTo="/jobs"
                backLabel="Jobs"
                actions={<button type="button">Print</button>}
            />,
        );
        const head = container.querySelector('[data-slot="page-head"]')!;
        const identity = head.querySelector('[data-slot="page-identity"]')!;
        expect(identity.parentElement).toBe(head);
        expect(identity.querySelector('h1')).not.toBeNull();
        const actions = [...head.children].filter((child) => !child.hasAttribute('data-slot'));
        expect(actions).toHaveLength(1);
        expect(actions[0]!.tagName).toBe('DIV');
        expect(actions[0]!.querySelector(':scope > button')?.textContent).toBe('Print');
        expect(identity.firstElementChild?.tagName).toBe('A');
    });

    it('draws the back link with its words and a caret', () => {
        const { container } = render(
            <PageHeader title="#1042 Brake service" backTo="/jobs" backLabel="Jobs" />,
        );
        const link = container.querySelector('a')!;
        expect(link.getAttribute('href')).toBe('/jobs');
        expect(link.textContent).toBe('Jobs');
        expect(link.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        expect([...link.classList]).toEqual(
            expect.arrayContaining(['focus-visible:ring-2', 'focus-visible:ring-offset-2']),
        );
    });

    it('follows the back link through the door', () => {
        const onNavigate = vi.fn((_to: string, event: { preventDefault: () => void }) =>
            event.preventDefault(),
        );
        const { container } = render(
            <PageHeader title="Brake" backTo="/jobs" backLabel="Jobs" onNavigate={onNavigate} />,
        );
        const link = container.querySelector('a')!;
        fireEvent.click(link, { button: 0, ctrlKey: true });
        expect(onNavigate).not.toHaveBeenCalled();
        fireEvent.click(link, { button: 0 });
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs');
    });

    it('takes a back node in place of the drawn link', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                backTo="/jobs"
                backLabel="Jobs"
                back={<a href="/customers">Customers</a>}
            />,
        );
        expect(container.querySelectorAll('a')).toHaveLength(1);
        expect(container.querySelector('a')!.textContent).toBe('Customers');
    });

    it("keeps today's nothing without backTo", () => {
        const { container } = render(<PageHeader title="Brake service" />);
        expect(container.querySelector('a')).toBeNull();
        const identity = container.querySelector('[data-slot="page-identity"]')!;
        expect(identity.firstElementChild?.querySelector('h1')).not.toBeNull();
        expect(container.querySelector('[data-slot="page-header-tabs"]')).toBeNull();
        expect(container.querySelector('[data-slot="page-head"]')!.children).toHaveLength(1);
    });

    it('draws the description and the tabs under the head', () => {
        const { container } = render(
            <PageHeader
                title="Brake service"
                description="Mara Linden · city bike"
                tabs={<nav>Work</nav>}
            />,
        );
        expect(container.querySelector('p')!.textContent).toBe('Mara Linden · city bike');
        const root = container.querySelector('[data-slot="page-header"]')!;
        expect([...root.children].map((child) => child.getAttribute('data-slot'))).toEqual([
            'page-head',
            'page-header-tabs',
        ]);
        expect([...root.querySelector('[data-slot="page-header-tabs"]')!.classList]).toEqual([
            'px-[18px]',
        ]);
    });

    it('warns in development about a back link with no words', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(<PageHeader title="Brake service" backTo="/jobs" />);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('backLabel'));
    });
});
