// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` field and handled here, keyed by
// that same `key`; index.js registers every entry with `gladys.onSceneAction`.
//
// Rules: `fields` arrive resolved and validated by the core; resolve an object
// of the declared scalar `outputs`; throwing fails THIS action only; never fire
// a scene event as a consequence of a received action (a scene bound to it
// would loop).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { MODE_NAMES } from './devices/waterHeater.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_heat_mode(gladys, { fields, service }) {
    logger.info(`Scene action set_heat_mode <- ${fields.device} = ${fields.mode}`);
    const heatMode = MODE_NAMES[fields.mode];
    if (heatMode === undefined) {
      throw new Error(`Unknown heating mode ${fields.mode}`);
    }
    await service.setHeatMode(fields.device, heatMode);
    return { mode: fields.mode };
  },

  async set_target_temperature(gladys, { fields, service }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device} = ${fields.temperature}`);
    const heater = await service.setTargetTemperature(fields.device, fields.temperature);
    return { temperature: heater.targetTemperature };
  },

  async refresh(gladys, { service }) {
    const heaters = await service.refresh();
    return { heaters: heaters.length };
  },
};
