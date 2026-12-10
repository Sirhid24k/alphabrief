import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type CSSProperties, type ReactNode } from "react";

import { Delta } from "@/components/delta";
import { iconProps } from "@/components/icon";
import { Headline } from "@/components/motion/headline";
import { Notice } from "@/components/notice";
import { CrossCheckCard } from "@/components/subnet/cross-check-card";
import { NetFlowChartCard, TrendChartCard } from "@/components/subnet/history-charts";
import type { SubnetDetail } from "@/lib/data/explorer";
import { loadSubnetDetail, parseNetuid } from "@/lib/data/queries";
import {
  asSentence,
  displayUrl,
  formatAge,
  formatAmount,
  formatCount,
  formatDate,
  formatDateTime,
  formatExact,
  formatPercent,
  formatSignedAmount,
  shortAddress,
} from "@/lib/format";
import { site } from "@/lib/site";

/** Rebuilt from the database at most every 10 minutes. */
export const revalidate = 600;

/** No page is built ahead of time; each subnet's page is built on its first visit and then cached. */
export function generateStaticParams(): Array<{ netuid: string }> {
  return [];
}

interface PageProps {
  params: Promise<{ netuid: string }>;
}

/** One read per request, shared by the metadata and the page. */
const getDetail = cache((netuid: number) => loadSubnetDetail(netuid));

function titleOf(netuid: number, name: string | null | undefined): string {
  return name ? `SN${netuid} ${name}` : `Subnet ${netuid}`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const netuid = parseNetuid((await params).netuid);
  if (netuid === null) return { title: "Subnet not found" };

  const loaded = await getDetail(netuid);
  if (loaded.status === "ok" && loaded.data === null) return { title: "Subnet not found" };
  const detail = loaded.status === "ok" ? loaded.data : null;
  const title = titleOf(netuid, detail?.subnet.name);
  return {
    title,
    description: `${title} on Bittensor: emission share, net flow, alpha market cap and validators, with a cross-check against the chain. ${site.disclaimer}.`,
  };
}

export default async function SubnetPage({ params }: PageProps) {
  const netuid = parseNetuid((await params).netuid);
  if (netuid === null) notFound();

  const loaded = await getDetail(netuid);
  if (loaded.status === "ok" && loaded.data === null) notFound();
  const detail = loaded.status === "ok" ? loaded.data : null;

  const name = detail?.subnet.name ?? null;

  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <nav aria-label="Breadcrumb">
            <ol className="crumbs">
              <li>
                <Link href="/">Explorer</Link>
              </li>
              <li aria-current="page">SN{netuid}</li>
            </ol>
          </nav>

          <Headline
            as="h1"
            lead={name ? `${name}.` : `Subnet ${netuid}.`}
            turn={name ? `Subnet ${netuid}.` : detail ? "No name on chain." : undefined}
          />

          {detail?.description && <p className="lede mb-8">{detail.description}</p>}
          {detail && <SubnetMeta detail={detail} />}

          {detail && detail.flags.length > 0 && (
            <ul className="chips roomy mb-9 list-none p-0" aria-label="Flags">
              {detail.flags.map((flag) => (
                <li key={flag.key} className="chip flag" title={flag.detail}>
                  {flag.label}
                </li>
              ))}
            </ul>
          )}

          <div className="cta-row">
            {/* Wired to the report flow in a later session. Until then it cannot be pressed, and says why. */}
            <button type="button" className="btn" disabled aria-describedby="brief-note">
              Generate brief
              <ArrowRight {...iconProps} className="ic" />
            </button>
            <span id="brief-note" className="cta-note">
              Briefs are not live yet. This page shows what is measured today.
            </span>
          </div>
        </div>
      </section>

      {loaded.status === "unavailable" && (
        <section className="sec tight">
          <div className="wrap">
            <Notice title="Stored figures for this subnet are unavailable right now." tone="danger">
              The database could not be read, so the Taostats figures and charts are missing. {asSentence(loaded.reason)} The
              chain cross-check below reads the chain directly and still works.
            </Notice>
          </div>
        </section>
      )}

      {detail && (
        <>
          <section className="sec tight">
            <div className="wrap">
              <div className="sec-head">
                <Headline lead="Latest figures." turn="Read from Taostats." />
                <p className="count m-0">
                  {detail.asOf ? `Snapshot · ${formatDateTime(detail.asOf)}` : "No snapshot stored yet"}
                </p>
              </div>
              {detail.latest ? (
                <Metrics detail={detail} />
              ) : (
                <div className="card empty">
                  <h3>No figures yet.</h3>
                  <p>
                    This subnet is registered, but the daily ingest has not stored a snapshot of it since its
                    registration.
                  </p>
                </div>
              )}
            </div>
          </section>

          {detail.daily.length > 0 && (
            <section className="sec tight line">
              <div className="wrap">
                <div className="sec-head">
                  <Headline lead="Thirty days." turn="One point a day." />
                  <p className="count m-0">
                    {formatDate(detail.daily[0].date)} to {formatDate(detail.daily[detail.daily.length - 1].date)}
                  </p>
                </div>
                <div className="grid-2">
                  <TrendChartCard daily={detail.daily} />
                  <NetFlowChartCard daily={detail.daily} />
                </div>
              </div>
            </section>
          )}
        </>
      )}

      <section className="sec tight line">
        <div className="wrap">
          <div className="duo items-start" style={{ "--a": ".8fr", "--b": "1.2fr" } as CSSProperties}>
            <div>
              <Headline lead="Two sources." turn="One chain." className="mb-6" />
              <p className="muted mb-6 max-w-[44ch]">
                Taostats indexes the chain into its own database. AlphaBrief also asks a Finney node directly. When
                the two agree, a figure can be stated with more confidence. When they do not, the page says so.
              </p>
              <Link className="link-arrow" href="/how-it-works">
                How a brief is built
                <ArrowRight {...iconProps} className="ic" />
              </Link>
            </div>
            <CrossCheckCard netuid={netuid} />
          </div>
        </div>
      </section>
    </>
  );
}

