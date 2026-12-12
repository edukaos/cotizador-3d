# Modo Granja de Quirón 3D

El objetivo para Sólidos es seguir cada pedido desde el presupuesto hasta la pieza entregada y operar unas 80 impresoras con una pantalla legible desde el taller.

## Orden de entrega

| Etapa | Alcance | Prueba para darla por terminada |
|---|---|---|
| 1. Historial y costos | Registrar fichas, asignaciones, estados y reimpresiones. Vincular los intentos con el pedido. Añadir pausas, motivos, consumo, costos en pesos y diferencia frente al presupuesto. | Reconstruir un pedido con dos intentos y distinguir tiempos manuales, datos de máquina y cantidades estimadas. |
| 2. Monitoreo | Conector local en una computadora del taller, panel en vivo, detección de trabajos externos, alertas, progreso, última conexión y cámaras según modelo. | Probar una Bambu por Wi-Fi durante inicio, pausa, reconexión y finalización. Marcar intervalos desconocidos. |
| 3. Operación | Control por grupo, cola inteligente, prioridades, reglas de asignación, materiales y AMS, stock de filamento, biblioteca, QR, uso móvil y arranque escalonado. | Encontrar la causa de un bloqueo y resolverlo desde el celular. Registrar el resultado de cada orden por impresora. |
| 4. Producción comercial | Placas con piezas de varios pedidos, variantes de producto, seriales, personalización paramétrica, pedidos de tiendas, roles y auditoría. | Identificar la pieza, su pedido, el archivo impreso, el material y la máquina después de compartir una placa. |
| 5. Laminado | Servicio de laminado con OrcaSlicer y Bambu Studio, perfiles versionados, comparación de motores, editor web y asistente de preparación. | Reproducir el archivo revisado y comparar tiempo, gramos y costo antes de enviar a la cola. |
| 6. Automatización | API y eventos, acceso para asistentes mediante MCP, detección visual de fallas e impresión continua con equipos compatibles. | Revisar permisos, validar alertas contra fallas reales y probar recuperación y detención por máquina. |

## Primera entrega

La cola registra los cambios manuales de estado, impresora y pedido desde la instalación de la mejora. Cada ficha conserva su historial al exportar y restaurar el respaldo. Una reimpresión empieza un historial propio. El informe agrupa fichas por impresora o pedido y suma minutos de intervalos de impresión cerrados. Las fichas antiguas mantienen su estado sin horarios inventados.

## Diseño y validación

El televisor prioriza alertas, máquina y tiempo restante. El detalle de ficha muestra eventos y costos bajo demanda. El celular prioriza escaneo, identificación y retiro. Mantener tipografía legible, controles identificados con texto e iconos y estados distinguibles además del color. Validar con un operario, en pantalla de taller y en celular, cuánto tarda en encontrar una falla entre 80 máquinas y volver a la cola.

## Recursos por etapa

Para telemetría: modelo y firmware de una impresora de prueba, una computadora autorizada en su red, un trabajo corto y una persona presente en el taller. Ingresar credenciales en el conector local. Para persistencia compartida: elegir dónde alojar la base, quién administra las copias y cuánto historial retener. Para costos: precios por kilo, criterio de costo por hora y reglas para imputar desperdicio. Para cámaras y laminado: medir carga real antes de contratar cómputo o almacenamiento.

