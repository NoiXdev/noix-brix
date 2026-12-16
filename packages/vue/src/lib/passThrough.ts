import type { PortalTarget } from '@noix-dev/brix-core';
import type {
    AnchorHTMLAttributes,
    ButtonHTMLAttributes,
    HTMLAttributes,
    InputHTMLAttributes,
    SVGAttributes,
    TdHTMLAttributes,
    TextareaHTMLAttributes,
} from 'vue';

/**
 * The attributes a component hands on to the element or the engine part it draws, typed so that a
 * strict template check (`strictTemplates`, `checkUnknownProps`) accepts them on the component.
 *
 * A component takes them with `defineProps<Props & /* @vue-ignore *\/ ElementPassThrough>()`: the
 * comment keeps them out of the runtime props, so they still fall through as attributes and
 * nothing a component renders changes. The keys are the ones a template hands a component: a
 * hyphenated name arrives camelised (`stroke-width` is `strokeWidth`), except `aria-*`, which the
 * package's attribute types (`attributes.d.ts`) accept with every `data-*` name.
 *
 * THEY CHECK A VALUE AS THE ELEMENT DOES. Once an attribute is typed on a component, every
 * consumer's checker reads it, strict or not, where before it was not checked at all; so each value
 * takes what Vue's own type for that attribute on the element takes (taken from Vue's types, not
 * restated), and `null` beside it. A few are wider still, for what an untyped attribute commonly
 * took: `id` and `title` also take a number, which Vue renders, and each listener takes any
 * function, or `null`, which a template binds to remove it. A value outside that, which an
 * untyped attribute took (a number as `lang`, a boolean as `tabindex`), is now the error the native
 * element would give, for every consumer (ADR 0037; `typecheck/PassThroughAccepts.vue` holds what
 * is accepted). The keys are listed by hand because Vue's interfaces are too wide to intersect with
 * a component's props whole; `autocomplete` is `string`, which holds Vue's union of a thousand
 * literals and every other string.
 *
 * The API data leaves every member declared here out of a component's props: they are the element's
 * attributes, not the component's (`scripts/component-api.mjs`).
 */

/** Each attribute as Vue types it on the element, or `null`, which a template binds to clear it. */
type Loose<T> = { [K in keyof T]-?: T[K] | null | undefined };

/**
 * A listener. Any function, as an untyped attribute took: a handler with a parameter of its own
 * (`toggle(force?: boolean)`) is a valid listener, and an inline arrow's event is `any`, as before.
 * Or `null`, which a template binds to remove the listener (`:on-click="ready ? save : null"`).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- what an untyped attribute took
type Listener = ((...args: any[]) => unknown) | null;

type Global = Loose<Pick<HTMLAttributes, 'role' | 'tabindex' | 'hidden' | 'lang' | 'dir'>> & {
    /** A number as well: an untyped attribute took a record's numeric id, and Vue renders it. */
    id: HTMLAttributes['id'] | number | null | undefined;
    /** A number as well: an untyped attribute took a count as a title, and Vue renders it. */
    title: HTMLAttributes['title'] | number | null | undefined;
};

/** The global attributes and the listeners every element takes. */
export interface ElementPassThrough extends Partial<Global> {
    onClick?: Listener;
    onDblclick?: Listener;
    onAuxclick?: Listener;
    onContextmenu?: Listener;
    onMousedown?: Listener;
    onMouseup?: Listener;
    onMouseenter?: Listener;
    onMouseleave?: Listener;
    onKeydown?: Listener;
    onKeyup?: Listener;
    onFocus?: Listener;
    onBlur?: Listener;
    onFocusin?: Listener;
    onFocusout?: Listener;
    onInput?: Listener;
    onChange?: Listener;
    onPointerdown?: Listener;
    onPointerup?: Listener;
    onPointermove?: Listener;
    onPointerenter?: Listener;
    onPointerleave?: Listener;
    onPointercancel?: Listener;
    onGotpointercapture?: Listener;
    onLostpointercapture?: Listener;
}

type ButtonOwn = Loose<Pick<ButtonHTMLAttributes, 'disabled' | 'name' | 'value' | 'form'>>;
type LinkOwn = Loose<
    Pick<
        AnchorHTMLAttributes,
        'href' | 'target' | 'rel' | 'download' | 'hreflang' | 'referrerpolicy'
    >
>;

