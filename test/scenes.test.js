import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/devices/index.js';
import { HEAT_MODE_CHANGED_TRIGGER, HEATER_ERROR_TRIGGER } from '../src/devices/waterHeater.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';
import { fakeClientFactory, heater } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);

async function setup() {
  const gladys = createFakeGladys();
  const factory = fakeClientFactory([heater()]);
  const service = createService(gladys, { createClient: factory });
  service.configure(config);
  await service.refresh();
  return {
    gladys,
    factory,
    service,
    device: gladys.externalIds('water-heater', 'AC000W001').device,
  };
}

function assertOutputsDeclared(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  for (const output of Object.keys(outputs)) {
    assert.ok(declared.includes(output), `output "${output}" is not declared`);
  }
}

test('set_heat_mode sets the mode and returns the declared outputs', async () => {
  const { gladys, factory, service, device } = await setup();
  const outputs = await SCENE_ACTIONS.set_heat_mode(gladys, {
    fields: { device, mode: 'vacation' },
    service,
  });
  assert.deepEqual(outputs, { mode: 'vacation' });
  assert.deepEqual(factory.calls, [['mode', 'AC000W001', 4]]);
  assertOutputsDeclared('set_heat_mode', outputs);
  assert.deepEqual(gladys.fake.sceneEvents, [], 'an action never fires a scene event');
});

test('set_heat_mode fails on an unknown mode or device', async () => {
  const { gladys, service, device } = await setup();
  await assert.rejects(
    SCENE_ACTIONS.set_heat_mode(gladys, { fields: { device, mode: 'nope' }, service }),
    /Unknown heating mode/,
  );
  await assert.rejects(
    SCENE_ACTIONS.set_heat_mode(gladys, { fields: { device: 'x', mode: 'hybrid' }, service }),
    /Unknown water heater/,
  );
});

test('set_target_temperature sets the setpoint and returns it', async () => {
  const { gladys, factory, service, device } = await setup();
  const outputs = await SCENE_ACTIONS.set_target_temperature(gladys, {
    fields: { device, temperature: 130 },
    service,
  });
  assert.deepEqual(outputs, { temperature: 130 });
  assert.deepEqual(factory.calls, [['target', 'AC000W001', 130]]);
  assertOutputsDeclared('set_target_temperature', outputs);
});

test('refresh reads the cloud and counts the heaters', async () => {
  const { gladys, service } = await setup();
  const outputs = await SCENE_ACTIONS.refresh(gladys, { service });
  assert.deepEqual(outputs, { heaters: 1 });
  assertOutputsDeclared('refresh', outputs);
});

test('the trigger data only carries keys the triggers declare', async () => {
  const gladys = createFakeGladys();
  const heaters = [heater()];
  const service = createService(gladys, { createClient: fakeClientFactory(heaters) });
  service.configure(config);
  await service.refresh();
  heaters[0] = heater({ heatMode: 2, error: true });
  await service.refresh();
  const keys = new Set(gladys.fake.sceneEvents.map((event) => event.key));
  assert.deepEqual(keys, new Set([HEAT_MODE_CHANGED_TRIGGER, HEATER_ERROR_TRIGGER]));
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = declarationOf('scene_triggers', key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object');
    }
    for (const field of trigger.fields.filter((f) => f.options)) {
      assert.ok(
        field.options.some((o) => o.value === data[field.key]),
        `${key}.${field.key}`,
      );
    }
  }
});

test('test_connection reports the heaters found, or the missing credentials', async () => {
  const { gladys, service } = await setup();
  const ok = await ACTIONS.test_connection(gladys, { service, config });
  assert.match(ok.en, /1 water heater/);
  const empty = createService(gladys, { createClient: fakeClientFactory([]) });
  const missing = await ACTIONS.test_connection(gladys, {
    service: empty,
    config: normalizeConfig(),
  });
  assert.match(missing.en, /Enter the e-mail/);
});
