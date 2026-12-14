import { act, cleanup, render } from '@testing-library/react';
import { encode } from 'uqr';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QrCode, type QrCodeProps } from './QrCode';
import { loadGenerator } from './loadGenerator';

vi.mock('./loadGenerator', async (importOriginal) => {
    const actual = await importOriginal<typeof import('./loadGenerator')>();
    return { loadGenerator: vi.fn(actual.loadGenerator) };
});

type Generator = Awaited<ReturnType<typeof loadGenerator>>;

// Loaded once up front, so a swapped generator resolves in the same few ticks a real one does.
const real = await vi.importActual<typeof import('uqr')>('uqr');
const actual = await vi.importActual<typeof import('./loadGenerator')>('./loadGenerator');
await actual.loadGenerator();

const PAIR = 'https://example.test/pair';
const UMLAUT = 'Brücke 5 ✓';
// Drawn at 128 under 'M' (at most 53 modules a side), past the module rule under 'H'.
const NEAR = `https://example.test/${'a'.repeat(99)}`;
const SIZES = [128, 160, 200] as const;
const LEVELS = ['L', 'M', 'Q', 'H'] as const;

afterEach(() => {
    cleanup();
    vi.mocked(loadGenerator).mockClear();
    document.documentElement.classList.remove('dark');
});

type Drawn = { container: HTMLElement; rerender: (props: Partial<QrCodeProps>) => void };

function draw(props: Partial<QrCodeProps> & Record<string, unknown>): Drawn {
    let current = { value: PAIR, label: 'Code for the workshop app', ...props } as QrCodeProps;
    const view = render(<QrCode {...current} />);
    return {
        container: view.container,
        rerender: (next) => {
            current = { ...current, ...next };
            view.rerender(<QrCode {...current} />);
        },
    };
}

/** Lets the import and the state it sets settle. */
async function flushPromises(): Promise<void> {
    await act(async () => {
        for (let i = 0; i < 5; i++) await Promise.resolve();
    });
}

/** The generator, with `encode` swapped for `replace`. */
function generatorWith(replace: Generator['encode']): Promise<Generator> {
    return Promise.resolve({ ...real, encode: replace });
}

const root = (drawn: Drawn): HTMLElement =>
    drawn.container.querySelector<HTMLElement>('[data-slot="qr-code"]')!;

/** The path's runs read back into a matrix of `n` modules a side, with the module and offset. */
function readBack(d: string, n: number): { matrix: boolean[][]; module: number; offset: number } {
    const runs = [...d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-(\d+)z/g)].map((m) =>
        m.slice(1).map(Number),
    );
    expect(runs.map((r) => `M${r[0]} ${r[1]}h${r[2]}v${r[3]}h-${r[4]}z`).join('')).toBe(d);
    const module = runs[0]![3]!;
    const offset = Math.min(...runs.map((r) => r[0]!));
    expect(Math.min(...runs.map((r) => r[1]!))).toBe(offset);
    const matrix = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
    for (const [x, y, w, v, back] of runs) {
        expect(v).toBe(module);
        expect(back).toBe(w);
        for (let i = 0; i < w! / module; i++) {
            matrix[(y! - offset) / module]![(x! - offset) / module + i] = true;
        }
    }
    return { matrix, module, offset };
}

