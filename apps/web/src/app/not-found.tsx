import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { iconProps } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="page-hero border-b-0">
      <div className="wrap">
        <p className="label mb-6">Error 404</p>
        <h1>
          Nothing here. <em>Try the explorer.</em>
        </h1>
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
