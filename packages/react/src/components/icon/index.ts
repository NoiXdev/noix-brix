// The glyphs the components show, and the folder, drive and file type glyphs an application
// asked for (ADR 0013's amendment of 2026-12-31). Not re-exported from the package barrel: the public way in
// is `src/icons.ts`, the `./icons` door, which re-exports every name here (ADR 0013 and its
// amendment of 2026-12-26). A glyph added here is added there too, or `entry.test.ts` fails.
//
// The contract each of these keeps: a 24x24 grid, `currentColor` stroke, `aria-hidden` and
// not focusable, `size-4` — and every one of those is a DEFAULT, not a fixture. The caller's
// props are spread last, so `<CheckIcon strokeWidth={3} />` draws at 3 and
// `<XIcon aria-hidden={false} />` reaches the accessibility tree. `className` is merged through
// `cn` rather than replaced, which is what lets `size-3` beat the default `size-4`.
// `Icon.test.tsx` pins both halves.
export { ArrowUpRightIcon } from './ArrowUpRightIcon';
export { ArrowDownRightIcon } from './ArrowDownRightIcon';
export { ArrowDownToLineIcon } from './ArrowDownToLineIcon';
export { ArrowRightIcon } from './ArrowRightIcon';
export { ArrowUpIcon } from './ArrowUpIcon';
export { BanIcon } from './BanIcon';
export { BellIcon } from './BellIcon';
export { BoldIcon } from './BoldIcon';
export { BracesIcon } from './BracesIcon';
export { CalendarDaysIcon } from './CalendarDaysIcon';
export { CheckIcon } from './CheckIcon';
export { ChevronDownIcon } from './ChevronDownIcon';
export { ChevronLeftIcon } from './ChevronLeftIcon';
export { ChevronRightIcon } from './ChevronRightIcon';
export { ChevronUpIcon } from './ChevronUpIcon';
export { CircleAlertIcon } from './CircleAlertIcon';
export { CircleCheckIcon } from './CircleCheckIcon';
export { CircleStopIcon } from './CircleStopIcon';
export { ClockIcon } from './ClockIcon';
export { Columns3Icon } from './Columns3Icon';
export { CopyIcon } from './CopyIcon';
export { DownloadIcon } from './DownloadIcon';
export { EyeIcon } from './EyeIcon';
export { EyeOffIcon } from './EyeOffIcon';
export { EllipsisIcon } from './EllipsisIcon';
export { FileTextIcon } from './FileTextIcon';
export { FlipHorizontalIcon } from './FlipHorizontalIcon';
export { InboxIcon } from './InboxIcon';
export { InfoIcon } from './InfoIcon';
export { ItalicIcon } from './ItalicIcon';
export { LinkIcon } from './LinkIcon';
export { ListIcon } from './ListIcon';
export { ListOrderedIcon } from './ListOrderedIcon';
export { LoaderCircleIcon } from './LoaderCircleIcon';
export { MailDotIcon } from './MailDotIcon';
export { MessageSquareIcon } from './MessageSquareIcon';
export { MinusIcon } from './MinusIcon';
export { EnlargeIcon } from './EnlargeIcon';
export { ShrinkIcon } from './ShrinkIcon';
export { LockIcon } from './LockIcon';
export { PenLineIcon } from './PenLineIcon';
export { PlusIcon } from './PlusIcon';
export { RotateCcwIcon } from './RotateCcwIcon';
export { RotateCwIcon } from './RotateCwIcon';
export { SearchIcon } from './SearchIcon';
export { StarIcon } from './StarIcon';
export { TriangleAlertIcon } from './TriangleAlertIcon';
export { UnderlineIcon } from './UnderlineIcon';
export { Undo2Icon } from './Undo2Icon';
export { XIcon } from './XIcon';
export { UploadIcon } from './UploadIcon';
export { ZoomInIcon } from './ZoomInIcon';
export { ZoomOutIcon } from './ZoomOutIcon';
export { PlayIcon } from './PlayIcon';
export { PauseIcon } from './PauseIcon';
export { SquareIcon } from './SquareIcon';
export { StrikethroughIcon } from './StrikethroughIcon';
export { CodeIcon } from './CodeIcon';
export { SquareCodeIcon } from './SquareCodeIcon';
export { TextQuoteIcon } from './TextQuoteIcon';
export { RemoveFormattingIcon } from './RemoveFormattingIcon';
export { Heading1Icon } from './Heading1Icon';
export { Heading2Icon } from './Heading2Icon';
export { Heading3Icon } from './Heading3Icon';
export { Heading4Icon } from './Heading4Icon';
export { Heading5Icon } from './Heading5Icon';
export { Heading6Icon } from './Heading6Icon';
export { ExternalLinkIcon } from './ExternalLinkIcon';
export { ChevronsUpDownIcon } from './ChevronsUpDownIcon';
export { MenuIcon } from './MenuIcon';
export { FilterIcon } from './FilterIcon';
export { WifiOffIcon } from './WifiOffIcon';
export { GripVerticalIcon } from './GripVerticalIcon';
export { Trash2Icon } from './Trash2Icon';
export { TableIcon } from './TableIcon';
export { AtSignIcon } from './AtSignIcon';
export { UsersIcon } from './UsersIcon';
export { LocateIcon } from './LocateIcon';
export { MapIcon } from './MapIcon';
export { PinIcon } from './PinIcon';
export { FolderIcon } from './FolderIcon';
export { FolderOpenIcon } from './FolderOpenIcon';
export { DriveIcon } from './DriveIcon';
export { SharedDriveIcon } from './SharedDriveIcon';
export { FileImageIcon } from './FileImageIcon';
export { FileVideoIcon } from './FileVideoIcon';
export { FileAudioIcon } from './FileAudioIcon';
export { FileArchiveIcon } from './FileArchiveIcon';
export { FileSpreadsheetIcon } from './FileSpreadsheetIcon';
export { FilePresentationIcon } from './FilePresentationIcon';
