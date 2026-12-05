import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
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
