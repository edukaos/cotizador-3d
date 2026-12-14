# Activar la cuenta opcional de Google

Proyecto elegido: **Quiron3D Tienda**, ID **`quiron3d-tienda`**.

El sitio sigue alojado en Cloudflare. Firebase aporta el inicio de sesión y la base de datos privada de cada usuario. La conexión existente con Apps Script sigue disponible y no se borra. Los dos modos se eligen por separado: la cuenta no reutiliza la URL ni la clave del script.

## Configuración inicial en tu cuenta

1. Abrí [Firebase Console](https://console.firebase.google.com/). Si el proyecto no aparece, elegí agregar Firebase a un proyecto de Google Cloud existente y seleccioná **quiron3d-tienda**. No hace falta crear un segundo proyecto.
2. En **Configuración del proyecto → General → Tus apps**, registrá una **aplicación web** (`</>`) para el cotizador. El sitio ya usa Cloudflare; no hace falta activar Firebase Hosting.
3. La configuración pública de la aplicación web ya está incorporada en [js/firebase-config.js](../js/firebase-config.js). Si registrás otra aplicación, reemplazá allí el objeto **`firebaseConfig`** que muestra Firebase, conservando la asignación `window.COTIZADOR_FIREBASE_CONFIG = {...}`. No es la clave de Gemini ni la del script de tu planilla.
4. En **Authentication → Método de acceso**, habilitá **Google** y elegí el correo de asistencia. En **Configuración → Dominios autorizados**, agregá **cotizador.quiron3d.com**. Para pruebas, agregá también el dominio exacto del despliegue de prueba o `localhost`.
5. En **Firestore Database**, creá la base de datos si todavía no existe y elegí su región. Usá modo de producción. Aplicá la regla privada de [firestore.rules](../firestore.rules): cada usuario solo accede a `/users/SU_UID/records/…`. Si el proyecto ya tiene reglas para otra aplicación, agregá este bloque dentro del `match /databases/{database}/documents` existente; conservá las reglas de las otras aplicaciones.

La integración utiliza Authentication y Firestore; no requiere Firebase Storage ni cambiar el hosting. Revisá las cuotas y el plan del proyecto en Firebase.

Google ya está habilitado y el dominio oficial está autorizado. La base y sus reglas privadas fueron configuradas por el propietario; se comprobó que Firestore rechaza el acceso sin autenticación. La bandera `COTIZADOR_ACCOUNT_ENABLED` está activada. Si se necesita pausar el acceso de cuentas, se puede poner en `false` sin desactivar el guardado en PC ni la integración anterior.

## Comportamiento de los datos

- Cada usuario tiene registros y copias locales separados por su UID. Una cuenta no carga los borradores, archivos de copia ni mensajes entre pestañas de otra.
- Al entrar, se ofrece incorporar el trabajo anterior de este dispositivo aunque la cuenta ya tenga datos. Se agregan los registros que faltan y se conserva la versión de la cuenta para los identificadores coincidentes. Reemplazar versiones distintas y copiar los costos anteriores requiere marcar una opción explícita; los registros exclusivos de la cuenta y las copias originales se conservan.
- Si ya iniciaste sesión y faltan pedidos anteriores: **Mi cuenta → Agregar mis datos anteriores**. En una computadora que tenía una planilla conectada, esta acción vuelve a leer esa planilla; en modo local recupera el guardado anterior del navegador. No toma datos de otras cuentas del navegador.
- Si los pedidos aparecen pero faltan imágenes: desde la computadora original, usá **Mi cuenta → Recuperar imágenes anteriores**. Consulta también las miniaturas separadas de la planilla y las copias del navegador. Solo completa imágenes faltantes, sin reemplazar imágenes actuales, pedidos, precios ni pagos. Las imágenes personalizadas se relacionan con su pieza, no con la posición de la línea. Si una imagen ya no existe en ninguna de esas fuentes, hay que recuperarla de una copia o volver a adjuntarla.
- **Planilla conectada** y **Mi cuenta** son modos de guardado distintos. Para que los pedidos aparezcan en otros dispositivos al entrar con Google, deben estar incorporados a esa cuenta.
- Cada registro se sincroniza por separado. Las transacciones detectan si el mismo registro cambió también desde otro dispositivo y piden elegir una versión.
- Las modificaciones pendientes se conservan en IndexedDB y se reintentan al volver la conexión. Cerrar sesión conserva esa cola para la misma cuenta.
- Se sincronizan costos, materiales, impresoras, piezas guardadas y miniaturas, pedidos, clientes, gastos y stock. Los borradores y archivos originales de impresión permanecen en el dispositivo; la copia JSON incluye el borrador y sus valores, sin los archivos originales.
- La cuenta guarda automáticamente estos registros sin pedir permisos adicionales de Drive/Calendar ni una clave de Apps Script. Los permisos opcionales solo se solicitan desde su control explícito en Mi cuenta; un permiso vencido no abre OAuth al guardar un pedido.
- Drive y Calendar pueden funcionar directamente con permisos opcionales de Google. El seguimiento público también puede publicarse desde la cuenta. La planilla anterior conserva su integración avanzada con Apps Script. Ver [Simplificar el guardado](SIMPLIFICAR_GUARDADO.md) para los límites de la renovación de permisos y la conexión directa a Sheets, aún pendientes.

## Validación antes de habilitarla a todos

Probar en el proyecto real: iniciar sesión con dos cuentas distintas, comprobar que cada una solo vea sus datos, editar desde dos dispositivos, cortar y recuperar la conexión y cerrar sesión con cambios pendientes. Las pruebas automatizadas también usan navegadores con almacenamientos separados y un servidor simulado compartido: cubren diez pedidos anteriores frente a seis en la cuenta, recuperación desde una planilla, una cuenta nueva y el retorno de la conexión. Auth y red se simulan; estas pruebas no reemplazan la comprobación contra Firebase y sus reglas reales.
