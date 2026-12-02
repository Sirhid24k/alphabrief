import { ArrowUpRight } from "lucide-react";

import { iconProps } from "@/components/icon";
import { Headline } from "@/components/motion/headline";
import { Reveal } from "@/components/motion/reveal";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

/** Placeholder home page. The subnet explorer replaces it in Session 04. */
export default function HomePage() {
  return (
    <section className="page-hero border-b-0">
      <div className="wrap">
        <Reveal as="p" className="label mb-6">
          Bittensor dTAO · Subnet due diligence
        </Reveal>
        <Headline as="h1" lead="Due diligence for Bittensor subnets." turn="With receipts." />
        <Reveal as="p" delay={3} className="muted mb-9 max-w-[58ch]">
          AlphaBrief turns a subnet into a cited brief: on-chain facts, the team&apos;s claims
          checked against evidence, social momentum and builder activity. The explorer is in
          active development.
        </Reveal>
        <Reveal delay={4} className="cta-row">
          <a className={buttonVariants({ variant: "ghost" })} href={site.repoUrl} rel="noreferrer">
            Follow the build
            <ArrowUpRight {...iconProps} className="ic" />
          </a>
        </Reveal>
      </div>
    </section>
  );
}
