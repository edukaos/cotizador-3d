# Auditoría de errores y seguridad — Cotizador 3D

Fecha: 4 de diciembre de 2026.
Código revisado: `1e8ad5852846fc36ebd938a22b4349539e23f6d8` (main, PR #14).
Sitio comprobado: https://cotizador.quiron3d.com/.
Estado: correcciones incorporadas en esta entrega, con pruebas de regresión. La protección del seguimiento requiere actualizar el Apps Script privado a versión 4; no se instala desde Cloudflare.

## Resultado

La auditoría inicial confirmó tres problemas de prioridad alta y dos de prioridad media sobre el código indicado. Se conserva aquí la descripción de esos fallos para futuras revisiones. Las pruebas de regresión de `tests/flows.test.cjs` verifican ahora su corrección, además de conservar las pruebas anteriores.

### A1 — Alta: un enlace de cliente puede revelar pedidos de un cliente borrado

Ubicación: `Codigo.gs:117-122`, especialmente la condición de la línea 122.
Alcance: seguimiento público del modo de planilla / Apps Script.

Cuando un pedido tiene `clientId` pero ese cliente ya no existe en la agenda, el servidor abandona el identificador y busca por nombre. Si después se registra a otra persona con el mismo nombre, el token de la persona nueva permite ver los pedidos de la anterior. Los pedidos antiguos sin identificador también resultan ambiguos si hay nombres repetidos.

Reproducción confirmada: pedido `old-private-order` asociado a `deleted-client`, cliente nuevo `new-client` llamado Ana, token del cliente nuevo. La respuesta de seguimiento incluye `old-private-order`.

Corrección recomendada: exigir igualdad del identificador para cualquier pedido que ya tenga `clientId`, aunque el cliente original haya sido borrado. Para pedidos realmente antiguos sin identificador, asignar la relación de manera explícita y no autorizar enlaces por nombres ambiguos. La corrección requiere actualizar el proyecto privado de Apps Script; desplegar la web no actualiza ese servidor.

### A2 — Alta: un fallo de la cola puede hacer desaparecer un cambio local después de recargar

Ubicaciones: `index.html:2892-2899`, `index.html:3142-3147` y `index.html:2918-2919`.
Alcance: cuenta Google / Firebase.

El contenido se guarda primero en la copia local y después en la cola de sincronización, mediante operaciones distintas. Si la segunda operación falla, por ejemplo por falta de espacio, la copia local contiene un registro que la cuenta todavía no tiene. Al recargar, la primera respuesta de la cuenta puede reemplazar esa copia local sin la modificación pendiente. La recuperación de conflictos usa el estado visible actual en lugar del contenido conservado en el diario de recuperación.

Reproducción confirmada: se simula un `QuotaExceededError` únicamente al escribir `account-queue:shared-user`. La pieza nueva queda en el almacenamiento local y no en el servidor. Al recargar desaparece de la copia activa; elegir guardar la versión local en el aviso de recuperación tampoco la restaura. El diario puede conservar información que permitiría una recuperación técnica, por lo que no se afirma que todos los bytes hayan sido eliminados.

Corrección recomendada: hacer durable la modificación y su operación pendiente de manera atómica, o conservar un diario que no se descarte hasta confirmar ambas escrituras. Reconciliar esa información antes de aplicar el primer estado remoto y utilizar la copia del diario al resolver una recuperación.

### A3 — Alta: reintentar un pago incierto puede contabilizarlo dos veces

Ubicación: `index.html:1852-1855`.
Alcance: registro individual de pagos en el modo de planilla / Apps Script.

Si el servidor guarda un pago pero se pierde la respuesta, el navegador informa que no pudo registrarlo y conserva su estado anterior. Si el usuario vuelve a registrar el mismo pago, el servidor devuelve la versión que ya contiene el primero. El manejador de conflictos agrega automáticamente el segundo pago a esa versión. Los pagos individuales no tienen un identificador de operación persistente para reconocer el resultado incierto.

Reproducción confirmada: un solo pago real de $100, con la primera respuesta abortada después de persistir en el servidor simulado. El reintento deja dos entradas por un total de $200.

Corrección recomendada: identificador persistente para cada operación y confirmación o reintento de la misma operación cuando el resultado sea incierto. No deduplicar solamente por fecha e importe: dos pagos legítimos iguales deben seguir siendo posibles.

### A4 — Media: una copia inválida puede persistir datos que impiden abrir la aplicación

Ubicación: `index.html:2802-2812`; restauración a partir de `index.html:2778`.
Alcance: restauración de archivos JSON.

Se comprueban los identificadores, parte de la estructura y varios valores numéricos, pero no todos los tipos usados por la interfaz. Por ejemplo, `orders[].client` admite un objeto. La restauración puede persistir ese pedido antes de que la interfaz falle al ejecutar operaciones de texto sobre el cliente.

Reproducción confirmada: copia con un pedido cuyo cliente es `{ "not": "text" }`. La copia llega a la confirmación de restauración, persiste el pedido y la carga posterior falla con una llamada a `.trim()` sobre un valor no textual.

Corrección recomendada: validar el esquema completo antes de la primera modificación y preparar la importación sin persistir registros inválidos. Incluir tipos de cliente, nombres, fechas, campos de texto y estructuras anidadas, además de los importes y cantidades.

### A5 — Media: un arranque sin la biblioteca de Firebase no se reconecta automáticamente

Ubicación: `js/account.js:88`, `js/account.js:91` y `js/account.js:96`.
Alcance: cuenta recordada cuando la biblioteca de Firebase no pudo cargarse al abrir la página.

La aplicación permite continuar con la copia de esa cuenta y una cola local. Al recuperar Internet, el evento `online` solo intenta vaciar la cola; si la biblioteca aún no fue inicializada, esa función sale sin cargarla. Por lo tanto, volver a tener conexión no basta para reanudar la sincronización en este caso.

Reproducción confirmada: se bloquea la carga inicial de Firebase, se guarda una pieza y se restablece la red. Después del evento `online` y 35 segundos simulados, el cambio sigue pendiente. El botón Reintentar sí permite continuar, y recargar también permite hacerlo.

Corrección recomendada: inicializar el servicio pendiente al recuperar la conexión y después vaciar la cola, manteniendo visible cualquier error y evitando inicializaciones simultáneas.

## Comprobaciones satisfactorias y límites

- Las 37 pruebas existentes pasan en Chromium, con almacenamiento real del navegador y simulación de Auth/red para las cuentas de prueba.
- La consulta anónima de control a Firestore en producción devuelve HTTP 403 `PERMISSION_DENIED` con `Missing or insufficient permissions.`.
- En el sitio publicado se observaron `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`.
- La página pública de pedidos tiene una política CSP, escapa los textos que incorpora al HTML y restringe las imágenes a formatos de datos permitidos.
- Los fallos adicionales se reprodujeron en un entorno aislado. No se usaron pedidos privados reales, tokens de clientes reales ni escrituras en servicios de producción.
- La auditoría del servidor de planilla se realizó sobre `Codigo.gs` del repositorio; no se verificó la versión que el propietario tiene desplegada en su proyecto privado de Google. Tampoco se inspeccionaron registros administrativos de Google.
- Este informe conserva la evidencia de la auditoría inicial. Las reproducciones corregidas forman parte del repositorio para poder retomarlas con otra herramienta.

## Estado de las correcciones

- A1: autorización por `clientId` en el servidor y vinculación explícita de pedidos antiguos desde la interfaz. Requiere Apps Script 4.
- A2: contenido y cola se confirman juntos en IndexedDB; los acuses preservan cambios de otra pestaña; la recuperación usa el contenido del diario y no lo reemplaza con la primera respuesta remota.
- A3: operaciones de pago identificadas y conservadas antes del envío, verificadas contra la planilla antes de reintentarlas. Los importes iguales de operaciones nuevas siguen permitidos.
- A4: validación completa de tipos de texto, estructuras y valores antes de modificar los datos, incluyendo borradores incompletos válidos.
- A5: el evento de conexión inicializa Firebase si faltaba la biblioteca y continúa la cola automáticamente.

## Evidencia reproducible actual

```sh
node --test tests/*.test.cjs
node --test --test-name-pattern='^security:' tests/flows.test.cjs
```

Las pruebas de seguridad se ejecutan con datos simulados y almacenamiento real de Chromium. La prueba de acceso anónimo a Firestore de la auditoría original devolvió 403. Ver `CONTINUIDAD.md` para la arquitectura, límites y pasos de publicación.
