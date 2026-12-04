import type { CheckItem } from '../check/result';
import type { RenderedDesign } from '../worker/protocol';
import { RuleStatus } from './Rules';

const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const area = (value: number) => `${number.format(value)} m²`;
const levelName = (level: number) => (level < 0 ? `B${-level}` : level === 0 ? 'Ground' : `${level + 1}`);
const useNames = {
  residential: 'Residential',
  lobby: 'Lobby',
  amenity: 'Amenity',
  office: 'Office',
  parking: 'Parking',
};
const statuses = { pass: 'Pass', fail: 'Fail', 'not checked': 'Not checked', info: 'Information' };

function Checklist({ checklist }: { checklist: CheckItem[] }) {
  return (
    <section aria-labelledby="checklist-title">
      <h3 id="checklist-title">Independent checklist</h3>
      <ul className="checklist">
        {checklist.map((item) => (
          <li className="checklist-item" data-testid="checklist-item" key={item.id}>
            <div className="check-heading">
              <strong>{item.label}</strong>
              <span className={`outcome outcome-${item.result.replace(' ', '-')}`}>
                {statuses[item.result]}
              </span>
            </div>
            <dl className="check-values">
              <dt>Measured</dt>
              <dd>
                {typeof item.value === 'number' ? number.format(item.value) : item.value} {item.unit}
              </dd>
              <dt>Requirement</dt>
              <dd>
                {typeof item.limit === 'number' ? number.format(item.limit) : item.limit} {item.unit}
              </dd>
            </dl>
            <p>
              {item.reason ??
                (item.result === 'pass'
                  ? 'The measured result meets the requirement.'
                  : item.result === 'fail'
                    ? 'The measured result falls outside the requirement.'
                    : 'See the measured value and condition.')}
            </p>
            <footer>
              <span>
                {item.ruleId} · {item.citation}
                {item.decision ? ` · ${item.decision}` : ''}
              </span>
              <RuleStatus status={item.status} />
            </footer>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function DesignPanel({
  designs,
  selected,
  onSelect,
  displayed,
  onDisplay,
}: {
  designs: RenderedDesign[];
  selected: RenderedDesign | undefined;
  onSelect: (id: string) => void;
  displayed: boolean;
  onDisplay: (enabled: boolean) => void;
}) {
  if (!selected)
    return (
      <section className="panel-section">
        <h2>Concept designs</h2>
        <p>No concept fits the current inputs. Adjust the plot or road, then compare again.</p>
      </section>
    );
  const { design, totals, checklist } = selected;
  const eia = checklist.find(({ id }) => id === 'eia');
  return (
    <section className="panel-section" aria-labelledby="design-title">
      <h2 id="design-title">Concept designs</h2>
      <div className="concept-grid" aria-label="Choose a design to inspect">
        {designs.map((item) => (
          <button
            key={item.design.id}
            type="button"
            aria-pressed={item.design.id === design.id}
            onClick={() => onSelect(item.design.id)}
          >
            <strong>{item.design.name}</strong>
            <span>
              {area(item.totals.gfa)} · {item.totals.storeys} storeys
            </span>
          </button>
        ))}
      </div>
      <label className="check-control design-toggle">
        <input type="checkbox" checked={displayed} onChange={(event) => onDisplay(event.target.checked)} />{' '}
        Show this design in 3D
      </label>
      <dl className="design-summary">
        <div>
          <dt>Total floor area</dt>
          <dd>{area(totals.gfa)}</dd>
        </div>
        <div>
          <dt>{design.type === 'condo' ? 'Net saleable' : 'Net lettable'}</dt>
          <dd>{area(totals.netArea)}</dd>
        </div>
        <div>
          <dt>Parking allocated</dt>
          <dd>
            {totals.parkingAllocated} <small>{totals.parkingRequired} required</small>
          </dd>
        </div>
        <div>
          <dt>Open space</dt>
          <dd>
            {area(totals.openSpace)} <small>{area(totals.openSpaceRequired)} required</small>
          </dd>
        </div>
      </dl>
      {eia && (
        <p className="eia" data-testid="eia-status">
          <strong>EIA · {eia.value}</strong> {eia.limit}. {eia.citation}
        </p>
      )}
      <details className="floor-table">
        <summary>Floor areas by use</summary>
        <table>
          <caption>Concept floor programme · B11, B13</caption>
          <thead>
            <tr>
              <th scope="col">Level</th>
              <th scope="col">Use</th>
              <th scope="col">Area (m²)</th>
            </tr>
          </thead>
          <tbody>
            {design.floors.map((floor, i) => (
              <tr key={i}>
                <td>{levelName(floor.level)}</td>
                <td>{useNames[floor.use]}</td>
                <td>{number.format(totals.floorAreas[i])}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                Total
              </th>
              <td>{number.format(totals.gfa)}</td>
            </tr>
          </tfoot>
        </table>
      </details>
      <Checklist checklist={checklist} />
    </section>
  );
}
