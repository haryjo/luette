"use client";

import { XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, type ReactNode } from "react";

interface DialogProps {
  title: string;
  /** One line under the title. */
  description?: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons pinned to the bottom, outside the scrolling area. */
  footer?: ReactNode;
  /** Slides up from the bottom on phones. */
  sheet?: boolean;
  /** Wider dialog, for forms. */
  wide?: boolean;
  /** Full-height panel sliding in from the right (a sheet on phones). */
  drawer?: boolean;
}

/** Accessible modal: closes on Escape and on a click outside, keeps focus inside. */
export function Dialog({ title, description, onClose, children, footer, sheet, wide, drawer }: DialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    // On phones, focusing a field would open the keyboard over the form.
    const wide = window.matchMedia("(min-width: 960px)").matches;
    const first = wide ? ref.current?.querySelector<HTMLElement>("input:not([type=hidden]):not([type=checkbox]), textarea") : null;
    (first ?? ref.current)?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  const kind = drawer ? " drawer" : sheet ? " sheet" : "";

  return (
    <div className={`overlay${kind}`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        className={`dialog${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="dialog-head">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            <XIcon size={18} />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}