function SubnetMeta({ detail }: { detail: SubnetDetail }) {
  const { subnet } = detail;
  const links = [
    subnet.website && { href: subnet.website, label: displayUrl(subnet.website) },
    subnet.github_url && { href: subnet.github_url, label: "GitHub" },
    subnet.x_handle && { href: `https://x.com/${subnet.x_handle}`, label: `@${subnet.x_handle}` },
  ].filter((link): link is { href: string; label: string } => Boolean(link));

  return (
    <div className="meta-row mb-9">
      {subnet.symbol && (
        <span className="chip">
          Symbol <b>{subnet.symbol}</b>
        </span>
      )}
      {detail.category && (
        <span className="chip">
          Category <b>{detail.category}</b>
        </span>
      )}
      {subnet.registered_at && (
        <span className="chip">
          Registered <b>{formatDate(subnet.registered_at)}</b>
        </span>
      )}
      {subnet.owner_ss58 && (
        <span className="chip" title={subnet.owner_ss58}>
          Owner <b>{shortAddress(subnet.owner_ss58)}</b>
        </span>
      )}
      {links.map((link) => (
        <a key={link.href} className="chip" href={link.href} target="_blank" rel="noreferrer noopener">
          <b>{link.label}</b>
          <ArrowUpRight size={13} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      ))}
    </div>
  );
}

function Metric({
  label,
  value,
  unit,
  title,
  children,
}: {
  label: string;
  value: string;
  unit?: string;
  title?: string;
  children?: ReactNode;
}) {
  return (
    <div className="card metric">
      <p className="label m-0">{label}</p>
      <div className="v" title={title}>
        {value}
        {unit && <span className="unit">{unit}</span>}
      </div>
      <div className="sub">{children}</div>
    </div>
  );
}

function Metrics({ detail }: { detail: SubnetDetail }) {
  const latest = detail.latest;
  if (!latest) return null;
  const exact = (value: number | null) => (value === null ? undefined : `${formatExact(value, 4)} TAO`);

  return (
    <div className="grid-4 keep-2">
      <Metric label="Emission share" value={formatPercent(latest.emissionShare)}>
        <Delta value={detail.change7d.emissionShare} period="over 7 days" /> 7d
      </Metric>
      <Metric
        label="Net flow 24h"
        value={formatSignedAmount(latest.netFlowTao24h)}
        unit={latest.netFlowTao24h === null ? undefined : "TAO"}
        title={exact(latest.netFlowTao24h)}
      >
        Bought minus sold
      </Metric>
      <Metric
        label="Alpha market cap"
        value={formatAmount(latest.marketCapTao)}
        unit={latest.marketCapTao === null ? undefined : "TAO"}
        title={exact(latest.marketCapTao)}
      >
        <Delta value={detail.change7d.marketCapTao} period="over 7 days" /> 7d
      </Metric>
      <Metric
        label="Alpha price"
        value={formatAmount(latest.alphaPriceTao)}
        unit={latest.alphaPriceTao === null ? undefined : "TAO"}
        title={latest.alphaPriceTao === null ? undefined : `${formatExact(latest.alphaPriceTao, 9)} TAO`}
      >
        <Delta value={detail.change7d.alphaPriceTao} period="over 7 days" /> 7d
      </Metric>
      <Metric
        label="TAO in pool"
        value={formatAmount(latest.taoInPool)}
        unit={latest.taoInPool === null ? undefined : "TAO"}
        title={exact(latest.taoInPool)}
      >
        <Delta value={detail.change7d.taoInPool} period="over 7 days" /> 7d
      </Metric>
      <Metric label="Validators" value={formatCount(latest.validators)}>
        Earning dividends
      </Metric>
      <Metric label="Miners" value={formatCount(latest.miners)}>
        Earning incentive
      </Metric>
      <Metric label="Age" value={formatAge(detail.ageDays)}>
        Since {formatDate(detail.subnet.registered_at)}
      </Metric>
    </div>
  );
}
