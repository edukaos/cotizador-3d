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
