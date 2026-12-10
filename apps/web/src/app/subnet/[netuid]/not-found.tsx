import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { iconProps } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Subnet not found" };

/** A netuid that is not a number, or that no stored subnet has. */
export default function SubnetNotFound() {
  return (
    <section className="page-hero border-b-0">
      <div className="wrap">
        <p className="label mb-6">Error 404</p>
        <h1>
          No such subnet. <em>Not in our records.</em>
        </h1>
        <p className="muted mb-9 max-w-[52ch]">
          A subnet is found by its netuid, a whole number such as 64. If it was registered in the last day, it
          appears here after the next daily ingest.
        </p>
        <div className="cta-row">
          <Link className={buttonVariants()} href="/">
            Open the explorer
            <ArrowRight {...iconProps} className="ic" />
          </Link>
        </div>
      </div>
    </section>
  );
}
