# Trabajar en este repositorio

Cotizador de impresión 3D de Quirón. Leer primero `README.md` y `docs/CONTINUIDAD.md`.

## Arquitectura y límites

- Aplicación estática en `index.html`, CSS y JavaScript local; Cloudflare Pages publica `main` por integración con GitHub.
- Tres modos distintos: navegador/archivo, cuenta Firebase y planilla privada con Apps Script. Nunca mezclar sus espacios de datos ni credenciales.
- `Codigo.gs` es una plantilla del servidor privado de Google. Un despliegue en Cloudflare no la instala. Explicar cuando una corrección depende de actualizar ese script.
- `js/firebase-config.js` contiene configuración web pública, restringida a las APIs de Firebase. No colocar claves de Gemini, claves privadas, secretos OAuth, claves de servicio ni la clave administrativa del script en el repositorio.

## Invariantes

- La copia local de una cuenta y su operación pendiente se confirman en la misma transacción IndexedDB. No reemplazar la cola con una instantánea de memoria: confirmar solo las operaciones efectivamente enviadas y conservar cambios posteriores o de otra pestaña.
- No sobrescribir un diario de recuperación con la primera respuesta remota. Resolver desde el contenido conservado en el diario.
- Los enlaces públicos de clientes autorizan por `clientId`, nunca por nombre. Vincular pedidos antiguos sin identificador requiere confirmación del propietario.
- Los pagos individuales conservan un identificador estable. Ante una respuesta incierta, verificar o reintentar esa misma operación; no deduplicar por fecha/importe.
- Validar completamente una copia antes de escribir. Los borradores pueden estar incompletos, pero sus tipos y valores deben ser válidos.
- Nunca asumir que falta una imagen porque se borró: la planilla guarda miniaturas separadas. Completar faltantes sin reemplazar pagos, datos o imágenes actuales.

## Verificación y publicación

- Ejecutar `node --test tests/*.test.cjs` con Node.js, Playwright y Chromium. `CHROMIUM_PATH` permite indicar otro ejecutable.
- Auth y red se simulan en las pruebas. El almacenamiento local y los archivos se ejercitan en Chromium real. Una prueba simulada no confirma una sesión privada real de Google.
- Usar datos de prueba para reproducir fallos; no escribir en datos privados de producción para verificar.
- Documentar cambios, compatibilidad, pruebas y pasos manuales en `docs/`. Mantener actualizado `docs/CONTINUIDAD.md`.
- Al publicar un cambio estático, actualizar la versión de caché de `sw.js`, comprobar el despliegue de Cloudflare y verificar los archivos del dominio oficial. Publicar dentro del alcance autorizado por el propietario.
- Preservar los valores privados personalizados al explicar una actualización de Apps Script. No pedir volver a crear el proyecto, la planilla o la implementación si no es necesario.
