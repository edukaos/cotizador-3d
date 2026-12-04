# Cambios pendientes de diseño y usabilidad

Estado: boceto aprobado por el propietario e implementado en el cotizador. Este documento conserva las solicitudes originales; ver [Diseño implementado](DISENO.md) para el resultado y sus verificaciones. La referencia modificable permanece en `design/`.

## Lista de precios: orden configurable

Solicitud registrada el 4 de diciembre de 2026.

- Agregar un selector «Ordenar por» en la sección **Precios**.
- Permitir ordenar por **fecha de carga**, **precio mostrado** o **nombre de la pieza**.
- Ofrecer ambos sentidos: más recientes / más antiguas, menor / mayor precio y A–Z / Z–A.
- Caso concreto: poder mostrar primero la última pieza cargada, aunque actualmente aparezca al final.
- Cambiar el orden de presentación sin modificar ni eliminar piezas, precios o pedidos guardados.

## Color con una función clara

- Incorporar algo más de color, aplicado a elementos donde ayude a reconocer o entender la información.
- Diferenciar visualmente los nombres de los clientes en los listados mediante una paleta de colores.
- Mantener un color consistente para cada cliente; se admite repetir colores cuando haya muchos clientes.
- Conservar el nombre visible y un contraste legible en los temas claro y oscuro: el color acompaña la identificación, no la reemplaza.
- Mantener la identidad visual de Quirón y distinguir estos colores identificativos de los avisos de error o de estado.

## Móvil: tipografía y controles más grandes

- El propietario confirma que actualmente el contenido entra bien en la pantalla y que las solapas resultan útiles. Conservar esa organización.
- El tamaño general se percibe demasiado pequeño. Aumentar la tipografía aproximadamente un par de puntos como referencia inicial y ajustar según la revisión visual.
- Dar algo más de espacio y tamaño a controles, botones y áreas táctiles para facilitar la lectura y el uso.
- Comprobar que los tamaños mayores sigan entrando en el ancho del móvil, sin contenido recortado ni desplazamiento horizontal.
- Priorizar legibilidad y comodidad antes que mostrar la máxima cantidad de información a la vez.

## Carga de archivos: aviso visible y página responsiva

- Caso informado: un 3MF se procesó correctamente, pero tardó bastante y la página pareció bloqueada, sin información visual de lo que estaba haciendo.
- Mostrar inmediatamente un indicador de carga visible, con el nombre del archivo y un mensaje claro de procesamiento.
- Dar referencias de la etapa cuando sea posible: lectura del archivo, extracción de datos y preparación de la vista previa.
- Mostrar un porcentaje solo si se puede medir un progreso real. En caso contrario, usar un indicador de actividad y mensajes de etapa, sin porcentajes inventados.
- Revisar el bloqueo del procesamiento: permitir que el navegador dibuje el aviso y procurar mantener la interfaz responsiva. Una animación por sí sola no resuelve el problema si también se congela.
- Indicar claramente cuándo terminó o si hubo un error, y permitir reintentar cuando corresponda.
- Verificar especialmente 3MF pesados, tanto en computadora como en móvil; aplicar el mismo criterio a otros archivos cuyo procesamiento tarde.
- Mantener accesible el estado de carga y respetar la preferencia de movimiento reducido.

## Resumen mensual: jerarquía y destacados

- Evitar que todas las tarjetas de indicadores se vean iguales en blanco, azul y celeste. Usar acentos de color y sombras sutiles de forma selectiva, no en todos los indicadores.
- **Ventas:** dar más protagonismo al indicador, con número y título más grandes.
- **Ganancia:** mantener un lugar destacado y el verde cuando sea positiva; diferenciar claramente una pérdida cuando el resultado sea negativo.
- **Por cobrar de estos pedidos:** resaltar el importe pendiente en rojo cuando sea mayor que cero y darle una jerarquía visible, porque es una cifra prioritaria para el propietario.
- **Comisiones y costo de producción:** mantenerlos en un nivel visual secundario, sin competir con ventas, ganancia o saldo por cobrar.
- Usar tamaño, peso tipográfico, separación y fondo/borde o sombra para que la prioridad también se entienda sin depender solo del color.
- Conservar contraste legible y una distribución cómoda tanto en móvil como en escritorio y en los temas claro y oscuro.

## Clientes: acceso visible y separado de pedidos

- Caso informado: el botón «Clientes» queda mezclado con «Nuevo pedido» y se percibe poco visible; no resulta claro cómo agregar un cliente.
- Separar visualmente la gestión de clientes de las acciones y filtros de pedidos.
- Evaluar una sección **Clientes** en la navegación principal, junto a Cotizar, Precios, Pedidos y Resumen. Como alternativa, usar una barra de acciones claramente separada y visible.
- Mostrar **Nuevo cliente** de forma evidente dentro de la gestión de clientes, con una ubicación predecible.
- Conservar el flujo de pedidos y sus filtros —En curso, Entregados, Todos— y la acción Nuevo pedido, que el propietario considera adecuados.
- Mantener el vínculo entre cliente y pedido, sin confundir «crear cliente» con «crear pedido».
- Resolver la ubicación final durante el diseño conjunto; comprobar que el acceso siga siendo cómodo y legible en móvil, especialmente si se suma una quinta solapa.

## Otras mejoras visuales ya registradas

- Organizar los botones y opciones de cuenta, guardado y copias.
- Simplificar y hacer más claros los avisos de guardado y sincronización.
- Adaptar los textos cuando el usuario ya inició sesión.
- Revisar la distribución y comodidad de uso en celular.
- Mantener la identidad visual de Quirón.

Consultar [Continuidad del proyecto](CONTINUIDAD.md) y [Diseño implementado](DISENO.md) antes de continuar con otra entrega.
