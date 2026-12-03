# Bradford White Connect

Überwachen und steuern Sie Ihre Bradford White Warmwasserbereiter (App Bradford White Connect, Cloud) von Gladys aus.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Bradford White Connect** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie ein:

- **E-Mail** und **Passwort**: das Konto der mobilen App Bradford White Connect (Cloud-Zugang, keine lokale Verbindung).
- **Aktualisierungsintervall**: wie oft die Cloud gelesen wird, in Sekunden (60 bis 3600, standardmäßig 300).
- Speichern Sie und prüfen Sie die Anmeldung mit **Konto testen**. Falsche Zugangsdaten zeigen „Anmeldung abgelehnt“ im Verbindungsstatus.

## Verwendung

Jeder Warmwasserbereiter des Kontos erscheint im Tab Erkennung: fügen Sie ihn hinzu, um seine Funktionen zu erhalten: **Modus**, **Zieltemperatur** (°F, innerhalb der Grenzen des Geräts), **Tanktemperatur** und **Heizen** (nur lesen). Die Gladys-Modi entsprechen denen des Geräts: Auto = Hybrid, Eco = Wärmepumpe, Boost = Hoher Bedarf (Hybrid+, nicht bei jedem Modell), Manuell = Elektrisch, Abwesend = Urlaub. Aus und Programm werden nicht unterstützt.

## Szenen und Dashboards

**Auslöser**: _Heizmodus geändert_ (Filter nach Gerät und neuem Modus) und _Störung des Warmwasserbereiters_ (Fehler oder Überhitzung, mit der Tanktemperatur).

**Aktionen**: _Heizmodus einstellen_, _Zieltemperatur einstellen_ (°F) und _Warmwasserbereiter aktualisieren_.

**Widget** _Warmwasserbereiter_: Tanktemperatur live, Modus, Verbindung und Warnungen jedes Geräts, mit Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-bradford-white-connect/issues).