Referencias funcionales: [Printago Features](https://printago.io/features) y [Bambu Farm Manager](https://wiki.bambulab.com/en/software/bambu-farm-manager).

## Referencias de diseño y operación

Consultar el [catálogo de guías y capturas](referencias-modo-granja.md) al diseñar cada etapa y preparar sus pruebas en el taller.

## Avance del 11 de diciembre

- En la rama de trabajo: monitor con filtros, modo pantalla completa y eventos; cliente Bambu MQTT con TLS, lectores Moonraker y OctoPrint; acciones de pausa y reanudación; búsqueda y prioridad por ficha; lotes, consumo pesado o estimado y costo del filamento agrupado por máquina o pedido.
- Pruebas de software: mensajes parciales, desconexión, reinicio, respaldo de lotes y consumos, consulta a dos servidores de prueba y envío de pausa y reanudación. Las órdenes de prueba se dirigieron exclusivamente a servicios de prueba.
- Por validar en el taller: compatibilidad real por modelo y firmware, certificados LAN, acceso MQTT, respuesta a órdenes, lectura de trabajos externos y visibilidad del panel en la pantalla elegida.
- Pendientes de desarrollo: unir los eventos del conector con los pedidos, margen completo, AMS y alertas específicas, biblioteca con versiones, asignación por reglas, placas compartidas, QR, cámaras, laminadores, automatizaciones y gestión multiusuario. La publicación privada del piloto sigue pendiente.

## Decisiones de producto y aceptación visual · Sólidos

- Priorizar escritorio y notebook. Aprovechar toda la ventana y ofrecer pantalla completa. Verificar 1024 × 600, 1280 × 720, 1366 × 768 y 1920 × 1080. La navegación puede plegarse. Los controles, textos y alertas deben seguir siendo legibles, sin desbordes laterales.
- En celular, priorizar consulta de máquinas, alertas y cola. Reservar el trabajo de configuración, análisis y laminado para la computadora.
- Diseño propio de Quirón. Tomar como referencia las capturas de Printago, la operación de Bambu Farm Manager, las [guías de Apple](https://developer.apple.com/design/human-interface-guidelines/design-principles) y la [navegación adaptable de Material](https://developer.android.com/develop/ui/views/layout/build-responsive-navigation). Simplificar los pasos de uso frecuente. Mostrar contexto y una acción principal clara.
- Usar iconos consistentes, un texto por estado y color semántico. Destacar las alertas con un triángulo y causa legible. Usar imágenes o movimiento breve cuando expliquen progreso o confirmen una acción. Respetar la preferencia de movimiento reducido.
- Demostrar primero el recorrido de las 25 funciones. Identificar los datos de ejemplo. Mantener separados diseño navegable, operaciones probadas con software y validación en una impresora física. Las pruebas finales de hardware las realizará Eduardo en el taller.
- Separar HTML, CSS, imágenes y JavaScript en el repositorio. Registrar los módulos por separado y probar que desconectar uno permita utilizar los demás. Las entregas portátiles se generan a partir de esos archivos.
- Registrar cambios en la rama de Granja, verificar qué versión está publicada y proporcionar acceso a la vista que se está evaluando. La revisión final de seguridad debe cubrir aislamiento por taller, roles, datos de clientes, credenciales, órdenes a máquinas, conexiones locales y remotas, archivos y respaldos, dependencias y recuperación tras fallos. Registrar hallazgos, correcciones y pruebas antes de habilitar producción.

### Prioridades para las 25 funciones

| Orden | Funciones de referencia | Objetivo del bloque |
|---|---|---|
| 1 · Operación | Panel, control de flota, cola inteligente, materiales, inventario, biblioteca, reglas de asignación | Resolver una alerta y seguir el pedido hasta su costo. Incluir estadísticas por intento, máquina y pedido. |
| 2 · Taller | Impresión continua, placas compartidas, celular, QR, detección de fallas y permisos | Evitar confusiones entre órdenes y validar acciones antes de automatizarlas. |
| 3 · Catálogo | Modelos paramétricos, variantes, números de serie, tiendas | Convertir opciones de venta en piezas trazables. |
| 4 · Preparación | Laminado en servidor, editor web, asistente, OrcaSlicer, Bambu Studio, comparación | Reproducir un trabajo y comparar tiempo, material y costo con los motores reales. |
| 5 · Integraciones | API y asistentes MCP | Consultas y acciones con permisos acotados y registro de auditoría. |

La prioridad de la implementación puede cambiar a partir de la evaluación del prototipo. La lista anterior describe el alcance acordado.

## Servidor del taller y conexión de las 80 impresoras

Eduardo prevé destinar una computadora del taller al conector y al historial local. Se prioriza la conexión de las impresoras por Wi-Fi. Como punto de partida se propone conectar la PC por cable de red al router o switch existente. El monitor actual se abre en esa misma PC. El acceso desde otros equipos requiere implementar permisos y acceso compartido.

- Alta individual prevista desde la interfaz. Asignar nombre y sector, probar la conexión, verificar la identidad y la última lectura y guardar el resultado por equipo. Poder repetir la prueba de una máquina sin detener las demás.
- Prueba de capacidad propuesta. Iniciar con una impresora, ampliar a un sector y después sumar los demás hasta llegar a 80. Observar demoras, desconexiones y uso de la PC por separado con telemetría y con cámaras. Comprobar recuperación tras reiniciar la PC.
- El taller está dispuesto a sumar equipamiento según el resultado. Evaluar puntos de acceso si hay problemas de cobertura o capacidad inalámbrica, y un switch si faltan puertos de red. Para impresoras conectadas por Wi-Fi, el diseño prescinde de concentradores USB.

## Decisión de cámara · vista por impresora

Al ampliar una máquina se abre automáticamente su única vista de cámara. El panel general con 80 tarjetas consulta estados sin cargar video. El servidor local admite una sola transmisión simultánea para toda la granja. La cámara se puede cerrar de forma independiente. Cerrar la ficha u ocultar la pestaña libera el canal. Ante pérdida de señal se ofrece reintentar manualmente. Validar en el taller con dos impresoras y dos pestañas, comprobar que el cambio de equipo no mezcle imágenes ni multiplique conexiones.
