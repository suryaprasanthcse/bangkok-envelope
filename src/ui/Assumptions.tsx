import { designDefaults, type DesignOptions } from '../engine/assumptions';
import { formatArea } from '../format';
import { candidateFloorHeight } from '../engine/limits';
import type { PlotInput } from '../engine/types';
import { rule } from '../rules/helpers';

type Options = NonNullable<PlotInput['options']>;

export function Assumptions({ input, onEdit }: { input: PlotInput; onEdit: (options: Options) => void }) {
  const options = input.options ?? {};
  const design = options.design ?? {};
  function edit(key: keyof DesignOptions, value: number) {
    onEdit({ ...options, design: { ...design, [key]: value } });
  }
  const module = rule('P1').params.grossAreaPerSpace;
  return (
    <details className="panel-section assumptions">
      <summary>Design assumptions</summary>
      <p>D-011 and D-022 · Edit the concept inputs. The statutory limits stay fixed.</p>
      <label>
        Floor-to-floor height (m)
        <input
          type="number"
          step="0.1"
          min="0.1"
          defaultValue={candidateFloorHeight(input)}
          key={input.type}
          onBlur={(event) => {
            if (event.target.valueAsNumber > 0)
              onEdit({ ...options, floorHeight: event.target.valueAsNumber });
          }}
        />
      </label>
      <label>
        Net-to-gross efficiency (%)
        <input
          type="number"
          min="1"
          max="100"
          defaultValue={(design.efficiency ?? designDefaults.efficiency[input.type]) * 100}
          key={`efficiency-${input.type}`}
          onBlur={(event) => {
            const value = event.target.valueAsNumber;
            if (value > 0 && value <= 100) edit('efficiency', value / 100);
          }}
        />
      </label>
      {input.type === 'condo' && (
        <label>
          Typical unit area (m²)
          <input
            type="number"
            min="1"
            defaultValue={design.unitArea ?? designDefaults.unitArea}
            onBlur={(event) => {
              if (event.target.valueAsNumber > 0) edit('unitArea', event.target.valueAsNumber);
            }}
          />
        </label>
      )}
      <label>
        Basement parking floor height (m)
        <input
          type="number"
          min="0.1"
          step="0.1"
          defaultValue={design.parkingFloorHeight ?? designDefaults.parkingFloorHeight}
          onBlur={(event) => {
            if (event.target.valueAsNumber > 0) edit('parkingFloorHeight', event.target.valueAsNumber);
          }}
        />
      </label>
      <label>
        Podium lobby floor height (m)
        <input
          type="number"
          min="0.1"
          step="0.1"
          defaultValue={design.lobbyHeight ?? designDefaults.lobbyHeight}
          onBlur={(event) => {
            if (event.target.valueAsNumber > 0) edit('lobbyHeight', event.target.valueAsNumber);
          }}
        />
      </label>
      <label>
        Tower floor plate target (m²)
        <input
          type="number"
          min={designDefaults.towerMinPlate}
          max={designDefaults.towerMaxPlate}
          defaultValue={design.towerPlateTarget ?? designDefaults.towerMaxPlate}
          onBlur={(event) => {
            const value = event.target.valueAsNumber;
            if (value >= designDefaults.towerMinPlate && value <= designDefaults.towerMaxPlate)
              edit('towerPlateTarget', value);
          }}
        />
      </label>
      <p>Parking uses {formatArea(module)} gross per space under the concept module.</p>
      <label className="check-control">
        <input
          type="checkbox"
          checked={options.rainwaterVolume !== undefined}
          onChange={(event) => onEdit({ ...options, rainwaterVolume: event.target.checked ? 0 : undefined })}
        />
        Show the rainwater FAR bonus what-if
      </label>
      {options.rainwaterVolume !== undefined && (
        <label>
          Stored rainwater (m³)
          <input
            type="number"
            min="0"
            value={options.rainwaterVolume}
            onChange={(event) =>
              onEdit({ ...options, rainwaterVolume: Math.max(0, event.target.valueAsNumber || 0) })
            }
          />
        </label>
      )}
    </details>
  );
}
