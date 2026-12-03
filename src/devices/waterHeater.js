// -----------------------------------------------------------------------------
// Device type: WATER HEATER (one Gladys device per heater of the account).
//
// The platform id is the DSN (the serial number the cloud gives the appliance),
// never the name the user typed in the app: Gladys keys the history, scenes
// and dashboards on the external id.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { HEAT_MODES, supportedHeatModes } from '../bradford.js';

export const DEVICE_TYPE = 'water-heater';

// Feature keys are forever (Gladys stores them in the external ids).
export const FEATURE = {
  MODE: 'mode',
  TARGET: 'target-temperature',
  TANK: 'tank-temperature',
  HEATING: 'heating',
};

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const HEAT_MODE_CHANGED_TRIGGER = 'heat_mode_changed';
export const HEATER_ERROR_TRIGGER = 'heater_error';

// Value of the `mode` feature: the Gladys WATER_HEATER_MODE scale (the SDK
// documents the feature but does not export the scale).
export const GLADYS_MODE = { OFF: 0, AUTO: 1, ECO: 2, BOOST: 3, MANUAL: 4, AWAY: 5, PROGRAM: 6 };

// The five modes of the appliance, on that scale.
const BRADFORD_TO_GLADYS = {
  [HEAT_MODES.HYBRID]: GLADYS_MODE.AUTO,
  [HEAT_MODES.HEAT_PUMP]: GLADYS_MODE.ECO, // heat pump only
  [HEAT_MODES.HYBRID_PLUS]: GLADYS_MODE.BOOST, // high demand
  [HEAT_MODES.ELECTRIC]: GLADYS_MODE.MANUAL, // resistance elements only
  [HEAT_MODES.VACATION]: GLADYS_MODE.AWAY,
};
const GLADYS_TO_BRADFORD = Object.fromEntries(
  Object.entries(BRADFORD_TO_GLADYS).map(([bradford, gladys]) => [gladys, Number(bradford)]),
);

// Names the user picks from in scene actions (`mode` field of the manifest).
export const MODE_NAMES = {
  hybrid: HEAT_MODES.HYBRID,
  hybrid_plus: HEAT_MODES.HYBRID_PLUS,
  heat_pump: HEAT_MODES.HEAT_PUMP,
  electric: HEAT_MODES.ELECTRIC,
  vacation: HEAT_MODES.VACATION,
};

export const modeNameOf = (heatMode) =>
  Object.keys(MODE_NAMES).find((name) => MODE_NAMES[name] === heatMode) ?? null;

export const toGladysMode = (heatMode) => BRADFORD_TO_GLADYS[heatMode] ?? null;
export const fromGladysMode = (value) => GLADYS_TO_BRADFORD[value] ?? null;

// Bounds used until the unit reports its own (°F).
const DEFAULT_MIN_F = 95;
const DEFAULT_MAX_F = 140;

export const externalIdOf = (gladys, dsn) => gladys.externalIds(DEVICE_TYPE, dsn).device;

export function buildDevice(gladys, heater) {
  const ids = gladys.externalIds(DEVICE_TYPE, heater.dsn);
  return {
    name: heater.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Mode',
        external_id: ids.feature(FEATURE.MODE),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.MODE,
        min: GLADYS_MODE.OFF,
        max: GLADYS_MODE.PROGRAM,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.FAHRENHEIT,
        min: heater.minTemperature ?? DEFAULT_MIN_F,
        max: heater.maxTemperature ?? DEFAULT_MAX_F,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Tank temperature',
        external_id: ids.feature(FEATURE.TANK),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.FAHRENHEIT,
        min: 0,
        max: 250,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.HEATING,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/** Modes the appliance accepts, on the Gladys scale. */
export const supportedGladysModes = (heater) =>
  supportedHeatModes(heater.model).map((mode) => BRADFORD_TO_GLADYS[mode]);

/** The states of a snapshot, ready for publishChangedStates. */
export function statesOf(gladys, heater) {
  const ids = gladys.externalIds(DEVICE_TYPE, heater.dsn);
  const mode = toGladysMode(heater.heatMode);
  const candidates = [
    [FEATURE.MODE, mode],
    [FEATURE.TARGET, heater.targetTemperature],
    [FEATURE.TANK, heater.tankTemperature],
    [FEATURE.HEATING, heater.heating === null ? null : Number(heater.heating)],
  ];
  return candidates
    .filter(([, state]) => state !== null)
    .map(([key, state]) => ({ device_feature_external_id: ids.feature(key), state }));
}

/**
 * Scene events caused by the change between two reads: a new heating mode, a
 * new error or overheat. `previous` is undefined on the first read, which never
 * fires (the state at startup is not an event).
 */
export function eventsBetween(gladys, previous, heater) {
  if (!previous) {
    return [];
  }
  const device = externalIdOf(gladys, heater.dsn);
  const events = [];
  if (heater.heatMode !== null && heater.heatMode !== previous.heatMode) {
    events.push({
      key: HEAT_MODE_CHANGED_TRIGGER,
      data: { device, mode: modeNameOf(heater.heatMode) },
    });
  }
  for (const [kind, field] of [
    ['error', 'error'],
    ['overheat', 'overheat'],
  ]) {
    if (heater[field] === true && previous[field] !== true) {
      events.push({
        key: HEATER_ERROR_TRIGGER,
        data: { device, kind, tank_temperature: heater.tankTemperature },
      });
    }
  }
  return events;
}
