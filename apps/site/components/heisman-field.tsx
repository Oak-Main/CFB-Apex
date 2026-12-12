import {
  announcement, ceremony, finalists, releasedPlacements, otherAwards,
} from "@/data/cfb-2026/heisman/finalists-2026.json";
import { heismanFeature } from "@/lib/december-guides";
import { DecemberLinks, FeatureArt } from "./december-guides";

export function HeismanField() {
  return (
    <>
      <header className="heisman-heading">
        <div>
          <p className="heisman-kicker">92nd ceremony <span>·</span> New York City</p>
          <h1>2026 Heisman Trophy <em>finalists</em></h1>
        </div>
        <div className="heisman-airtime">
          <p>The winner has yet to be announced.</p>
          <p><span className="sr-only">Watch on </span><b>{ceremony.network}</b> on{" "}
            <time dateTime={ceremony.dateTime}>{ceremony.label}</time>
          </p>
        </div>
      </header>

      <div className="heisman-cover">
        <FeatureArt feature={heismanFeature} />
        <ul aria-label="Confirmed finalists">
          {finalists.map(({ name, school, position, stat, team }) => (
            <li key={name}>
              <strong>{name}</strong>
              <span className="heisman-team"><span className="sr-only"> — </span><a href={`/teams/${team}`}>{school}, {position}</a></span>
              <span className="heisman-stat">{stat}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="heisman-credit">
        <a href={announcement.url}>Heisman Trophy Trust · Finalists and stats, <time dateTime={announcement.date}>{announcement.label}</time></a>
        <span>AI illustration by CFB Apex</span>
      </div>
      <aside className="heisman-honors" aria-labelledby="heisman-honors-label">
        <h2 className="heisman-kicker" id="heisman-honors-label"><time dateTime={otherAwards.date}>Dec. 11</time> awards</h2>
        <p>Jeremiah Smith won the <a href={otherAwards.smith}>Maxwell and Biletnikoff awards</a>.{" "}
          Devon Dampier became the first Utah quarterback to win the <a href={otherAwards.dampier}>Davey O’Brien Award</a>.</p>
      </aside>
      <section className="heisman-places" id="released-placements" aria-labelledby="released-placements-heading">
        <div>
          <p className="heisman-kicker">Heisman voting results</p>
          <h2 id="released-placements-heading">5th through 10th</h2>
          <p>Duke running back Nate Sheppard finished ninth, the first Blue Devil in the top 10
            since Jay Wilkinson also placed ninth in 1963.</p>
          <a href={releasedPlacements.url}>Heisman Trophy Trust voting release · <time dateTime={releasedPlacements.date}>Dec. 10</time></a>
        </div>
        <ul aria-label="Released voting placements">
          {releasedPlacements.rows.map(({ place, name, school }) => (
            <li key={name}>
              <strong>{place}</strong>
              <span><span className="sr-only"> — </span>{name},{" "}</span>
              <span>{school}</span>
            </li>
          ))}
        </ul>
      </section>
      <DecemberLinks omit="heisman" />
    </>
  );
}
