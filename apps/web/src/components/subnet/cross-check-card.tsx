"use client";

import { Check, Minus, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Notice } from "@/components/notice";
import type { ChainCheckPayload } from "@/lib/data/chain-check";
import type { CheckStatus } from "@/lib/data/cross-check";
import { asSentence, EMPTY, formatCount, formatDateTime, formatPercent, shortAddress } from "@/lib/format";

/** The chain service sleeps when idle and takes about a minute to wake: ask again a few times before giving up. */
const AUTO_RETRIES = 3;
const RETRY_AFTER_MS = 20_000;

type State =
  | { phase: "loading" }
  | { phase: "ready"; payload: ChainCheckPayload }
  /** The request to our own API failed, which is different from the chain being unavailable. */
  | { phase: "failed"; reason: string };

const BADGE: Record<CheckStatus, { label: string; className: string }> = {
  match: { label: "Match", className: "badge match" },
  mismatch: { label: "Mismatch", className: "badge mismatch" },
  unavailable: { label: "Unavailable", className: "badge" },
};

const HEADLINE: Record<CheckStatus, string> = {
  match: "Taostats and the chain agree.",
  mismatch: "Taostats and the chain disagree.",
  unavailable: "Nothing to compare yet.",
};

function Verdict({ status }: { status: CheckStatus }) {
  const Icon = status === "match" ? Check : status === "mismatch" ? X : Minus;
  const text = status === "match" ? "Match" : status === "mismatch" ? "Mismatch" : "Not compared";
  return (
    <span className={`verdict ${status}`}>
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}

function Address({ value }: { value: string | null | undefined }) {
  if (!value) return <>{EMPTY}</>;
  return <span title={value}>{shortAddress(value, 5)}</span>;
}

function index(value: number | null): string {
  return value === null ? EMPTY : value.toFixed(3);
}

/**
 * Chain cross-check: the counts Taostats reported beside the same counts read
 * straight from a Finney node, with a match or mismatch verdict, and the
 * concentration figures only the chain read gives.
 *
 * It loads after the page is on screen. The chain service runs on a free host
 * that sleeps, so "unavailable" is an expected state: the card says why, keeps
 * the Taostats figures visible, and asks again by itself a few times.
 */
export function CrossCheckCard({ netuid }: { netuid: number }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);

    fetch(`/api/subnets/${netuid}/chain`, { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error(`The cross-check service answered HTTP ${response.status}.`);
        return (await response.json()) as ChainCheckPayload;
      })
      .then((payload) => {
        setState({ phase: "ready", payload });
        setBusy(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ phase: "failed", reason: error instanceof Error ? error.message : "The request failed." });
        setBusy(false);
      });

    return () => controller.abort();
  }, [netuid, attempt]);

  const chainDown = state.phase === "ready" && state.payload.chain.status === "unavailable";
  const willRetry = chainDown && attempt < AUTO_RETRIES;

  useEffect(() => {
    if (!willRetry || busy) return;
    const timer = window.setTimeout(() => setAttempt((count) => count + 1), RETRY_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [willRetry, busy]);

  const overall: CheckStatus | null = state.phase === "ready" ? state.payload.check.overall : null;
  const retry = (
    <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => setAttempt((count) => count + 1)}>
      {busy ? "Checking" : "Check again"}
    </button>
  );

  return (
    <div className="card" aria-busy={busy}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="label m-0">Chain cross-check</p>
        {overall ? (
          <span className={BADGE[overall].className}>{BADGE[overall].label}</span>
        ) : state.phase === "loading" ? (
          <span className="skeleton round h-[30px] w-[92px]" aria-hidden="true" />
        ) : (
          <span className="badge">Unavailable</span>
        )}
      </div>

      {/* Shown only when scripts do not run: the head script that adds `js` to <html> never ran. */}
      <p className="no-js-only muted">
        The cross-check reads the chain when this page opens, which needs JavaScript. The figures above come from
        Taostats alone.
      </p>

      {state.phase === "loading" && (
        <div role="status" className="js-only">
          <span className="sr-only">Reading the chain.</span>
          <span className="skeleton mb-5 h-[24px] w-[70%]" aria-hidden="true" />
          {[0, 1, 2, 3, 4].map((row) => (
            <span key={row} className="skeleton mb-3 h-[18px] w-full" aria-hidden="true" />
          ))}
        </div>
      )}

      {state.phase === "failed" && (
        <>
          <Notice title="The cross-check could not be loaded." tone="danger">
            {asSentence(state.reason)} The figures above come from Taostats alone.
          </Notice>
          <div className="mt-4">{retry}</div>
        </>
      )}

      {state.phase === "ready" && <Result payload={state.payload} willRetry={willRetry} retry={retry} />}
    </div>
  );
}

