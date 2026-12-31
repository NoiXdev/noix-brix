import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { AtSignIcon } from './AtSignIcon';
import { UsersIcon } from './UsersIcon';
import { LocateIcon } from './LocateIcon';
import { MapIcon } from './MapIcon';
import { PinIcon } from './PinIcon';
import { BanIcon } from './BanIcon';
import { BellIcon } from './BellIcon';
import { BoldIcon } from './BoldIcon';
import { CalendarDaysIcon } from './CalendarDaysIcon';
import { CheckIcon } from './CheckIcon';
import { ChevronDownIcon } from './ChevronDownIcon';
import { ChevronLeftIcon } from './ChevronLeftIcon';
import { ChevronRightIcon } from './ChevronRightIcon';
import { ChevronUpIcon } from './ChevronUpIcon';
import { BracesIcon } from './BracesIcon';
import { CircleAlertIcon } from './CircleAlertIcon';
import { CircleCheckIcon } from './CircleCheckIcon';
import { CircleStopIcon } from './CircleStopIcon';
import { ClockIcon } from './ClockIcon';
import { Columns3Icon } from './Columns3Icon';
import { FileTextIcon } from './FileTextIcon';
import { FolderIcon } from './FolderIcon';
import { FolderOpenIcon } from './FolderOpenIcon';
import { DriveIcon } from './DriveIcon';
import { SharedDriveIcon } from './SharedDriveIcon';
import { FileImageIcon } from './FileImageIcon';
import { FileVideoIcon } from './FileVideoIcon';
import { FileAudioIcon } from './FileAudioIcon';
import { FileArchiveIcon } from './FileArchiveIcon';
import { FileSpreadsheetIcon } from './FileSpreadsheetIcon';
import { FilePresentationIcon } from './FilePresentationIcon';
import { FlipHorizontalIcon } from './FlipHorizontalIcon';
import { InboxIcon } from './InboxIcon';
import { InfoIcon } from './InfoIcon';
import { ItalicIcon } from './ItalicIcon';
import { LinkIcon } from './LinkIcon';
import { ListIcon } from './ListIcon';
import { ListOrderedIcon } from './ListOrderedIcon';
import { LoaderCircleIcon } from './LoaderCircleIcon';
import { LockIcon } from './LockIcon';
import { ArrowDownToLineIcon } from './ArrowDownToLineIcon';
import { Trash2Icon } from './Trash2Icon';
import { GripVerticalIcon } from './GripVerticalIcon';
import { ArrowRightIcon } from './ArrowRightIcon';
import { ArrowUpIcon } from './ArrowUpIcon';
import { DownloadIcon } from './DownloadIcon';
import { CopyIcon } from './CopyIcon';
import { EyeIcon } from './EyeIcon';
import { EyeOffIcon } from './EyeOffIcon';
import { ExternalLinkIcon } from './ExternalLinkIcon';
import { ChevronsUpDownIcon } from './ChevronsUpDownIcon';
import { MenuIcon } from './MenuIcon';
import { FilterIcon } from './FilterIcon';
import { WifiOffIcon } from './WifiOffIcon';
import { PenLineIcon } from './PenLineIcon';
import { ArrowUpRightIcon } from './ArrowUpRightIcon';
import { ArrowDownRightIcon } from './ArrowDownRightIcon';
import { MinusIcon } from './MinusIcon';
import { EnlargeIcon } from './EnlargeIcon';
import { ShrinkIcon } from './ShrinkIcon';
import { PlayIcon } from './PlayIcon';
import { PauseIcon } from './PauseIcon';
import { SquareIcon } from './SquareIcon';
import { EllipsisIcon } from './EllipsisIcon';
import { PlusIcon } from './PlusIcon';
import { RotateCcwIcon } from './RotateCcwIcon';
import { RotateCwIcon } from './RotateCwIcon';
import { SearchIcon } from './SearchIcon';
import { StarIcon } from './StarIcon';
import { TriangleAlertIcon } from './TriangleAlertIcon';
import { UnderlineIcon } from './UnderlineIcon';
import { StrikethroughIcon } from './StrikethroughIcon';
import { CodeIcon } from './CodeIcon';
import { SquareCodeIcon } from './SquareCodeIcon';
import { TextQuoteIcon } from './TextQuoteIcon';
import { RemoveFormattingIcon } from './RemoveFormattingIcon';
import { Heading1Icon } from './Heading1Icon';
import { Heading2Icon } from './Heading2Icon';
import { Heading3Icon } from './Heading3Icon';
import { Heading4Icon } from './Heading4Icon';
import { Heading5Icon } from './Heading5Icon';
import { Heading6Icon } from './Heading6Icon';
import { Undo2Icon } from './Undo2Icon';
import { XIcon } from './XIcon';
import { UploadIcon } from './UploadIcon';
import { TableIcon } from './TableIcon';
import { MessageSquareIcon } from './MessageSquareIcon';
import { MailDotIcon } from './MailDotIcon';
import { ZoomInIcon } from './ZoomInIcon';
import { ZoomOutIcon } from './ZoomOutIcon';

