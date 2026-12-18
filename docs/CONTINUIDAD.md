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

## Mi taller

Se abre en la vista principal, con seis secciones. Filamentos combina stock y precios por material y marca la reposición por separado. Los formularios conservan sus IDs, los cálculos y los mismos espacios de guardado. El cambio no requiere modificar Apps Script ni Firebase.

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

## Recuperación y simplificación del guardado

La página independiente `/recuperar` examina y descarga copias locales sin escribir, autenticar ni sincronizar. Ver [Recuperación segura](RECUPERACION.md) antes de intervenir ante una pérdida aparente. La copia hacia una planilla se pausa si la fuente remota tiene registros faltantes o más recientes; no se vuelven a inferir borrados por ausencia y los pedidos usan la condición de versión del servidor. Caché v34.

El propietario pidió eliminar Apps Script y claves del flujo normal y evitar autorizaciones repetidas. [Simplificar el guardado](SIMPLIFICAR_GUARDADO.md) registra el alcance, la separación de fases y las condiciones de aceptación. La renovación OAuth del lado del servidor y la conexión directa a Sheets son trabajo pendiente; no afirmar que esta entrega ya las implementa. No migrar la identidad ni las fuentes durante una recuperación.


### Primera etapa de simplificación (caché v35)

El acceso de cuenta ya no abre una introducción de Drive/Calendar ni intenta renovar OAuth en clics comunes de guardar/confirmar. Las funciones opcionales y la planilla anterior están en desplegables de Mi cuenta. Los permisos nunca concedidos no muestran un aviso de funcionamiento incompleto; un permiso vencido avisa que el guardado principal continúa y se reconecta solo por un botón explícito. La copia local/archivo y las conexiones antiguas se conservan.

No se cambió persistencia, proyecto, UID, Firestore ni Apps Script. Auth sigue recordando la sesión mediante Firebase. La conexión directa a Sheets y el broker de renovación siguen pendientes. No introducir de nuevo una autorización opcional como requisito para guardar los registros de la cuenta. La prueba del flujo de Google cubre esta separación, incluida expiración y reconexión voluntaria.

## Páginas legales y firma de Quirón (caché v36)

Páginas estáticas sin JavaScript con estilo compartido `css/legal.css`: `/acerca`, `/terminos`, `/descargo` y `/privacidad` (actualizada: navegador, datos de clientes, planilla propia, registros técnicos; los permisos de Drive/Calendar se piden desde Mi cuenta). Se conservó intacta la sección de Google de la política de privacidad, que usa la verificación OAuth, y la sección `#condiciones` como resumen con enlace a los términos.

El pie del cotizador, `/pedido` (lo ven los clientes) y `/recuperar` enlazan las páginas y nombran a Quirón 3D como desarrollador. `Codigo.gs` suma una firma al mail de aviso de pago: requiere pegar el script y crear una nueva versión de la implementación (sin permisos nuevos). Los textos legales los escribió Claude y conviene que los revise un abogado.

## Rediseño Grafito (caché v38)

Publicado el 16 de diciembre de 2026 con el OK de Edu (PR #31, fusionado después del PR #32 de páginas legales). Reemplaza Aurora por `css/grafito.css` + `js/grafito.js` (íconos, avatares, letras Figtree y Bricolage Grotesque), y suma: gráficos del Resumen, páginas enteras en lugar de ventanas grandes, logo y nombre del taller, campanita de alertas, firma de Quirón en las imágenes (se puede sacar), vista 3D tipo estudio con color del filamento y vistas rápidas, imagen grande y ficha propia de cada pieza. Detalle en [DISENO.md](DISENO.md#estilo-grafito-publicado-el-16-de-diciembre-de-2026). No cambia `Codigo.gs` ni las reglas de Firebase; los materiales pueden traer un campo nuevo `color` (texto `#rrggbb`).

## Cuentas del resumen del mes (diciembre de 2026)

Edu puso la comisión en 0 en Mi taller y el resumen siguió restando comisiones: cada pedido guarda su propia comisión (`feePct`) y su costo (`costUnit`) del día en que se armó, y no había forma de cambiarla. Cambios (rama `claude/project-thread-eabjnz`):

- **Comisión por pedido:** campo «Comisión de cobro» en el formulario del pedido (arranca con la de Mi taller). Si difiere, el pedido queda con `feeManual: true`.
- **Cambio global:** al cambiar la comisión en Mi taller (evento `change`), se ofrece aplicarla a todos los pedidos guardados, entregados incluidos, salvo los `feeManual`. Los precios de la lista siguen con «Actualizar precios».
- **Tu trabajo aparte:** cada pieza nueva guarda `laborUnit` (tu hora × postproceso, con su parte del fallo). En pedidos viejos se estima con la proporción de la pieza de la lista. El resumen muestra «Costo de producción» sin trabajo, «Tu trabajo», y «Con tu trabajo» bajo la ganancia; la torta y el CSV también.
- **Una sola cuenta:** `monthNums()` calcula todo el mes; tarjetas, torta, gráfico de 6 meses y CSV la usan. La comisión ahora se calcula sobre lo que paga el cliente (piezas + envío).
- Aviso en gastos cuyo concepto parece filamento (se restaría dos veces: el material ya está en el costo).
- Pruebas: `tests/summary-math.test.cjs`. No cambia `Codigo.gs` ni las reglas de Firebase (los campos nuevos viajan dentro del JSON del pedido).

## Mesa de impresión (caché v42)

[La revisión de diseño](DISENO.md#mesa-de-impresión-18-de-diciembre-de-2026) describe la pantalla de cotización en azul petróleo, el visor 3D con más espacio y la navegación inferior en celular. `js/mesa-impresion.js` mide la barra inferior para reservar espacio de desplazamiento y acomodar avisos. La prueba móvil de `tests/design.test.cjs` verifica posición, navegación, cambios de tema y guardado desde la barra. Validar el tacto y las áreas seguras en un dispositivo físico antes de promover la vista previa.