describe('QrCode, drawn', () => {
    for (const value of [PAIR, UMLAUT]) {
        for (const size of SIZES) {
            for (const level of LEVELS) {
                it(`draws ${JSON.stringify(value)} at ${size} under ${level} as the generator's matrix`, async () => {
                    const wrapper = draw({ value, size, level });
                    await flushPromises();
                    const el = root(wrapper);
                    expect(el.dataset.state).toBe('drawn');
                    const svg = el.querySelector('[data-slot="qr-code-svg"]')!;
                    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${size} ${size}`);
                    expect(el.style.width).toBe(`${size}px`);
                    expect(el.style.height).toBe(`${size}px`);
                    const expected = encode(value, { ecc: level, border: 0 }).data;
                    const n = expected.length;
                    const { matrix, module, offset } = readBack(
                        svg.querySelector('path')!.getAttribute('d')!,
                        n,
                    );
                    expect(matrix).toEqual(expected);
                    // The quiet zone: at least four modules on every side.
                    expect(offset).toBeGreaterThanOrEqual(4 * module);
                    expect(size - offset - n * module).toBeGreaterThanOrEqual(4 * module);
                });
            }
        }
    }

    it('hands each level to the generator', async () => {
        const encodeSpy = vi.fn(encode);
        vi.mocked(loadGenerator).mockImplementation(() =>
            generatorWith(encodeSpy as unknown as Generator['encode']),
        );
        for (const level of LEVELS) {
            draw({ level });
            await flushPromises();
            expect(encodeSpy).toHaveBeenLastCalledWith(PAIR, { ecc: level, border: 0 });
        }
        vi.mocked(loadGenerator).mockImplementation(actual.loadGenerator);
    });

    it('defaults to 160 and level M', async () => {
        const wrapper = draw({});
        await flushPromises();
        const el = root(wrapper);
        expect(el.style.width).toBe('160px');
        const n = encode(PAIR, { ecc: 'M', border: 0 }).data.length;
        const d = el.querySelector('path')!.getAttribute('d')!;
        expect(readBack(d, n).matrix).toEqual(encode(PAIR, { ecc: 'M', border: 0 }).data);
        expect(el.dataset.placeholder).toBe('plate');
    });

    it('writes the value nowhere in the document', async () => {
        for (const value of [PAIR, UMLAUT]) {
            const wrapper = draw({ value, 'data-job': '1042' });
            await flushPromises();
            expectValueNowhere(root(wrapper), value);
        }
    });

    // Fails if: the value reaches a text node, an attribute or the console in a state other than
    // the drawn one: loading, too long or failed.
    it('writes the value nowhere in the loading, too-long and failed states', async () => {
        const consoles = (['log', 'warn', 'error', 'info', 'debug'] as const).map((name) =>
            vi.spyOn(console, name).mockImplementation(() => {}),
        );
        const states: [string, () => void][] = [
            [
                'loading',
                () => vi.mocked(loadGenerator).mockImplementationOnce(() => new Promise(() => {})),
            ],
            [
                'too-long',
                () =>
                    vi.mocked(loadGenerator).mockImplementationOnce(() =>
                        generatorWith(() => {
                            throw new RangeError('too long');
                        }),
                    ),
            ],
            [
                'failed',
                () =>
                    vi
                        .mocked(loadGenerator)
                        .mockImplementationOnce(() => Promise.reject(new Error('offline'))),
            ],
            [
                'failed',
                () =>
                    vi.mocked(loadGenerator).mockImplementationOnce(() =>
                        generatorWith(() => {
                            throw new Error('broken');
                        }),
                    ),
            ],
        ];
        for (const value of [PAIR, UMLAUT]) {
            for (const [state, arrange] of states) {
                arrange();
                const wrapper = draw({ value, 'data-job': '1042' });
                await flushPromises();
                expect(root(wrapper).dataset.state).toBe(state);
                expectValueNowhere(root(wrapper), value);
            }
            for (const spy of consoles) {
                expect(JSON.stringify(spy.mock.calls.map(String))).not.toContain(value);
            }
        }
        consoles.forEach((spy) => spy.mockRestore());
    });

    // Fails if: a code with an empty or blank label, which has no accessible name, stays silent in
    // development, or the warning carries the encoded value.
    it('warns once in development when its label is empty or blank', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const label of ['', '   ']) {
            draw({ label });
            await flushPromises();
        }
        expect(warn).toHaveBeenCalledTimes(2);
        for (const call of warn.mock.calls) {
            expect(String(call[0])).toContain('`QrCode`');
            expect(String(call[0])).not.toContain(PAIR);
        }
        draw({});
        await flushPromises();
        expect(warn).toHaveBeenCalledTimes(2);
        warn.mockRestore();
    });

    it('stays silent about an empty label in production', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubEnv('NODE_ENV', 'production');
        draw({ label: '' });
        await flushPromises();
        expect(warn).not.toHaveBeenCalled();
        vi.unstubAllEnvs();
        warn.mockRestore();
    });

    it('names the svg by its label', async () => {
        const wrapper = draw({});
        await flushPromises();
        const svg = root(wrapper).querySelector('svg[data-slot="qr-code-svg"]')!;
        expect(svg.getAttribute('role')).toBe('img');
        expect(svg.getAttribute('aria-label')).toBe('Code for the workshop app');
        expect(root(wrapper).getAttribute('aria-busy')).toBeNull();
    });

    it('draws the fixed ink on the fixed plate, in light and in dark', async () => {
        for (const dark of [false, true]) {
            document.documentElement.classList.toggle('dark', dark);
            for (const placeholder of ['plate', 'themed'] as const) {
                const wrapper = draw({ placeholder });
                await flushPromises();
                const el = root(wrapper);
                expect(el.className).toContain('bg-[#FFFFFF]');
                expect(el.className).toContain('ring-1 ring-foreground/10');
                const path = el.querySelector('path')!;
                expect(path.getAttribute('fill')).toBe('#0E1117');
                expect(path.getAttribute('shape-rendering')).toBe('crispEdges');
            }
        }
    });

    it('lands attributes and class on the root', async () => {
        const wrapper = draw({ className: 'mx-auto', id: 'pair-code' });
        await flushPromises();
        const el = root(wrapper);
        expect(el.id).toBe('pair-code');
        expect(el.className).toContain('mx-auto');
    });
});

describe('QrCode, loading', () => {
    for (const placeholder of ['plate', 'themed'] as const) {
        it(`shows loading for an empty value (${placeholder})`, async () => {
            const wrapper = draw({ value: '', placeholder });
            await flushPromises();
            expectLoading(root(wrapper), placeholder);
        });

        it(`shows loading before the generator arrives (${placeholder})`, async () => {
            vi.mocked(loadGenerator).mockImplementationOnce(() => new Promise(() => {}));
            const wrapper = draw({ placeholder });
            await flushPromises();
            expectLoading(root(wrapper), placeholder);
        });
    }
});

/** The value is in no text node and no attribute of the part or anything under it. */
function expectValueNowhere(el: HTMLElement, value: string): void {
    expect(el.textContent).not.toContain(value);
    for (const node of [el, ...el.querySelectorAll('*')]) {
        for (const attr of node.attributes) expect(attr.value).not.toContain(value);
    }
    expect(el.outerHTML).not.toContain(value);
}

function expectLoading(el: HTMLElement, placeholder: 'plate' | 'themed'): void {
    expect(el.dataset.state).toBe('loading');
    expect(el.dataset.placeholder).toBe(placeholder);
    expect(el.getAttribute('aria-busy')).toBe('true');
    expect(el.querySelector('svg[data-slot="qr-code-svg"]')).toBeNull();
    const skeleton = el.querySelector('[data-slot="qr-code-skeleton"]')!;
    expect(skeleton.getAttribute('aria-hidden')).toBe('true');
    expect(skeleton.className).toContain('motion-safe:animate-pulse');
    expect(skeleton.className).toContain('absolute inset-[12.12%] rounded-[4px]');
    if (placeholder === 'plate') {
        expect(el.className).toContain('bg-[#FFFFFF]');
        expect(skeleton.className).toContain('bg-[color-mix(in_oklab,#0E1117_8%,#FFFFFF)]');
    } else {
        expect(el.className).toContain('rounded-lg border border-dashed border-border bg-muted/40');
        expect(el.className).not.toContain('bg-[#FFFFFF]');
        expect(skeleton.className).toContain('bg-muted');
    }
    const hidden = el.querySelector('.sr-only')!;
    expect(hidden.textContent).toBe('Loading the code');
    // The hidden sentence takes its ground's ink rather than the page's, so a contrast walk
    // reads it on the plate in the module ink and on the themed ground in the role it pairs with.
    if (placeholder === 'plate') {
        expect(hidden.className).toBe('sr-only text-[#0E1117]');
    } else {
        expect(hidden.className).toBe('sr-only text-muted-foreground');
    }
}

describe('QrCode, cannot draw', () => {
    function expectMessage(
        el: HTMLElement,
        state: string,
        words: string,
        placeholder: string,
    ): void {
        expect(el.dataset.state).toBe(state);
        expect(el.getAttribute('aria-busy')).toBeNull();
        expect(el.querySelector('svg[data-slot="qr-code-svg"]')).toBeNull();
        const message = el.querySelector('[data-slot="qr-code-message"]')!;
        expect(message.textContent?.trim()).toBe(words);
        expect(message.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
        expect(message.className).not.toMatch(/destructive/);
        expect(message.getAttribute('role')).toBeNull();
        expect(message.getAttribute('aria-live')).toBeNull();
        if (placeholder === 'plate') {
            expect(message.className).toContain('text-[#0E1117]');
            expect(el.className).toContain('bg-[#FFFFFF]');
        } else {
            expect(message.className).toContain('text-muted-foreground');
            expect(el.className).toContain('border-dashed');
        }
    }

    for (const placeholder of ['plate', 'themed'] as const) {
        it(`is too long when the generator throws a RangeError (${placeholder})`, async () => {
            vi.mocked(loadGenerator).mockImplementationOnce(() =>
                generatorWith(() => {
                    throw new RangeError('anything at all');
                }),
            );
            const wrapper = draw({ placeholder });
            await flushPromises();
            expectMessage(root(wrapper), 'too-long', 'Too long to draw as a code.', placeholder);
        });

        it(`is too long when a module would be under 2 pixels (${placeholder})`, async () => {
            const wrapper = draw({ value: NEAR, size: 128, level: 'H', placeholder });
            await flushPromises();
            expectMessage(root(wrapper), 'too-long', 'Too long to draw as a code.', placeholder);
        });

        it(`fails when the import rejects (${placeholder})`, async () => {
            vi.mocked(loadGenerator).mockImplementationOnce(() =>
                Promise.reject(new Error('offline')),
            );
            const wrapper = draw({ placeholder });
            await flushPromises();
            expectMessage(root(wrapper), 'failed', 'The code could not be drawn.', placeholder);
        });

        it(`fails when the generator throws anything but a RangeError (${placeholder})`, async () => {
            vi.mocked(loadGenerator).mockImplementationOnce(() =>
                generatorWith(() => {
                    throw new TypeError('Data too long');
                }),
            );
            const wrapper = draw({ placeholder });
            await flushPromises();
            expectMessage(root(wrapper), 'failed', 'The code could not be drawn.', placeholder);
        });
    }

    it('tries the import again on the next mount', async () => {
        vi.mocked(loadGenerator).mockImplementationOnce(() => Promise.reject(new Error('offline')));
        const first = draw({});
        await flushPromises();
        expect(root(first).dataset.state).toBe('failed');
        const second = draw({});
        await flushPromises();
        expect(root(second).dataset.state).toBe('drawn');
        // The mounted part stays failed.
        expect(root(first).dataset.state).toBe('failed');
        expect(loadGenerator).toHaveBeenCalledTimes(2);
    });
});

describe('QrCode, walking its states', () => {
    it('goes drawn, loading, drawn as the value empties and returns, with no stale svg', async () => {
        const wrapper = draw({});
        await flushPromises();
        expect(root(wrapper).dataset.state).toBe('drawn');
        const before = root(wrapper).querySelector('path')!.getAttribute('d');

        act(() => wrapper.rerender({ value: '' }));
        expect(root(wrapper).dataset.state).toBe('loading');
        expect(root(wrapper).querySelector('svg[data-slot="qr-code-svg"]')).toBeNull();

        act(() => wrapper.rerender({ value: UMLAUT }));
        expect(root(wrapper).dataset.state).toBe('drawn');
        const after = root(wrapper).querySelector('path')!.getAttribute('d')!;
        expect(after).not.toBe(before);
        const n = encode(UMLAUT, { ecc: 'M', border: 0 }).data.length;
        expect(readBack(after, n).matrix).toEqual(encode(UMLAUT, { ecc: 'M', border: 0 }).data);
    });

    it('goes drawn, too long, drawn as the level moves past the module rule and back', async () => {
        const wrapper = draw({ value: NEAR, size: 128, level: 'M' });
        await flushPromises();
        expect(root(wrapper).dataset.state).toBe('drawn');
        const drawn = root(wrapper).querySelector('path')!.getAttribute('d');

        act(() => wrapper.rerender({ level: 'H' }));
        expect(root(wrapper).dataset.state).toBe('too-long');
        expect(root(wrapper).querySelector('svg[data-slot="qr-code-svg"]')).toBeNull();

        act(() => wrapper.rerender({ level: 'M' }));
        expect(root(wrapper).dataset.state).toBe('drawn');
        expect(root(wrapper).querySelector('path')!.getAttribute('d')).toBe(drawn);
    });
});

describe('QrCode, where it loads', () => {
    it('draws the loading state on a server render, which runs no effect', () => {
        const html = renderToString(<QrCode value={PAIR} label="Code for the workshop app" />);
        expect(html).toContain('data-state="loading"');
        expect(html).not.toContain(PAIR);
    });

    it('draws once under StrictMode', async () => {
        const view = render(
            <StrictMode>
                <QrCode value={PAIR} label="Code for the workshop app" />
            </StrictMode>,
        );
        await flushPromises();
        expect(view.container.querySelectorAll('svg[data-slot="qr-code-svg"]')).toHaveLength(1);
        expect(
            view.container.querySelector('[data-slot="qr-code"]')!.getAttribute('data-state'),
        ).toBe('drawn');
    });
});
