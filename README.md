# Bradford White Connect

Monitor and control Bradford White water heaters (Bradford White Connect cloud) from Gladys.

_Surveillez et pilotez vos chauffe-eau Bradford White depuis Gladys._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

## Install

From Gladys: **Integrations** → external integrations store → **Bradford White Connect** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-bradford-white-connect · Open in a codespace: https://codespaces.new/gboulvin/gladys-bradford-white-connect

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-bradford-white-connect:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
