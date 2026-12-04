import { parse } from 'yaml';
import registry from '../../sources/registry.yaml?raw';
import { pack, rule } from '../rules/helpers';
import type { RuleId, Status } from '../rules/types';
import type { SiteData } from '../map/site-data';

interface Source {
  id: string;
  titleEn: string;
  url: string;
}

const { sources } = parse(registry) as { sources: Source[] };
const titles = new Map(sources.map((source) => [source.id, source]));
const labels: Record<Status, string> = { V: 'Verified', I: 'Inferred', A: 'Assumed' };

export function RuleStatus({ status }: { status: Status }) {
  return (
    <span className={`rule-status status-${status}`} title={labels[status]}>
      {status} · {labels[status]}
    </span>
  );
}

export function RuleExplorer({ ids }: { ids: RuleId[] }) {
  const relevant = pack.order.filter((id) => ids.includes(id));
  return (
    <section className="panel-section" aria-labelledby="rules-title">
      <h2 id="rules-title">Applicable rules</h2>
      <p className="section-description">Select a rule to read its clause, source and available Thai text.</p>
      <div className="rule-list">
        {relevant.map((id) => {
          const entry = rule(id);
          return (
            <details key={id} className="rule-entry" data-rule-id={id}>
              <summary>
                <span className="rule-code">{id}</span>
                <span>{entry.title}</span>
                <RuleStatus status={entry.status} />
              </summary>
              <p>
                {entry.appliesWhen} {entry.decision && <small>{entry.decision}</small>}
              </p>
              <ul>
                {entry.citations.map((citation, i) => {
                  const source = titles.get(citation.source);
                  return (
                    <li key={i}>
                      {source ? (
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {citation.source} · {citation.clause}
                        </a>
                      ) : (
                        <strong>
                          {citation.source} · {citation.clause}
                        </strong>
                      )}
                      {citation.page && <span> · p. {citation.page}</span>}
                      {citation.quoteTh && (
                        <blockquote lang="th" title={citation.quoteTh}>
                          {citation.quoteTh}
                        </blockquote>
                      )}
                      <p>{citation.glossEn}</p>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}

export function SourcesAbout({ attribution }: { attribution: SiteData['attribution'] }) {
  return (
    <details className="panel-section about">
      <summary>Sources and model scope</summary>
      <p>
        {pack.pack.title} · version {pack.pack.version} · build {__BUILD_DATE__}
      </p>
      <p>
        Concept feasibility for plots in {pack.pack.zone}. Unread ordinances are flagged. Structure, interior
        fire systems, lifts and terrain are outside the model. EIA flags are informational.
      </p>
      <ul>
        {attribution.sources.map((source) => (
          <li key={source.name}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.name}
            </a>{' '}
            · {source.licence}
          </li>
        ))}
        <li>
          <a href="https://openfreemap.org/#attribution" target="_blank" rel="noreferrer">
            OpenFreeMap
          </a>{' '}
          · online map with © OpenMapTiles and © OpenStreetMap contributors.
        </li>
      </ul>
    </details>
  );
}
