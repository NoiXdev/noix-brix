import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import SearchSelect from './SearchSelect.vue';

const options = [
    { value: 1, label: 'Brake pads, resin' },
    { value: 2, label: 'Brake pads, sintered' },
    { value: 3, label: 'Brake cable, inner' },
];
const MORE = 'More match than are listed. Type on to narrow the search.';

type Wrapper = ReturnType<typeof mount>;
let wrapper: Wrapper;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
});

const search = () => wrapper.get('[data-testid="search-select-search"]');
const box = () => wrapper.get('[role="listbox"]').element as HTMLElement;
const more = () => wrapper.find('[data-slot="search-select-more"]');
const live = () => wrapper.find('[role="status"]');
const active = () => {
    const id = search().attributes('aria-activedescendant');
    return id === undefined ? undefined : document.getElementById(id)?.textContent?.trim();
};
const key = (name: string) => search().trigger('keydown', { key: name });

async function open(props: Record<string, unknown> = {}) {
    wrapper = mount(SearchSelect, {
        props: { modelValue: null, options, serverFilter: true, ...props },
        attachTo: document.body,
    });
    await wrapper.get('[data-testid="search-select-trigger"]').trigger('click');
}
const set = async (props: Record<string, unknown>) => {
    await wrapper.setProps(props);
    await flushPromises();
};
const rest = async () => {
    vi.advanceTimersByTime(500);
    await flushPromises();
};
const typeText = (text: string) => search().setValue(text);

describe('SearchSelect moreText', () => {
    it('draws nothing without it, and the listbox stays the one scrolling list', async () => {
        await open();
        expect(box().tagName).toBe('UL');
        expect(more().exists()).toBe(false);
        expect(live().exists()).toBe(false);
    });

    it('draws the line under the options and above the actions, inside one listbox', async () => {
        const onSelect = vi.fn();
        await open({ moreText: MORE, actions: [{ id: 'new', label: 'New part…', onSelect }] });
        const [list, line, actions] = Array.from(box().children) as HTMLElement[];
        expect(list!.getAttribute('role')).toBe('presentation');
        expect(list!.className).toContain('overflow-auto');
        expect(list!.querySelectorAll('[role="option"]')).toHaveLength(3);
        expect(line!.dataset.slot).toBe('search-select-more');
        expect(line!.textContent).toBe(MORE);
        // No option, and nothing a listbox may not hold.
        expect(line!.getAttribute('role')).toBeNull();
        expect(line!.getAttribute('aria-hidden')).toBe('true');
        expect(line!.className.split(' ')).toEqual(
            expect.arrayContaining(['border-t', 'text-xs', 'text-muted-foreground']),
        );
        expect(actions!.getAttribute('role')).toBe('presentation');
        expect(actions!.querySelectorAll('[role="option"]')).toHaveLength(1);
        expect(box().querySelector('[data-slot="search-select-action-rule"]')).toBeNull();
        expect(box().id).toBe(search().attributes('aria-controls'));
    });

    it('is passed by the arrow keys and never chosen', async () => {
        const onSelect = vi.fn();
        await open({ moreText: MORE, actions: [{ id: 'new', label: 'New part…', onSelect }] });
        await key('End');
        expect(active()).toBe('New part…');
        await key('ArrowUp');
        expect(active()).toBe('Brake cable, inner');
        await key('ArrowDown');
        await key('Enter');
        expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('is not drawn while loading, with nothing listed, or over a create row alone', async () => {
        await open({ moreText: MORE, loading: true });
        expect(more().exists()).toBe(false);
        await set({ loading: false });
        expect(more().exists()).toBe(true);
        await set({ options: [] });
        expect(more().exists()).toBe(false);
        await set({ creatable: true });
        await typeText('Brake lever');
        expect(more().exists()).toBe(false);
        // With an option above it, the create row ends the scrolling list and the line follows.
        await set({ options });
        const [list, line] = Array.from(box().children) as HTMLElement[];
        expect(list!.lastElementChild!.getAttribute('data-testid')).toBe('search-select-create');
        expect(line!.dataset.slot).toBe('search-select-more');
    });

    it('says the count and the line once per answer, not on a keystroke', async () => {
        await open({ moreText: MORE });
        expect(live().text()).toBe('');
        await rest();
        expect(live().text()).toBe(`Results: 3. ${MORE}`);

        // Typing asks for a new answer; until it is there nothing is said again.
        const said = live().element.firstChild;
        await typeText('b');
        await rest();
        expect(live().element.firstChild).toBe(said);
        expect(live().text()).toBe(`Results: 3. ${MORE}`);

        // The same options in a new array are no new answer.
        await set({ options: options.map((option) => ({ ...option })) });
        expect(live().text()).toBe(`Results: 3. ${MORE}`);

        // Other options of the same number are: the region empties and speaks again.
        await set({ options: options.map((option) => ({ ...option, value: option.value + 10 })) });
        expect(live().text()).toBe('');
        await rest();
        expect(live().text()).toBe(`Results: 3. ${MORE}`);

        await set({ options: options.slice(0, 1), moreText: undefined });
        expect(live().exists()).toBe(false);
    });

    it('waits for the typing to rest when the list filters itself', async () => {
        await open({ moreText: MORE, serverFilter: false });
        await typeText('b');
        await typeText('brake p');
        vi.advanceTimersByTime(499);
        await typeText('brake pads, r');
        vi.advanceTimersByTime(499);
        expect(live().text()).toBe('');
        await rest();
        expect(live().text()).toBe(`Results: 1. ${MORE}`);
    });

    it('keeps the highlight on its option when the line comes and goes', async () => {
        await open();
        await key('ArrowDown');
        await key('ArrowDown');
        await set({ moreText: MORE });
        expect(active()).toBe('Brake pads, sintered');
        await set({ moreText: undefined });
        expect(active()).toBe('Brake pads, sintered');
    });

    it('draws a mark anew when a render function hands it another', async () => {
        const Parent = defineComponent({
            props: { mark: { type: String, required: true } },
            setup: (own) => () => {
                const { mark } = own;
                return h(
                    SearchSelect,
                    { modelValue: null, options, moreText: MORE },
                    { 'option-mark': () => h('i', { class: 'mark' }, mark) },
                );
            },
        });
        wrapper = mount(Parent, { props: { mark: 'a' }, attachTo: document.body });
        await wrapper.get('[data-testid="search-select-trigger"]').trigger('click');
        await wrapper.setProps({ mark: 'b' });
        expect(wrapper.findAll('[role="option"] .mark').map((m) => m.text())).toEqual(
            Array(3).fill('b'),
        );
    });
});
