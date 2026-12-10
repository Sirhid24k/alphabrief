import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ExplorerProvider } from "@/components/explorer/explorer-context";
import { HeroSearch } from "@/components/explorer/hero-search";
import { SubnetTable } from "@/components/explorer/subnet-table";
import { iconProps } from "@/components/icon";
import { CountUp } from "@/components/motion/count-up";
import { Headline } from "@/components/motion/headline";
import { Reveal } from "@/components/motion/reveal";
import { Notice } from "@/components/notice";
import { loadExplorer } from "@/lib/data/queries";
import { asSentence, formatCount, formatDateTime, formatPercent } from "@/lib/format";

/** Rebuilt from the database at most every 10 minutes; in between it is served as a static page. */
export const revalidate = 600;

/** The explorer: every Bittensor subnet with its latest figures, and the way in to a brief. */
export default async function HomePage() {
  const loaded = await loadExplorer();
  const rows = loaded.status === "ok" ? loaded.data.rows : [];
  const summary = loaded.status === "ok" ? loaded.data.summary : null;

  return (
    <ExplorerProvider rows={rows}>
      <section className="hero">
        <div className="wrap">
          <div className="hero-duo">
            <div>
              <p className="label mb-6">Bittensor dTAO · Subnet due diligence</p>
              <Headline as="h1" lead="Due diligence for Bittensor subnets." turn="With receipts." />
              <HeroSearch />
            </div>

            {summary && summary.subnets > 0 && (
              <Reveal delay={2}>
                <div className="stats two">
                  <div>
                    <div className="v">
                      <CountUp value={formatCount(summary.subnets)} />
                    </div>
                    <div className="k">Subnets tracked</div>
                  </div>
                  <div>
                    <div className="v">
                      <CountUp value={formatPercent(summary.top10EmissionShare, 1)} />
                    </div>
                    <div className="k">Emission to the top 10</div>
                  </div>
                  <div>
                    <div className="v">
                      <CountUp value={formatCount(summary.netOutflow24h)} />
                    </div>
                    <div className="k">
                      Net outflow, 24h
                      <small>of {formatCount(summary.netFlowKnown)} pools measured</small>
                    </div>
                  </div>
                  <div>
                    <div className="v">
                      <CountUp value={formatCount(summary.registeredLast30d)} />
                    </div>
                    <div className="k">
                      Registered in 30 days
                      <small>new, or a reused netuid</small>
                    </div>
                  </div>
                </div>
                <p className="cta-note mt-4 mb-0">Taostats snapshot · {formatDateTime(summary.asOf)}</p>
              </Reveal>
            )}
          </div>
        </div>

        {/* The table is the hero's evidence, so it follows in the same section with no second
            headline: an explorer should show its rows on the first screen. */}
        <div id="subnets" className="wrap scroll-mt-[calc(var(--header)+16px)] pb-[var(--sec-tight)]">
          <h2 className="sr-only">All subnets</h2>

          {loaded.status === "unavailable" ? (
            <Notice title="Subnet data is unavailable right now." tone="danger">
              The database could not be read, so there is no table to show. {asSentence(loaded.reason)} This page tries again
              within 10 minutes.
            </Notice>
          ) : rows.length === 0 ? (
            <div className="card empty">
              <h3>No subnets stored yet.</h3>
              <p>The daily ingest has not written its first snapshot. Once it runs, every subnet is listed here.</p>
            </div>
          ) : (
            <>
              {/* The boundary never shows a fallback: the table is in the HTML. It is here so React
                  hydrates the 137 rows after the rest of the page and in small slices, which keeps
                  the main thread free while the page becomes interactive. */}
              <Suspense>
                <SubnetTable />
              </Suspense>
              <div className="table-note">
                <span>
                  <span className="flag-dot" aria-hidden="true" />A flag: a measured change worth reading. Open the
                  subnet for the figure.
                </span>
                <span>Category is matched from each subnet&apos;s own on-chain description.</span>
                <Link className="link-arrow ml-auto font-sans" href="/how-it-works">
                  How a brief is built
                  <ArrowRight {...iconProps} className="ic" />
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </ExplorerProvider>
  );
}
