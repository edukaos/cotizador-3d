# Continuar el cotizador con otra herramienta o desarrollador

Esta guía acompaña al código y evita depender del historial de una conversación. Consultar también [la auditoría](AUDITORIA_2026-12-04.md), [la cuenta de Google](CUENTA_GOOGLE.md) y [la actualización de Apps Script](ACTUALIZAR_SCRIPT.md).

## Proyecto y publicación

- Repositorio: `edukaos/cotizador-3d` en GitHub.
- Sitio principal: https://cotizador.quiron3d.com/.
- Hosting: Cloudflare Pages, proyecto `cotizador-3d`; `main` es la rama de producción.
- Cloudflare genera un despliegue de prueba por rama. El acceso Google requiere que el dominio concreto esté autorizado en Firebase; el dominio principal ya fue configurado por el propietario.
- No existe un servidor propio ni un proceso de compilación de la aplicación: se publican los archivos estáticos del repositorio. Google Apps Script y Firebase son servicios externos distintos.

## Mapa del código

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Interfaz, cálculo, pedidos, contactos, pagos, inventario, exportaciones y coordinación de los modos de guardado. |
| `js/persistence.js` | Merge por registro/campo, transacciones IndexedDB, copia local y cola durable por cuenta. |
| `js/account.js` | Firebase Auth, suscripción Firestore, sincronización por registro, conflictos e importación/recuperación de imágenes. |
| `js/firebase-config.js` | Configuración pública de la aplicación Firebase y bandera de disponibilidad. |
| `Codigo.gs` | Plantilla del servidor privado de la planilla, Drive, Calendar y seguimiento público. |
| `pedido.html`, `js/pedido.js` | Vista pública de un cliente, autenticada por su enlace específico. |
| `js/model3mf.js` | Unidades, componentes, transformaciones y límites de geometría 3MF. Las mallas se leen con expresiones simples (no con el árbol XML) para no agotar la memoria del Worker. |
| `css/quiron.css`, `css/workspace.css` | Identidad de Quirón, navegación y estilos del espacio de trabajo. |
| `css/design.css` | Diseño aprobado, jerarquía del resumen, colores y distribución móvil. |
| `js/file-worker.js`, `js/file-parser.js` | Lectura de archivos fuera de la pantalla, con etapas y cancelación. Un .gcode se dibuja con sus líneas de extrusión (sin la purga previa a la primera capa). Modelos de más de 500 mil triángulos se simplifican solo para la vista; medidas y volumen usan el modelo completo. Límite: 5 millones de triángulos. |
| `sw.js` | Instalación y caché de recursos para funcionamiento sin conexión. |
| `_headers` | Cabeceras de seguridad de Cloudflare Pages. |
| `tests/` | Pruebas de persistencia, interfaz, importaciones, sincronización y seguridad. |

## Tres modos de guardado

1. **Navegador y archivo de PC.** IndexedDB conserva la copia completa y `localStorage` su espejo. Un archivo JSON puede actualizarse cada minuto con cambios en Chrome/Edge de escritorio. Los permisos de archivo pueden requerir intervención al reabrir.
2. **Cuenta Google en Firebase.** Proyecto `quiron3d-tienda`, Auth Google y Firestore. Los registros viven bajo `/users/{uid}/records/{recordId}`. `firestore.rules` limita el acceso a ese UID. Los archivos originales de impresión y comprobantes no se suben mediante este modo.
3. **Planilla, Drive y Calendar por Apps Script.** El propietario configura una URL y una clave privada en su navegador. Ese script es suyo y debe actualizarse manualmente manteniendo la implementación existente. Los enlaces de seguimiento pertenecen a este modo.

Entrar con Google no equivale a usar la planilla ni a guardar en el Drive personal del usuario. Las cuentas se aíslan por UID. Cerrar sesión conserva la copia y los pendientes de esa cuenta en el dispositivo; este almacenamiento no es una caja fuerte para perfiles de navegador compartidos.

## Contratos de persistencia

Base IndexedDB: `quiron-cotizador-3d`, object store `kv`.

