# Diseño aprobado y su implementación

El propietario aprobó el boceto el 4 de diciembre de 2026. Se conserva en `design/cotizador-propuesta.html` como referencia, con datos ficticios. La aplicación real mantiene sus acciones y sus cálculos: no se reemplazó por la demostración.

## Pantallas y compatibilidad

- **Cinco solapas:** Cotizar, Precios, Pedidos, Clientes y Resumen. Se conserva la navegación por flechas, Inicio y Fin y la restauración de la vista anterior.
- **Clientes** es una pantalla propia. Conserva contacto, edición, eliminación con confirmación, importación desde pedidos, WhatsApp y enlaces de seguimiento del modo planilla.
- **Precios** permite ordenar por fecha de creación, precio mostrado por el cálculo actual o nombre, en ambos sentidos. Admite fechas antiguas `dd/mm/aaaa`. Solo ordena una copia filtrada; no reescribe ni reordena los registros guardados. La preferencia es local al navegador.
- **Identidad de clientes:** cinco colores con texto visible y contraste en claro, oscuro y oscuro suave. Los primeros clientes usan colores diferentes; después se repiten equilibradamente. La asignación se recuerda por identificador, cuenta o conexión en el navegador, por separado de los datos de negocio. No cambia al renombrar un cliente ni se usa para autorizar acceso. La asignación es una preferencia de presentación local; no se sincroniza como un dato de cliente.
- **Resumen mensual:** Ventas tiene mayor jerarquía; Ganancia distingue positivo, cero y pérdida; Por cobrar destaca saldos positivos. Los demás indicadores, las comparaciones, gastos, gráfico, CSV y tops siguen disponibles. «Cobrado en el mes» sigue contando pagos de ese mes, aunque pertenezcan a otros pedidos. Los accesos al saldo filtran los mismos pedidos del mes seleccionado y permiten quitar el filtro.
- **Móvil:** texto base de 17 px, controles mayores, cinco solapas sin contadores estrechos y precios en filas adaptadas hasta 959 px. Se conservaron los campos originales, el detalle desplegable y la barra de acciones de cotizar.
- **Cuenta y copias:** un acceso en la cabecera, «Mis datos» o «Mi cuenta», reúne cuenta y copia de PC. Desde allí se abre la copia automática/manual o restauración. La conexión anterior con planilla sigue en «Conexión con planilla · avanzado». Los modos se mantienen separados; con una cuenta iniciada no se ofrece cambiar directamente a la planilla.
- El aviso inicial para elegir un archivo y los avisos de permisos/error de guardado continúan disponibles. No se presenta «sin pendientes» como confirmación de una copia física cuando solo se guardó en el navegador.

## Lectura de archivos

`js/file-worker.js` procesa 3MF, STL y G-code en un Worker del mismo origen. `js/file-parser.js` reúne las lecturas y cálculos compartidos. `js/model3mf.js` admite tanto el DOM del navegador como el parser del Worker; conserva unidades, instancias, componentes, transformaciones y límites geométricos.

El aviso muestra el archivo y las etapas reales: leer, extraer datos y preparar la vista. No hay porcentajes ficticios. Los archivos se analizan en serie. Cancelar termina el Worker y conserva los adjuntos; se avisa y se puede reintentar. Quitar un adjunto detiene su análisis y permite seguir con el siguiente. Una cancelación, nueva cotización o cambio de cuenta invalida resultados tardíos. La generación final de la vista WebGL sigue ocurriendo en la pantalla; su costo depende de la geometría y del dispositivo.

Los errores quedan visibles y permiten reintentar. Hay un tiempo máximo de 120 segundos, un límite de archivo de 250 MB y un control de tamaño declarado del ZIP expandido de 256 MB. La vista STL admite hasta un millón de triángulos. No se suben archivos durante el análisis. Estas cotas no convierten un archivo arbitrario en seguro ni sustituyen las validaciones de las copias y del servidor.

El Worker importa JSZip y `@xmldom/xmldom` **0.9.12** desde archivos locales. El XML con DTD se rechaza. La licencia MIT está en `js/lib/LICENSE-xmldom.txt`. Las bibliotecas y el analizador se incluyen en la caché **v21**, junto a Three.js, para poder usarlos sin conexión después de instalar la actualización.

