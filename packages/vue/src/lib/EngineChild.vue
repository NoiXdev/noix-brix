<script lang="ts">
import { Primitive } from 'reka-ui';
import {
    camelize,
    Comment,
    defineComponent,
    Fragment,
    h,
    mergeProps,
    type Component,
    type PropType,
    type VNode,
} from 'vue';
import { consumerFirst, splitListeners } from './consumerFirst';

type Bag = Record<string, unknown>;

const hyphenate = (name: string): string => name.replace(/\B([A-Z])/g, '-$1').toLowerCase();

/** Every listener a value holds, a function or an array of them, as a flat list. */
function listeners(value: unknown): unknown[] {
    if (Array.isArray(value)) return value.flatMap(listeners);
    return typeof value === 'function' ? [value] : [];
}

/** The slot's nodes with fragments opened, as the engine's own `as-child` reads them. */
function opened(nodes: VNode[]): VNode[] {
    return nodes.flatMap((node) =>
        node.type === Fragment && Array.isArray(node.children)
            ? opened(node.children as VNode[])
            : [node],
    );
}

/**
 * Splits what a brix part was given into what its engine part takes (the engine's public runtime
 * `props` and `emits`, as Vue itself tells them apart) and everything else, which is the
 * consumer's and goes to `EngineChild`. `as` and `asChild` are never the engine's: the engine is
 * rendered `as-child` over `EngineChild`, which honours them itself.
 */
export function splitForEngine(
    engine: Component,
    given: Bag,
): { engine: Bag; consumer: Bag; as: unknown; asChild: boolean } {
    const options = engine as { props?: unknown; emits?: unknown };
    const names = (value: unknown): string[] =>
        Array.isArray(value) ? (value as string[]) : Object.keys(value ?? {});
    const props = new Set(names(options.props).map((name) => camelize(name)));
    const emits = new Set(names(options.emits));
    const isEmit = (key: string): boolean => {
        if (!/^on[A-Z]/.test(key)) return false;
        const name = key.slice(2).replace(/Once$/, '');
        const lower = name[0]!.toLowerCase() + name.slice(1);
        return emits.has(lower) || emits.has(hyphenate(name)) || emits.has(name);
    };
    const split = {
        engine: {} as Bag,
        consumer: {} as Bag,
        as: undefined as unknown,
        asChild: false,
    };
    for (const [key, value] of Object.entries(given)) {
        const name = camelize(key);
        if (name === 'as') split.as = value;
        else if (name === 'asChild') split.asChild = value === true || value === '';
        else if (props.has(name) || isEmit(key)) split.engine[key] = value;
        else split.consumer[key] = value;
    }
    return split;
}

/**
 * The element an engine part draws, owned by brix so that its listeners can be composed: the
 * engine part is rendered `as-child` over this one, its slot merges the engine's attributes and
 * listeners into this component's attributes, and the consumer's come in through `consumer`, a
 * prop, where the slot's merge cannot put them in front. Every event both of them listen to is one
 * function that runs the consumer's handler first and the engine's after it (`consumerFirst`).
 *
 * The other attributes land on the element as they did when the engine drew it: the consumer's
 * win, `class` and `style` are merged, and the names in `ownWins` stay the part's side. With
 * `asChild` (or `as="template"`, which the engine reads as the same) the consumer's single child
 * is drawn instead of `as`, with all of that merged onto it: its own listeners run with the
 * consumer's, and its other attributes win, as the engine's `as-child` did.
 *
 * The element itself is drawn by the engine's `Primitive`, so what it does with `as` holds here
 * too: an unsafe tag (`script`, `iframe`, `object`, ...) is drawn as a `div`, a self-closing tag
 * gets no children, a `disabled` plain element that is not a form control gets
 * `aria-disabled="true"`, and an as-child child loses a `disabled: false` it cannot render.
 */
export default defineComponent({
    name: 'EngineChild',
    inheritAttrs: false,
    props: {
        /** The element (or component) to draw. */
        as: { type: [String, Object, Function] as PropType<string | Component>, default: 'div' },
        /** Draw the slot's single child instead of `as`. */
        asChild: { type: Boolean, default: false },
        /** What the outer part's consumer passed, listeners included. */
        consumer: { type: Object as PropType<Bag>, required: true },
        /**
         * The names on which the part's side (the engine's attributes, and what the brix part
         * writes on `EngineChild` itself) beats the consumer's, its `undefined` included. Each part
         * passes the names it measured to win today; with none, the consumer wins every name.
         */
        ownWins: { type: Array as PropType<string[]>, default: () => [] },
    },
    setup(props, { attrs, slots }) {
        return () => {
            const asChild = props.asChild || props.as === 'template';
            const engine = splitListeners(attrs);
            const consumer = splitListeners(props.consumer);
            const nodes = asChild ? opened(slots.default?.() ?? []) : [];
            const at = nodes.findIndex((node) => node.type !== Comment);
            const child = at === -1 ? undefined : nodes[at]!;
            const childOwn = splitListeners((child?.props ?? {}) as Bag);

            // The consumer's listeners, then the child's (both are the consumer's), then the engine's.
            // A key only one of the two has is kept as it was: a child component may take an `on…`
            // key as a function prop, which a list would break.
            const theirs: Bag = { ...consumer.listeners };
            for (const [key, value] of Object.entries(childOwn.listeners)) {
                theirs[key] =
                    key in consumer.listeners
                        ? [...listeners(consumer.listeners[key]), ...listeners(value)]
                        : value;
            }
            const composed = consumerFirst(
                theirs,
                engine.listeners as Record<string, (event: Event) => void>,
            );

            const rest = mergeProps(engine.rest, consumer.rest) as Bag;
            for (const name of props.ownWins) {
                if (name in engine.rest) rest[name] = engine.rest[name];
            }

            if (!asChild) return h(Primitive, { ...rest, ...composed, as: props.as }, slots);
            if (child === undefined) return nodes;
            // The engine's own as-child render merges `rest` and the composed listeners onto the
            // child, the child's attributes winning; the child's listeners are already in
            // `composed`, so it is handed over without them and none of them runs twice.
            nodes[at] = { ...child, props: childOwn.rest } as VNode;
            return h(Primitive, { ...rest, ...composed, asChild: true }, () => nodes);
        };
    },
});
</script>