const ICONS = [
    ['BanIcon', BanIcon],
    ['BellIcon', BellIcon],
    ['BoldIcon', BoldIcon],
    ['CalendarDaysIcon', CalendarDaysIcon],
    ['CheckIcon', CheckIcon],
    ['ChevronDownIcon', ChevronDownIcon],
    ['ChevronLeftIcon', ChevronLeftIcon],
    ['ChevronRightIcon', ChevronRightIcon],
    ['ChevronUpIcon', ChevronUpIcon],
    ['CircleAlertIcon', CircleAlertIcon],
    ['BracesIcon', BracesIcon],
    ['CircleCheckIcon', CircleCheckIcon],
    ['CircleStopIcon', CircleStopIcon],
    ['ClockIcon', ClockIcon],
    ['Columns3Icon', Columns3Icon],
    ['FileTextIcon', FileTextIcon],
    ['FolderIcon', FolderIcon],
    ['FolderOpenIcon', FolderOpenIcon],
    ['DriveIcon', DriveIcon],
    ['SharedDriveIcon', SharedDriveIcon],
    ['FileImageIcon', FileImageIcon],
    ['FileVideoIcon', FileVideoIcon],
    ['FileAudioIcon', FileAudioIcon],
    ['FileArchiveIcon', FileArchiveIcon],
    ['FileSpreadsheetIcon', FileSpreadsheetIcon],
    ['FilePresentationIcon', FilePresentationIcon],
    ['FlipHorizontalIcon', FlipHorizontalIcon],
    ['InfoIcon', InfoIcon],
    ['InboxIcon', InboxIcon],
    ['LockIcon', LockIcon],
    ['Trash2Icon', Trash2Icon],
    ['GripVerticalIcon', GripVerticalIcon],
    ['ItalicIcon', ItalicIcon],
    ['LinkIcon', LinkIcon],
    ['ListIcon', ListIcon],
    ['ListOrderedIcon', ListOrderedIcon],
    ['LoaderCircleIcon', LoaderCircleIcon],
    ['ArrowRightIcon', ArrowRightIcon],
    ['ArrowUpIcon', ArrowUpIcon],
    ['ArrowDownToLineIcon', ArrowDownToLineIcon],
    ['DownloadIcon', DownloadIcon],
    ['CopyIcon', CopyIcon],
    ['EyeIcon', EyeIcon],
    ['EyeOffIcon', EyeOffIcon],
    ['ExternalLinkIcon', ExternalLinkIcon],
    ['ChevronsUpDownIcon', ChevronsUpDownIcon],
    ['MenuIcon', MenuIcon],
    ['FilterIcon', FilterIcon],
    ['WifiOffIcon', WifiOffIcon],
    ['TableIcon', TableIcon],
    ['PenLineIcon', PenLineIcon],
    ['PlusIcon', PlusIcon],
    ['EllipsisIcon', EllipsisIcon],
    ['ArrowUpRightIcon', ArrowUpRightIcon],
    ['ArrowDownRightIcon', ArrowDownRightIcon],
    ['MinusIcon', MinusIcon],
    ['EnlargeIcon', EnlargeIcon],
    ['ShrinkIcon', ShrinkIcon],
    ['PlayIcon', PlayIcon],
    ['PauseIcon', PauseIcon],
    ['SquareIcon', SquareIcon],
    ['RotateCcwIcon', RotateCcwIcon],
    ['RotateCwIcon', RotateCwIcon],
    ['SearchIcon', SearchIcon],
    ['StarIcon', StarIcon],
    ['TriangleAlertIcon', TriangleAlertIcon],
    ['UnderlineIcon', UnderlineIcon],
    ['StrikethroughIcon', StrikethroughIcon],
    ['CodeIcon', CodeIcon],
    ['SquareCodeIcon', SquareCodeIcon],
    ['TextQuoteIcon', TextQuoteIcon],
    ['RemoveFormattingIcon', RemoveFormattingIcon],
    ['Heading1Icon', Heading1Icon],
    ['Heading2Icon', Heading2Icon],
    ['Heading3Icon', Heading3Icon],
    ['Heading4Icon', Heading4Icon],
    ['Heading5Icon', Heading5Icon],
    ['Heading6Icon', Heading6Icon],
    ['Undo2Icon', Undo2Icon],
    ['XIcon', XIcon],
    ['UploadIcon', UploadIcon],
    ['ZoomInIcon', ZoomInIcon],
    ['ZoomOutIcon', ZoomOutIcon],
    ['MessageSquareIcon', MessageSquareIcon],
    ['MailDotIcon', MailDotIcon],
    ['AtSignIcon', AtSignIcon],
    ['UsersIcon', UsersIcon],
    ['LocateIcon', LocateIcon],
    ['MapIcon', MapIcon],
    ['PinIcon', PinIcon],
] as const;

