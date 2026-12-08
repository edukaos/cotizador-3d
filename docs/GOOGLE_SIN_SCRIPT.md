# Cuenta de Google sin script (link del cliente, Drive y Calendar)

Desde diciembre de 2026, con la cuenta de Google abierta, el cotizador no necesita el script de Apps Script:

- **Link del cliente**: cada cliente con link tiene un documento público `tracking/{token}` en Firestore con solo lo que ve el cliente (sin costos ni notas). `pedido.html` lo lee primero; si no existe, usa el script (links viejos `#s=…&c=…`). Los avisos de pago del cliente van a `tracking/{token}/notices` con el comprobante comprimido (hasta ~500 KB).
- **Drive** (`drive.file`): STL/3MF y comprobantes se suben a la carpeta «Cotizador 3D» del Drive del usuario. El cotizador solo ve los archivos que crea.
- **Calendar** (`calendar.events`): las entregas de pedidos activos se agendan en el calendario principal y se actualizan o borran al cambiar.
- Los permisos se piden después de iniciar sesión, explicando cada uno (también desde Mi cuenta › Permisos de Google). Si falta alguno, un aviso dice qué no funciona. El acceso dura una hora; se renueva en el próximo clic.
- La planilla con script queda opcional (Mi cuenta › Planilla de Google).

## Configuración (una sola vez, por el propietario)

1. **Firestore › Reglas**: agregar el bloque `tracking` de [firestore.rules](../firestore.rules) sin borrar las reglas existentes del proyecto.
2. **Google Cloud (proyecto quiron3d-tienda)**:
   - Habilitar *Google Drive API* y *Google Calendar API*.
   - En *Credenciales*, usar el cliente OAuth web (el creado por Firebase sirve) y agregar `https://cotizador.quiron3d.com` en *Orígenes de JavaScript autorizados*.
   - En *Pantalla de consentimiento / Acceso a los datos*, agregar los scopes `drive.file` y `calendar.events`.
   - Poner el ID de cliente en `window.COTIZADOR_GOOGLE_CLIENT_ID` de `js/firebase-config.js` (es público). Vacío = Drive y Calendar apagados.
3. **Para ofrecerlo al público**: `calendar.events` es un permiso sensible. Hasta que Google verifique la app, los usuarios ven «Google no verificó esta app» y hay un tope de 100 usuarios. La verificación pide página de inicio y política de privacidad en el dominio, y un video mostrando el uso del permiso; tarda días. `drive.file` no es sensible.

## Pruebas

`tests/flows.test.cjs` simula Google Identity Services, Drive y Calendar: aviso de permisos faltantes, comprobante subido a Drive, agenda solo de pedidos activos, guardado del id del evento y borrado al eliminar el pedido. La publicación del link y la página del cliente se prueban con Firestore simulado.

## Verificación de Google (uso público)

Drive y Calendar usan su propio proyecto de Google Cloud, `cotizador-3d-517121` («Cotizador 3D», cliente «Cotizador web»), separado de `quiron3d-tienda` (Firebase: inicio de sesión y base de datos, compartido con la tienda y Clara finanzas). Para que cualquier persona pueda dar los permisos de Drive y Calendar, la app tiene que estar en producción y verificada (`calendar.events` es un permiso sensible).

- Página principal: `https://cotizador.quiron3d.com/` (el pie enlaza la política).
- Política de privacidad y condiciones: `https://cotizador.quiron3d.com/privacidad` (`privacidad.html`, con resumen en inglés y la cláusula de uso limitado de Google).
- Dominio `quiron3d.com` verificado en Google Search Console por DNS (Cloudflare).
- Dominios autorizados: solo los que se pueden verificar o son de Firebase.
- Video de demostración en YouTube (no listado), con la pantalla de permisos en inglés.

### Justificación de permisos

- `drive.file`: guarda en una carpeta «Cotizador 3D» los modelos y comprobantes que el usuario sube. Es el permiso más acotado de Drive: solo ve los archivos que crea la app.
- `calendar.events`: crea, actualiza y borra el evento de entrega de cada pedido. Un permiso de solo lectura no alcanza porque hay que escribir eventos, y `calendar` completo sería más amplio de lo necesario.