function Result({ payload, willRetry, retry }: { payload: ChainCheckPayload; willRetry: boolean; retry: ReactNode }) {
  const { taostats, chain, check } = payload;
  const summary = chain.status === "ok" ? chain.data : null;

  return (
    <>
      <h3 className="mb-4 text-[clamp(22px,2.2vw,28px)] leading-[1.1] tracking-[-.04em]">
        {chain.status === "unavailable" ? "The chain could not be read." : HEADLINE[check.overall]}
      </h3>

      {chain.status !== "ok" && (
        <div className="mb-5">
          <Notice title={chain.status === "unavailable" ? "Chain read unavailable" : "Not found on chain"}>
            {asSentence(chain.reason)}
            {willRetry ? " Checking again by itself in 20 seconds." : ""}
          </Notice>
          {chain.status === "unavailable" && <div className="mt-4">{retry}</div>}
        </div>
      )}

      <table className="check">
        <caption className="sr-only">The same three facts from Taostats and from the chain, side by side.</caption>
        <thead>
          <tr>
            <th scope="col">Figure</th>
            <th scope="col">Taostats</th>
            <th scope="col">Chain</th>
            <th scope="col" className="c-verdict">
              Verdict
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Validators</th>
            <td>{formatCount(taostats?.validators)}</td>
            <td>{formatCount(summary?.validators)}</td>
            <td className="c-verdict">
              <Verdict status={check.validators} />
            </td>
          </tr>
          <tr>
            <th scope="row">Miners</th>
            <td>{formatCount(taostats?.miners)}</td>
            <td>{formatCount(summary?.miners)}</td>
            <td className="c-verdict">
              <Verdict status={check.miners} />
            </td>
          </tr>
          <tr>
            <th scope="row">Owner</th>
            <td>
              <Address value={taostats?.owner} />
            </td>
            <td>
              <Address value={summary?.owner} />
            </td>
            <td className="c-verdict">
              <Verdict status={check.owner} />
            </td>
          </tr>
        </tbody>
      </table>

      {payload.caveat && <p className="muted mt-3 mb-0 text-[14.5px]">{payload.caveat}</p>}

      {summary && (
        <>
          <p className="label mt-7 mb-1">Concentration · chain only</p>
          <dl className="kv">
            <div>
              <dt>Stake weight held by the top 10 validators</dt>
              <dd>{formatPercent(summary.top10_validator_stake_share, 1)}</dd>
            </div>
            <div>
              <dt>Validator stake HHI</dt>
              <dd>{index(summary.hhi_stake)}</dd>
            </div>
            <div>
              <dt>Miner incentive HHI</dt>
              <dd>{index(summary.hhi_incentive)}</dd>
            </div>
            <div>
              <dt>Miner incentive HHI, by owner key</dt>
              <dd>{index(summary.hhi_incentive_by_coldkey)}</dd>
            </div>
          </dl>
          {payload.flags.length > 0 && (
            <ul className="chips roomy mt-4 mb-0 list-none p-0">
              {payload.flags.map((flag) => (
                <li key={flag.key} className="chip flag" title={flag.detail}>
                  {flag.label}
                </li>
              ))}
            </ul>
          )}
          <p className="cta-note mt-4 mb-0">
            HHI runs from 0 (spread evenly) to 1 (one holder). Above 0.25 counts as highly concentrated.
          </p>
        </>
      )}

      <p className="cta-note mt-4 mb-0">
        Taostats: {taostats?.takenAt ? formatDateTime(taostats.takenAt) : "no stored counts"}
        {summary ? ` · Chain: block ${formatCount(summary.block)} on ${summary.network}` : ""}
      </p>
    </>
  );
}
