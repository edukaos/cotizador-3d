# Propuesta visual del cotizador

`cotizador-propuesta.html` es un boceto interactivo para revisar el diseño antes de modificar la aplicación publicada. Está preparado para mostrarse dentro de la conversación como fragmento HTML; no es un reemplazo de `index.html`.

## Estado y alcance

- Preparado el 4 de diciembre de 2026. Aprobado por el propietario; trasladado a la aplicación real. Ver `docs/DISENO.md`.
- Datos ficticios en memoria. No usa Firebase, Apps Script, almacenamiento persistente ni archivos del usuario.
- La carga 3MF es una simulación de etapas; no procesa ni envía archivos.
- Crear clientes, piezas y pedidos sirve únicamente para probar la propuesta. Recargar reinicia esos datos.
- Se conserva la navegación por solapas, con una quinta sección Clientes.
- Los controles opcionales del entorno de revisión permiten ajustar tipografía, redondeo, acento, colores de clientes y ancho móvil. Sin esos controles funciona con los valores iniciales.

## Solicitudes representadas

1. Orden de precios por fecha, precio y nombre, en ambos sentidos.
2. Colores consistentes por cliente y nombres visibles en pedidos y agenda.
3. Tipografía y áreas de uso mayores en móvil, sin desplazamiento horizontal.
4. Aviso de carga con archivo, actividad y etapas, sin porcentajes ficticios.
5. Ventas con mayor jerarquía; ganancia verde y saldo pendiente rojo; costos y comisiones secundarios.
6. Clientes en la navegación principal y Nuevo cliente como acción propia.

Propuestas adicionales para evaluar: reunir cuenta y copias en un acceso, separar la configuración del taller y permitir cancelar una carga. El acceso desde Por cobrar a los pedidos conserva una función ya existente de la aplicación.

## Implementación y futuras revisiones

El diseño aprobado se trasladó a las pantallas reales preservando campos, acciones, cálculos y contratos de datos. La versión final conserva la navegación histórica del resumen, los tres modos de guardado y las funciones omitidas en la demostración. Ver [la entrega real](../docs/DISENO.md) para sus archivos, límites, pruebas y mantenimiento.

La carga real usa un Worker, etapas, cancelación, errores y reintento; no utiliza los temporizadores del boceto. Los colores de clientes se recuerdan por identificador como preferencia de presentación local y conservan contraste en los tres temas.

Este fragmento permanece como referencia de la aprobación. Para futuras revisiones, actualizar primero la documentación del cambio y contrastarlo con la funcionalidad real. Antes de publicar, seguir `AGENTS.md`, actualizar caché y comprobar el dominio oficial.

Ver también [las solicitudes originales](../docs/PENDIENTES.md) y [continuidad](../docs/CONTINUIDAD.md).

## Revisión del boceto

Comprobado en Chromium con Playwright a 320, 390, 768 y 1024 píxeles, en claro y oscuro; también a 320 píxeles con texto de 20 px. Sin errores de JavaScript ni desbordamientos detectados en las cinco vistas. Revisadas visualmente las capturas de escritorio, móvil y pedidos en oscuro.

Se ejercitaron navegación, orden y búsqueda de precios, filtro de saldos, altas de ejemplo, cierre del diálogo con Escape, cancelación y finalización del cargador y guardado de una cotización en la lista de ejemplo. Esto valida el boceto, no una implementación de producción ni conexiones reales.
