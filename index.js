// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The cloud
// client lives in src/bradford.js, the heaters in src/devices/, and the scene
// actions and widget in src/scenes.js and src/widgets.js.
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment. Handlers are registered
// BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { BradfordAuthError } from './src/bradford.js';
import { createService } from './src/devices/index.js';
import { ACTIONS } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createService(gladys);

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Read the cloud, publish the devices, and report the connection status shown
// in the Configuration screen.
async function synchronize() {
  service.configure(config);
  if (!service.configured) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter your Bradford White Connect e-mail and password.',
      fr: 'Saisissez votre e-mail et mot de passe Bradford White Connect.',
      de: 'Geben Sie Ihre Bradford White Connect E-Mail und Ihr Passwort ein.',
      es: 'Introduzca su correo y contraseña de Bradford White Connect.',
    });
    return;
  }
  try {
    await service.refresh();
    await gladys.publishDiscoveredDevices(service.buildDiscoveredDevices());
    await gladys.setConnectionStatus(true);
  } catch (err) {
    // Never log the credentials: the error messages carry none.
    logger.error('Bradford White Connect synchronization failed', err);
    await gladys
      .setConnectionStatus(
        false,
        err instanceof BradfordAuthError
          ? {
              en: 'Login refused: check the e-mail and password.',
              fr: 'Connexion refusée : vérifiez l’e-mail et le mot de passe.',
              de: 'Anmeldung abgelehnt: E-Mail und Passwort prüfen.',
              es: 'Acceso rechazado: revise el correo y la contraseña.',
            }
          : {
              en: 'The Bradford White cloud is unreachable, retrying later.',
              fr: 'Le cloud Bradford White est injoignable, nouvel essai plus tard.',
              de: 'Die Bradford White Cloud ist nicht erreichbar, neuer Versuch später.',
              es: 'La nube de Bradford White no responde, se reintentará más tarde.',
            },
      )
      .catch(() => {});
  }
  refreshWidgets(gladys);
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the account');
  service.configure(config);
  if (service.configured) {
    await service.refresh();
  }
  await gladys.publishDiscoveredDevices(service.buildDiscoveredDevices());
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.setFeatureValue(device.external_id, feature.external_id, value);
  refreshWidgets(gladys);
});

// --- Polling: Gladys polls every device once a minute ------------------------
// One cloud read serves the whole account, at the interval the user chose.
gladys.onPoll(async () => {
  service.configure(config);
  if (!service.configured) {
    return;
  }
  if (await service.refreshIfDue(config)) {
    refreshWidgets(gladys);
  }
});

// --- Manifest actions: buttons in the Configuration screen -------------------
for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () => handler(gladys, { config, service }));
}

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, service }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, service }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, service }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await synchronize();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  config = normalizeConfig(await gladys.getConfig());
  await synchronize();
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the Bradford White Connect integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
