import { portalWindow } from "@/lib/portal-window";
import { formatDataDate } from "./data-board-primitives";

const windowRules = "https://www.cbssports.com/college-football/news/ncaa-officially-adopts-new-transfer-portal-rules-including-major-adjustment-for-players-after-coaching-change";
const windowManual = "https://www.collegefootballschedule.net/blog/college-football-transfer-portal-window-2027";

/** The next window and its exceptions, shown before the 2026 archive. */
export function PortalWindow2027() {
  return (
    <section className="apex-container db-section db-section--table" aria-labelledby="portal-2027-title" id="portal-2027">
      <div className="db-section-heading">
        <div>
          <span className="db-eyebrow">Next window · Checked {formatDataDate(portalWindow.checkedOn)}</span>
          <h2 id="portal-2027-title" className="font-display">2027 transfer window and exceptions</h2>
        </div>
      </div>
      <section className="db-table-wrap" tabIndex={0} aria-label="2027 transfer window dates">
        <table className="db-table">
          <thead>
            <tr><th scope="col">Who</th><th scope="col">When</th></tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Most FBS players</th>
              <td><span><time dateTime={portalWindow.opens}>January 4</time>–<time dateTime={portalWindow.closes}>13, 2027</time></span></td>
            </tr>
            <tr>
              <th scope="row">Teams that play on or after January 12</th>
              <td>Five days, starting the day after their last game. For the January 25 championship teams, that is January 26–30.</td>
            </tr>
            <tr>
              <th scope="row">Teams that change head coach</th>
              <td>Fifteen days, starting five days after the new coach is hired or announced. If nobody is named within 30 days, the window can open then.</td>
            </tr>
          </tbody>
        </table>
      </section>
      <p>
        Players enter by notifying their school. Each player should confirm their own dates with the school’s compliance office.
        Sources: <a href={portalWindow.official}>NCAA transfer rules</a> · <a href={windowRules}>CBS Sports on the exceptions</a> · <a href={windowManual}>2027 dates with NCAA manual references</a>.
      </p>
      <p>
        Schools may not recruit a player before the player enters the portal. In its December 18 UTEP football decision, the NCAA found
        impermissible conversations with a prospective transfer and the player’s agent before entry.
        {" "}<a href="https://www.ncaa.org/news/tampering-violations-occurred-in-utep-football-program/">NCAA infractions decision</a>.
      </p>
      <p>CFB Apex is not tracking 2027 moves yet. The moves below are from the 2026 cycle.</p>
    </section>
  );
}

export function TransferPortalGuide() {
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
          On CFB Apex, each transfer row records the player, position, origin, destination, status, event date and
          source confidence. The board covers verified FBS-to-FBS movement in the 2026-cycle dataset rather
          than rumors or inferred destinations.
        </p>
      </section>

      <section className="apex-container db-section db-section--table" aria-labelledby="portal-window-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">2026 archive</span>
            <h2 id="portal-window-title" className="font-display">
              2026 transfer portal window dates
            </h2>
          </div>
          <p>Last season’s dates, as stated by the 2026-cycle compilation.</p>
        </div>
        <section className="db-table-wrap" tabIndex={0} aria-label="2026 transfer portal cycle dates">
          <table className="db-table">
            <caption>
              Cycle and timing facts from the CFB Apex transfer dataset, compiled September 7, 2026.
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
                <th scope="row">Dataset cycle</th>
                <td>2026 cycle</td>
                <td>The ledger is the site’s 2026-cycle FBS-to-FBS compilation.</td>
              </tr>
              <tr>
                <th scope="row">Winter entry window</th>
                <td><time dateTime="2026-01-02">January 2</time>–<time dateTime="2026-01-16">January 16, 2026</time></td>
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
                <td><time dateTime="2026-09-07">September 7, 2026</time></td>
                <td>The compilation date attached to the transfer records.</td>
              </tr>
            </tbody>
          </table>
        </section>
      </section>

      <section className="apex-container db-section" aria-labelledby="portal-inclusion-title">
        <div className="db-section-heading">
          <div>
            <span className="db-eyebrow">Who appears in the ledger</span>
            <h2 id="portal-inclusion-title" className="font-display">
              Which CFB transfers are included?
            </h2>
          </div>
          <p>A verified working subset, with explicit inclusion and exclusion rules.</p>
        </div>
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
          <li><strong>Filter by position or status.</strong> The result count shows how many verified records remain.</li>
          <li><strong>Read origin and destination together.</strong> Team names link to program pages; an open destination stays open.</li>
          <li><strong>Check status and event date.</strong> They describe the recorded move at that point in the compilation, not a new update today.</li>
          <li><strong>Review confidence and notes.</strong> Expand a note where present for the source context attached to the row.</li>
        </ol>
        <p><a href="#portal-table-title">Go to the complete player-movement ledger</a></p>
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
        <p>
          The ledger is not a full census of every college football transfer. It is a verified working subset emphasizing
          Power 4 incoming classes plus selected Group of 5 and late-cycle additions. It does not infer destinations,
          include NIL speculation, or describe its September 7 compilation as live present-day movement.
        </p>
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
        <details>
          <summary><strong>What does “CFB transfers” mean on this page?</strong></summary>
          <p>Verified FBS-to-FBS player movement included in the CFB Apex 2026-cycle compilation.</p>
        </details>
        <details>
          <summary><strong>What were the 2026 winter portal dates?</strong></summary>
          <p>January 2–16, 2026. The dataset also notes a championship extra window without giving separate dates.</p>
        </details>
        <details>
          <summary><strong>Does the board list every player in the portal?</strong></summary>
          <p>No. It is a verified working subset, and available or unsigned players are omitted unless a destination was announced.</p>
        </details>
        <details>
          <summary><strong>When does the 2027 transfer portal open?</strong></summary>
          <p>The standard FBS window is January 4–13, 2027. Players on teams still playing in mid-January and teams that change coaches get other dates. <a href="#portal-2027-title">See the exceptions</a>.</p>
        </details>
      </section>
    </>
  );
}
