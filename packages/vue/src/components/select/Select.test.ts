import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import Select from './Select.vue';
import SelectContent from './SelectContent.vue';
import SelectGroup from './SelectGroup.vue';
import SelectItem from './SelectItem.vue';
import SelectItemText from './SelectItemText.vue';
import SelectLabel from './SelectLabel.vue';
import SelectSeparator from './SelectSeparator.vue';
import SelectTrigger from './SelectTrigger.vue';
import SelectValue from './SelectValue.vue';

const components = {
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
    SelectItemText,
    SelectGroup,
    SelectLabel,
    SelectSeparator,
};

describe('Select', () => {
    it('renders a trigger with a placeholder', () => {
        const wrapper = mount({
            components,
            template: `<Select><SelectTrigger><SelectValue placeholder="Job priority" /></SelectTrigger><SelectContent><SelectItem value="low">Low</SelectItem></SelectContent></Select>`,
        });
        expect(wrapper.text()).toContain('Job priority');
    });

    it('draws the focus ring from the ring role, with a gap, and an edge that shows', () => {
        const wrapper = mount({
            components,
            template: `<Select><SelectTrigger><SelectValue placeholder="Job priority" /></SelectTrigger></Select>`,
        });
        // `classes()` is a list of tokens, so these are exact matches and a halved
        // `focus-visible:ring-ring/50` is not one of them. The filter says so out loud,
        // because the same assertion written over `html()` would accept it as a substring.
        const classes = wrapper.get('[data-slot="select-trigger"]').classes();
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes).toContain('border-muted-foreground');
        expect(classes).not.toContain('border-input');
        expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
    });

    it('names a role once rather than a rung per mode', () => {
        const html = mount({
            components,
            template: `<Select><SelectTrigger><SelectValue placeholder="x" /></SelectTrigger></Select>`,
        }).html();
        expect(html).not.toMatch(/teal|orange/);
        expect(html).not.toContain('dark:focus-visible:ring');
        // Halving the invalid edge in dark measured 2.37-2.98:1 against the page, under the 3:1 an
        // edge needs, so the invalid edge keeps its full strength in both modes.
        expect(html).not.toContain('dark:aria-invalid:border-destructive');
        expect(html).toContain('aria-invalid:border-destructive');
    });

    it('paints the keyboard highlight as a ring as well as a wash', async () => {
        // A wash alone measured 1.1-1.3:1 against the list, which is not a highlight.
        const wrapper = mount(
            {
                components,
                template: `<Select open><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem></SelectContent></Select>`,
            },
            { attachTo: document.body },
        );
        await wrapper.vm.$nextTick();
        const classes = document.body.querySelector('[role="option"]')!.className;
        wrapper.unmount();
        expect(classes).toContain('focus:bg-accent');
        expect(classes).toContain('focus:ring-2');
        expect(classes).toContain('focus:ring-inset');
        expect(classes).toContain('focus:ring-ring');
    });

    it("renders the package's own item-text wrapper inside an option", async () => {
        const wrapper = mount(
            {
                components,
                template: `<Select open><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">A</SelectItem></SelectContent></Select>`,
            },
            { attachTo: document.body },
        );
        await wrapper.vm.$nextTick();
        const text = document.body.querySelector('[role="option"] [data-slot="select-item-text"]');
        wrapper.unmount();
        expect(text).not.toBeNull();
        expect(text!.textContent).toBe('A');
    });

    it('lets a consumer replace the glyph it draws', () => {
        const wrapper = mount({
            components,
            template: `<Select><SelectTrigger><template #icon><svg data-testid="mine" /></template></SelectTrigger></Select>`,
        });
        expect(wrapper.find('[data-testid="mine"]').exists()).toBe(true);
        expect(wrapper.findAll('svg')).toHaveLength(1);
    });

    it('draws its own chevron on the trigger by default', () => {
        const wrapper = mount({
            components,
            template: `<Select><SelectTrigger><SelectValue placeholder="x" /></SelectTrigger></Select>`,
        });
        expect(wrapper.findAll('svg')).toHaveLength(1);
        expect(wrapper.find('svg path').exists()).toBe(true);
    });

    it('marks the chosen option with the package tick, and lets a consumer swap it', async () => {
        const wrapper = mount(
            {
                components,
                template: `<Select model-value="fixed" open>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectGroup>
                            <SelectLabel>Repair status</SelectLabel>
                            <SelectItem value="fixed">Fixed</SelectItem>
                            <SelectItem value="waiting">Waiting for parts</SelectItem>
                        </SelectGroup>
                        <SelectSeparator />
                    </SelectContent>
                </Select>`,
            },
            { attachTo: document.body },
        );
        await wrapper.vm.$nextTick();
        const options = document.body.querySelectorAll('[role="option"]');
        expect(options).toHaveLength(2);
        expect(document.body.textContent).toContain('Repair status');
        // Only the chosen option draws a tick, and it is the package's own: one svg, one path.
        expect(options[0]!.querySelectorAll('svg')).toHaveLength(1);
        expect(options[1]!.querySelectorAll('svg')).toHaveLength(0);
        wrapper.unmount();
    });

    it('lets a consumer replace the tick rather than add a second one', async () => {
        const wrapper = mount(
            {
                components,
                template: `<Select model-value="fixed" open>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="fixed">
                            Fixed
                            <template #indicator-icon><svg data-testid="mine" /></template>
                        </SelectItem>
                    </SelectContent>
                </Select>`,
            },
            { attachTo: document.body },
        );
        await wrapper.vm.$nextTick();
        const option = document.body.querySelector('[role="option"]')!;
        expect(option.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(option.querySelectorAll('svg')).toHaveLength(1);
        wrapper.unmount();
    });
});

