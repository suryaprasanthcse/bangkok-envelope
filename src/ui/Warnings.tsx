import type { PlotInput } from '../engine/types';
import type { FullResult } from '../worker/protocol';
import { pack, rule } from '../rules/helpers';

export function SiteWarnings({
  input,
  site,
  estimated,
  showAreas,
  onShowAreas,
  onProvisional,
}: {
  input: PlotInput;
  site?: FullResult['site'];
  estimated: number;
  showAreas: boolean;
  onShowAreas: (show: boolean) => void;
  onProvisional: (enabled: boolean) => void;
}) {
  const applicable = site?.warnings ?? [];
  const water = applicable.some(({ kind }) => kind === 'riverside');
  const taksin = [
    ...new Set(applicable.flatMap(({ kind, zone }) => (kind === 'taksin' && zone ? [zone] : []))),
  ];
  const krung = applicable.some(({ kind }) => kind === 'krung-thonburi');
  const unread = [...new Set(applicable.filter(({ kind }) => kind === 'unread').map(({ name }) => name))];
  const roadIds = new Set(input.edges.flatMap((edge) => (edge.kind === 'road' ? [edge.roadId] : [])));
  const unknownWidth = input.roads.some((road) => roadIds.has(road.id) && !road.rowWidth);
  const important =
    water || taksin.length > 0 || krung || unread.length > 0 || site?.outsideZone || unknownWidth;
  return (
    <section className={`warnings ${important ? 'has-warnings' : ''}`} aria-label="Site warnings">
      {site?.outsideZone && (
        <article className="warning severe" data-testid="outside-zone-warning">
          <strong>Plot extends outside {pack.pack.zone}</strong>
          <p>
            Results use the {pack.pack.zone} rules pack. Verify the zoning for the part outside the mapped
            area.
          </p>
        </article>
      )}
      {water && (
        <article className="warning severe" data-testid="riverside-warning">
          <strong>Chao Phraya riverside ordinance</strong>
          <p>
            The plot overlaps the strip. The ordinance text is unread. The secondary-source caps are
            provisional. SA2 · D-007
          </p>
          <label className="check-control">
            <input
              type="checkbox"
              checked={input.options?.riversideProvisional !== false}
              onChange={(event) => onProvisional(event.target.checked)}
            />
            Apply provisional riverside caps
          </label>
        </article>
      )}
      {!!taksin.length && (
        <article className="warning" data-testid="taksin-warning">
          <strong>King Taksin Monument height control</strong>
          <p>
            {taksin
              .sort((a, b) => a - b)
              .map((zone) => {
                const cap = rule('SA1').params.zones.find(({ name }) => name === `zone${zone}`);
                return cap ? `Zone ${zone}: ${cap.maxHeight} m cap` : `Zone ${zone}`;
              })
              .join(' · ')}
            . SA1 · S17 ข้อ 2
          </p>
        </article>
      )}
      {krung && (
        <article className="warning" data-testid="krung-thonburi-warning">
          <strong>Krung Thonburi Road ordinance</strong>
          <p>
            The plot overlaps the 1992 ordinance. Its text is unread, so its conditions need verification. SA4
            · D-008
          </p>
        </article>
      )}
      {unread.map((name) => (
        <article className="warning" key={name}>
          <strong>Unread special-area ordinance</strong>
          <p lang="th">{name}</p>
        </article>
      ))}
      {unknownWidth && (
        <article className="warning" data-testid="unknown-width-warning">
          <strong>Road width is unknown</strong>
          <p>Enter the right-of-way width for the tagged road.</p>
        </article>
      )}
      <div className="warning-tools">
        <label className="check-control">
          <input
            type="checkbox"
            checked={showAreas}
            onChange={(event) => onShowAreas(event.target.checked)}
          />{' '}
          Special areas on map
        </label>
        <span>{estimated.toLocaleString('en-US')} estimated heights in site data</span>
      </div>
    </section>
  );
}