- Guardado anterior local: registro `local`; espejo `quiron-cotizador-3d-v3`.
- Cuenta: registro `local:quiron-cotizador-3d-cuenta-UID` y espejo separado por UID.
- Cola: `account-queue:UID`, con una operación por registro/campo. Cada operación conserva `before` y `after` para detectar conflictos.
- Los identificadores de documento combinan colección e identificador escapado, o un campo del taller.
- `writeAccount` guarda contenido y cola en una misma transacción. No tiene un fallback silencioso que guarde el contenido sin su cola.
- `ackQueue` elimina solo la versión enviada y preserva otra modificación o una operación agregada por otra pestaña.
- `mergeQueue` agrega cambios sin reemplazar la cola completa. `resolveQueue` aplica una elección de conflicto sobre la operación correspondiente.
- Los diarios `-pendiente-` y `-recuperacion-` son una protección adicional. Ante un fallo se conserva el contenido hasta poder completar el guardado.
- El cambio de cuenta invalida respuestas y tareas del espacio anterior. Mantener estas comprobaciones al agregar procesos asíncronos.

## Pagos y enlaces

Los pagos individuales tienen un identificador estable. En el modo de planilla, antes de enviarlos se conserva una operación pendiente local. Se vuelve a leer el pedido y se comprueba ese identificador antes de agregar el pago. Si la respuesta se pierde, recargar o reintentar confirma la misma operación. Un pago nuevo con igual fecha e importe sigue siendo válido y tiene otro identificador.

El aviso de pagos pendientes permite confirmar/reintentar o descartar la operación incierta. Descartar una operación pendiente no elimina un pago ya guardado en la planilla.

El servidor de Apps Script de esta entrega informa versión **4**. El seguimiento público exige `clientId`; los nombres repetidos o reutilizados no autorizan acceso. Desde el cotizador, al compartir, los pedidos antiguos sin identificador requieren confirmación de vinculación. Hasta actualizar el script no se habilitan nuevos enlaces desde esta interfaz. Los enlaces ya enviados requieren igualmente actualizar el servidor privado para aplicar la corrección.

## Copias e imágenes

Las copias JSON siguen usando versión 4 y admiten las anteriores compatibles. La validación de tipos, cantidades y estructuras ocurre antes de escribir. Los borradores admiten campos sin completar, con tipos válidos.

La planilla guarda las miniaturas de catálogo por separado en la hoja `Imagenes`; consultar solo `load` no las recupera. La recuperación consulta también `thumbs` y las copias del navegador. «Recuperar imágenes anteriores» completa faltantes, conserva las actuales y relaciona imágenes personalizadas con su pieza. No puede reconstruir una imagen que ya no esté en ninguna fuente.

## Pruebas reproducibles

Se necesita Node.js, Playwright disponible para `require('playwright')` y Chromium. Por defecto se usa `/usr/bin/chromium`; ajustar `CHROMIUM_PATH` si corresponde.

```sh
node --test tests/*.test.cjs
```

Las pruebas usan Chromium con almacenamiento y archivos reales. Solo se simulan selectores/permisos del sistema y servicios externos. La cobertura incluye ventanas separadas, cuentas aisladas, trabajo sin conexión, recuperación de imágenes, fallos de cola, validación de copias, autorización de enlaces y respuestas inciertas de pagos.

También hay que comprobar las sesiones reales de Google, las reglas desplegadas y la versión del Apps Script privado con el propietario. No confundir una prueba de red/Auth simulada con una verificación de producción de esos servicios.

## Proceso de entrega

1. Leer esta guía y las instrucciones de `AGENTS.md`; comprobar el estado de Git.
2. Reproducir el problema con datos de prueba y corregirlo sin romper los contratos anteriores.
3. Ejecutar las pruebas pertinentes y la batería completa cuando cambie persistencia, pagos o aislamiento.
4. Actualizar documentación y caché del service worker.
5. Subir una rama, revisar el despliegue de Cloudflare y publicar cuando esté autorizado.
6. Confirmar que el dominio principal sirve el contenido nuevo, incluidas las bibliotecas locales y el service worker.
7. Informar cualquier actualización manual de Apps Script. Nunca afirmar que el servidor privado quedó actualizado solo porque se publicó la web.

## Diseño y usabilidad

El propietario aprobó el boceto el 4 de diciembre de 2026 y se implementó en las pantallas reales. Ver [Diseño implementado](DISENO.md) para navegación, orden de precios, colores, cuenta/copias, carga de archivos, dependencias, compatibilidad y pruebas. [La lista original](PENDIENTES.md) conserva los pedidos del propietario y [la referencia visual](../design/README.md) conserva el boceto.

