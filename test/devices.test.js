import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/devices/index.js';
import {
  FEATURE,
  GLADYS_MODE,
  eventsBetween,
  fromGladysMode,
  toGladysMode,
} from '../src/devices/waterHeater.js';
import { HEAT_MODES } from '../src/bradford.js';
import { normalizeConfig } from '../src/config.js';
import { fakeClientFactory, heater } from './fixtures.js';

const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });

function setup(heaters = [heater()]) {
  const gladys = createFakeGladys();
  const factory = fakeClientFactory(heaters);
  const service = createService(gladys, { createClient: factory });
  service.configure(config);
  return { gladys, factory, service, heaters };
}

const deviceId = (gladys, dsn = 'AC000W001') => gladys.externalIds('water-heater', dsn).device;
const featureId = (gladys, key, dsn = 'AC000W001') =>
  gladys.externalIds('water-heater', dsn).feature(key);

test('Gladys accepts the discovery payload', async () => {
  const { gladys, service } = setup();
  await service.refresh();
  await gladys.publishDiscoveredDevices(service.buildDiscoveredDevices());
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { service } = setup();
  await service.refresh();
  for (const device of service.buildDiscoveredDevices()) {
    for (const feature of device.features) {
      for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
        assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
      }
      assert.ok(feature.min <= feature.max);
    }
  }
});

test('the external id comes from the DSN, not from the name', async () => {
  const { gladys, service, heaters } = setup();
  await service.refresh();
  const before = service.buildDiscoveredDevices()[0].external_id;
  heaters[0].name = 'Renamed';
  await service.refresh();
  assert.equal(service.buildDiscoveredDevices()[0].external_id, before);
  assert.equal(before, deviceId(gladys));
});

test('a refresh publishes the states and skips unreported ones', async () => {
  const { gladys, service, heaters } = setup([heater({ heating: null })]);
  await service.refresh();
  assert.equal(gladys.fake.lastState(featureId(gladys, FEATURE.TANK)), 118.5);
  assert.equal(gladys.fake.lastState(featureId(gladys, FEATURE.TARGET)), 120);
  assert.equal(gladys.fake.lastState(featureId(gladys, FEATURE.MODE)), GLADYS_MODE.AUTO);
  assert.equal(gladys.fake.lastState(featureId(gladys, FEATURE.HEATING)), undefined);
  assert.equal(heaters.length, 1);
});

test('heating modes map to the Gladys scale and back', () => {
  for (const mode of Object.values(HEAT_MODES)) {
    assert.equal(fromGladysMode(toGladysMode(mode)), mode);
  }
  assert.equal(fromGladysMode(GLADYS_MODE.PROGRAM), null);
});

test('onSetValue on the mode feature sets the matching heating mode', async () => {
  const { gladys, service, factory } = setup();
  await service.refresh();
  await service.setFeatureValue(deviceId(gladys), featureId(gladys, FEATURE.MODE), GLADYS_MODE.ECO);
  assert.deepEqual(factory.calls, [['mode', 'AC000W001', HEAT_MODES.HEAT_PUMP]]);
  assert.equal(gladys.fake.lastState(featureId(gladys, FEATURE.MODE)), GLADYS_MODE.ECO);
});

test('onSetValue on the target feature sets the setpoint, within the unit bounds', async () => {
  const { gladys, service, factory } = setup();
  await service.refresh();
  await service.setFeatureValue(deviceId(gladys), featureId(gladys, FEATURE.TARGET), 130);
  assert.deepEqual(factory.calls, [['target', 'AC000W001', 130]]);
  await assert.rejects(service.setTargetTemperature(deviceId(gladys), 200), /between 95 and 140/);
  assert.equal(factory.calls.length, 1, 'an out-of-range value never reaches the cloud');
});

test('a mode the model does not support, or a read-only feature, is refused', async () => {
  const { gladys, service, factory } = setup([heater({ model: 'RE2H50S10-1NCWT' })]);
  await service.refresh();
  await assert.rejects(
    service.setHeatMode(deviceId(gladys), HEAT_MODES.HYBRID_PLUS),
    /not support/,
  );
  await assert.rejects(
    service.setFeatureValue(deviceId(gladys), featureId(gladys, FEATURE.TANK), 1),
    /read-only/,
  );
  await assert.rejects(service.setHeatMode('unknown', HEAT_MODES.HYBRID), /Unknown water heater/);
  assert.deepEqual(factory.calls, []);
});

test('a command is not reported back as a mode change by the next read', async () => {
  const { gladys, service, heaters } = setup();
  await service.refresh();
  await service.setHeatMode(deviceId(gladys), HEAT_MODES.ELECTRIC);
  heaters[0].heatMode = HEAT_MODES.ELECTRIC; // the cloud now confirms it
  await service.refresh();
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('a mode changed elsewhere fires heat_mode_changed, not the first read', async () => {
  const { gladys, service, heaters } = setup();
  await service.refresh();
  assert.deepEqual(gladys.fake.sceneEvents, [], 'the state at startup is not an event');
  heaters[0].heatMode = HEAT_MODES.VACATION;
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, 'heat_mode_changed');
  assert.deepEqual(gladys.fake.sceneEvents[0].data, { device: deviceId(gladys), mode: 'vacation' });
});

test('an error or overheat fires heater_error once, on the rising edge', async () => {
  const { gladys, service, heaters } = setup();
  await service.refresh();
  heaters[0].overheat = true;
  heaters[0].tankTemperature = 150;
  await service.refresh();
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1, 'the second read is not a new fault');
  assert.deepEqual(gladys.fake.sceneEvents[0].data, {
    device: deviceId(gladys),
    kind: 'overheat',
    tank_temperature: 150,
  });
  assert.deepEqual(eventsBetween(gladys, undefined, heater({ error: true })), []);
});

test('refreshIfDue honors the interval chosen by the user', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const { service } = setup();
  assert.equal(await service.refreshIfDue(config), true);
  t.mock.timers.tick(200_000);
  assert.equal(await service.refreshIfDue(config), false);
  t.mock.timers.tick(100_000);
  assert.equal(await service.refreshIfDue(config), true);
});

test('concurrent refreshes share one cloud read', async () => {
  const { service, factory } = setup();
  let reads = 0;
  const original = factory;
  const countingService = createService(createFakeGladys(), {
    createClient: (c) => ({
      ...original(c),
      getHeaters: async () => {
        reads += 1;
        return [heater()];
      },
    }),
  });
  countingService.configure(config);
  await Promise.all([countingService.refresh(), countingService.refresh()]);
  assert.equal(reads, 1);
  assert.equal(service.configured, true);
});

test('without credentials the service is not configured and commands fail clearly', async () => {
  const gladys = createFakeGladys();
  const service = createService(gladys, { createClient: fakeClientFactory([heater()]) });
  service.configure(normalizeConfig());
  assert.equal(service.configured, false);
  await assert.rejects(service.refresh(), /Not configured/);
});
