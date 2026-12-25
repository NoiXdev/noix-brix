import { useEffect, useRef, useState } from 'react';
import { createReachability, DEFAULT_UI_LABELS, formatLabel } from '@noix-dev/brix-core';
import { BlockingScreen, Button, FormField, Input } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

const labels = DEFAULT_UI_LABELS;

/**
 * THE STORE. Core's reachability store, wired to the page form the way an application wires it:
 * the screen reads `status` and `retryAt` in a subscription and prints them. The fake server
 * answers from its third probe, so the backoff can be watched (3 s, then 6 s) and "Try now"
 * shortens it.
 */
function useFakeReachability() {
    const [announce, setAnnounce] = useState('');
    // Created once and held in state; the effect starts and stops it, so StrictMode's second
    // effect finds it as the first left it. The fake server's probe count lives beside it.
    const [fake] = useState(() => {
        let probes = 0;
        const store = createReachability({
            probe: () =>
                new Promise<boolean>((resolve) => {
                    probes += 1;
                    setTimeout(() => resolve(probes >= 3), 800);
                }),
            onRecover: () => setAnnounce(labels.blockingConnected),
        });
        return { store, probes: () => probes, reset: () => (probes = 0) };
    });
    const { store } = fake;
    const [snapshot, setSnapshot] = useState({
        status: store.status,
        retryAt: store.retryAt,
        probes: 0,
        now: 0,
    });
    useEffect(() => {
        const read = () =>
            setSnapshot({
                status: store.status,
                retryAt: store.retryAt,
                probes: fake.probes(),
                now: Date.now(),
            });
        const leave = store.subscribe(() => {
            if (store.status === 'checking') setAnnounce(labels.blockingReconnecting);
            read();
        });
        const tick = setInterval(read, 250);
        store.start();
        return () => {
            leave();
            store.stop();
            clearInterval(tick);
        };
    }, [fake, store]);
    const lose = () => {
        fake.reset();
        setAnnounce('');
        store.lost();
    };
    const retry = () => store.retry();
    return { announce, lose, retry, ...snapshot };
}