/**
 * A link's own attributes, beside the global ones, for a component whose attributes land on an
 * anchor, a router link or a link door's component in at least one branch. `NavItem`'s other
 * branch is a `div`, where these keys do nothing. `StatTile`, which reads `target` and `download`
 * to choose its link (`anchorOptionsOf`), takes it too although one branch draws a button: that
 * button gets the link's keys and a consumer's `type`, and the button's other keys stay untyped.
 */
export interface LinkPassThrough extends ElementPassThrough, Partial<LinkOwn> {
    ping?: AnchorHTMLAttributes['ping'] | null;
    type?: AnchorHTMLAttributes['type'] | null;
}

/**
 * A button's own attributes, beside the global ones, and a link's, for a button drawn `as="a"`. The
 * `type` takes a button's three values and a link's free text, because the element is either.
 */
export interface ButtonPassThrough
    extends ElementPassThrough, Partial<ButtonOwn>, Partial<LinkOwn> {
    type?: ButtonHTMLAttributes['type'] | AnchorHTMLAttributes['type'] | null;
}

/**
 * A button's own attributes, beside the global ones, without a link's: for a component whose
 * attributes never land on an anchor, a button in every branch but for `Chip`'s static or removable
 * tag, which is a `span`. `Button`, `MenuTrigger` and `SelectTrigger` take `ButtonPassThrough`,
 * because each can be drawn as another element (`as`).
 */
export interface PlainButtonPassThrough extends ElementPassThrough, Partial<ButtonOwn> {
    type?: ButtonHTMLAttributes['type'] | null;
}

type FieldOwn = Loose<
    Pick<
        InputHTMLAttributes,
        | 'type'
        | 'name'
        | 'disabled'
        | 'readonly'
        | 'required'
        | 'placeholder'
        | 'inputmode'
        | 'spellcheck'
        | 'maxlength'
        | 'minlength'
        | 'min'
        | 'max'
        | 'step'
        | 'pattern'
        | 'form'
    > &
        Pick<TextareaHTMLAttributes, 'rows'>
>;

/** A text field's own attributes, an input's and a text area's, beside the global ones. */
export interface FieldPassThrough extends ElementPassThrough, Partial<FieldOwn> {
    autocomplete?: string | null;
}

/** A table cell's own attributes, beside the global ones. */
export interface CellPassThrough
    extends
        ElementPassThrough,
        Partial<Loose<Pick<TdHTMLAttributes, 'colspan' | 'rowspan' | 'headers'>>> {}

type SvgOwn = Loose<Pick<SVGAttributes, 'fill' | 'stroke' | 'viewBox' | 'focusable'>>;

/** The presentation attributes an icon's `<svg>` takes, by the keys a template hands a component. */
export interface SvgPassThrough extends ElementPassThrough, Partial<SvgOwn> {
    strokeWidth?: SVGAttributes['stroke-width'] | null;
    strokeLinecap?: SVGAttributes['stroke-linecap'] | null;
    strokeLinejoin?: SVGAttributes['stroke-linejoin'] | null;
}

/**
 * What a popover panel's engine content takes, beside the global attributes. The two values are
 * the engine's own types, with `null`, written out: a member taken from the engine's types would
 * read as the component's own prop in the API data.
 */
export interface PopoverContentPassThrough extends ElementPassThrough {
    collisionPadding?: number | Partial<Record<'top' | 'right' | 'bottom' | 'left', number>> | null;
    avoidCollisions?: boolean | null;
    onOpenAutoFocus?: Listener;
    onCloseAutoFocus?: Listener;
    onEscapeKeyDown?: Listener;
    onPointerDownOutside?: Listener;
    onFocusOutside?: Listener;
    onInteractOutside?: Listener;
}

/** What a dialog hands on to the dialog it is drawn as, beside the global attributes. */
export interface DialogPassThrough extends ElementPassThrough {
    portalTarget?: PortalTarget;
    onOpenAutoFocus?: Listener;
    onCloseAutoFocus?: Listener;
    onEscapeKeyDown?: Listener;
    onPointerDownOutside?: Listener;
    onInteractOutside?: Listener;
}

/**
 * An icon's props: none of its own, every attribute an `<svg>` takes passed through. The comment
 * keeps them out of the runtime props here, so an icon's own script carries none.
 */
export type IconPassThrough = /* @vue-ignore */ SvgPassThrough;
