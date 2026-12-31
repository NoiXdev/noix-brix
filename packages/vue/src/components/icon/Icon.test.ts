import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AtSignIcon from './AtSignIcon.vue';
import UsersIcon from './UsersIcon.vue';
import LocateIcon from './LocateIcon.vue';
import MapIcon from './MapIcon.vue';
import PinIcon from './PinIcon.vue';
import CalendarDaysIcon from './CalendarDaysIcon.vue';
import CheckIcon from './CheckIcon.vue';
import ChevronDownIcon from './ChevronDownIcon.vue';
import ChevronLeftIcon from './ChevronLeftIcon.vue';
import ChevronRightIcon from './ChevronRightIcon.vue';
import ChevronUpIcon from './ChevronUpIcon.vue';
import ArrowUpRightIcon from './ArrowUpRightIcon.vue';
import ArrowDownRightIcon from './ArrowDownRightIcon.vue';
import MinusIcon from './MinusIcon.vue';
import EnlargeIcon from './EnlargeIcon.vue';
import ShrinkIcon from './ShrinkIcon.vue';
import PlayIcon from './PlayIcon.vue';
import PauseIcon from './PauseIcon.vue';
import SquareIcon from './SquareIcon.vue';
import EllipsisIcon from './EllipsisIcon.vue';
import PlusIcon from './PlusIcon.vue';
import SearchIcon from './SearchIcon.vue';
import StarIcon from './StarIcon.vue';
import TriangleAlertIcon from './TriangleAlertIcon.vue';
import XIcon from './XIcon.vue';
import MessageSquareIcon from './MessageSquareIcon.vue';
import MailDotIcon from './MailDotIcon.vue';
import UploadIcon from './UploadIcon.vue';
import TableIcon from './TableIcon.vue';
import ZoomInIcon from './ZoomInIcon.vue';
import ZoomOutIcon from './ZoomOutIcon.vue';
import RotateCcwIcon from './RotateCcwIcon.vue';
import RotateCwIcon from './RotateCwIcon.vue';
import FlipHorizontalIcon from './FlipHorizontalIcon.vue';
import Undo2Icon from './Undo2Icon.vue';
import BracesIcon from './BracesIcon.vue';
import CircleAlertIcon from './CircleAlertIcon.vue';
import ClockIcon from './ClockIcon.vue';
import Columns3Icon from './Columns3Icon.vue';
import PenLineIcon from './PenLineIcon.vue';
import BanIcon from './BanIcon.vue';
import BellIcon from './BellIcon.vue';
import BoldIcon from './BoldIcon.vue';
import ItalicIcon from './ItalicIcon.vue';
import UnderlineIcon from './UnderlineIcon.vue';
import StrikethroughIcon from './StrikethroughIcon.vue';
import CodeIcon from './CodeIcon.vue';
import SquareCodeIcon from './SquareCodeIcon.vue';
import TextQuoteIcon from './TextQuoteIcon.vue';
import RemoveFormattingIcon from './RemoveFormattingIcon.vue';
import Heading1Icon from './Heading1Icon.vue';
import Heading2Icon from './Heading2Icon.vue';
import Heading3Icon from './Heading3Icon.vue';
import Heading4Icon from './Heading4Icon.vue';
import Heading5Icon from './Heading5Icon.vue';
import Heading6Icon from './Heading6Icon.vue';
import ListIcon from './ListIcon.vue';
import ListOrderedIcon from './ListOrderedIcon.vue';
import LinkIcon from './LinkIcon.vue';
import LoaderCircleIcon from './LoaderCircleIcon.vue';
import InfoIcon from './InfoIcon.vue';
import InboxIcon from './InboxIcon.vue';
import LockIcon from './LockIcon.vue';
import Trash2Icon from './Trash2Icon.vue';
import GripVerticalIcon from './GripVerticalIcon.vue';
import CircleCheckIcon from './CircleCheckIcon.vue';
import CircleStopIcon from './CircleStopIcon.vue';
import FileTextIcon from './FileTextIcon.vue';
import FolderIcon from './FolderIcon.vue';
import FolderOpenIcon from './FolderOpenIcon.vue';
import DriveIcon from './DriveIcon.vue';
import SharedDriveIcon from './SharedDriveIcon.vue';
import FileImageIcon from './FileImageIcon.vue';
import FileVideoIcon from './FileVideoIcon.vue';
import FileAudioIcon from './FileAudioIcon.vue';
import FileArchiveIcon from './FileArchiveIcon.vue';
import FileSpreadsheetIcon from './FileSpreadsheetIcon.vue';
import FilePresentationIcon from './FilePresentationIcon.vue';
import ArrowDownToLineIcon from './ArrowDownToLineIcon.vue';
import ArrowRightIcon from './ArrowRightIcon.vue';
import ArrowUpIcon from './ArrowUpIcon.vue';
import DownloadIcon from './DownloadIcon.vue';
import CopyIcon from './CopyIcon.vue';
import EyeIcon from './EyeIcon.vue';
import EyeOffIcon from './EyeOffIcon.vue';
import ExternalLinkIcon from './ExternalLinkIcon.vue';
import ChevronsUpDownIcon from './ChevronsUpDownIcon.vue';
import MenuIcon from './MenuIcon.vue';
import FilterIcon from './FilterIcon.vue';
import WifiOffIcon from './WifiOffIcon.vue';

