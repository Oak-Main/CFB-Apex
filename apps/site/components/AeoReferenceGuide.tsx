import type { ReactNode } from "react";
import { AEO_ORIGIN, type AeoKeyFact, type AeoPageGuide, type AeoSection, type AeoTable } from "@/lib/aeo-content";

function isInternalOrigin(href: string): boolean {
  try {
    return new URL(href).origin === AEO_ORIGIN;
  } catch {
    return false;
  }
}

export function AeoKeyFactsAside({ facts }: { facts: readonly AeoKeyFact[] }) {
  return (
    <aside aria-label="Key facts" className="aeo-key-facts">
      <span className="apex-eyebrow">KEY FACTS &amp; PRIMARY SOURCES</span>
      <ul>
        {facts.map((fact) => {
          const internal = isInternalOrigin(fact.sourceUrl);
          return (
            <li key={fact.label}>
              <strong>{fact.label}:</strong> {fact.text}{" "}
              <a
                href={fact.sourceUrl}
                target={internal ? undefined : "_blank"}
                rel={internal ? undefined : "noopener noreferrer"}
              >
                {fact.sourceLabel}
              </a>
              .
            </li>
          );
        })}
      </ul>
    </aside>
  );
}

export function AeoDataTable({ table }: { table: AeoTable }) {
  return (
    <div className="data-table-wrap apex-citable__table-wrap" tabIndex={0}>
      <table className="data-table">
        <caption>{table.caption}</caption>
        <thead>
          <tr>
            {table.columns.map((column) => (
              <th scope="col" key={column}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td key={`${row[0]}-${index}`}>{index === 0 ? <strong>{cell}</strong> : cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AeoSectionBlock({ section }: { section: AeoSection }) {
  return (
    <section id={section.id} className="apex-citable__section">
      <h3>{section.heading}</h3>
      <p>{section.lead}</p>
      {section.table ? <AeoDataTable table={section.table} /> : null}
      {section.bullets && section.bullets.length > 0 ? (
        <ul className="apex-citable__list">
          {section.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
      {section.links && section.links.length > 0 ? (
        <p className="apex-citable__links">
          {section.links.map((link, index) => (
            <span key={link.href}>
              {index > 0 ? " · " : null}
              <a href={link.href}>{link.label}</a>
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Semantic CITABLE <article id="..."> guide block using existing CFB Apex CSS tokens.
 * Supports either standalone homepage reference rendering (h2) or wrapping a dedicated
 * informational route with its primary h1 heading.
 */
export function AeoReferenceGuide({
  guide,
  headingLevel = "h2",
  className = "apex-lane apex-citable",
  children,
}: {
  guide: AeoPageGuide;
  headingLevel?: "h1" | "h2";
  className?: string;
  children?: ReactNode;
}) {
  const Heading = headingLevel;
  return (
    <article id={guide.articleId} className={className} aria-labelledby={`${guide.articleId}-title`}>
      <header className="apex-citable__header">
        <span className="apex-eyebrow">{guide.eyebrow}</span>
        <Heading id={`${guide.articleId}-title`} className="font-display text-balance">
          {guide.heading}
        </Heading>
        <p className="apex-citable__meta">
          <time dateTime={guide.lastUpdated}>{`Last updated: ${guide.lastUpdated}`}</time>
          {` · ${guide.changelog}`}
        </p>
        <p className="aeo-bluf">{guide.bluf}</p>
      </header>
      <AeoKeyFactsAside facts={guide.keyFacts} />
      {children}
      {guide.sections.map((section) => (
        <AeoSectionBlock key={section.id} section={section} />
      ))}
    </article>
  );
}
