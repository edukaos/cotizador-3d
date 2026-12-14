# Recuperar datos sin sobrescribir las fuentes

## Primer paso: conservar las copias

La página `/recuperar` (`recuperar.html`) es independiente del cotizador. No carga Firebase, Google, el código principal ni persistencia de escritura. Lee los registros locales conocidos y el object store `kv` de `quiron-cotizador-3d` en transacciones **readonly**. Si la base no existe, no la crea. No renueva permisos ni abre los archivos de guardado automático.

La política CSP impide conexiones de red de la página. Solo se cargan sus recursos estáticos locales. No se leen ni exportan sesiones Firebase, tokens OAuth ni la URL/clave de Apps Script. La identidad recordada se limita a correo y UID; sirve para contextualizar las copias.

Se conservan por separado:

- Copias de navegador, cuentas y caché anterior de planilla, sin elegir una como correcta por su fecha.
- Versiones `local`, `base` y `remote` de diarios de otra pestaña o sesión, más instantáneas `recovery:` conservadas antes de aplicar cambios de cuenta.
- Operaciones pendientes con sus contenidos anterior y posterior, marcadas como **parciales**.
- Borradores de pieza y pedido. Las referencias a archivos adjuntos solo aportan metadatos; no se descargan originales de impresión.
- Metadatos de archivos de PC recordados. No se lee ni modifica el archivo físico.

El propietario puede examinar también archivos JSON de PC de hasta 32 MB. El contenido se procesa en memoria; no se restaura. Cada copia muestra cantidades, fecha, nombres y origen. La búsqueda encuentra nombres en copias antiguas. El resumen para compartir omite los registros completos y los datos de contacto.

La descarga usa `app: quiron-cotizador-3d-resguardo`, incompatible con la restauración normal. Es evidencia para comparar y preparar una recuperación, no una invitación a importar todo. La página también puede volver a examinar sus propios resguardos. Ante un error de acceso se indica que la revisión es parcial; no se interpreta como pérdida confirmada.

Antes de restaurar: confirmar origen, navegador/perfil y cuenta; preservar copia actual y versiones históricas; identificar los pedidos/pagos faltantes; preparar una mezcla por identificadores y revisar diferencias. No deduplicar pagos por fecha e importe. No publicar archivos de recuperación, contactos, capturas ni exportaciones privadas en GitHub.

## Antes de aplicar una respuesta de cuenta

Si una respuesta recibida quitaría registros locales, contiene versiones anteriores a las locales o reduce la cantidad de pagos de un pedido, se conserva una instantánea completa en IndexedDB con clave `recovery:<espacio>:<huella>`. La copia se agrega antes de aplicar la respuesta y no reemplaza una instantánea anterior. La inspección independiente también la muestra. Si no se puede preservar, la respuesta no reemplaza la vista local y se ofrece la revisión de conflictos existente.

Esto conserva evidencia para recuperaciones; no convierte la copia local en autoridad automática ni restaura datos borrados intencionalmente desde otro dispositivo. La cuenta sigue aplicando sus cambios después de conservar el resguardo.

## Protección de la copia a la planilla

La cuenta es el guardado principal cuando está iniciada. La planilla vinculada por Apps Script es una copia separada: ver una fila allí no la carga automáticamente en Firestore.

La copia automática anterior comparaba una lista de registros «enviados» con la instantánea actual y borraba las filas ausentes. También enviaba pedidos sin utilizar la condición de versión del servidor. Una instantánea incompleta o antigua podía borrar o retroceder datos de la planilla.

Ahora:

1. Se espera una instantánea confirmada y aplicada de la cuenta; la copia local inicial, el timeout o un snapshot de caché no habilitan la copia.
2. Antes de escribir se consulta la planilla y se comprueban clientes, pedidos y piezas. Si faltan registros locales, hay versiones más recientes en la planilla o la respuesta no es completa, se pausa la copia y se muestra un aviso.
3. Los pedidos se envían con `base` igual a la versión leída. Apps Script 4 ya admite esa condición. Un conflicto pausa la copia antes de confirmar el envío o aplicar efectos de Calendar.
4. **No se infieren borrados de filas a partir de ausencias.** La planilla conserva registros hasta una revisión explícita. Una eliminación intencional en la cuenta también puede requerir esa revisión; no habilitar de nuevo el borrado por diferencia de listas.
5. Una importación revisada permite volver a comprobar la copia. Si las diferencias persisten, se mantiene la pausa.

Esto protege la integración anterior mientras se simplifica. No es una sincronización bidireccional ni una solución a todos los conflictos entre sistemas. Los clientes y piezas de Apps Script no tienen la misma condición transaccional que los pedidos; no prometer atomicidad entre Firestore y Sheets. La autorización repetida de Drive/Calendar tampoco se resuelve con esta protección.

## Verificación y publicación

- `node --test tests/*.test.cjs`.
- `tests/recovery.test.cjs` verifica ausencia de escrituras y de acceso a credenciales, base inexistente, errores parciales, diarios de otras sesiones, colas, archivos, XSS, resguardo descargado y móvil.
- Las pruebas de flujos ejercitan el bloqueo de una planilla más completa o más reciente, la condición de versión de un pedido, la ausencia de borrados por un diario viejo y la espera de una primera respuesta de cuenta demorada.
- La caché pasa a `cotizador-3d-v34-recuperacion`. No se modifican reglas ni configuración Firebase, claves ni código del servidor privado. No se actualiza automáticamente el Apps Script del propietario.

Usar siempre datos sintéticos para las pruebas y comprobar la página publicada antes de darle el enlace al propietario. Su almacenamiento del navegador no está accesible desde el entorno Cloud de desarrollo.
