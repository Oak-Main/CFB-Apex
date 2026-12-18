import { armyNavyId, decemberGuides, type DecemberGuide } from "@/lib/december-guides";
import "./heisman-field.css";
import "./december-guides.css";

export function FeatureArt({ feature }: { feature: { image: string; alt: string } }) {
  const base = `/images/${feature.image}`;
  return (
    <img
      width="2098" height="749" fetchPriority="high"
      src={`${base}-1360.webp`}
      srcSet={`${base}-800.webp 800w, ${base}-1360.webp 1360w, ${base}-2098.webp 2098w`}
      sizes="(min-width: 1392px) 1320px, (max-width: 600px) 100vw, 92vw"
      alt={feature.alt}
    />
  );
}

export function DecemberLinks({ omit }: { omit?: string }) {
  return (
    <nav className="feature-nav" aria-label="December 12 football guides">
      <strong>Dec. 12, 2026</strong>
      {decemberGuides.filter(g => g.id !== omit).map(g => (
        <a key={g.id} href={`/games/${g.id}`}>{g.short} <span>· Final</span></a>
      ))}
      {omit !== "heisman" && <a href="/heisman">Heisman Trophy <span>· Results</span></a>}
    </nav>
  );
}

export function DecemberGame({ guide }: { guide: DecemberGuide }) {
  const [first, second] = guide.teams;
  const army = guide.id === armyNavyId;
  return (
    <div className={`apex-home apex-container feature-page${army ? " feature-page--army" : ""}`}>
      <header className="feature-heading">
        <div>
          <p className="feature-kicker">{guide.series}</p>
          <h1>{first} <em>{guide.matchup}</em> {second}</h1>
        </div>
        <div className="feature-airtime">
          <p><b>Final</b> · {guide.final}</p>
          <p>Scheduled kickoff <time dateTime={guide.dateTime}>Dec. 12, 2026 · {guide.kickoff}</time> · <b>{guide.network}</b></p>
          <p>{guide.venue} · <a href={guide.addressSource}>{guide.streetAddress}, {guide.city}, {guide.region} {guide.postalCode}</a></p>
        </div>
      </header>
      <figure className="feature-visual">
        <FeatureArt feature={guide} />
        <figcaption>
          <span>AI illustration by CFB Apex</span>
          {army ? (
            <span>Photo references by{" "}
              <a href="https://commons.wikimedia.org/wiki/File:Jackson_Gutierrez_14562323cfb-nd-navy31oct26.jpg">Stephen LaBonte</a>{" "}
              (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) and{" "}
              <a href="https://commons.wikimedia.org/wiki/File:Cale_Hellums_(54988727895).jpg">Sgt. 1st Class Alan Brutus, U.S. Army</a> (public domain)
            </span>
          ) : guide.id === "2026-12-12-celebration-bowl" ? (
            <span>Uniform references by MBShuler72 for{" "}
              <a href="https://commons.wikimedia.org/wiki/File:PVAMUCelebration_Bowl_2025.jpg">Prairie View</a> and{" "}
              <a href="https://commons.wikimedia.org/wiki/File:2025scsuteam.jpg">SC State</a>{" "}
              (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>)
            </span>
          ) : null}
        </figcaption>
      </figure>
      <div className="feature-story">
        <section>
          <h2>{guide.heading}</h2>
          {guide.story.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        </section>
        <section>
          <h2>Broadcast and sources</h2>
          <p>{guide.coverage}</p>
          <p>Game ended at <time dateTime={guide.endDate}>{guide.endLocal}</time> on Dec 12. Organized by {guide.organizers.map((org,i)=><span key={org.url}>{i>0?" and ":""}<a href={org.url}>{org.name}</a></span>)}.</p>
          <ul>
            {guide.sources.map(([label, url]) => <li key={url}><a href={url}>{label}</a></li>)}
          </ul>
        </section>
      </div>
      <DecemberLinks omit={guide.id} />
    </div>
  );
}
