import Link from "next/link";
import type { CSSProperties } from "react";

import { BrandMark } from "@/components/brand-mark";
import { site } from "@/lib/site";
import { SUBNETS } from "@/lib/subnets/registry";

/**
 * Footer: brand, the four subnets AlphaBrief is built on, the giant wordmark and
 * the legal line. Each subnet carries its category hue as a dot; the same hue
 * marks that subnet's data everywhere else in the app. Each subnet links to
 * its section of /how-it-works.
 */
export function SiteFooter() {
  return (
    <footer className="site">
      <div className="wrap">
        <div className="foot-top">
          <div>
            <Link className="brand" href="/" aria-label={`${site.name} home`}>
              <BrandMark />
              {site.name}
            </Link>
            <p className="mt-4 max-w-[30ch]">{site.tagline}</p>
          </div>
          <div>
            <p className="label mb-6">Built on Bittensor</p>
            {/* Four items, so 4 across on desktop and 2 x 2 below it, where the system's
                default (5 across, then 3) would leave one subnet alone on a row. */}
            <ul className="foot-grid list-none p-0 min-[601px]:max-[1101px]:grid-cols-2 min-[1101px]:grid-cols-4">
              {SUBNETS.map((subnet, index) => (
                <li key={subnet.key}>
                  {/* Each badge opens that subnet's job on the How it works page. */}
                  <Link className="block" href={`/how-it-works#sn${subnet.netuid}`}>
                    <h4 className="flex items-center gap-2">
                      <span
                        className="dot"
                        style={{ "--c": `var(--cat-${index + 1})` } as CSSProperties}
                      />
                      {subnet.name} SN{subnet.netuid}
                    </h4>
                    {subnet.role}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        {/* Capped at 262px, not the system's 270px: "AlphaBrief" is one letter longer than the
            wordmark the scale was drawn for, and at 270px it overhangs the column by 15px. */}
        <div className="foot-giant text-[length:clamp(64px,18.5vw,262px)]" aria-hidden="true">
          {site.name}
          <span className="dot" />
        </div>
        <div className="foot-legal">
          <span>{site.disclaimer}. Briefs summarise public evidence and are not recommendations.</span>
          <span className="mono">
            <Link href="/how-it-works">How it works</Link> · MIT licensed ·{" "}
            <a href={site.repoUrl} rel="noreferrer">
              Source
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
