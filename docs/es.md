# Bradford White Connect

Supervise y controle sus calentadores Bradford White (aplicación Bradford White Connect, nube) desde Gladys.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Bradford White Connect** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** y rellene:

- **Correo electrónico** y **Contraseña**: la cuenta de la aplicación móvil Bradford White Connect (acceso a la nube, sin conexión local).
- **Intervalo de actualización**: con qué frecuencia se lee la nube, en segundos (de 60 a 3600, 300 por defecto).
- Guarde y use **Probar la cuenta** para comprobar el acceso. Unas credenciales erróneas muestran «Acceso rechazado» en el estado de conexión.

## Uso

Cada calentador de la cuenta aparece en la pestaña Descubrimiento: añádalo para obtener sus funciones: **modo**, **temperatura objetivo** (°F, dentro de los límites del equipo), **temperatura del depósito** y **calentando** (solo lectura). Los modos de Gladys equivalen a los del equipo: Auto = Híbrido, Eco = Bomba de calor, Boost = Alta demanda (Híbrido+, no en todos los modelos), Manual = Eléctrico, Ausente = Vacaciones. Apagado y Programa no se admiten.

## Escenas y paneles

**Disparadores**: _Modo de calentamiento cambiado_ (filtro por calentador y nuevo modo) y _Avería del calentador_ (error o sobrecalentamiento, con la temperatura del depósito).

**Acciones**: _Ajustar el modo de calentamiento_, _Ajustar la temperatura objetivo_ (°F) y _Actualizar los calentadores_.

**Widget** _Calentadores_: temperatura del depósito en directo, modo, conexión y alertas de cada calentador, con un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-bradford-white-connect/issues).
