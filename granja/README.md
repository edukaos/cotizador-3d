# Estado del Modo Granja · 12 de diciembre de 2026

La [vista de prueba](index.html) reúne las 25 herramientas de referencia y dos pantallas extra para alertas y estadísticas. Usá el menú Herramientas para el recorrido completo en computadora. En ventanas de hasta 700 px se priorizan panel, alertas y cola.

El prototipo tiene datos ficticios, los cambios duran hasta recargar y sus botones no envían órdenes al taller. La columna de desarrollo distingue los avances del Cotizador y el conector que están fuera del prototipo. La publicación del sitio privado y las pruebas con equipos físicos están pendientes.

| Función | Qué se puede probar en la interfaz | Desarrollo y prueba pendientes |
|---|---|---|
| Panel de granja | 80 equipos, alertas, sectores y vista compacta | El monitor local lee estados. Falta alimentar el nuevo panel con las máquinas reales. |
| Control de flota | Pausa por sector con lista previa | El conector tiene pausa y reanudación individuales. Falta validar cada modelo y el resultado por lote. |
| Cola | Crear, priorizar y buscar faltantes de material | Hay fichas y asignación manual. Falta ejecutar trabajos en un equipo compatible. |
| Producción continua | Confirmar retiro y consultar el próximo trabajo | Validar liberación física y equipos compatibles. |
| Placas | Comparar el material de dos trabajos | Calcular perfiles, cabida y distribución geométrica. |
| Laminado en servidor | Ver estados de procesamiento | Ejecutar motores reales y conservar resultados. |
| Materiales y AMS | Cambiar la bobina de una ranura | Leer el AMS y relacionarlo con el stock. |
| Inventario | Ingresar y consumir gramos | Existen lotes, saldos y costos manuales. Falta consumo automático. |
| Biblioteca | Consultar piezas y versiones ilustrativas | La ficha lee archivos. Falta almacenar y recuperar versiones compartidas. |
| Celular | Consultar panel, alertas y cola | Probar en teléfono físico y definir acceso remoto. |
| Paramétricos | Cambiar texto y tamaño | Generar la geometría del modelo. |
| Variantes | Componer un código por tamaño y color | Guardar los vínculos con el catálogo. |
| Series | Previsualizar unidades consecutivas | Reservar códigos únicos e incorporarlos en las piezas. |
| QR | Simular lectura y consultar la máquina | Generar, imprimir y leer etiquetas reales. |
| Detección visual | Revisar un aviso de ejemplo | Conectar cámaras y validar detección y falsos positivos. |
| Tiendas | Revisar un pedido ficticio | Conectar las cuentas autorizadas y reconciliar pedidos. |
| Usuarios | Ver permisos por rol | Aplicar permisos en el servidor y registrar acciones. |
| Reglas | Cambiar el sector de trabajos con PLA negro | Integrar las restricciones reales y auditar la decisión. |
| API | Inspeccionar mensajes de ejemplo | Hay endpoints locales del monitor. Falta API de taller autenticada. |
| MCP | Navegar a partir de consultas definidas | Construir el servicio y validar permisos. |
| Estudio | Revisar una pieza esquemática y mover la capa | Editor geométrico y vista de trayectorias reales. |
| Asistente de laminado | Elegir un objetivo y revisar sugerencias escritas | Asistencia sobre un modelo real y medición del resultado. |
| OrcaSlicer | Elegir perfiles ilustrativos | Instalar y ejecutar una versión compatible. |
| Bambu Studio | Elegir perfiles ilustrativos | Instalar y ejecutar una versión compatible. |
| Comparador | Recalcular costos con el precio por kilo | Obtener tiempo y gramos de los dos motores. |

## Evidencia de la entrega

- Navegación por las 25 herramientas en computadora. Se comprobó el ancho del panel en 1024 × 600, 1280 × 720, 1366 × 768, 1920 × 1080 y 390 × 844. Pruebas de alerta, alta en la cola, inventario, capas e informe de costos.
- Prueba de desconexión de cada uno de los cinco módulos de forma individual. Las demás vistas cargaron sin errores. Los accesos hacia funciones desconectadas avisan de la indisponibilidad.
- En la rama del Cotizador, el historial integra archivos de intentos que exporta el monitor local. La prueba cubre pausa, reintento, fallo, interrupción, respaldo y exclusión de ejemplos. Pendientes la sincronización automática y los costos integrales.
- Revisión parcial de seguridad. Se comprobó que el texto de un registro importado se mostrara como texto y que la interfaz de prueba funcionara sin servicios externos. La auditoría integral de permisos, dependencias, datos, conexión LAN y órdenes a equipos queda para el cierre. Ver [criterios y orden del proyecto](../docs/plan-modo-granja.md).
