import { mount } from '@vue/test-utils';
import { provideUiLabels } from '../../labels';
import { provideUiLanguage } from '../../language';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import TextLimitCounter from './TextLimitCounter.vue';

const counter = (props: Record<string, unknown>) =>
    mount(TextLimitCounter, { props: props as { count: number; limit: number | null } });

const visible = (wrapper: ReturnType<typeof counter>) =>
    wrapper.get('[data-testid="text-limit-message"]');
const announced = (wrapper: ReturnType<typeof counter>) => wrapper.get('[aria-live="polite"]');

describe('TextLimitCounter', () => {
    it('shows only the grouped count below the limit', () => {
        // The locale is named so the expected string does not depend on the machine: with none
        // the component groups in the runtime's own locale, which is its own case below.
        const wrapper = counter({ count: 1240, limit: 2000, locale: 'en-US' });
        const root = wrapper.get('[data-testid="text-limit-counter"]');
        expect(root.attributes('data-state')).toBe('ok');
        expect(root.text()).toBe('1,240 / 2,000');
        expect(visible(wrapper).text()).toBe('');
        expect(announced(wrapper).text()).toBe('');
    });

    it('says the limit is reached at the limit, in English by default', () => {
        const wrapper = counter({ count: 2000, limit: 2000 });
        const root = wrapper.get('[data-testid="text-limit-counter"]');
        expect(root.attributes('data-state')).toBe('reached');
        expect(visible(wrapper).text()).toBe('Limit reached.');
        expect(root.text()).toContain('2,000 / 2,000');
    });

    it('states the excess over the limit', () => {
        const wrapper = counter({ count: 2240, limit: 2000 });
        const root = wrapper.get('[data-testid="text-limit-counter"]');
        expect(root.attributes('data-state')).toBe('over');
        expect(visible(wrapper).text()).toBe(
            'Over the limit by 240. It cannot be saved like this.',
        );
        expect(root.text()).toContain('2,240 / 2,000');
    });

    it('shows a word for every state even when the consumer fills no labels', () => {
        const wrapper = counter({ count: 240, limit: 240 });
        expect(wrapper.text()).not.toBe('');
        expect(wrapper.text()).toMatch(/\d+ \/ \d+/);
        expect(visible(wrapper).text()).not.toBe('');
        const over = counter({ count: 250, limit: 240 });
        expect(visible(over).text()).not.toBe('');
        expect(visible(over).text()).not.toContain('{');
    });

    it('takes its wording from the label contract', () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    textLimitReached: 'Grenze erreicht.',
                    textLimitOver: '{excess} Zeichen zu viel.',
                });
                return () => h(TextLimitCounter, { count: 12, limit: 10 });
            },
        });
        expect(mount(Host).get('[data-testid="text-limit-message"]').text()).toBe(
            '2 Zeichen zu viel.',
        );
    });

    it('renders nothing without a limit', () => {
        const wrapper = counter({ count: 10, limit: null });
        expect(wrapper.find('[data-testid="text-limit-counter"]').exists()).toBe(false);
    });

    it('lets a prop override the label, and a locale the grouping', () => {
        const wrapper = mount(TextLimitCounter, {
            props: {
                count: 12_345,
                limit: 12_000,
                locale: 'de-DE',
                overText: (n: number) => `${n} characters too many.`,
            },
        });
        expect(visible(wrapper).text()).toBe('345 characters too many.');
        expect(wrapper.get('[data-testid="text-limit-counter"]').text()).toContain(
            '12.345 / 12.000',
        );

        const reached = mount(TextLimitCounter, {
            props: { count: 5, limit: 5, reachedText: 'Stop here.' },
        });
        expect(visible(reached).text()).toBe('Stop here.');
    });

    /**
     * No `locale` means the runtime's own, not `'en-US'`: this is the family that exists to
     * prove the label contract works, and a consumer who supplies the German catalogue should
     * not get German words beside American digit grouping.
     *
     * Comparing against `new Intl.NumberFormat()` would prove nothing. On this machine, and on
     * any CI running under `en_US` or `C`, the runtime default IS `'en-US'`, so reinstating the
     * default would leave such a case green. The constructor is spied on instead: the argument
     * it receives has to be `undefined`, and the stub answers with a formatter the runtime
     * default is not, so the rendered grouping can only come from what the component asked for.
     */
    it('asks Intl for the runtime locale when none is named, rather than en-US', () => {
        const real = Intl.NumberFormat;
        const asked: unknown[] = [];
        const spy = vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (
            ...args: unknown[]
        ) {
            asked.push(args[0]);
            return new real('de-DE');
        } as unknown as typeof Intl.NumberFormat);

        try {
            const wrapper = mount(TextLimitCounter, { props: { count: 12_345, limit: 12_000 } });

            expect(asked.length).toBeGreaterThan(0);
            expect(asked.every((locale) => locale === undefined)).toBe(true);
            // The stub's own locale, which is not the runtime's: the component took what Intl
            // handed back rather than a grouping of its own.
            expect(wrapper.get('[data-testid="text-limit-counter"]').text()).toContain(
                '12.345 / 12.000',
            );
        } finally {
            spy.mockRestore();
        }
    });

    it('groups in the runtime’s own locale when the tag is malformed', () => {
        const runtime = new Intl.NumberFormat();
        const expected = `${runtime.format(12_345)} / ${runtime.format(12_000)}`;
        for (const locale of ['en_US', '']) {
            const wrapper = mount(TextLimitCounter, {
                props: { count: 12_345, limit: 12_000, locale },
            });
            expect(wrapper.get('[data-testid="text-limit-counter"]').text()).toContain(expected);
        }
        const Host = defineComponent({
            setup() {
                provideUiLanguage('en_US');
                return () => h(TextLimitCounter, { count: 12_345, limit: 12_000 });
            },
        });
        expect(mount(Host).get('[data-testid="text-limit-counter"]').text()).toContain(expected);
    });

    it('keeps the count on one line', () => {
        // The locale is named here so the expected string does not depend on the machine.
        const wrapper = mount(TextLimitCounter, {
            props: { count: 20003, limit: 20000, locale: 'en-US' },
        });
        const count = wrapper.findAll('span').find((span) => span.text() === '20,003 / 20,000');
        expect(count?.classes()).toEqual(expect.arrayContaining(['shrink-0', 'whitespace-nowrap']));
    });

    describe('colour roles', () => {
        it('inks the reached state in the warning-on-wash role and nothing fixed', () => {
            const wrapper = counter({ count: 5, limit: 5 });
            const classes = wrapper.get('[data-testid="text-limit-counter"]').html();
            expect(classes).toContain('text-warning-on-wash');
            expect(classes).not.toMatch(/yellow|red-\d|dark:/);
        });

        it('inks the over state in the destructive-on-wash role and nothing fixed', () => {
            const wrapper = counter({ count: 6, limit: 5 });
            const html = wrapper.get('[data-testid="text-limit-counter"]').html();
            expect(html).toContain('text-destructive-on-wash');
            expect(html).not.toMatch(/yellow|red-\d|dark:/);
        });

        it('keeps the resting count at the muted ink, never the muted wash', () => {
            const root = counter({ count: 1, limit: 5 }).get('[data-testid="text-limit-counter"]');
            expect(root.classes()).toContain('text-muted-foreground');
            expect(root.classes()).not.toContain('text-muted');
        });
    });

    describe('the live region', () => {
        beforeEach(() => vi.useFakeTimers());
        afterEach(() => vi.useRealTimers());

        it('is empty when the field is already at its limit as it mounts', () => {
            const wrapper = counter({ count: 5, limit: 5 });
            expect(announced(wrapper).text()).toBe('');
            expect(visible(wrapper).text()).toBe('Limit reached.');
        });

        it('keeps the count out of the live region', async () => {
            const wrapper = counter({ count: 1, limit: 5 });
            await wrapper.setProps({ count: 5 });
            expect(announced(wrapper).text()).toBe('Limit reached.');
            await wrapper.setProps({ count: 9 });
            expect(announced(wrapper).text()).not.toContain('9');
        });

        it('speaks once when the limit is reached, not at every keystroke below it', async () => {
            const wrapper = counter({ count: 1, limit: 5 });
            for (const count of [2, 3, 4]) {
                await wrapper.setProps({ count });
                expect(announced(wrapper).text()).toBe('');
            }
            await wrapper.setProps({ count: 5 });
            expect(announced(wrapper).text()).toBe('Limit reached.');
        });

        it('speaks the excess once on crossing, and stays quiet while it grows', async () => {
            const wrapper = counter({ count: 5, limit: 5 });
            await wrapper.setProps({ count: 6 });
            expect(announced(wrapper).text()).toBe(
                'Over the limit by 1. It cannot be saved like this.',
            );
            vi.advanceTimersByTime(5000);
            await wrapper.setProps({ count: 7 });
            expect(announced(wrapper).text()).toBe('');
            await wrapper.setProps({ count: 40 });
            expect(announced(wrapper).text()).toBe('');
            // The visible message follows the count; only the live region stays quiet.
            expect(visible(wrapper).text()).toContain('by 35');
        });

        it('clears the announcement after a while so it is not stale when browsed', async () => {
            const wrapper = counter({ count: 4, limit: 5 });
            await wrapper.setProps({ count: 5 });
            expect(announced(wrapper).text()).toBe('Limit reached.');
            vi.advanceTimersByTime(5000);
            await wrapper.vm.$nextTick();
            expect(announced(wrapper).text()).toBe('');
        });

        it('speaks again on a second crossing and goes quiet on falling below', async () => {
            const wrapper = counter({ count: 4, limit: 5 });
            await wrapper.setProps({ count: 5 });
            await wrapper.setProps({ count: 3 });
            expect(announced(wrapper).text()).toBe('');
            await wrapper.setProps({ count: 5 });
            expect(announced(wrapper).text()).toBe('Limit reached.');
        });
    });
});
