// The glyphs the components show, and the folder, drive and file type glyphs an application
// asked for (ADR 0013's amendment of 2026-12-31). Not re-exported from the package barrel: the public way in
// is `src/icons.ts`, the `./icons` door, which re-exports every name here (ADR 0013 and its
// amendment of 2026-12-26). A glyph added here is added there too, or `entry.test.ts` fails.
//
// The contract each of these keeps: a 24x24 grid, `currentColor` stroke, `aria-hidden` and
// not focusable, `size-4` — and every one of those is a DEFAULT, not a fixture. The caller's
// attributes are bound last, so `<CheckIcon stroke-width="3" />` draws at 3 and
// `<XIcon aria-hidden="false" />` reaches the accessibility tree. `class` is merged through
// `cn` rather than replaced, which is what lets `size-3` beat the default `size-4`.
// `Icon.test.ts` pins both halves.
export { default as ArrowUpRightIcon } from './ArrowUpRightIcon.vue';
export { default as ArrowDownRightIcon } from './ArrowDownRightIcon.vue';
export { default as ArrowDownToLineIcon } from './ArrowDownToLineIcon.vue';
export { default as ArrowRightIcon } from './ArrowRightIcon.vue';
export { default as ArrowUpIcon } from './ArrowUpIcon.vue';
export { default as BanIcon } from './BanIcon.vue';
export { default as BellIcon } from './BellIcon.vue';
export { default as BoldIcon } from './BoldIcon.vue';
export { default as BracesIcon } from './BracesIcon.vue';
export { default as CalendarDaysIcon } from './CalendarDaysIcon.vue';
export { default as CheckIcon } from './CheckIcon.vue';
export { default as ChevronDownIcon } from './ChevronDownIcon.vue';
export { default as ChevronLeftIcon } from './ChevronLeftIcon.vue';
export { default as ChevronRightIcon } from './ChevronRightIcon.vue';
export { default as ChevronUpIcon } from './ChevronUpIcon.vue';
export { default as CircleAlertIcon } from './CircleAlertIcon.vue';
export { default as CircleCheckIcon } from './CircleCheckIcon.vue';
export { default as CircleStopIcon } from './CircleStopIcon.vue';
export { default as ClockIcon } from './ClockIcon.vue';
export { default as Columns3Icon } from './Columns3Icon.vue';
export { default as CopyIcon } from './CopyIcon.vue';
export { default as DownloadIcon } from './DownloadIcon.vue';
export { default as EyeIcon } from './EyeIcon.vue';
export { default as EyeOffIcon } from './EyeOffIcon.vue';
export { default as EllipsisIcon } from './EllipsisIcon.vue';
export { default as FileTextIcon } from './FileTextIcon.vue';
export { default as FlipHorizontalIcon } from './FlipHorizontalIcon.vue';
export { default as InboxIcon } from './InboxIcon.vue';
export { default as InfoIcon } from './InfoIcon.vue';
export { default as ItalicIcon } from './ItalicIcon.vue';
export { default as LinkIcon } from './LinkIcon.vue';
export { default as ListIcon } from './ListIcon.vue';
export { default as ListOrderedIcon } from './ListOrderedIcon.vue';
export { default as LoaderCircleIcon } from './LoaderCircleIcon.vue';
export { default as MailDotIcon } from './MailDotIcon.vue';
export { default as MessageSquareIcon } from './MessageSquareIcon.vue';
export { default as MinusIcon } from './MinusIcon.vue';
export { default as EnlargeIcon } from './EnlargeIcon.vue';
export { default as ShrinkIcon } from './ShrinkIcon.vue';
export { default as LockIcon } from './LockIcon.vue';
export { default as PenLineIcon } from './PenLineIcon.vue';
export { default as PlusIcon } from './PlusIcon.vue';
export { default as RotateCcwIcon } from './RotateCcwIcon.vue';
export { default as RotateCwIcon } from './RotateCwIcon.vue';
export { default as SearchIcon } from './SearchIcon.vue';
export { default as StarIcon } from './StarIcon.vue';
export { default as TriangleAlertIcon } from './TriangleAlertIcon.vue';
export { default as UnderlineIcon } from './UnderlineIcon.vue';
export { default as Undo2Icon } from './Undo2Icon.vue';
export { default as XIcon } from './XIcon.vue';
export { default as UploadIcon } from './UploadIcon.vue';
export { default as ZoomInIcon } from './ZoomInIcon.vue';
export { default as ZoomOutIcon } from './ZoomOutIcon.vue';
export { default as PlayIcon } from './PlayIcon.vue';
export { default as PauseIcon } from './PauseIcon.vue';
export { default as SquareIcon } from './SquareIcon.vue';
export { default as StrikethroughIcon } from './StrikethroughIcon.vue';
export { default as CodeIcon } from './CodeIcon.vue';
export { default as SquareCodeIcon } from './SquareCodeIcon.vue';
export { default as TextQuoteIcon } from './TextQuoteIcon.vue';
export { default as RemoveFormattingIcon } from './RemoveFormattingIcon.vue';
export { default as Heading1Icon } from './Heading1Icon.vue';
export { default as Heading2Icon } from './Heading2Icon.vue';
export { default as Heading3Icon } from './Heading3Icon.vue';
export { default as Heading4Icon } from './Heading4Icon.vue';
export { default as Heading5Icon } from './Heading5Icon.vue';
export { default as Heading6Icon } from './Heading6Icon.vue';
export { default as ExternalLinkIcon } from './ExternalLinkIcon.vue';
export { default as ChevronsUpDownIcon } from './ChevronsUpDownIcon.vue';
export { default as MenuIcon } from './MenuIcon.vue';
export { default as FilterIcon } from './FilterIcon.vue';
export { default as WifiOffIcon } from './WifiOffIcon.vue';
export { default as GripVerticalIcon } from './GripVerticalIcon.vue';
export { default as Trash2Icon } from './Trash2Icon.vue';
export { default as TableIcon } from './TableIcon.vue';
export { default as AtSignIcon } from './AtSignIcon.vue';
export { default as UsersIcon } from './UsersIcon.vue';
export { default as LocateIcon } from './LocateIcon.vue';
export { default as MapIcon } from './MapIcon.vue';
export { default as PinIcon } from './PinIcon.vue';
export { default as FolderIcon } from './FolderIcon.vue';
export { default as FolderOpenIcon } from './FolderOpenIcon.vue';
export { default as DriveIcon } from './DriveIcon.vue';
export { default as SharedDriveIcon } from './SharedDriveIcon.vue';
export { default as FileImageIcon } from './FileImageIcon.vue';
export { default as FileVideoIcon } from './FileVideoIcon.vue';
export { default as FileAudioIcon } from './FileAudioIcon.vue';
export { default as FileArchiveIcon } from './FileArchiveIcon.vue';
export { default as FileSpreadsheetIcon } from './FileSpreadsheetIcon.vue';
export { default as FilePresentationIcon } from './FilePresentationIcon.vue';
