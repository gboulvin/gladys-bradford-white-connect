// -----------------------------------------------------------------------------
// Client of the Bradford White Connect cloud.
//
// The Bradford White Connect app runs on the Ayla Networks cloud. The app id
// and secret below are the public identifiers of the mobile app (the same ones
// the Home Assistant integration uses): they identify the application, not the
// user, who signs in with their own account. No network call happens at import
// time, and `fetch` is injectable so the tests never touch the network.
// -----------------------------------------------------------------------------

const USER_URL = 'https://user-field.aylanetworks.com';
const DEVICE_URL = 'https://ads-field.aylanetworks.com';
const APP_ID = 'BW-Bw-id';
const APP_SECRET = 'BW-1rzhJw2BsALGBW2PVLTqaJIn-yE';
const REQUEST_TIMEOUT_MS = 30_000;

// Heating modes of the appliance, as the cloud numbers them.
export const HEAT_MODES = {
  HYBRID: 0,
  ELECTRIC: 1,
  HEAT_PUMP: 2,
  HYBRID_PLUS: 3,
  VACATION: 4,
};

// Models without the high demand mode (Hybrid+).
const MODELS_WITHOUT_HYBRID_PLUS = ['RE2H50S10-1NCWT', 'RE2H65T10-1NCWT', 'RE2H80T10-1NCWT'];

/** Heating modes a given appliance model supports. */
export function supportedHeatModes(model) {
  const modes = [HEAT_MODES.HYBRID, HEAT_MODES.ELECTRIC, HEAT_MODES.HEAT_PUMP, HEAT_MODES.VACATION];
  if (!MODELS_WITHOUT_HYBRID_PLUS.includes(String(model ?? '').trim())) {
    modes.push(HEAT_MODES.HYBRID_PLUS);
  }
  return modes;
}

export class BradfordAuthError extends Error {}

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const toFlag = (value) => (value === null || value === undefined ? null : Number(value) === 1);

/**
 * Turn the raw cloud properties into the snapshot the integration works with.
 * A property the unit does not report stays `null`.
 */
export function toSnapshot(device, props) {
  const heatMode = toNumber(props.current_heat_mode);
  const running = [props.comp_status, props.upper_status, props.lower_status].map(toFlag);
  return {
    dsn: device.dsn,
    name: props.product_name || device.product_name || device.dsn,
    model: props.appliance_model_out ?? device.model ?? null,
    online: device.connection_status !== 'Offline',
    tankTemperature: toNumber(props.tank_temp),
    targetTemperature: toNumber(props.water_setpoint_out),
    minTemperature: toNumber(props.water_setpoint_min),
    maxTemperature: toNumber(props.water_setpoint_max),
    heatMode: Object.values(HEAT_MODES).includes(heatMode) ? heatMode : null,
    heating: running.every((flag) => flag === null) ? null : running.some(Boolean),
    error: toFlag(props.global_error),
    overheat: toFlag(props.water_overheat_notify),
  };
}

export function createBradfordClient({ email, password, fetchImpl = fetch }) {
  let token = null;

  async function request(method, url, { headers = {}, body } = {}) {
    const response = await fetchImpl(url, {
      method,
      headers: { accept: 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return response;
  }

  async function authenticate() {
    const response = await request('POST', `${USER_URL}/users/sign_in.json`, {
      headers: { 'content-type': 'application/json' },
      body: { user: { email, password, application: { app_id: APP_ID, app_secret: APP_SECRET } } },
    });
    if (response.status === 401 || response.status === 404) {
      throw new BradfordAuthError('Login rejected: invalid e-mail or password');
    }
    if (!response.ok) {
      throw new Error(`Login failed (HTTP ${response.status})`);
    }
    const json = await response.json();
    if (!json.access_token) {
      throw new BradfordAuthError('Login answered without a token');
    }
    token = json.access_token;
  }

  // Authenticated call: signs in lazily, and once more when the token expired.
  async function call(method, path, body) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!token) {
        await authenticate();
      }
      const headers = { authorization: `auth_token ${token}` };
      if (body !== undefined) {
        headers['content-type'] = 'application/json';
        headers['x-ayla-source'] = 'Mobile';
      }
      const response = await request(method, `${DEVICE_URL}${path}`, { headers, body });
      if (response.status === 401 && attempt === 0) {
        token = null;
        continue;
      }
      if (!response.ok) {
        throw new Error(`Bradford White cloud answered HTTP ${response.status}`);
      }
      return response.json();
    }
    throw new BradfordAuthError('The cloud keeps refusing the session');
  }

  async function getProperties(dsn) {
    const list = await call('GET', `/apiv1/dsns/${encodeURIComponent(dsn)}/properties.json`);
    return Object.fromEntries(list.map(({ property }) => [property.name, property.value]));
  }

  async function setDatapoint(dsn, property, value) {
    await call(
      'POST',
      `/apiv1/dsns/${encodeURIComponent(dsn)}/properties/${property}/datapoints.json`,
      { datapoint: { value } },
    );
  }

  return {
    authenticate,
    /** Every water heater of the account, as snapshots. */
    async getHeaters() {
      const list = await call('GET', '/apiv1/devices.json');
      return Promise.all(
        list.map(async ({ device }) => toSnapshot(device, await getProperties(device.dsn))),
      );
    },
    setHeatMode: (dsn, mode) => setDatapoint(dsn, `set_heat_mode_${mode}`, mode),
    setTargetTemperature: (dsn, fahrenheit) => setDatapoint(dsn, 'water_setpoint_in', fahrenheit),
  };
}
