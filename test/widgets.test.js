import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/devices/index.js';
import { WATER_HEATERS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { fakeClientFactory, heater } from './fixtures.js';

const widget = WIDGETS[WATER_HEATERS_WIDGET];
const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });

async function setup(heaters = [heater()]) {
  const gladys = createFakeGladys();
  const service = createService(gladys, { createClient: fakeClientFactory(heaters) });
  service.configure(config);
  await service.refresh();
  return { gladys, service };
}

const getContent = ({ gladys, service }) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config, service });

test('the content is rendered exactly as sent', async () => {
  const content = await getContent(await setup());
  assert.deepEqual(validateWidgetContent(content), []);
});

test('a fault and an offline heater are shown as such, still valid', async () => {
  const content = await getContent(await setup([heater({ online: false, overheat: true })]));
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.color === 'danger'));
  assert.equal(status.items.length, 3, 'mode, connection and alert');
});

test('the live tile references a feature the integration publishes', async () => {
  const ctx = await setup();
  const ids = new Set(
    ctx.service.buildDiscoveredDevices().flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = (await getContent(ctx)).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 1);
  assert.ok(ids.has(tiles[0].device_feature));
});

test('without any heater the widget explains it, still valid', async () => {
  const content = await getContent(await setup([]));
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button reads the cloud and answers a short toast', async () => {
  const ctx = await setup();
  const content = await getContent(ctx);
  const button = content.components.find((c) => c.type === 'button');
  const message = await widget.action(ctx.gladys, {
    actionKey: button.action.key,
    service: ctx.service,
  });
  assert.ok(message.en && message.en.length <= 200);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const ctx = await setup();
  await assert.rejects(
    widget.action(ctx.gladys, { actionKey: 'unknown', service: ctx.service }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
