"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { iconProps } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Explorer" },
  { href: "/how-it-works", label: "How it works" },
] as const;

function isCurrent(pathname: string, href: string): boolean {
  // A subnet page is part of the explorer.
  return href === "/" ? pathname === "/" || pathname.startsWith("/subnet/") : pathname.startsWith(href);
}

/**
 * Sticky header. Opaque at the top of the page; after 8px of scroll it gains a
 * hairline and a blurred, translucent background.
 *
 * Below 961px the nav becomes a full-screen sheet behind the Menu pill. The
 * sheet locks page scroll, closes on Escape (returning focus to the pill), on
 * navigation, and when the window grows back past the breakpoint.
 *
 * There is no primary button here yet: the one primary action is "Generate
 * brief", and it joins the header when the report flow exists.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    const desktop = window.matchMedia("(min-width: 961px)");
    const onResize = () => {
      if (desktop.matches) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onResize);
    };
  }, [open]);

  return (
    <header className={cn("site", scrolled && "scrolled")}>
      <div className="wrap bar">
        <Link className="brand" href="/" aria-label={`${site.name} home`}>
          <BrandMark />
          {site.name}
        </Link>

        <nav id="primary-nav" className={cn("primary", open && "open")} aria-label="Primary">
          <ul className="nav-list">
            {NAV.map((item) => (
              <li key={item.href} className="nav-item">
                <Link
                  className="nav-direct"
                  href={item.href}
                  aria-current={isCurrent(pathname, item.href) ? "page" : undefined}
                  // The link to the page you are on does not navigate, so it has to close the sheet itself.
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="nav-mobile-cta">
            <a className={buttonVariants({ variant: "ghost" })} href={site.repoUrl} rel="noreferrer">
              GitHub
              <ArrowUpRight {...iconProps} className="ic" />
            </a>
          </div>
        </nav>

        <div className="header-actions">
          <a className={buttonVariants({ variant: "ghost", size: "header" })} href={site.repoUrl} rel="noreferrer">
            GitHub
            <ArrowUpRight {...iconProps} className="ic" />
          </a>
          <ThemeToggle />
          <button
            ref={menuButton}
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="primary-nav"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="menu-lines" aria-hidden="true" />
            <span className="menu-text">{open ? "Close" : "Menu"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
