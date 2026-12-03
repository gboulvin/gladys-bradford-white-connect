// -----------------------------------------------------------------------------
// Dashboard widget: the water heaters at a glance. The content is declarative
// (no HTML): the core renders it with its own theme and translations.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, DEVICE_TYPE, modeNameOf } from './devices/waterHeater.js';

const logger = createLogger({ name: 'widgets' });

export const WATER_HEATERS_WIDGET = 'water_heaters';
const ACTIONS = { REFRESH: 'refresh' };

const MODE_LABELS = {
  hybrid: { en: 'Hybrid', fr: 'Hybride', de: 'Hybrid', es: 'Híbrido' },
  hybrid_plus: { en: 'High demand', fr: 'Forte demande', de: 'Hoher Bedarf', es: 'Alta demanda' },
  heat_pump: { en: 'Heat pump', fr: 'Pompe à chaleur', de: 'Wärmepumpe', es: 'Bomba de calor' },
  electric: { en: 'Electric', fr: 'Électrique', de: 'Elektrisch', es: 'Eléctrico' },
  vacation: { en: 'Vacation', fr: 'Vacances', de: 'Urlaub', es: 'Vacaciones' },
};
const UNKNOWN = { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' };

function heaterComponents(gladys, heater) {
  const ids = gladys.externalIds(DEVICE_TYPE, heater.dsn);
  const modeName = modeNameOf(heater.heatMode);
  return [
    {
      type: 'value',
      label: heater.name,
      icon: 'thermometer',
      device_feature: ids.feature(FEATURE.TANK),
    },
    {
      type: 'status',
      items: [
        {
          label: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
          icon: 'settings',
          value: MODE_LABELS[modeName] ?? UNKNOWN,
          color: WIDGET_COLORS.NEUTRAL,
        },
        {
          label: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
          icon: 'wifi',
          value: heater.online
            ? { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' }
            : { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
          color: heater.online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
        },
        ...(heater.error || heater.overheat
          ? [
              {
                label: { en: 'Alert', fr: 'Alerte', de: 'Warnung', es: 'Alerta' },
                icon: 'alert-triangle',
                value: heater.overheat
                  ? {
                      en: 'Overheat',
                      fr: 'Surchauffe',
                      de: 'Überhitzung',
                      es: 'Sobrecalentamiento',
                    }
                  : { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
                color: WIDGET_COLORS.DANGER,
              },
            ]
          : []),
      ],
    },
  ];
}

export const WIDGETS = {
  [WATER_HEATERS_WIDGET]: {
    async get(gladys, { service }) {
      logger.debug(`onWidgetGet <- ${WATER_HEATERS_WIDGET}`);
      const heaters = [...service.heaters.values()];
      const components =
        heaters.length === 0
          ? [
              {
                type: 'text',
                text: {
                  en: 'No water heater found yet. Check the account in the integration settings.',
                  fr: "Aucun chauffe-eau pour l'instant. Vérifiez le compte dans la configuration.",
                  de: 'Noch kein Warmwasserbereiter gefunden. Prüfen Sie das Konto in den Einstellungen.',
                  es: 'Aún no hay calentadores. Revise la cuenta en la configuración.',
                },
              },
            ]
          : heaters.flatMap((heater) => heaterComponents(gladys, heater));
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      // Heater snapshots change at each cloud read: a short TTL is the safety
      // net, and the live tile follows the published states by itself.
      return { ttl_seconds: 120, components };
    },

    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${WATER_HEATERS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await service.refresh();
        return {
          en: 'Water heaters refreshed.',
          fr: 'Chauffe-eau rafraîchis.',
          de: 'Warmwasserbereiter aktualisiert.',
          es: 'Calentadores actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
