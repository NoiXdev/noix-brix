import type { PanelStackLabels, PanelStackSession } from '@noix-dev/brix-core';
import { formatLabel, tabStops } from '@noix-dev/brix-core';
import {
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { EnlargeIcon, MinusIcon, ShrinkIcon, XIcon } from '../icon';
import {
    PANEL_STACK_BODY,
    PANEL_STACK_CONTENT,
    PANEL_STACK_CONTROL,
    PANEL_STACK_HEAD,
    PANEL_STACK_PANEL,
    PANEL_STACK_SLOT,
    PANEL_STACK_TITLE,
} from './panelStackClasses';

/**
 * One panel of a `PanelStack`, private to it. Its header and the caller's content are drawn into
 * one element made here, which keeps its nodes wherever the stack puts it. A server draws the
 * panel without it.
 */
export function StackPanel({
    id,
    title,
    open,
    enlarged,
    phone,
    session,
    labels,
    onMinimise,
    onEnlarge,
    onPress,
    onClose,
    children,
}: {
    id: string;
    title: string;
    open: boolean;
    /** Whether its content is in the dialog. */
    enlarged: boolean;
    phone: boolean;
    session: PanelStackSession;
    labels: PanelStackLabels;
    onMinimise: () => void;
    onEnlarge: (enlarged: boolean) => void;
    /** A pointer went down in the content, or in a layer drawn from it. */
    onPress: (event: Event) => void;
    onClose: (button: HTMLElement) => void;
    children: ReactNode;
}) {
    const titleId = useId();
    const [host, setHost] = useState<HTMLElement | null>(null);
    useLayoutEffect(() => {
        const made = document.createElement('div');
        // The box is the element React draws in it.
        made.style.display = 'contents';
        session.enter(id, made);
        // Made once the panel is on the page, so that a server and the page's first render agree.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
        setHost(made);
        return () => {
            session.leave(id);
            made.remove();
        };
    }, [id, session]);
    // The content is in it now, so a panel that waits for the focus has a field to give it to.
    useLayoutEffect(() => {
        if (host !== null) session.enter(id, host);
    }, [host, id, session]);

    // The dialog's own loop hears the keys of its React children only, and the content is not one.
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (!enlarged || event.key !== 'Tab' || event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const stops = tabStops(host);
        if (document.activeElement !== (event.shiftKey ? stops[0] : stops.at(-1))) return;
        event.preventDefault();
        (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
    }

    // Its place in the row stays free while it is enlarged, except on a phone, which has no row.
    const away = !open || (enlarged && phone);
    return (
        <div
            data-slot="panel-stack-panel"
            data-panel={id}
            role="dialog"
            aria-labelledby={titleId}
            tabIndex={-1}
            hidden={away}
            className={cn(PANEL_STACK_PANEL, away ? 'hidden' : enlarged && 'invisible')}
        >
            <div data-slot="panel-stack-slot" className={PANEL_STACK_SLOT} />
            {host === null
                ? null
                : createPortal(
                      <div
                          data-slot="panel-stack-content"
                          className={PANEL_STACK_CONTENT}
                          onPointerDownCapture={(event) => onPress(event.nativeEvent)}
                          onKeyDown={onKeyDown}
                      >
                          <div data-slot="panel-stack-head" className={PANEL_STACK_HEAD}>
                              <span
                                  id={titleId}
                                  data-slot="panel-stack-title"
                                  className={PANEL_STACK_TITLE}
                              >
                                  {title}
                              </span>
                              <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  tooltip
                                  aria-label={formatLabel(labels.panelStackMinimise, { title })}
                                  data-testid="panel-stack-minimise"
                                  className={PANEL_STACK_CONTROL}
                                  onClick={onMinimise}
                              >
                                  <MinusIcon />
                              </Button>
                              {phone ? null : (
                                  <Button
                                      variant="ghost"
                                      size="icon-sm"
                                      tooltip
                                      aria-label={formatLabel(
                                          enlarged
                                              ? labels.panelStackShrink
                                              : labels.panelStackEnlarge,
                                          { title },
                                      )}
                                      data-testid="panel-stack-enlarge"
                                      className={PANEL_STACK_CONTROL}
                                      onClick={() => onEnlarge(!enlarged)}
                                  >
                                      {enlarged ? <ShrinkIcon /> : <EnlargeIcon />}
                                  </Button>
                              )}
                              <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  tooltip
                                  aria-label={formatLabel(labels.panelStackClose, { title })}
                                  data-testid="panel-stack-close"
                                  className={PANEL_STACK_CONTROL}
                                  onClick={(event) => onClose(event.currentTarget)}
                              >
                                  <XIcon />
                              </Button>
                          </div>
                          <div data-slot="panel-stack-body" className={PANEL_STACK_BODY}>
                              {children}
                          </div>
                      </div>,
                      host,
                  )}
        </div>
    );
}

/** The dialog's place for the content of the panel `id`, which it takes and hands back. */
export function DialogSlot({ id, session }: { id: string; session: PanelStackSession }) {
    const slot = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        session.toDialog(id, slot.current!);
        return () => session.fromDialog(id);
    }, [id, session]);
    return <div ref={slot} data-slot="panel-stack-dialog" className={PANEL_STACK_SLOT} />;
}
