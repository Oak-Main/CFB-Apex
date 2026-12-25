import type { PortalCycle } from "@/lib/types";
import { formatDataDate } from "./data-board-primitives";

const NCAA_TRANSFER_URL = "https://www.ncaa.org/eligibility-center/transfer-rules-and-eligibility/";
const NCAA_UTEP_URL = "https://www.ncaa.org/news/tampering-violations-occurred-in-utep-football-program/";

function dateParts(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
  const [month, rest] = parts.split(" ");
  return { month, day: rest.replace(",", ""), year: parts.split(", ")[1] };
}

/** "January 2–16, 2026" for dates in one month, "December 5, 2026 – January 13, 2027" otherwise. */
function longRange(opens: string, closes: string) {
  const a = dateParts(opens);
  const b = dateParts(closes);
  return a.month === b.month && a.year === b.year
    ? `${a.month} ${a.day}–${b.day}, ${b.year}`
    : `${a.month} ${a.day}, ${a.year} – ${b.month} ${b.day}, ${b.year}`;
}

/**
 * Explanatory copy under the transfer board. `current` describes the cycle at
 * /transfer-portal; `archive` describes an earlier cycle at /transfer-portal/<id>
 * and keeps that compilation's own window table.
 */
export function TransferPortalGuide({ cycle, variant }: { cycle: PortalCycle; variant: "current" | "archive" }) {
  const archive = variant === "archive";
  const opens = dateParts(cycle.opens);
  const closes = dateParts(cycle.closes);
  return (
    <>
      <section className="apex-container db-section" id="portal-guide" aria-labelledby="portal-guide-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">CFB transfers, explained</span>
            <h2 id="portal-guide-title" className="font-display">
              What is the college football transfer portal?
            </h2>
          </div>
          <p>The process behind a player’s move from one college program to another.</p>
        </div>
        <p>
          The college football transfer portal is the roster-movement process behind a player changing programs.
          On CFB Apex, each transfer record names the player, position, origin, destination, status, status date and
          source confidence. The board covers verified FBS-to-FBS movement, kept by cycle, rather
          than rumors or inferred destinations.
        </p>
      </section>

      {archive ? (
        <section className="apex-container db-section db-section--table" aria-labelledby="portal-window-title">
          <div className="db-section-heading">
            <div>
              <span className="db-eyebrow">This dataset cycle</span>
              <h2 id="portal-window-title" className="font-display">
                {cycle.season} transfer portal window dates
              </h2>
            </div>
            <p>Dates stated by the existing {cycle.season}-cycle transfer compilation.</p>
          </div>
          <section className="db-table-wrap" tabIndex={0} aria-label={`${cycle.season} transfer portal cycle dates`}>
            <table className="db-table">
              <caption>
                Cycle and timing facts from the CFB Apex transfer dataset, compiled {formatDataDate(cycle.asOf)}.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Date or scope</th>
                  <th scope="col">What it means on this board</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">This dataset cycle</th>
                  <td>{cycle.label}</td>
                  <td>This archive is the site’s {cycle.season}-cycle FBS-to-FBS compilation.</td>
                </tr>
                <tr>
                  <th scope="row">Winter entry window</th>
                  <td><time dateTime={cycle.opens}>{opens.month} {opens.day}</time>–<time dateTime={cycle.closes}>{closes.month} {closes.day}, {closes.year}</time></td>
                  <td>The winter window identified in the dataset’s recorded scope.</td>
                </tr>
                <tr>
                  <th scope="row">Championship extra window</th>
                  <td>Not separately dated in the dataset</td>
                  <td>The compilation notes this additional window without supplying dates, so none are inferred.</td>
                </tr>
                <tr>
                  <th scope="row">Season context</th>
                  <td><time dateTime="2026-09-05">September 5, 2026</time></td>
                  <td>The dataset identifies this as the start of Week 1 of the 2026 season.</td>
                </tr>
                <tr>
                  <th scope="row">Dataset compiled</th>
                  <td><time dateTime={cycle.asOf}>{formatDataDate(cycle.asOf)}</time></td>
                  <td>The compilation date attached to these records.</td>
                </tr>
              </tbody>
            </table>
          </section>
          <p>
            These dates describe the CFB Apex ledger compiled on {formatDataDate(cycle.asOf)}. The NCAA publishes a
            separate entry window for FBS football, stated on the <a href="/transfer-portal">current tracker</a>.
          </p>
        </section>
      ) : (
        <section className="apex-container db-section" aria-labelledby="portal-2027-title">
          <div className="db-section-heading">
            <div>
              <span className="db-eyebrow">
                Official NCAA guidance{cycle.windowChecked ? ` · Checked ${formatDataDate(cycle.windowChecked)}` : ""}
              </span>
              <h2 id="portal-2027-title" className="font-display">{cycle.season} FBS transfer window and recruiting contact</h2>
            </div>
          </div>
          <p>
            The NCAA lists the standard FBS transfer notification window as{" "}
            <time dateTime={cycle.opens}>{opens.month} {opens.day}</time>–
            <time dateTime={cycle.closes}>{closes.day}, {closes.year}</time>.
            Limited exceptions may apply. Players should confirm individual eligibility and timing with their school compliance office.
            {" "}<a href={NCAA_TRANSFER_URL}>Official NCAA transfer window</a>.
          </p>
          <p>
            In its December 18 UTEP football decision, the NCAA found impermissible recruiting conversations with a prospective transfer and the player’s agent before the player entered the portal.
            Portal entry and permissible recruiting contact are distinct requirements. The decision concerns prior contact and does not change the published FBS entry dates.
            {" "}<a href={NCAA_UTEP_URL}>NCAA infractions decision</a>.
          </p>
        </section>
      )}

      <section className="apex-container db-section" aria-labelledby="portal-inclusion-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">Who appears in the ledger</span>
            <h2 id="portal-inclusion-title" className="font-display">
              Which CFB transfers are included?
            </h2>
          </div>
          <p>{archive ? "A verified working subset, with explicit inclusion and exclusion rules." : "Only records that meet the source rule."}</p>
        </div>
        {archive ? (
          <>
            <ul>
              <li>Players who entered during the recorded 2025–26 winter window and announced or completed an FBS destination.</li>
              <li>Publicly reported graduate and summer or fall 2026 FBS-to-FBS completions included in the compilation.</li>
              <li>Player, position, origin, destination, status, event date and confidence fields retained for review.</li>
            </ul>
            <p>
              FCS, Division II, Division III, NAIA, junior-college and high-school origins are outside this dataset’s scope.
              Available or unsigned portal players are omitted unless a destination was announced. A blank or open destination
              is never filled by inference.
            </p>
          </>
        ) : (
          <>
            <ul>
              <li>FBS players whose step is confirmed by two independent published sources, or by one official school, conference or NCAA source.</li>
              <li>Four statuses, kept apart: said they plan to enter, entered the portal, committed, enrolled.</li>
              <li>A player who said they plan to enter is listed apart and is never counted as entered.</li>
            </ul>
            <p>
              One data feed counts as one source and never publishes a record on its own. Destinations are never inferred,
              and no rating or snap count appears unless a cited source published it.
            </p>
          </>
        )}
      </section>

      <section className="apex-container db-section" aria-labelledby="portal-board-guide-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">Use the board</span>
            <h2 id="portal-board-guide-title" className="font-display">
              How to read CFB Apex transfer records
            </h2>
          </div>
          <p>Filter first, then inspect the movement and its source context.</p>
        </div>
        <ol>
          <li><strong>Filter by program, conference, position or status, or search a player.</strong> The result count shows how many records remain.</li>
          <li><strong>Read origin and destination together.</strong> Team names link to program pages; an open destination stays open.</li>
          <li><strong>Check status and status date.</strong> They describe the recorded step and the date of that step, not a new update today.</li>
          <li><strong>Review the source.</strong> {archive ? "Expand a note where present for the source context attached to the row." : "Each record links the sources that confirm it."}</li>
        </ol>
        <p><a href="#portal-table">Go to the {archive ? "complete player-movement ledger" : "portal records"}</a></p>
      </section>

      <section className="apex-container db-section" aria-labelledby="portal-limits-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">Coverage limits</span>
            <h2 id="portal-limits-title" className="font-display">
              What this transfer board does not claim
            </h2>
          </div>
          <p>Known boundaries are part of the record.</p>
        </div>
        {archive ? (
          <p>
            The ledger is not a full census of every college football transfer. It is a verified working subset emphasizing
            Power 4 incoming classes plus selected Group of 5 and late-cycle additions. It does not infer destinations,
            include NIL speculation, or describe its {formatDataDate(cycle.asOf)} compilation as live present-day movement.
          </p>
        ) : (
          <p>
            The board is not a live feed and does not list every player in the portal. It does not infer destinations,
            include NIL speculation, or describe a rumor as a move. A record appears when its sources are opened and cited,
            and it carries the date of that check.
          </p>
        )}
      </section>

      <section className="apex-container db-section" aria-labelledby="portal-faq-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">Quick answers</span>
            <h2 id="portal-faq-title" className="font-display">
              Transfer portal FAQ
            </h2>
          </div>
        </div>
        {archive ? (
          <>
            <details>
              <summary><strong>What does “CFB transfers” mean on this page?</strong></summary>
              <p>Verified FBS-to-FBS player movement included in the CFB Apex {cycle.season}-cycle compilation.</p>
            </details>
            <details>
              <summary><strong>What were this dataset’s winter portal dates?</strong></summary>
              <p>{longRange(cycle.opens, cycle.closes)}. The dataset also notes a championship extra window without giving separate dates.</p>
            </details>
            <details>
              <summary><strong>Does the board list every player in the portal?</strong></summary>
              <p>No. It is a verified working subset, and available or unsigned players are omitted unless a destination was announced.</p>
            </details>
            <details>
              <summary><strong>Are 2027 transfer portal dates published here?</strong></summary>
              <p>The NCAA lists January 4–13, 2027 as the standard FBS entry window. Limited exceptions may apply. <a href={NCAA_TRANSFER_URL}>Official dates</a>.</p>
            </details>
          </>
        ) : (
          <>
            <details>
              <summary><strong>What does “CFB transfers” mean on this page?</strong></summary>
              <p>Sourced FBS-to-FBS player movement, kept by cycle. This page shows the {cycle.label}.</p>
            </details>
            <details>
              <summary><strong>When does the {cycle.season} transfer portal window open?</strong></summary>
              <p>The NCAA lists {longRange(cycle.opens, cycle.closes)} as the Division I notification window for FBS football. Limited exceptions may apply. <a href={NCAA_TRANSFER_URL}>Official dates</a>.</p>
            </details>
            <details>
              <summary><strong>What is the difference between “Plans to enter” and “Entered portal”?</strong></summary>
              <p>Plans to enter means the player said they intend to enter. Entered portal means the player is in the portal. A stated plan is listed apart and is never counted as an entry.</p>
            </details>
            <details>
              <summary><strong>Does the board list every player in the portal?</strong></summary>
              <p>No. A record appears only when two independent sources, or one official school, conference or NCAA source, confirm it. One data feed counts as one source.</p>
            </details>
          </>
        )}
        <details>
          <summary><strong>Are commitments after the window recorded?</strong></summary>
          <p>Yes. A player may commit or enroll after the notification window closes. Those steps are recorded with their own dates.</p>
        </details>
        {archive ? null : (
          <details>
            <summary><strong>Where are the earlier transfers?</strong></summary>
            <p>Each earlier cycle keeps its own archive, and every program ledger lists its records from that cycle below the current one.</p>
          </details>
        )}
      </section>
    </>
  );
}