La lectura de archivos usa `js/file-worker.js` y `js/file-parser.js`; `css/design.css` se carga después de los estilos anteriores. La caché pasa a v21. Después se agregó `css/aurora.css` (estilo Aurora: fondo fijo, vidrio y sombras; ver `docs/DISENO.md`) y la caché pasa a v22. No se modificó el servidor privado de Apps Script ni Firebase. Consultar el registro de Git y el despliegue antes de afirmar que una versión está publicada.

## Piloto: modo Granja (rama de prueba)

- Se activa en **Mi taller → Modo Granja · piloto**. Solo entonces aparece **Granja** en la cabecera. Abre un espacio de pantalla completa con las vistas Máquinas, Fichas por placa y Cola; «Volver al Cotizador» regresa sin modificar datos. Desactivar no borra el piloto.
- Permite registrar una impresora física con modelo y boquilla, importar ficha por placa, asociarla a un pedido activo y asignarla. Duplicar desde Tu flota rellena el formulario con el modelo, la boquilla y un nombre libre. La copia no hereda estados ni asignaciones. Se sugieren máquinas habilitadas del mismo modelo y boquilla con menor carga. Una máquina no admite dos trabajos en estado Imprimiendo. No controla máquinas ni comprueba material, cama o firmware.
- G-code: lee comentarios reconocibles al principio/final, no interpreta comandos para obtener parámetros. 3MF: lee metadatos de Bambu/Orca, no descomprime la geometría. No inventa tiempos, consumo ni parámetros faltantes. Se guarda la ficha, no el archivo original. El piloto no cubre todos los formatos/versiones.
- La cola y máquinas son locales a este navegador y se separan por espacio local o UID de Google. El logo de la empresa se carga en la cabecera de Granja como PNG, JPG o WebP y se conserva en ese mismo espacio local como PNG reducido. No sincronizan ni forman parte de las copias del Cotizador. En «Copias de Granja» se puede descargar y restaurar un JSON independiente con máquinas, fichas y logo; no incluye pedidos, pagos ni archivos originales. Restaurar valida antes de pedir confirmación y reemplaza solo el contenido de Granja del espacio abierto. No disponible en el modo independiente de planilla. No usar todavía como registro único de una granja real.
- Stock del Cotizador: al aumentar el pedido en producción, muestra solo el adicional respecto de la última estimación confirmada (en movimientos antiguos se usa el total registrado como referencia). No devuelve material automáticamente. El historial conserva el consumo inicial y cada adicional por separado.
- Pendientes del modo empresarial: almacenamiento de equipo y permisos, conservar originales y sus revisiones, identificación/ubicación por bobina, reserva versus consumo, historial de operador y gestión de fallas. La reconexión al abrir sin red se comprueba con Firebase simulado. La carga comprueba primero que los tres archivos del SDK estén disponibles; así evita que un fallo de importación al arrancar sin red quede fijado hasta recargar. El ingreso y sincronización con una cuenta real se validan aparte.

- Cola: una ficha pendiente puede editarse o cambiar de impresora; si cambia el perfil y ya no coincide, queda sin asignar. Cancelar preserva el historial y libera la carga. Reimprimir crea una ficha nueva, sin asignar. Una ficha activa no se crea dos veces con el mismo nombre, pedido, archivo y perfil. Las fichas asociadas a pedidos cancelados, entregados o ausentes no se pueden iniciar; en una impresión ya iniciada se avisa sin detener la máquina.

## Granja y conexión Bambu beta en el sitio oficial

Modo Granja es optativo. Sus datos se guardan en un espacio separado del Cotizador
y tienen su propia copia de seguridad. No se modifica el formato de los pedidos,
la configuración de Google, Apps Script, Firebase ni la página de seguimiento.

El laboratorio simulado sigue separado de «Conectar una Bambu real · Beta».
El puente se ejecuta en una PC en la red de la impresora, requiere el código LAN
local y nunca envía órdenes de impresión. La lectura solo sale al navegador de
esa misma PC. El piloto anterior se conserva como alternativa y no comparte
datos con el dominio oficial. Validación física de Bambu pendiente.
