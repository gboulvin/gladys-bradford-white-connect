import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { fakeClientFactory, heater } from './fixtures.js';

test('an error of Gladys after the connection does not escape the connected listener', async () => {
  const gladys = createFakeGladys({ config: { email: 'a@b.c', password: 'pw' } });
  registerHandlers(gladys, { createClient: fakeClientFactory([heater()]) });
  const read = gladys.getConfig.bind(gladys);
  let reads = 0;
  gladys.getConfig = async () => {
    reads += 1;
    if (reads > 1) throw new Error('GET /config failed (503)');
    return read();
  };
  await gladys.connect();
  assert.equal(reads, 2);
  // The configuration the SDK read on connection is used instead.
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('a refused connection status does not escape the connected listener', async () => {
  const gladys = createFakeGladys();
  registerHandlers(gladys, { createClient: fakeClientFactory([heater()]) });
  let calls = 0;
  gladys.setConnectionStatus = async () => {
    calls += 1;
    throw new Error('POST /connection_status failed (429)');
  };
  await gladys.connect();
  assert.equal(calls, 1);
});
