"use client";

import { RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { iconProps } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";

/**
 * The last line of defence for any page. Data failures do not land here: pages
 * render with a notice naming what is missing. This catches a bug in rendering
 * itself, says so plainly, and offers the two ways out.
 */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="page-hero border-b-0">
      <div className="wrap">
        <p className="label mb-6">Something broke</p>
        <h1>
          This page failed. <em>Try it again.</em>
        </h1>
        <p className="muted mb-9 max-w-[52ch]">
          The page hit an error while it was being drawn. Trying again usually clears it.
          {error.digest ? ` If it does not, quote the reference ${error.digest} in a GitHub issue.` : ""}
        </p>
        <div className="cta-row">
          <button type="button" className={buttonVariants()} onClick={reset}>
            Try again
            <RotateCw {...iconProps} />
          </button>
          <Link className={buttonVariants({ variant: "ghost" })} href="/">
            Open the explorer
          </Link>
        </div>
      </div>
    </section>
  );
}
