import type { PortalTarget } from '@noix-dev/brix-core';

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
 * The types are narrow on purpose: Vue's own attribute types hold unions too wide for the checker
 * to intersect with a component's props (`autocomplete` alone is over a thousand members).
 *
 * The API data leaves every member declared here out of a component's props: they are the element's
 * attributes, not the component's (`scripts/component-api.mjs`).
 */

/** A listener for one DOM event. */
type Listener<E extends Event = Event> = (event: E) => void;

/** The global attributes and the listeners every element takes. */
export interface ElementPassThrough {
    id?: string;
    title?: string;
    role?: string;
    tabindex?: number | string;
    hidden?: boolean;
    lang?: string;
    dir?: string;
    onClick?: Listener<MouseEvent>;
    onDblclick?: Listener<MouseEvent>;
    onAuxclick?: Listener<MouseEvent>;
    onContextmenu?: Listener<MouseEvent>;
    onMousedown?: Listener<MouseEvent>;
    onMouseup?: Listener<MouseEvent>;
    onMouseenter?: Listener<MouseEvent>;
    onMouseleave?: Listener<MouseEvent>;
    onKeydown?: Listener<KeyboardEvent>;
    onKeyup?: Listener<KeyboardEvent>;
    onFocus?: Listener<FocusEvent>;
    onBlur?: Listener<FocusEvent>;
    onFocusin?: Listener<FocusEvent>;
    onFocusout?: Listener<FocusEvent>;
    onInput?: Listener;
    onChange?: Listener;
    onPointerdown?: Listener<PointerEvent>;
    onPointerup?: Listener<PointerEvent>;
    onPointermove?: Listener<PointerEvent>;
    onPointerenter?: Listener<PointerEvent>;
    onPointerleave?: Listener<PointerEvent>;
    onPointercancel?: Listener<PointerEvent>;
    onGotpointercapture?: Listener<PointerEvent>;
    onLostpointercapture?: Listener<PointerEvent>;
}

/** A button's own attributes, beside the global ones. */
export interface ButtonPassThrough extends ElementPassThrough {
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
    name?: string;
    value?: string;
    form?: string;
}

/** A text field's own attributes, beside the global ones. */
export interface FieldPassThrough extends ElementPassThrough {
    type?: string;
    name?: string;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
    placeholder?: string;
    autocomplete?: string;
    inputmode?: string;
    spellcheck?: boolean | 'true' | 'false';
    maxlength?: number | string;
    minlength?: number | string;
    min?: number | string;
    max?: number | string;
    step?: number | string;
    pattern?: string;
    rows?: number | string;
    form?: string;
}

/** A table cell's own attributes, beside the global ones. */
export interface CellPassThrough extends ElementPassThrough {
    colspan?: number | string;
    rowspan?: number | string;
    headers?: string;
}

/** The presentation attributes an icon's `<svg>` takes, by the keys a template hands a component. */
export interface SvgPassThrough extends ElementPassThrough {
    fill?: string;
    stroke?: string;
    strokeWidth?: number | string;
    strokeLinecap?: string;
    strokeLinejoin?: string;
    viewBox?: string;
    focusable?: boolean | 'true' | 'false';
}

/** What a popover panel's engine content takes, beside the global attributes. */
export interface PopoverContentPassThrough extends ElementPassThrough {
    collisionPadding?: number | Partial<Record<'top' | 'right' | 'bottom' | 'left', number>>;
    avoidCollisions?: boolean;
    onOpenAutoFocus?: Listener;
    onCloseAutoFocus?: Listener;
    onEscapeKeyDown?: Listener<KeyboardEvent>;
    onPointerDownOutside?: Listener;
    onFocusOutside?: Listener;
    onInteractOutside?: Listener;
}

/** What a dialog hands on to the dialog it is drawn as, beside the global attributes. */
export interface DialogPassThrough extends ElementPassThrough {
    portalTarget?: PortalTarget;
    onOpenAutoFocus?: Listener;
    onCloseAutoFocus?: Listener;
    onEscapeKeyDown?: Listener<KeyboardEvent>;
    onPointerDownOutside?: Listener;
    onInteractOutside?: Listener;
}

/**
 * An icon's props: none of its own, every attribute an `<svg>` takes passed through. The comment
 * keeps them out of the runtime props here, so an icon's own script carries none.
 */
export type IconPassThrough = /* @vue-ignore */ SvgPassThrough;