export function BlockingScreenView() {
    const reachability = useFakeReachability();
    const { status, retryAt, now } = reachability;
    const countdown =
        retryAt === null
            ? undefined
            : formatLabel(labels.blockingRetryIn, {
                  seconds: Math.max(0, Math.ceil((retryAt - now) / 1000)),
              });

    /**
     * THE OVERLAY covers the whole playground, so it is drawn by a button and lifts itself: "Try
     * now" runs a fake retry of 1.2 s and then the overlay lifts and says "Connected".
     */
    const [overlayOpen, setOverlayOpen] = useState(false);
    const [overlayBusy, setOverlayBusy] = useState(false);
    const [overlayAnnounce, setOverlayAnnounce] = useState('');
    const retryTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(retryTimer.current), []);
    const showOverlay = () => {
        setOverlayAnnounce('');
        setOverlayBusy(false);
        setOverlayOpen(true);
    };
    const retryOverlay = () => {
        setOverlayBusy(true);
        setOverlayAnnounce(labels.blockingReconnecting);
        retryTimer.current = setTimeout(() => {
            setOverlayOpen(false);
            setOverlayBusy(false);
            setOverlayAnnounce(labels.blockingConnected);
        }, 1200);
    };
    const [note, setNote] = useState('Front brake pads worn to 1 mm');

    const openStates: OpenState[] = [
        {
            name: 'the overlay, shown',
            open: async () => {
                showOverlay();
                await new Promise((resolve) => setTimeout(resolve, 30));
                if (
                    document.querySelector('[data-slot="blocking-screen"][data-mode="overlay"]') ===
                    null
                ) {
                    throw new Error('no blocking overlay on the page after open');
                }
            },
            close: () => setOverlayOpen(false),
        },
    ];

    return (
        <FamilyPage
            family="blocking-screen"
            crumb="Application · Blocking screen"
            title="Blocking screen"
            openStates={openStates}
            lead="Stops the reader when the application cannot go on: the server cannot be reached, or
              the system is in maintenance. As a page it replaces the page; as an overlay it
              covers a page that is still there, on the top layer, and holds everything under it
              still. What it says and when it shows are the application's."
            variants={
                <>
                    <DemoBlock
                        title="Maintenance, as a page"
                        note="The logo in the tile's place, above an h1; no spinner and no action. The page
                          form fills the viewport's height; here a class gives it the block's."
                    >
                        <BlockingScreen
                            className="min-h-[340px] rounded-lg"
                            title="Back shortly"
                            message="The booking system is being serviced. Bookings made before 09:00 are safe."
                            status="Expected back at 14:00"
                            statusLive
                            as="div"
                            titleAs="h3"
                            logo={
                                <>
                                    <svg
                                        className="text-primary size-[26px]"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        aria-hidden="true"
                                    >
                                        <circle cx="12" cy="12" r="9" />
                                        <circle cx="12" cy="12" r="2" />
                                        <path d="M12 3v7M12 14v7M3 12h7M14 12h7" />
                                    </svg>
                                    Spoke &amp; Chain
                                </>
                            }
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A notice from the workshop"
                        note="The notice slot holds an operator's note between the message and the status:
                          the reason note's look, start-aligned at the message's measure, with its
                          links styled by the slot. In the overlay form it describes the panel after
                          the message, and the opening focus stays on the action."
                    >
                        <BlockingScreen
                            className="min-h-[420px] rounded-lg"
                            as="div"
                            titleAs="h3"
                            title="Back shortly"
                            message="The booking calendar is being moved to a new server."
                            status="Expected back at 14:00"
                            notice={
                                <>
                                    <p>
                                        Bookings made before 9:00 are safe. Until we are back, call
                                        the front desk on 020 7946 0132.
                                    </p>
                                    <p>
                                        <a href="https://status.workshop.example/">
                                            See the workshop&apos;s status page
                                        </a>
                                    </p>
                                </>
                            }
                            action={<Button type="button">{labels.blockingRetry}</Button>}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="The three tones"
                        note="Warning for a lost connection, neutral while reconnecting, info (the default)
                          for maintenance without a logo. The glyph stands still: it is a tile, not a
                          spinner."
                    >
                        <div className="grid gap-3 md:grid-cols-3">
                            <BlockingScreen
                                className="min-h-[220px] rounded-lg"
                                as="div"
                                titleAs="h3"
                                tone="warning"
                                title="Connection lost"
                            />
                            <BlockingScreen
                                className="min-h-[220px] rounded-lg"
                                as="div"
                                titleAs="h3"
                                tone="neutral"
                                title="Reconnecting…"
                            />
                            <BlockingScreen
                                className="min-h-[220px] rounded-lg"
                                as="div"
                                titleAs="h3"
                                title="Back shortly"
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Connection lost, wired to the store"
                    note="Core's reachability store with a fake server that answers from its third
                      probe. The countdown is the store's retryAt and is never announced; while a
                      probe runs Try now stays where it is, busy, so the focus never moves, and the
                      status region says Reconnecting once per probe and, once, Connected."
                >
                    <div className="grid gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={status !== 'online'}
                                onClick={reachability.lose}
                            >
                                Lose the connection
                            </Button>
                            <span
                                className="text-muted-foreground text-xs"
                                data-testid="store-status"
                            >
                                Store: {status}, {reachability.probes} probes
                            </span>
                        </div>
                        <BlockingScreen
                            className="min-h-[300px] rounded-lg"
                            as="div"
                            titleAs="h3"
                            tone={status === 'checking' ? 'neutral' : 'warning'}
                            title={status === 'online' ? 'Connected' : 'Connection lost'}
                            message="The workshop server cannot be reached. Nothing you typed is lost."
                            status={countdown}
                            statusSpinner={countdown !== undefined}
                            busy={status === 'checking'}
                            announce={reachability.announce}
                            action={
                                status === 'online' ? undefined : (
                                    <Button
                                        type="button"
                                        loading={status === 'checking'}
                                        onClick={reachability.retry}
                                    >
                                        {labels.blockingRetry}
                                    </Button>
                                )
                            }
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Over a form with unsaved input"
                    note="The overlay covers the whole playground on layer 70 over a 55% scrim, so the
                      form stays visible and its note is still there. Everything under it is inert
                      and Escape does nothing; Try now retries, and the overlay lifts by itself."
                >
                    <form
                        className="grid max-w-xl gap-3"
                        onSubmit={(event) => event.preventDefault()}
                    >
                        <FormField label="Job note">
                            {({ id }) => (
                                <Input
                                    id={id}
                                    value={note}
                                    onChange={(event) => setNote(event.target.value)}
                                />
                            )}
                        </FormField>
                        <div className="flex items-center gap-2">
                            <Button type="button" onClick={showOverlay}>
                                Show the overlay
                            </Button>
                        </div>
                    </form>
                    <BlockingScreen
                        mode="overlay"
                        open={overlayOpen}
                        tone="warning"
                        title="Connection lost"
                        message="The workshop server cannot be reached. Nothing you typed is lost."
                        status={
                            overlayBusy
                                ? undefined
                                : formatLabel(labels.blockingRetryIn, { seconds: 12 })
                        }
                        statusSpinner={!overlayBusy}
                        busy={overlayBusy}
                        announce={overlayAnnounce}
                        action={
                            <Button type="button" loading={overlayBusy} onClick={retryOverlay}>
                                {labels.blockingRetry}
                            </Button>
                        }
                    />
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`const [reachability] = useState(() => createReachability({
  probe: (signal) => fetch('/up', { method: 'HEAD', signal }).then((response) => response.ok),
}));
// start() on mount, stop() on cleanup; a failed request or the offline event: lost()

<BlockingScreen mode="overlay" open={status !== 'online'} tone="warning"
  title="Connection lost" busy={status === 'checking'} announce={announce}
  action={<Button loading={status === 'checking'} onClick={() => reachability.retry()}>
    Try now</Button>} />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