Para reproducir el bundle XML (solo mantenimiento):

```sh
npm install --prefix /tmp/cotizador-xml @xmldom/xmldom@0.9.12 esbuild@0.25.12 --no-fund --no-audit
node scripts/vendor-xmldom.cjs /tmp/cotizador-xml/node_modules
```

Actualizar dependencias requiere revisar versiones, licencia y pruebas; la aplicación publicada no necesita Node.js ni npm.

## Verificación

`node --test tests/*.test.cjs` conserva las pruebas anteriores de persistencia, cuenta, restauración, concurrencia, pagos y privacidad. `tests/design.test.cjs` agrega orden sin mutación de datos, agenda y colores tras renombrar, saldos del mes y pérdidas, 3MF real con unidades y metadatos, cancelación de un archivo pesado, errores y reintento, eliminación de una carga con otro archivo en cola, primera lectura sin red con el service worker instalado y navegación móvil en ambos temas.

Resultado: las 52 pruebas de la batería completa y las dos pruebas adicionales de cola y primera lectura sin red pasaron. La revisión de las cinco pantallas en los cinco anchos y tres temas no detectó desbordamientos ni errores de JavaScript.

La revisión visual usa datos ficticios en Chromium a 320, 390, 768, 1024 y 1440 px en claro, oscuro y oscuro suave. No usa cuentas ni registros privados de producción. La autenticación real de Google y los datos privados siguen requiriendo la sesión del propietario; una prueba con Auth/red simulados no la certifica.

Esta entrega no modifica Firebase, reglas de Firestore ni `Codigo.gs`. No requiere que el propietario vuelva a actualizar su Apps Script.

## Estilo Aurora (7 de diciembre de 2026)

El propietario eligió «Aurora» entre tres propuestas (Niebla, Taller, Aurora). `css/aurora.css` se carga después de `css/design.css` y agrega:

- **Fondo fijo** (`body::before`, `position:fixed`) con tres manchas de color (azul, magenta, ámbar) sobre gris azulado `#E7EAF2` en claro y el fondo de cada tema en oscuro y oscuro suave. El contenido se desplaza por encima, así el vidrio deja ver el movimiento.
- **Vidrio:** tarjetas, pedidos, navegación, precios e indicadores con fondo translúcido, borde claro y `backdrop-filter: blur(30px)`.
- **Sombras** en capas; las tarjetas de pedido se elevan al pasar el mouse. El panel de precio y «Ventas» tienen la sombra más marcada.
- Con «reducir transparencia» vuelve a fondos sólidos; con «reducir movimiento» las tarjetas no se elevan.

No cambia datos, funciones ni `Codigo.gs`. Caché del service worker: **v22**.

## Estilo Grafito (publicado el 16 de diciembre de 2026)

Reemplaza a Aurora (se borró `css/aurora.css`). Edu lo eligió entre tres propuestas (Grafito, Pizarra, Cuaderno) y pidió además cambios de interfaz, no solo de color.

