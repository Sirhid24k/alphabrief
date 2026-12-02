"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { iconProps } from "@/components/icon";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Sticky header. Opaque at the top of the page; after 8px of scroll it gains a
 * hairline and a blurred, translucent background.
 *
 * The primary nav and the mobile sheet arrive with the first real destinations
 * (Session 04). Their styles are already in components.css.
 */
export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("site", scrolled && "scrolled")}>
      <div className="wrap bar justify-between">
        <Link className="brand" href="/" aria-label={`${site.name} home`}>
          <BrandMark />
          {site.name}
        </Link>
        <div className="header-actions">
          <a
            className={buttonVariants({ variant: "ghost", size: "header" })}
            href={site.repoUrl}
            rel="noreferrer"
          >
            GitHub
            <ArrowUpRight {...iconProps} className="ic" />
          </a>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
