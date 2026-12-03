// Manifest actions: buttons of the Configuration screen, keyed by the action
// `key` declared in gladys-assistant-integration.json.

export const ACTIONS = {
  // Sign in and count the heaters, so the user knows the account works.
  async test_connection(gladys, { service, config }) {
    service.configure(config);
    if (!service.configured) {
      return {
        en: 'Enter the e-mail and password first, then save.',
        fr: "Saisissez d'abord l'e-mail et le mot de passe, puis enregistrez.",
        de: 'Geben Sie zuerst E-Mail und Passwort ein und speichern Sie.',
        es: 'Introduzca primero el correo y la contraseña y guarde.',
      };
    }
    const heaters = await service.refresh();
    return {
      en: `Connected: ${heaters.length} water heater(s) found.`,
      fr: `Connecté : ${heaters.length} chauffe-eau trouvé(s).`,
      de: `Verbunden: ${heaters.length} Warmwasserbereiter gefunden.`,
      es: `Conectado: ${heaters.length} calentador(es) encontrado(s).`,
    };
  },
};