const ICONS = [
    ['ChevronDownIcon', ChevronDownIcon],
    ['ChevronUpIcon', ChevronUpIcon],
    ['ChevronLeftIcon', ChevronLeftIcon],
    ['ChevronRightIcon', ChevronRightIcon],
    ['CalendarDaysIcon', CalendarDaysIcon],
    ['CheckIcon', CheckIcon],
    ['SearchIcon', SearchIcon],
    ['StarIcon', StarIcon],
    ['XIcon', XIcon],
    ['UploadIcon', UploadIcon],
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
    ['TriangleAlertIcon', TriangleAlertIcon],
    ['ZoomInIcon', ZoomInIcon],
    ['ZoomOutIcon', ZoomOutIcon],
    ['RotateCcwIcon', RotateCcwIcon],
    ['RotateCwIcon', RotateCwIcon],
    ['FlipHorizontalIcon', FlipHorizontalIcon],
    ['Undo2Icon', Undo2Icon],
    ['CircleAlertIcon', CircleAlertIcon],
    ['BracesIcon', BracesIcon],
    ['ClockIcon', ClockIcon],
    ['Columns3Icon', Columns3Icon],
    ['PenLineIcon', PenLineIcon],
    ['BoldIcon', BoldIcon],
    ['ItalicIcon', ItalicIcon],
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
    ['ListIcon', ListIcon],
    ['ListOrderedIcon', ListOrderedIcon],
    ['LinkIcon', LinkIcon],
    ['BanIcon', BanIcon],
    ['BellIcon', BellIcon],
    ['LoaderCircleIcon', LoaderCircleIcon],
    ['InfoIcon', InfoIcon],
    ['InboxIcon', InboxIcon],
    ['LockIcon', LockIcon],
    ['Trash2Icon', Trash2Icon],
    ['GripVerticalIcon', GripVerticalIcon],
    ['CircleCheckIcon', CircleCheckIcon],
    ['CircleStopIcon', CircleStopIcon],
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
    ['MessageSquareIcon', MessageSquareIcon],
    ['MailDotIcon', MailDotIcon],
    ['AtSignIcon', AtSignIcon],
    ['UsersIcon', UsersIcon],
    ['LocateIcon', LocateIcon],
    ['MapIcon', MapIcon],
    ['PinIcon', PinIcon],
] as const;

