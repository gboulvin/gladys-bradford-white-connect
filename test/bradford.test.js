import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BradfordAuthError,
  HEAT_MODES,
  createBradfordClient,
  supportedHeatModes,
  toSnapshot,
} from '../src/bradford.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

// Scripted cloud: answers by method + path, records every request.
function fakeCloud(routes) {
  const requests = [];
  const fetchImpl = async (url, options) => {
    const { pathname } = new URL(url);
    requests.push({
      method: options.method,
      pathname,
      headers: options.headers,
      body: options.body,
    });
    const route = routes[`${options.method} ${pathname}`];
    return typeof route === 'function' ? route() : route;
  };
  return { fetchImpl, requests };
}

const property = (name, value) => ({ property: { name, value } });

test('getHeaters signs in, then reads the devices and their properties', async () => {
  const { fetchImpl, requests } = fakeCloud({
    'POST /users/sign_in.json': json({ access_token: 'tok' }),
    'GET /apiv1/devices.json': json([
      { device: { dsn: 'D1', product_name: 'Tank', model: 'M', connection_status: 'Online' } },
    ]),
    'GET /apiv1/dsns/D1/properties.json': json([
      property('tank_temp', 120.5),
      property('water_setpoint_out', '125'),
      property('current_heat_mode', '2'),
      property('comp_status', 1),
      property('upper_status', 0),
      property('global_error', 0),
    ]),
  });
  const client = createBradfordClient({ email: 'a@b.c', password: 'pw', fetchImpl });
  const [heater] = await client.getHeaters();
  assert.equal(heater.dsn, 'D1');
  assert.equal(heater.tankTemperature, 120.5);
  assert.equal(heater.targetTemperature, 125);
  assert.equal(heater.heatMode, HEAT_MODES.HEAT_PUMP);
  assert.equal(heater.heating, true);
  assert.equal(heater.error, false);
  assert.equal(heater.overheat, null, 'a property the unit does not report stays null');
  const login = JSON.parse(requests[0].body);
  assert.equal(login.user.email, 'a@b.c');
  assert.equal(requests[1].headers.authorization, 'auth_token tok');
});

test('a rejected login is an authentication error', async () => {
  const { fetchImpl } = fakeCloud({ 'POST /users/sign_in.json': json({}, 401) });
  const client = createBradfordClient({ email: 'a', password: 'b', fetchImpl });
  await assert.rejects(client.getHeaters(), BradfordAuthError);
});

test('an expired token triggers one new login and a retry', async () => {
  let devicesCalls = 0;
  let logins = 0;
  const { fetchImpl } = fakeCloud({
    'POST /users/sign_in.json': () => {
      logins += 1;
      return json({ access_token: `tok${logins}` });
    },
    'GET /apiv1/devices.json': () => {
      devicesCalls += 1;
      return devicesCalls === 1 ? json({}, 401) : json([]);
    },
  });
  const client = createBradfordClient({ email: 'a', password: 'b', fetchImpl });
  assert.deepEqual(await client.getHeaters(), []);
  assert.equal(logins, 2);
});

test('commands post a datapoint on the right property', async () => {
  const { fetchImpl, requests } = fakeCloud({
    'POST /users/sign_in.json': json({ access_token: 'tok' }),
    'POST /apiv1/dsns/D1/properties/set_heat_mode_2/datapoints.json': json({}),
    'POST /apiv1/dsns/D1/properties/water_setpoint_in/datapoints.json': json({}),
  });
  const client = createBradfordClient({ email: 'a', password: 'b', fetchImpl });
  await client.setHeatMode('D1', HEAT_MODES.HEAT_PUMP);
  await client.setTargetTemperature('D1', 130);
  assert.deepEqual(JSON.parse(requests[1].body), { datapoint: { value: 2 } });
  assert.deepEqual(JSON.parse(requests[2].body), { datapoint: { value: 130 } });
});

test('a server error is reported with its status, never with the credentials', async () => {
  const { fetchImpl } = fakeCloud({
    'POST /users/sign_in.json': json({ access_token: 'tok' }),
    'GET /apiv1/devices.json': json({}, 500),
  });
  const client = createBradfordClient({ email: 'a', password: 'secret-pw', fetchImpl });
  await assert.rejects(client.getHeaters(), (err) => {
    assert.match(err.message, /500/);
    assert.ok(!err.message.includes('secret-pw'));
    return true;
  });
});

test('supportedHeatModes drops Hybrid+ on the models without it', () => {
  assert.ok(!supportedHeatModes('RE2H50S10-1NCWT').includes(HEAT_MODES.HYBRID_PLUS));
  assert.ok(supportedHeatModes('OTHER').includes(HEAT_MODES.HYBRID_PLUS));
});

test('toSnapshot ignores an unknown heat mode', () => {
  assert.equal(toSnapshot({ dsn: 'D' }, { current_heat_mode: '9' }).heatMode, null);
});
