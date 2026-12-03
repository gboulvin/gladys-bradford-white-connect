// Shared fixtures: a heater snapshot and a fake cloud client (no network).
import { HEAT_MODES } from '../src/bradford.js';

export const heater = (overrides = {}) => ({
  dsn: 'AC000W001',
  name: 'Garage heater',
  model: 'RE2H80T10-1NCWT',
  online: true,
  tankTemperature: 118.5,
  targetTemperature: 120,
  minTemperature: 95,
  maxTemperature: 140,
  heatMode: HEAT_MODES.HYBRID,
  heating: false,
  error: false,
  overheat: false,
  ...overrides,
});

// A client whose heaters are an array the test mutates between reads.
export function fakeClientFactory(heaters) {
  const calls = [];
  const factory = (credentials) => ({
    credentials,
    getHeaters: async () => heaters.map((h) => ({ ...h })),
    setHeatMode: async (dsn, mode) => calls.push(['mode', dsn, mode]),
    setTargetTemperature: async (dsn, value) => calls.push(['target', dsn, value]),
  });
  factory.calls = calls;
  return factory;
}
