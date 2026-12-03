// -----------------------------------------------------------------------------
// Water heater registry and service.
//
// Holds the last snapshot of every heater of the account and the few
// operations the rest of the code needs: refresh from the cloud (publishing
// the states and firing the scene events), and commands. The device handlers
// (index.js), the scene actions (src/scenes.js) and the dashboard widget
// (src/widgets.js) all go through it, so a command is written once.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createBradfordClient, supportedHeatModes } from '../bradford.js';
import {
  FEATURE,
  buildDevice,
  eventsBetween,
  externalIdOf,
  fromGladysMode,
  statesOf,
} from './waterHeater.js';

const logger = createLogger({ name: 'devices' });

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

// Re-publish an unchanged value every 30 minutes, so it stays recently dated.
const HEARTBEAT_MS = 30 * 60 * 1000;

export function createService(gladys, { createClient = createBradfordClient } = {}) {
  const heaters = new Map(); // dsn -> last snapshot
  let client = null;
  let credentials = '';
  let lastRead = 0;
  let inFlight = null;

  const findHeater = (externalId) =>
    [...heaters.values()].find((heater) => externalIdOf(gladys, heater.dsn) === externalId);

  function requireHeater(externalId) {
    const heater = findHeater(externalId);
    if (!heater) {
      throw new Error(`Unknown water heater ${externalId}`);
    }
    return heater;
  }

  function requireClient() {
    if (!client) {
      throw new Error('Not configured: enter the Bradford White Connect account first');
    }
    return client;
  }

  async function publish(heater, previous) {
    await gladys.publishChangedStates(statesOf(gladys, heater), { heartbeat: HEARTBEAT_MS });
    for (const { key, data } of eventsBetween(gladys, previous, heater)) {
      try {
        await gladys.publishSceneEvent(key, data);
      } catch (err) {
        logger.error(`Scene event ${key} failed`, err);
      }
    }
  }

  async function readCloud() {
    const snapshots = await requireClient().getHeaters();
    const seen = new Set();
    for (const heater of snapshots) {
      const previous = heaters.get(heater.dsn);
      heaters.set(heater.dsn, heater);
      seen.add(heater.dsn);
      await publish(heater, previous);
    }
    for (const dsn of [...heaters.keys()]) {
      if (!seen.has(dsn)) {
        heaters.delete(dsn);
      }
    }
    lastRead = Date.now();
    return snapshots;
  }

  return {
    heaters,
    findHeater,

    /** Apply the (new) configuration: a new client when the account changed. */
    configure(config) {
      const key = `${config.email}\n${config.password}`;
      if (key === credentials) {
        return;
      }
      credentials = key;
      heaters.clear();
      lastRead = 0;
      client =
        config.email && config.password
          ? createClient({ email: config.email, password: config.password })
          : null;
    },

    get configured() {
      return client !== null;
    },

    /** Read the cloud now. Concurrent calls share one request. */
    refresh() {
      inFlight ??= readCloud().finally(() => {
        inFlight = null;
      });
      return inFlight;
    },

    /** Read the cloud when the user's interval elapsed. Resolves true if it did. */
    async refreshIfDue(config) {
      if (Date.now() - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS) {
        return false;
      }
      await this.refresh();
      return true;
    },

    buildDiscoveredDevices() {
      return [...heaters.values()].map((heater) => buildDevice(gladys, heater));
    },

    /** Set the heating mode, in the appliance's own numbering. */
    async setHeatMode(externalId, heatMode) {
      const heater = requireHeater(externalId);
      if (!supportedHeatModes(heater.model).includes(heatMode)) {
        throw new Error(`${heater.name} does not support this heating mode`);
      }
      await requireClient().setHeatMode(heater.dsn, heatMode);
      // Remember it now: the next read must not report our own command as a
      // change (a scene would loop through the integration).
      const updated = { ...heater, heatMode };
      heaters.set(heater.dsn, updated);
      await publish(updated, updated); // states only, no scene event
      return updated;
    },

    async setTargetTemperature(externalId, fahrenheit) {
      const heater = requireHeater(externalId);
      const value = Math.round(Number(fahrenheit));
      const min = heater.minTemperature ?? -Infinity;
      const max = heater.maxTemperature ?? Infinity;
      if (!Number.isFinite(value) || value < min || value > max) {
        throw new Error(`The target temperature must be between ${min} and ${max} °F`);
      }
      await requireClient().setTargetTemperature(heater.dsn, value);
      const updated = { ...heater, targetTemperature: value };
      heaters.set(heater.dsn, updated);
      await publish(updated, updated); // states only, no scene event
      return updated;
    },

    /** Command coming from a Gladys feature (onSetValue). */
    async setFeatureValue(externalId, featureExternalId, value) {
      if (featureExternalId.endsWith(`:${FEATURE.MODE}`)) {
        const heatMode = fromGladysMode(Number(value));
        if (heatMode === null) {
          throw new Error(`Unsupported mode ${value}`);
        }
        return this.setHeatMode(externalId, heatMode);
      }
      if (featureExternalId.endsWith(`:${FEATURE.TARGET}`)) {
        return this.setTargetTemperature(externalId, value);
      }
      throw new Error(`Feature ${featureExternalId} is read-only`);
    },
  };
}
