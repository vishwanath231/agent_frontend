import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * The floating top bar's two jobs. Its measured height sets `--shell-top` on the shell column, so pages start below it
 * and scroll up under it (also while a banner shows under the bar). And `scrolled` turns true once a page area under
 * the bar is scrolled down, so the bar can go from transparent to white; it resets on navigation.
 */
export function useShellHeader() {
  const { pathname } = useLocation();
  const columnRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ path: pathname, scrolled: false });

  useEffect(() => {
    const column = columnRef.current;
    const header = headerRef.current;
    if (!column || !header) return;
    const update = () => {
      if (header.offsetHeight > 0) column.style.setProperty("--shell-top", `${header.offsetHeight}px`);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const column = columnRef.current;
    const header = headerRef.current;
    if (!column || !header) return;
    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || header.contains(target)) return;
      const top = target.getBoundingClientRect().top - column.getBoundingClientRect().top;
      if (top >= header.offsetHeight) return;
      setScroll({ path: window.location.pathname, scrolled: target.scrollTop > 0 });
    };
    column.addEventListener("scroll", onScroll, true);
    return () => column.removeEventListener("scroll", onScroll, true);
  }, []);

  return { columnRef, headerRef, scrolled: scroll.scrolled && scroll.path === pathname };
}
