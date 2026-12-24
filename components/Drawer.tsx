import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { isStill } from "./motion";

const KEY = "drawers";

function stored(): Set<string> | null {
  try {
    const value = sessionStorage.getItem(KEY);
    return value ? new Set(JSON.parse(value) as string[]) : null;
  } catch {
    return null;
  }
}

function remember(id: string, open: boolean) {
  try {
    const ids = stored() ?? new Set<string>();
    if (open) ids.add(id);
    else ids.delete(id);
    sessionStorage.setItem(KEY, JSON.stringify([...ids]));
  } catch {}
}

type Props = {
  id: string;
  title: string;
  preview?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
};

export function Drawer({ id, title, preview, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const panel = useRef<HTMLDivElement>(null);
  const tapped = useRef(false);

  useLayoutEffect(() => {
    const ids = stored();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists after mount
    if (ids) setOpen(ids.has(id));
  }, [id]);

  // React 19 renders hidden as a boolean, so until-found has to be set by hand.
  useLayoutEffect(() => {
    const element = panel.current!;
    if (open) element.removeAttribute("hidden");
    else element.setAttribute("hidden", "until-found");
    if (!open || !tapped.current) return;
    tapped.current = false;
    const top = element.getBoundingClientRect().top;
    if (top > innerHeight - 96) scrollBy({ top: top + 160 - innerHeight, behavior: isStill() ? "auto" : "smooth" });
  }, [open]);

  useEffect(() => {
    const element = panel.current!;
    const found = () => {
      setOpen(true);
      remember(id, true);
    };
    element.addEventListener("beforematch", found);
    return () => element.removeEventListener("beforematch", found);
  }, [id]);

  useEffect(() => {
    let before: boolean | null = null;
    const printing = () => document.documentElement.classList.contains("printing");
    const start = () => {
      if (printing()) return;
      before = !panel.current!.hasAttribute("hidden");
      flushSync(() => setOpen(true));
    };
    const end = () => {
      if (printing() || before === null) return;
      setOpen(before);
      before = null;
    };
    addEventListener("beforeprint", start);
    addEventListener("afterprint", end);
    return () => {
      removeEventListener("beforeprint", start);
      removeEventListener("afterprint", end);
    };
  }, []);

  function toggle() {
    tapped.current = !open;
    remember(id, !open);
    setOpen(!open);
  }

  return (
    <section className="border-t border-edge">
      <h2>
        <button
          type="button"
          id={`${id}-button`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-sand sm:px-8"
          onClick={toggle}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-xl leading-6">{title}</span>
            {preview && <span className="line-clamp-2 text-base font-normal text-muted">{preview}</span>}
          </span>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`size-5 shrink-0 text-accent transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          >
            <path d="M4 7.5l6 6 6-6" />
          </svg>
        </button>
      </h2>
      <div id={`${id}-panel`} ref={panel} hidden={!open}>
        {/* A closed until-found panel keeps its own padding, so the padding sits inside. */}
        <div className="px-4 pb-6 sm:px-8">{children}</div>
      </div>
    </section>
  );
}
