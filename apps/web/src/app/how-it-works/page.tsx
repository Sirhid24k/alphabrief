import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";

import { iconProps } from "@/components/icon";
import { Headline } from "@/components/motion/headline";
import { Reveal } from "@/components/motion/reveal";
import { Steps, type Step } from "@/components/motion/steps";
import { Notice } from "@/components/notice";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";
import { SUBNETS } from "@/lib/subnets/registry";

export const metadata: Metadata = {
  title: "How it works",
  description: `How an AlphaBrief is built: on-chain figures, a team's claims checked against evidence, and a receipt for every report. Four Bittensor subnets, one job each. ${site.disclaimer}.`,
};

const STEPS: readonly Step[] = [
  {
    title: "Measure the subnet.",
    body: "Daily figures for every subnet, cross-checked against a direct read of the chain.",
  },
  {
    title: "Find the claims.",
    body: "What the team says in public, and the pages and posts that confirm or contradict it.",
  },
  {
    title: "Weigh each claim.",
    body: "Verified, contradicted or unverified. Every row links to its source.",
  },
  {
    title: "Keep the receipt.",
    body: "The report and its evidence are stored by hash, so anyone can check them later.",
  },
];

/**
 * A stub of the page that will explain the product in full. It states only
 * what is true today: the explorer and the chain cross-check work, and the
 * four subnets below are the plan for the brief, not yet wired in.
 */
export default function HowItWorksPage() {
  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <nav aria-label="Breadcrumb">
            <ol className="crumbs">
              <li>
                <Link href="/">Explorer</Link>
              </li>
              <li aria-current="page">How it works</li>
            </ol>
          </nav>
          <Headline as="h1" lead="Claims meet evidence." turn="In four steps." />
          <p className="lede mb-9">
            A brief checks what a subnet&apos;s team says against what can be found and measured, and keeps a
            receipt of everything it used.
          </p>
          <Notice title="The brief is in development.">
            The explorer and the chain cross-check on each subnet page work today. The steps and the four subnets
            below describe how the brief is being built; none of the four is wired in yet.
          </Notice>
        </div>
      </section>

      <section className="sec">
        <div className="wrap">
          <div className="sec-head">
            <Headline lead="One brief." turn="Four steps." />
          </div>
          <Steps steps={STEPS} />
        </div>
      </section>

      <section className="sec line">
        <div className="wrap">
          <div className="sec-head">
            <Headline lead="Four subnets." turn="One job each." />
          </div>
          <div className="grid-2">
            {SUBNETS.map((subnet, index) => (
              <Reveal key={subnet.key} delay={index}>
                <article id={`sn${subnet.netuid}`} className="card job h-full">
                  <p className="label m-0">{subnet.role}</p>
                  <h3>
                    <span className="dot" style={{ "--c": `var(--cat-${index + 1})` } as CSSProperties} />
                    {subnet.name}
                    <span className="chip">SN{subnet.netuid}</span>
                  </h3>
                  <p>{subnet.job}</p>
                  <p className="cta-note mt-auto">Status: planned for the brief, not wired in yet.</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="sec line">
        <div className="wrap">
          <div className="sec-head">
            <Headline lead="Three more sources." turn="Not subnets." />
          </div>
          <ul className="cols">
            <li>Taostats supplies the daily figures for every subnet.</li>
            <li>A Finney node, read directly, checks those figures.</li>
            <li>GitHub will show what the builders ship.</li>
          </ul>
          <div className="cta-row mt-[clamp(40px,6vw,72px)]">
            <Link className={buttonVariants()} href="/">
              Open the explorer
              <ArrowRight {...iconProps} className="ic" />
            </Link>
            <a className={buttonVariants({ variant: "ghost" })} href={site.repoUrl} rel="noreferrer">
              Read the source
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
