import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatShare } from '@noix-dev/brix-core';
import { UiLanguageProvider } from '../../language';
import { stateToneDotClasses, type StateTone } from '../badge';
import { ProgressBar, type ProgressBarProps } from './ProgressBar';

const PHOTOS = 'Uploading photos for job 1042';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
});

const draw = (props: Partial<ProgressBarProps> = {}) =>
    render(<ProgressBar value={31} label={PHOTOS} {...props} />);

const slot = (root: ParentNode, name: string): HTMLElement | null =>
    root.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const track = (root: ParentNode): HTMLElement => slot(root, 'progress-bar-track')!;
const fill = (root: ParentNode): HTMLElement | null => slot(root, 'progress-bar-fill');
const classes = (el: Element | null): string[] => [...(el?.classList ?? [])];

describe('ProgressBar', () => {
    it('names the track by its label', () => {
        const { container } = draw();
        const label = slot(container, 'progress-bar-label')!;
        expect(label.textContent).toBe(PHOTOS);
        const bar = track(container);
        expect(bar.getAttribute('role')).toBe('progressbar');
        expect(bar.getAttribute('aria-labelledby')).toBe(label.id);
        expect(bar.getAttribute('aria-valuemin')).toBe('0');
        expect(bar.getAttribute('aria-valuemax')).toBe('100');
        expect(bar.getAttribute('aria-valuenow')).toBe('31');
    });

    it('routes aria-label and aria-labelledby to the track and everything else to the root', () => {
        const { container } = draw({
            label: undefined,
            'aria-label': 'Photos',
            id: 'photos',
            className: 'w-40',
            ...{ 'data-job': '1042' },
        });
        const root = slot(container, 'progress-bar')!;
        expect(root.getAttribute('aria-label')).toBeNull();
        expect(root.id).toBe('photos');
        expect(root.getAttribute('data-job')).toBe('1042');
        expect(classes(root)).toEqual(expect.arrayContaining(['grid', 'min-w-0', 'w-40']));
        expect(track(container).getAttribute('aria-label')).toBe('Photos');
        cleanup();
        const named = draw({ label: undefined, 'aria-labelledby': 'job-cell' }).container;
        expect(slot(named, 'progress-bar')!.getAttribute('aria-labelledby')).toBeNull();
        expect(track(named).getAttribute('aria-labelledby')).toBe('job-cell');
    });

    it('is indeterminate without a value', () => {
        const { container } = draw({ value: null, readout: 'Reading the file…' });
        expect(track(container).getAttribute('aria-valuenow')).toBeNull();
        expect(track(container).getAttribute('aria-valuetext')).toBe('Reading the file…');
        expect(classes(fill(container))).toEqual(
            expect.arrayContaining([
                'animate-table-progress',
                'w-1/3',
                'motion-reduce:animate-none',
            ]),
        );
    });

    it('writes the whole percent and the exact width', () => {
        const { container } = draw({ value: 9.6, max: 31 });
        expect(track(container).getAttribute('aria-valuenow')).toBe('31');
        expect(fill(container)!.style.width.startsWith('30.967')).toBe(true);
    });

    it('clamps', () => {
        let root = draw({ value: -5 }).container;
        expect(track(root).getAttribute('aria-valuenow')).toBe('0');
        expect(fill(root)).toBeNull();
        cleanup();
        root = draw({ value: 150 }).container;
        expect(track(root).getAttribute('aria-valuenow')).toBe('100');
        expect(fill(root)!.style.width).toBe('100%');
        cleanup();
        root = draw({ value: 5, max: 0 }).container;
        expect(track(root).getAttribute('aria-valuenow')).toBe('0');
        expect(fill(root)).toBeNull();
    });

    it('builds the value text', () => {
        let root = draw({
            value: 9.6,
            max: 31,
            readout: '9.6 MB of 31 MB',
            share: '31%',
        }).container;
        expect(track(root).getAttribute('aria-valuetext')).toBe('9.6 MB of 31 MB, 31%');
        cleanup();
        root = draw({ value: 18, max: 52 }).container;
        expect(track(root).getAttribute('aria-valuetext')).toBe(formatShare(350, 'en'));
        expect(track(root).getAttribute('aria-valuetext')).toBe('35%');
        cleanup();
        root = render(
            <UiLanguageProvider language="de">
                <ProgressBar value={18} max={52} label={PHOTOS} />
            </UiLanguageProvider>,
        ).container;
        expect(track(root).getAttribute('aria-valuetext')).toBe('35 %');
        cleanup();
        root = draw({ value: null }).container;
        expect(track(root).getAttribute('aria-valuetext')).toBeNull();
    });

    it('places the readout', () => {
        const props = { readout: '9.6 MB of 31 MB', share: '31%' };
        let root = draw(props).container;
        const inHead = slot(slot(root, 'progress-bar-head')!, 'progress-bar-readout')!;
        expect(inHead.getAttribute('aria-hidden')).toBe('true');
        expect(inHead.textContent).toBe('9.6 MB of 31 MB31%');
        cleanup();
        root = draw({ ...props, readoutPosition: 'end' }).container;
        expect(slot(slot(root, 'progress-bar-head')!, 'progress-bar-readout')).toBeNull();
        const after = slot(root, 'progress-bar-readout')!;
        expect(after.previousElementSibling).toBe(track(root));
        expect(classes(after)).toEqual(
            expect.arrayContaining(['text-xs', 'text-muted-foreground']),
        );
        cleanup();
        root = draw({ ...props, readoutPosition: 'none' }).container;
        expect(slot(root, 'progress-bar-readout')).toBeNull();
        expect(track(root).getAttribute('aria-valuetext')).toBe('9.6 MB of 31 MB, 31%');
    });

    it('draws the second line truncated with its whole text in title', () => {
        const detail = slot(
            draw({ detail: 'rear-hub-close-up.jpg' }).container,
            'progress-bar-detail',
        )!;
        expect(detail.textContent).toBe('rear-hub-close-up.jpg');
        expect(detail.title).toBe('rear-hub-close-up.jpg');
        expect(classes(detail)).toContain('truncate');
    });

    it("draws each tone's fill", () => {
        for (const tone of Object.keys(stateToneDotClasses) as StateTone[]) {
            expect(classes(fill(draw({ tone }).container))).toContain(stateToneDotClasses[tone]);
            cleanup();
        }
        expect(classes(fill(draw().container))).toContain('bg-primary');
    });

    it('draws the sm size', () => {
        expect(classes(track(draw({ size: 'sm' }).container))).toContain('h-1');
    });

    it('warns once in development without a name', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { rerender } = draw({ label: undefined });
        rerender(<ProgressBar value={40} />);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]?.[0])).toContain('`ProgressBar` needs a name');
        warn.mockClear();
        cleanup();
        draw({ label: undefined, 'aria-labelledby': 'job-cell' });
        expect(warn).not.toHaveBeenCalled();
    });

    it('announces at a quarter, at most every 10 s, and at the end, only with announce', () => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
        const { container, rerender } = draw({ value: 0, announce: true });
        const status = () => slot(container, 'progress-bar-status')!;
        const to = (value: number) =>
            act(() => rerender(<ProgressBar value={value} label={PHOTOS} announce />));
        expect(status().getAttribute('role')).toBe('status');
        expect(status().textContent).toBe('');
        to(30);
        expect(status().textContent).toBe(`${PHOTOS}: 30%`);
        vi.setSystemTime(5_000);
        to(55);
        expect(status().textContent).toBe(`${PHOTOS}: 30%`);
        vi.setSystemTime(10_000);
        to(60);
        expect(status().textContent).toBe(`${PHOTOS}: 60%`);
        vi.setSystemTime(10_001);
        to(100);
        expect(status().textContent).toBe(`${PHOTOS}: done`);
        cleanup();
        expect(slot(draw().container, 'progress-bar-status')).toBeNull();
    });

    it('keeps the 10 s window through a small drop, and speaks a restart as a new run', () => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
        const { container, rerender } = draw({ value: 0, announce: true });
        const status = () => slot(container, 'progress-bar-status')!;
        const to = (value: number) =>
            act(() => rerender(<ProgressBar value={value} label={PHOTOS} announce />));
        to(50);
        expect(status().textContent).toBe(`${PHOTOS}: 50%`);
        vi.setSystemTime(1_000);
        to(49);
        to(51);
        expect(status().textContent).toBe(`${PHOTOS}: 50%`);
        to(80);
        vi.setSystemTime(12_000);
        to(80.5);
        expect(status().textContent).toBe(`${PHOTOS}: 81%`);
        vi.setSystemTime(13_000);
        to(0);
        to(25);
        expect(status().textContent).toBe(`${PHOTOS}: 25%`);
        vi.setSystemTime(2_000);
        to(100);
        expect(status().textContent).toBe(`${PHOTOS}: done`);
    });

    it('names the announcement from aria-labelledby when there is no label', () => {
        const cell = document.createElement('span');
        cell.id = 'job-cell';
        cell.textContent = 'Job 1042';
        document.body.append(cell);
        const { container, rerender } = render(
            <ProgressBar value={0} announce aria-labelledby="job-cell" />,
        );
        act(() => rerender(<ProgressBar value={100} announce aria-labelledby="job-cell" />));
        expect(slot(container, 'progress-bar-status')!.textContent).toBe('Job 1042: done');
        cell.remove();
    });
});
