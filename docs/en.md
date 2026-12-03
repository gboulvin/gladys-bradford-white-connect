# Bradford White Connect

Monitor and control your Bradford White water heaters (Bradford White Connect app, cloud) from Gladys.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Bradford White Connect** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **E-mail** and **Password**: the account you use in the Bradford White Connect mobile app (cloud access, no local connection).
- **Refresh interval**: how often the cloud is read, in seconds (60 to 3600, 300 by default).
- Save, then use **Test the account** to check the login. Wrong credentials show "Login refused" in the connection status.

## Usage

Each water heater of the account appears in the Discovery tab: add it to get its features: **mode**, **target temperature** (°F, within the limits of the unit), **tank temperature** and **heating** (read-only). Gladys heating modes map to the appliance as: Auto = Hybrid, Eco = Heat pump, Boost = High demand (Hybrid+, not on every model), Manual = Electric, Away = Vacation. Off and Program are not supported.

## Scenes and dashboards

**Triggers**: _Heating mode changed_ (filter by heater and new mode) and _Water heater fault_ (error or overheat, with the tank temperature).

**Actions**: _Set the heating mode_, _Set the target temperature_ (°F) and _Refresh the water heaters_.

**Widget** _Water heaters_: live tank temperature, mode, connection and alerts for each heater, with a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-bradford-white-connect/issues).