const svgOf = (container: HTMLElement): SVGSVGElement =>
    container.querySelector('svg') as SVGSVGElement;

describe('icons', () => {
    it.each(ICONS)(
        '%s draws in currentColor and is hidden from the accessibility tree',
        (_name, Icon) => {
            const { container } = render(<Icon />);
            expect(container.querySelectorAll('svg')).toHaveLength(1);
            const svg = svgOf(container);
            expect(svg.getAttribute('stroke')).toBe('currentColor');
            expect(svg.getAttribute('aria-hidden')).toBe('true');
            expect(svg.getAttribute('focusable')).toBe('false');
            expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
            expect(svg.classList.contains('size-4')).toBe(true);
        },
    );

    it('takes a class that replaces the default size', () => {
        const { container } = render(<CheckIcon className="size-3" />);
        const svg = svgOf(container);
        expect(svg.classList.contains('size-3')).toBe(true);
        expect(svg.classList.contains('size-4')).toBe(false);
    });

    // The attributes are defaults, not fixtures: the caller's props are spread last.
    it.each(ICONS)('%s lets a caller replace a drawing attribute', (_name, Icon) => {
        const { container } = render(<Icon strokeWidth={3} />);
        const svg = svgOf(container);
        expect(svg.getAttribute('stroke-width')).toBe('3');
        // The rest of the defaults are untouched by overriding one of them.
        expect(svg.getAttribute('stroke')).toBe('currentColor');
        expect(svg.classList.contains('size-4')).toBe(true);
    });

    // The rating fills this glyph to say "given" and leaves it as an outline for "not yet".
    it('StarIcon is an outline until a caller fills it', () => {
        expect(svgOf(render(<StarIcon />).container).getAttribute('fill')).toBe('none');
        expect(svgOf(render(<StarIcon fill="currentColor" />).container).getAttribute('fill')).toBe(
            'currentColor',
        );
    });

    // The one deliberate departure from the shared contract in this directory: a bold glyph at
    // the shared weight of 2 is hardly heavier than its neighbours in a 16px toolbar.
    it('BoldIcon draws at 2.4, the approved weight, and the rest of the directory at 2', () => {
        expect(svgOf(render(<BoldIcon />).container).getAttribute('stroke-width')).toBe('2.4');
        for (const [name, Icon] of ICONS) {
            if (name === 'BoldIcon') continue;
            expect(svgOf(render(<Icon />).container).getAttribute('stroke-width'), name).toBe('2');
        }
    });

    it('lets a caller take an icon out of hiding, and recolour it', () => {
        const { container } = render(
            <XIcon aria-hidden={false} stroke="#e30117" aria-label="Close" />,
        );
        const svg = svgOf(container);
        expect(svg.getAttribute('aria-hidden')).toBe('false');
        expect(svg.getAttribute('stroke')).toBe('#e30117');
        expect(svg.getAttribute('aria-label')).toBe('Close');
    });

    // ADR 0013 and its amendment of 2026-12-26: the glyphs are public from `./icons` only, so the
    // barrel must not carry them, whatever it calls them. `entry.test.ts` holds the door.
    it('keeps the icons out of the barrel, whatever they are named', async () => {
        const barrel = await import('../../index');
        const icons = await import('./index');
        const internal = new Set<unknown>(Object.values(icons));
        const leaked = Object.entries(barrel)
            .filter(([, value]) => internal.has(value))
            .map(([name]) => name);

        expect(leaked).toEqual([]);
        expect(Object.keys(barrel).filter((key) => key.endsWith('Icon'))).toEqual([]);
    });

    /**
     * The drawing contract the `./icons` door publishes (ADR 0013's amendment of 2026-12-26) is a
     * 2px stroke and no fill, except where a glyph's own docblock names its deviation. This case
     * reads every glyph's source and pins the list of those that deviate, so a fourth one is a
     * visible edit, and requires each of them to say so in its docblock.
     */
    it('names every glyph that deviates from the drawing contract, and the glyph says so', () => {
        const dir = dirname(fileURLToPath(import.meta.url));
        const deviating = readdirSync(dir)
            .filter((file) => /Icon\.tsx$/.test(file))
            .filter((file) => {
                const source = readFileSync(resolve(dir, file), 'utf8');
                const drawing = source.slice(source.indexOf('<svg'));
                const widths = [...drawing.matchAll(/(?:stroke-width|strokeWidth)="([^"]+)"/g)].map(
                    (match) => match[1],
                );
                return widths.some((width) => width !== '2') || /fill="currentColor"/.test(drawing);
            })
            .map((file) => file.replace(/\.tsx$/, ''))
            .sort();

        expect(deviating).toEqual(['BoldIcon', 'ListIcon', 'MailDotIcon']);
        for (const name of deviating) {
            const source = readFileSync(resolve(dir, `${name}.tsx`), 'utf8');
            expect(source.slice(0, source.indexOf('<svg'))).toContain(
                'Deviation from the shared contract',
            );
        }
    });

    // A file list draws these beside one another, so they share the text file's page and fold.
    // Fails if: one of them is redrawn on a page of its own.
    it('draws every file type on the page of FileTextIcon, each with a picture of its own', () => {
        const drawing = (name: string): (string | null | undefined)[] => {
            const component = ICONS.find(([key]) => key === name)![1];
            return [...render(createElement(component)).container.querySelectorAll('path')].map(
                (path) => path.getAttribute('d'),
            );
        };
        const page = drawing('FileTextIcon').slice(0, 2);
        const types = ['Image', 'Video', 'Audio', 'Archive', 'Spreadsheet', 'Presentation'];
        const pictures = types.map((type) => {
            const paths = drawing(`File${type}Icon`);
            expect(paths.slice(0, 2), type).toEqual(page);
            return paths.slice(2).join(' ');
        });
        expect(new Set(pictures).size).toBe(types.length);
        expect(pictures).not.toContain('');
    });
});
