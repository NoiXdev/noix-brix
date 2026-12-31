/**
 * The glyphs the components draw, and ten for folders, drives and file types that no component
 * draws, for an application's own markup: a `NavItem`'s icon, a button's, a heading's. Import them
 * from `@noix-dev/brix-vue/icons`; the package barrel does not export them (ADR 0013 and its
 * amendments of 2026-12-26 and 2026-12-31).
 *
 * Each is an inline SVG on a 24 by 24 grid, drawn with a 2px stroke in `currentColor` with round
 * caps and round joins and no fill, except where a glyph's own docblock names its deviation
 * (`BoldIcon`'s 2.4 stroke, the filled dots of `ListIcon` and `MailDotIcon`). Each is
 * `aria-hidden` and not focusable, and `size-4` (16px) unless a class says otherwise. Every one of those is a default: a caller's attributes are bound last, so
 * `stroke-width="3"` draws at 3 and `aria-hidden="false"` puts the glyph in the accessibility
 * tree, and `class` is merged through `cn`, so `size-5` replaces `size-4`.
 *
 * An icon of your own beside them matches them when it keeps the same grid, the same 2px stroke,
 * round caps and joins and `currentColor`. The navigation sizes the svg it is given itself,
 * whatever class the svg carries: a row's `icon` slot at 15px in an open column and 16px in the
 * rail, and the phone tab bar's `items[].icon` at 20px.
 *
 * Every name is a named export and the module has no side effects, so a bundler keeps only the
 * glyphs an application imports.
 */
export {
    ArrowDownRightIcon,
    ArrowDownToLineIcon,
    ArrowRightIcon,
    ArrowUpIcon,
    ArrowUpRightIcon,
    AtSignIcon,
    BanIcon,
    BellIcon,
    BoldIcon,
    BracesIcon,
    CalendarDaysIcon,
    CheckIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronUpIcon,
    ChevronsUpDownIcon,
    CircleAlertIcon,
    CircleCheckIcon,
    CircleStopIcon,
    ClockIcon,
    CodeIcon,
    Columns3Icon,
    CopyIcon,
    DownloadIcon,
    DriveIcon,
    EllipsisIcon,
    EnlargeIcon,
    ExternalLinkIcon,
    EyeIcon,
    EyeOffIcon,
    FileArchiveIcon,
    FileAudioIcon,
    FileImageIcon,
    FilePresentationIcon,
    FileSpreadsheetIcon,
    FileTextIcon,
    FileVideoIcon,
    FilterIcon,
    FlipHorizontalIcon,
    FolderIcon,
    FolderOpenIcon,
    GripVerticalIcon,
    Heading1Icon,
    Heading2Icon,
    Heading3Icon,
    Heading4Icon,
    Heading5Icon,
    Heading6Icon,
    InboxIcon,
    InfoIcon,
    ItalicIcon,
    LinkIcon,
    ListIcon,
    ListOrderedIcon,
    LoaderCircleIcon,
    LocateIcon,
    LockIcon,
    MailDotIcon,
    MapIcon,
    MenuIcon,
    MessageSquareIcon,
    MinusIcon,
    PauseIcon,
    PenLineIcon,
    PinIcon,
    PlayIcon,
    PlusIcon,
    RemoveFormattingIcon,
    RotateCcwIcon,
    RotateCwIcon,
    SearchIcon,
    SharedDriveIcon,
    ShrinkIcon,
    SquareCodeIcon,
    SquareIcon,
    StarIcon,
    StrikethroughIcon,
    TableIcon,
    TextQuoteIcon,
    Trash2Icon,
    TriangleAlertIcon,
    UnderlineIcon,
    Undo2Icon,
    UploadIcon,
    UsersIcon,
    WifiOffIcon,
    XIcon,
    ZoomInIcon,
    ZoomOutIcon,
} from './components/icon';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from './attributes';