describe('icons', () => {
    it.each(ICONS)(
        '%s draws in currentColor and is hidden from the accessibility tree',
        (_name, component) => {
            const svg = mount(component).find('svg');
            expect(svg.attributes('stroke')).toBe('currentColor');
            expect(svg.attributes('aria-hidden')).toBe('true');
            expect(svg.attributes('focusable')).toBe('false');
            expect(svg.classes()).toContain('size-4');
        },
    );

    it('takes a class that replaces the default size', () => {
        const svg = mount(CheckIcon, { attrs: { class: 'size-3' } }).find('svg');
        expect(svg.classes()).toContain('size-3');
        expect(svg.classes()).not.toContain('size-4');
    });

    /**
     * The attributes above are defaults, not fixtures. Written the other way round — the
     * `v-bind` first and the static attributes after it — `mergeProps` gives the static
     * ones the last word and a caller's weight is dropped with no error. The cost of that
     * was already in this repository: `appearance-picker/AppearanceSegment.vue` needs this
     * same check at weight 3 and keeps its own copy of the path, so the first consumer of
     * `CheckIcon` here could not use it.
     */
    it.each(ICONS)('%s lets a caller replace a drawing attribute', (_name, component) => {
        const svg = mount(component, { attrs: { 'stroke-width': '3' } }).find('svg');
        expect(svg.attributes('stroke-width')).toBe('3');
        // The rest of the defaults are untouched by overriding one of them.
        expect(svg.attributes('stroke')).toBe('currentColor');
        expect(svg.classes()).toContain('size-4');
    });

    // The rating fills this glyph to say "given" and leaves it as an outline for "not yet", so
    // the fill has to be the caller's to set, and the default has to be the outline.
    it('StarIcon is an outline until a caller fills it', () => {
        expect(mount(StarIcon).find('svg').attributes('fill')).toBe('none');
        expect(
            mount(StarIcon, { attrs: { fill: 'currentColor' } })
                .find('svg')
                .attributes('fill'),
        ).toBe('currentColor');
    });

    // The one deliberate departure from the shared contract in this directory: a bold glyph at
    // the shared weight of 2 is hardly heavier than its neighbours in a 16px toolbar, and 2.4 is
    // the weight the approved design draws. Every other icon draws at 2, so the loop above
    // cannot hold this, and normalising the glyph would redden nothing without this case.
    it('BoldIcon draws at 2.4, the approved weight, and the rest of the directory at 2', () => {
        expect(mount(BoldIcon).find('svg').attributes('stroke-width')).toBe('2.4');
        for (const [name, component] of ICONS) {
            if (name === 'BoldIcon') continue;
            expect(mount(component).find('svg').attributes('stroke-width'), name).toBe('2');
        }
    });

    it('lets a caller take an icon out of hiding, and recolour it', () => {
        const svg = mount(XIcon, {
            attrs: { 'aria-hidden': 'false', stroke: '#e30117', 'aria-label': 'Close' },
        }).find('svg');
        expect(svg.attributes('aria-hidden')).toBe('false');
        expect(svg.attributes('stroke')).toBe('#e30117');
        expect(svg.attributes('aria-label')).toBe('Close');
    });

    /**
     * ADR 0013 called this assertion the enforcement of "the icons are an implementation
     * detail". Since its amendment of 2026-12-26 the glyphs are public from `./icons`, and from
     * there only: this case holds the barrel, and `entry.test.ts` holds the door. A name test
     * alone is not enough: `export { CheckIcon as Check }` passes it untouched. So the barrel's
     * VALUES are checked against the icon module, whatever the barrel calls them, and the names
     * are checked as well — that half catches an icon added straight to the barrel without
     * passing through this directory's own index.
     */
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
        const dir = __dirname;
        const deviating = readdirSync(dir)
            .filter((file) => /Icon\.vue$/.test(file))
            .filter((file) => {
                const source = readFileSync(resolve(dir, file), 'utf8');
                const drawing = source.slice(source.indexOf('<svg'));
                const widths = [...drawing.matchAll(/(?:stroke-width|strokeWidth)="([^"]+)"/g)].map(
                    (match) => match[1],
                );
                return widths.some((width) => width !== '2') || /fill="currentColor"/.test(drawing);
            })
            .map((file) => file.replace(/\.vue$/, ''))
            .sort();

        expect(deviating).toEqual(['BoldIcon', 'ListIcon', 'MailDotIcon']);
        for (const name of deviating) {
            const source = readFileSync(resolve(dir, `${name}.vue`), 'utf8');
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
            return mount(component)
                .findAll('path')
                .map((path) => path.attributes('d'));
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