/** Vue drops a synthetic event dispatched in the render's own tick: wait on a real timer. */
const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** An open list holding two options, with the given attributes on `SelectContent`. */
async function openList(content: Record<string, unknown>) {
    const wrapper = mount(
        {
            render: () =>
                h(Select, { defaultOpen: true }, () => [
                    h(SelectTrigger, null, () => h(SelectValue, { placeholder: 'Pick' })),
                    h(SelectContent, content, () => [
                        h(SelectItem, { value: 'front' }, () => 'Front wheel'),
                        h(SelectItem, { value: 'rear' }, () => 'Rear wheel'),
                    ]),
                ]),
        },
        { attachTo: document.body },
    );
    await flushPromises();
    await wait();
    const list = document.body.querySelector('[role="listbox"]')!;
    const options = [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];
    return { wrapper, list, options };
}

const key = (target: Element, name: string) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
};

describe("SelectContent and a consumer's listeners", () => {
    // The engine registered a consumer's keydown and contextmenu on the list twice, so each ran
    // twice per event. Both positions draw the list through the same engine part.
    for (const position of ['item-aligned', 'popper'] as const) {
        it(`runs a consumer's keydown once per key press (${position})`, async () => {
            const heard: string[] = [];
            const { wrapper, options } = await openList({
                position,
                onKeydown: (event: KeyboardEvent) => heard.push(event.key),
            });
            key(options[0]!, 'ArrowDown');
            key(options[0]!, 'r');
            wrapper.unmount();
            expect(heard).toEqual(['ArrowDown', 'r']);
        });

        it(`runs a consumer's contextmenu once per press (${position})`, async () => {
            let heard = 0;
            const { wrapper, list } = await openList({ position, onContextmenu: () => heard++ });
            list.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
            wrapper.unmount();
            expect(heard).toBe(1);
        });
    }

    it('runs each of several consumer handlers once, in order', async () => {
        const heard: string[] = [];
        const { wrapper, options } = await openList({
            onKeydown: [() => heard.push('first'), () => heard.push('second')],
        });
        key(options[0]!, 'ArrowDown');
        wrapper.unmount();
        expect(heard).toEqual(['first', 'second']);
    });

    it('runs a handler the consumer gave twice in one array twice', async () => {
        let heard = 0;
        const twice = () => heard++;
        const { wrapper, options } = await openList({ onKeydown: [twice, twice] });
        key(options[0]!, 'ArrowDown');
        wrapper.unmount();
        expect(heard).toBe(2);
    });

    it('runs one handler given for the capture and the bubble phase once in each', async () => {
        const phases: number[] = [];
        const both = (event: Event) => phases.push(event.eventPhase);
        const { wrapper, options } = await openList({ onKeydown: both, onKeydownCapture: both });
        key(options[0]!, 'ArrowDown');
        wrapper.unmount();
        expect(phases).toEqual([Event.CAPTURING_PHASE, Event.BUBBLING_PHASE]);
    });

    it("runs a consumer's keydown before the list's own, which a veto does not stop", async () => {
        let preventedAtConsumer: boolean | undefined;
        const { wrapper, options } = await openList({
            onKeydown: (event: KeyboardEvent) => {
                preventedAtConsumer = event.defaultPrevented;
                event.preventDefault();
            },
        });
        options[0]!.focus();
        key(options[0]!, 'ArrowDown');
        await wait();
        const active = document.activeElement;
        wrapper.unmount();
        // The list's own handler prevents an arrow's default as it moves; it had not yet when the
        // consumer's ran, and it reads no `defaultPrevented`, so the highlight still moves.
        expect(preventedAtConsumer).toBe(false);
        expect(active).toBe(options[1]);
    });
});

describe('select part types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('take no key the engine writes over a consumer value', () => {
        const trigger: Partial<InstanceType<typeof SelectTrigger>['$props']>[] = [
            // @ts-expect-error — the engine writes `role="combobox"` over a consumer's
            { role: 'button' },
            // @ts-expect-error — the engine writes the root's `dir` over a consumer's
            { dir: 'rtl' },
        ];
        const content: Partial<InstanceType<typeof SelectContent>['$props']>[] = [
            // @ts-expect-error — the engine writes `role="listbox"` over a consumer's
            { role: 'menu' },
        ];
        const item: Partial<InstanceType<typeof SelectItem>['$props']>[] = [
            // @ts-expect-error — the engine writes `role="option"` over a consumer's
            { role: 'menuitem' },
            // @ts-expect-error — the engine writes the roving `tabindex` over a consumer's
            { tabindex: 0 },
        ];
        expect([...trigger, ...content, ...item]).toHaveLength(5);
    });
});
