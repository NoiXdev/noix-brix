import type { PanelStackLabels, PanelStackSession } from '@noix-dev/brix-core';
import { formatLabel } from '@noix-dev/brix-core';
import { useId, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { MinusIcon, XIcon } from '../icon';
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
    session,
    labels,
    onMinimise,
    onClose,
    children,
}: {
    id: string;
    title: string;
    open: boolean;
    session: PanelStackSession;
    labels: PanelStackLabels;
    onMinimise: () => void;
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

    return (
        <div
            data-slot="panel-stack-panel"
            data-panel={id}
            role="dialog"
            aria-labelledby={titleId}
            tabIndex={-1}
            hidden={!open}
            className={cn(PANEL_STACK_PANEL, !open && 'hidden')}
        >
            <div data-slot="panel-stack-slot" className={PANEL_STACK_SLOT} />
            {host === null
                ? null
                : createPortal(
                      <div data-slot="panel-stack-content" className={PANEL_STACK_CONTENT}>
                          <div data-slot="panel-stack-head" className={PANEL_STACK_HEAD}>
                              <span id={titleId} className={PANEL_STACK_TITLE}>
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
