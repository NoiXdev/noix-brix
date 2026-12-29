import { toast } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../test/dom';
import { Breadcrumbs, NavItem, PageHeader, StatTile, Tabs, TimerChip, ToastHost } from '../index';

installDomShims();

// The markup every link family drew with NO link door provided, recorded before the door existed:
// the door must leave it exactly as it was.

afterEach(() => {
    act(() => toast.clear());
    cleanup();
    document.body.innerHTML = '';
});

/** The link elements a tree drew, as markup. */
function links(element: ReactElement): string[] {
    const { container } = render(element);
    return [...container.querySelectorAll('a')].map((a) => a.outerHTML);
}

describe('the link markup with no door', () => {
    it('NavItem', () => {
        expect(links(<NavItem to="/jobs">Jobs</NavItem>)).toMatchInlineSnapshot(`
          [
            "<a href="/jobs" data-slot="nav-item" class="relative flex w-full min-w-0 items-center gap-[9px] rounded-md px-2 font-medium text-sidebar-foreground no-underline outline-none select-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring h-[31px] text-[13px] cursor-pointer"><span class="min-w-0 flex-1 truncate text-start">Jobs</span></a>",
          ]
        `);
    });

    it('Breadcrumbs', () => {
        expect(
            links(
                <Breadcrumbs
                    items={[
                        { label: 'Workshop', to: '/' },
                        { label: 'Jobs', to: '/jobs' },
                        { label: 'Brake service' },
                    ]}
                />,
            ),
        ).toMatchInlineSnapshot(`
          [
            "<a href="/" data-slot="breadcrumbs-link" class="max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-labelledby="_r_0_" data-state="closed">Workshop</a>",
            "<a href="/jobs" data-slot="breadcrumbs-link" class="max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" aria-labelledby="_r_2_" data-state="closed">Jobs</a>",
          ]
        `);
    });

    it('StatTile', () => {
        expect(links(<StatTile label="Open jobs" value={23} to="/jobs" />)).toMatchInlineSnapshot(`
          [
            "<a href="/jobs" aria-label="Open jobs, 23" data-slot="stat-tile" data-size="tile" class="grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10 hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span class="m-0 grid gap-1"><span class="grid gap-1"><span data-slot="stat-tile-label" class="flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground"><span>Open jobs</span></span><span data-slot="stat-tile-value" class="font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground">23</span></span></span></a>",
          ]
        `);
    });

    // Its label has since taken a tooltip, whose trigger attributes it carries, and `dir="auto"`.
    it('TimerChip', () => {
        expect(
            links(<TimerChip state="paused" elapsed={60_000} label="Job #1042" to="/jobs/1042" />),
        ).toMatchInlineSnapshot(`
          [
            "<a href="/jobs/1042" data-slot="timer-chip-label" dir="auto" class="max-w-[16ch] truncate rounded-[3px] text-inherit underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background" data-state="closed">Job #1042</a>",
          ]
        `);
    });

    it('PageHeader', () => {
        expect(links(<PageHeader title="Brake service" backTo="/jobs" backLabel="Jobs" />))
            .toMatchInlineSnapshot(`
          [
            "<a href="/jobs" data-slot="page-header-back" class="text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" class="size-3.5"><path d="m15 18-6-6 6-6"></path></svg>Jobs</a>",
          ]
        `);
    });

    it('Tabs as links', () => {
        expect(
            links(
                <Tabs
                    kind="links"
                    listLabel="Repair job"
                    value="parts"
                    items={[
                        { value: 'overview', label: 'Overview', to: '/jobs/1042' },
                        { value: 'parts', label: 'Parts', to: '/jobs/1042/parts' },
                    ]}
                />,
            ),
        ).toMatchInlineSnapshot(`
          [
            "<a href="/jobs/1042" data-state="inactive" data-slot="tabs-trigger" data-testid="tab-overview" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50"><span>Overview</span></a>",
            "<a href="/jobs/1042/parts" data-state="active" aria-current="page" data-slot="tabs-trigger" data-testid="tab-parts" class="outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground hover:text-foreground data-[state=active]:text-primary-on-wash data-[state=active]:border-b-primary border-b-2 border-transparent px-2.5 py-2 text-[12.5px] font-semibold data-[state=active]:font-bold aria-disabled:cursor-not-allowed aria-disabled:*:not-data-[slot=tabs-reason]:opacity-50 aria-disabled:data-[state=inactive]:hover:text-muted-foreground aria-disabled:data-[state=active]:border-b-primary/50"><span>Parts</span></a>",
          ]
        `);
    });

    it('ToastHost', () => {
        render(<ToastHost />);
        act(() => {
            toast.success('Job saved', { to: '/jobs/7', label: 'To the job' });
        });
        expect(
            document.querySelector('[data-testid="toast-link"]')?.outerHTML,
        ).toMatchInlineSnapshot(
            `"<a href="/jobs/7" data-testid="toast-link" class="text-primary focus-visible:ring-ring focus-visible:ring-offset-background mt-1 block rounded-sm text-xs font-bold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2">To the job</a>"`,
        );
    });
});
