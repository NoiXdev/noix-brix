import { useState } from 'react';
import { Button, FormField, Input, UpdateNotice } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import type { OpenState } from '../../../playground/src/lib/measureContrast';

export function UpdateNoticeView() {
    /** What the application would take from `createUpdateCheck().available`. */
    const [available, setAvailable] = useState(false);
    const find = (): HTMLElement | null =>
        document.querySelector<HTMLElement>('[data-testid="update-notice"]');

    /**
     * The notice is `position: fixed` and absent until `available`, exactly like a toast, so
     * without a declared state the contrast walk measures a page with no notice on it. The state
     * raises it and throws, naming the test id it looked for, when it is not on the page: a state
     * that quietly does nothing is measured as a clean surface.
     */
    const openStates: OpenState[] = [
        {
            name: 'the notice, shown',
            open: async () => {
                setAvailable(true);
                await new Promise((resolve) => setTimeout(resolve, 30));
                if (find() === null) {
                    throw new Error(
                        'no element with data-testid "update-notice" on the page after open',
                    );
                }
            },
            close: () => {
                setAvailable(false);
            },
        },
    ];
    const [reloads, setReloads] = useState(0);
    const [note, setNote] = useState('Chain waxed');

    return (
        <FamilyPage
            family="update-notice"
            crumb="Application · Update notice"
            title="Update notice"
            openStates={openStates}
            lead="Tells the reader a newer build is deployed. It takes one boolean and calls two callbacks,
              and it never reloads by itself: the page may hold unsaved input, so a reload is the
              application's call."
            variants={
                <DemoBlock
                    title="Shown and dismissed"
                    note="Solid primary ground, the title at full strength, the second line and the
                      close glyph at 85%: the measured floor, which clears 4.5:1 in every theme
                      and mode. The reload button inverts the pair. It sits bottom-left of the
                      window; reload only counts here, nothing is reloaded."
                >
                    <div className="flex flex-wrap items-center gap-3">
                        <Button onClick={() => setAvailable(true)}>Show the notice</Button>
                        <Button variant="outline" onClick={() => setAvailable(false)}>
                            Hide it
                        </Button>
                        <span className="text-muted-foreground text-xs">
                            Reload pressed {reloads} times
                        </span>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Over a form with unsaved input"
                    note="A banner has no place inside a form: it is `position: fixed`, bottom-left of
                      the window, over whatever page is open. The case that decides its shape is
                      this one, a form with something typed in it. Show the notice, then press
                      Reload: it only counts the press, because a reload would throw the note
                      away. The application decides whether to save first."
                >
                    <div className="grid max-w-xl gap-3">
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
                            <Button onClick={() => setAvailable(true)}>Show the notice</Button>
                            <Button variant="outline" onClick={() => setAvailable(false)}>
                                Hide it
                            </Button>
                        </div>
                    </div>
                    {/* Inside the page, not beside it: the contrast walk reads the page's own
                     subtree and the body children that do not contain it, and a sibling of
                     the page sits under the app root, which contains it. */}
                    <UpdateNotice
                        available={available}
                        onReload={() => setReloads((count) => count + 1)}
                        onDismiss={() => setAvailable(false)}
                    />
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`const check = createUpdateCheck({
  build,                              // from the application, or null
  fetchVersion: async () => parseBuild(await (await fetch('/version.json')).json()),
  reloadEventName: 'chunk-gone',      // optional: the event your bundler fires
});
useEffect(() => { check.start(); return check.stop; }, []);
const available = useSyncExternalStore(check.subscribe, () => check.available);

<UpdateNotice available={available}
  onReload={() => location.reload()} onDismiss={check.dismiss} />`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