- `css/grafito.css`: gris carbón neutro, acento ámbar, superficies planas sin vidrio ni manchas, sin rosas. Claro en grises (`#E6E6E3`), no blanco puro. Activado por `<html data-estilo="grafito">`; `data-modo` (claro/oscuro) lo pone `js/grafito.js` según el tema.
- Letras: Figtree para textos y números (reemplaza Poppins + IBM Plex Mono en la app) y Bricolage Grotesque para títulos y montos. Ambas OFL, servidas desde `fonts/` y en la caché.
- `js/grafito.js` solo agrega presentación: íconos de trazo (estilo Lucide, ISC) en solapas, títulos, botones, indicadores, estado y entrega del pedido, contacto del cliente; avatar con iniciales; leyenda de cuánto se cobró. No cambia datos ni acciones.
- `index.html` agrega `data-status` y `--pago` a cada tarjeta de pedido (borde por estado y barra de cobro).
- Caché v38 (se publicó junto con las páginas legales, v36).
- **Resumen:** variación ▲▼ contra el mes anterior en cada indicador (en costos, subir cuenta como peor), torta «A dónde va la plata» y barras «Quién compró más» (reemplaza la lista de mejores clientes, que queda oculta).
- **Páginas enteras:** Mis datos, guardado, conexión con Google, configuración inicial, catálogo y resumen para el cliente son `dialog.page` a pantalla completa; el botón que cerraba pasa a ser «Volver».
- **Logo del taller:** `state.t.bizLogo` (data URL, máx. 320×160 y ~45 KB). Cabecera, imágenes para el cliente (`headLogo`) y link de seguimiento (`logo` en los datos públicos, validado en `js/pedido.js`). Sin logo: iniciales; con el nombre por defecto (Quirón 3D): logo de Quirón. La planilla con script no envía el logo al link (Codigo.gs no cambia).
- **Campanita:** `bellAlerts()` arma alertas de solo lectura (atrasos, entregas de hoy/mañana, listos, filamento bajo, saldos de entregados, presupuestos vencidos, avisos de pago). «Ya lo vi» se guarda en el navegador por alerta y firma; vuelve si cambia. Los avisos de pago salen de `#notices` y pasan a la campanita.
- **Firma de Quirón:** «Hecho con Cotizador 3D · Quirón 3D · cotizador.quiron3d.com» al pie de presupuestos, lista de precios y resumen (`withSign`). Prendida por defecto; Mi taller › Datos del taller tiene la casilla para sacarla (`state.t.signOff='1'`).
- **Vista 3D tipo estudio:** fondo gris claro (también en las imágenes guardadas, `thumbBg`), luces principal, de relleno y de contorno (`studioLights`), salida sRGB, sombra suave sobre la cama (`groundShadow`) y encuadre que calcula la distancia para que la pieza entre entera según el giro (`fitDist`). La rueda cambia `three.zoom`.
- **Color del filamento:** `matColor(m)` usa `m.color` (se elige tocando el puntito del material en Mi taller › Materiales) o un color por tipo (PLA ámbar, PETG azul, TPU verde…). Cambiar el material en Cotizar recolorea la vista y la imagen.
- **Vistas rápidas:** Frente, Costado, Arriba, 3/4 y Girar (giro continuo que se corta al arrastrar).
- **Imagen grande:** tocar una miniatura (Precios, pedidos, la imagen de Cotizar o la ficha) abre `#lightDlg` a pantalla completa, con flechas, teclado y deslizar para pasar entre las piezas de esa lista.
- **Ficha de la pieza:** el lápiz de Precios abre `#pieceDlg` (página entera): foto grande, bloques Pieza / Impresión / Costos, precio con desglose al costado recalculado al tipear, y «Guardar cambios», «Agregar a un pedido», «Abrir en Cotizar» (para cambiar el archivo) y «Cancelar». Guardar usa `writeQuote` y ofrece actualizar los pedidos activos si cambió el precio.
- **Catálogo con piezas elegidas (v39):** la página del catálogo tiene la lista de piezas con casillas, buscador, «Todas» y «Ninguna»; la imagen se rearma sola. Las destildadas se recuerdan en `state.t.catHide` (ids separados por espacios) y las piezas nuevas entran tildadas. Ya no usa las tildes de Precios (esas son para «Crear pedido»).

## Mesa de impresión (18 de diciembre de 2026)

Edu eligió la propuesta C y pidió la navegación abajo en celular. La pantalla Cotizar organiza archivo y visor 3D, datos de impresión y precio en tres columnas anchas. El visor muestra el archivo cuando hay geometría. El diseño usa azul petróleo y dorado, con variantes clara y oscura suave. Si falta una preferencia guardada, se abre en oscuro.

Hasta 959 px, las cinco solapas con sus íconos quedan fijas abajo. Mientras hay peso, tiempo o trabajo cargado en Cotizar, el precio y «Agregar a la lista» quedan justo arriba. Los avisos se ubican por encima de las barras. El nombre, el peso y el tiempo están visibles y el resto de los ajustes se despliega. Se conserva la navegación por teclado. La caché de la app instalada pasa a v42.

Para revisar en un celular, abrir un 3MF laminado, comprobar el visor, recorrer el formulario y agregar la pieza a la lista. Cambiar de solapa para comprobar que se ocultan las acciones de cotización y que el menú sigue visible. Los cálculos y la estructura de los datos conservan el mismo contrato.
