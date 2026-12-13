# Referencias del Modo Granja

Fuentes revisadas el 11 de diciembre de 2026. Este catálogo acompaña al [plan de trabajo](plan-modo-granja.md). Los enlaces apuntan a la documentación y a las capturas originales. Las funciones de referencia requieren validación independiente en Quirón.

## Fuentes principales

- [Documentación de Printago](https://docs.printago.io/docs)
- [Índice actualizable de guías](https://docs.printago.io/llms.txt)
- [Menú de funciones](https://printago.io/features)
- [Bambu Farm Manager](https://wiki.bambulab.com/en/software/bambu-farm-manager)

## Referencias visuales

| Pantalla original | Qué evaluar en Quirón |
|---|---|
| [Máquinas conectadas](https://docs.printago.io/img/screenshot_000323.png) | Distinguir una conexión activa de una máquina configurada manualmente. |
| [Importación de materiales AMS](https://docs.printago.io/img/materials/materials_import_from_ams.png) | Mostrar ranura, color y material antes de confirmar la asignación. |
| [Ficha de pieza](https://docs.printago.io/img/parts/part_screen.png) | Mantener juntos archivo, vista previa y requisitos de producción. |
| [Cola y filtros](https://docs.printago.io/assets/images/queue-queued-tab-e31478055b9604ae85c4c3cac3281074.png) | Explicar por qué espera un pedido y ofrecer una acción para resolverlo. |
| [Informe de fallas](https://docs.printago.io/assets/images/reports-reliability-2665c2bee517e8903922d30bd1d33e02.png) | Pasar del motivo más frecuente a las impresiones afectadas. |
| [Consumo de materiales](https://docs.printago.io/assets/images/reports-materials-3548f2c04526967975a31569afea9fe2.png) | Relacionar gramos y pesos con cada pedido y reimpresión. |
| [Panel detallado](https://docs.printago.io/assets/images/dashboard-full-view-5eba97e216ba3a210374d359cecf5e95.png) | Dar prioridad a las alertas, dejando temperaturas y capas en el detalle. |
| [Panel compacto](https://docs.printago.io/assets/images/dashboard-compact-view-b45885ac6f9217a8e604fce9ebc2dec9.png) | Comprobar que se pueda identificar una máquina detenida desde el televisor. |

## Pruebas derivadas de las guías

- Con una placa terminada y la pieza todavía sobre la cama, la cola debe esperar hasta que el operario confirme su retiro.
- Si falta el perfil de un material para una combinación de impresora y boquilla, mostrar qué combinación bloquea el pedido.
- Cada reintento debe conservar sus eventos, sus tiempos y sus consumos. Desde un total del reporte se debe poder llegar a las fichas que lo componen.
- Identificar el origen de cada registro: operario, impresora o prueba simulada. Excluir pruebas simuladas de los costos reales del taller.

## Índice de guías por tema

Este índice sirve para localizar la guía pertinente en cada etapa. La inclusión de un enlace no implica una implementación ni una prueba de la función.

### Getting Started

- [Quick Start Guide](https://docs.printago.io/docs)

### Overview

- [What is Printago?](https://docs.printago.io/docs/overview/what-is-printago)
- [Key Concepts](https://docs.printago.io/docs/overview/key-concepts)
- [Dashboard](https://docs.printago.io/docs/overview/dashboard)
- [Reports](https://docs.printago.io/docs/overview/reports)

### Connecting Printers

- [LAN Client (Fuse)](https://docs.printago.io/docs/connecting-printers/printago-fuse)
- [Anycubic Integration](https://docs.printago.io/docs/connecting-printers/anycubic)
- [Bambu Lab Integration](https://docs.printago.io/docs/connecting-printers/bambu-lab-integration)
- [Creality Integration](https://docs.printago.io/docs/connecting-printers/creality)
- [Elegoo Integration](https://docs.printago.io/docs/connecting-printers/elegoo)
- [Flashforge Integration](https://docs.printago.io/docs/connecting-printers/flashforge)
- [Formlabs Integration](https://docs.printago.io/docs/connecting-printers/formlabs)
- [Klipper Integration](https://docs.printago.io/docs/connecting-printers/klipper-integration)
- [OctoPrint Integration](https://docs.printago.io/docs/connecting-printers/octoprint)
- [Prusa Integration](https://docs.printago.io/docs/connecting-printers/prusa-link)
- [Snapmaker Integration](https://docs.printago.io/docs/connecting-printers/snapmaker)
- [Virtual Printers](https://docs.printago.io/docs/connecting-printers/virtual-printers)
- [Help Us Support Your Printer](https://docs.printago.io/docs/connecting-printers/help-us-support-your-printer)

### Parts & Files

- [Part Management](https://docs.printago.io/docs/parts/part-management)
- [Part Versions](https://docs.printago.io/docs/parts/part-versions)
- [Part Thumbnails](https://docs.printago.io/docs/parts/part-thumbnails)
- [STL and STEP Parts](https://docs.printago.io/docs/parts/stl-step-parts)
- [3MF Project Files](https://docs.printago.io/docs/parts/3mf-project-files)
- [Text Placeholders](https://docs.printago.io/docs/parts/text-placeholders)
- [Assets](https://docs.printago.io/docs/parts/assets)
- [Gcode.3mf Files](https://docs.printago.io/docs/parts/gcode-3mf-files)
- [About OpenSCAD](https://docs.printago.io/docs/parts/openscad/openscad-intro)
- [OpenSCAD Parts](https://docs.printago.io/docs/parts/openscad/openscad-parts)
- [ColorSCAD](https://docs.printago.io/docs/parts/openscad/colorscad)
- [OpenSCAD Libraries](https://docs.printago.io/docs/parts/openscad/libraries)
- [CadQuery & build123d Parts](https://docs.printago.io/docs/parts/cadquery/cadquery-intro)
- [CadQuery & build123d Libraries](https://docs.printago.io/docs/parts/cadquery/libraries)

### Printing

- [Printing Parts](https://docs.printago.io/docs/printing/printing-parts)
- [Print Queue](https://docs.printago.io/docs/printing/print-queue)
- [Print Now](https://docs.printago.io/docs/printing/print-now)
- [Materials](https://docs.printago.io/docs/printing/materials/materials)
- [Material Matching](https://docs.printago.io/docs/printing/materials/material-matching)
- [Filament Inventory](https://docs.printago.io/docs/printing/materials/filament-inventory)
- [Material Usage Tracking](https://docs.printago.io/docs/printing/materials/material-usage)
- [Slicer Profiles](https://docs.printago.io/docs/printing/slicer-profiles)
- [How Slicing Works](https://docs.printago.io/docs/printing/how-slicing-works)
- [Cloud Slicer](https://docs.printago.io/docs/printing/cloud-slicer)
- [Importing Profiles Manually](https://docs.printago.io/docs/printing/import-profiles)
- [Printer Management](https://docs.printago.io/docs/printing/printer-management/printer-management)
- [Printer Control Panel](https://docs.printago.io/docs/printing/printer-management/printer-control-panel)
- [Printer Tags](https://docs.printago.io/docs/printing/printer-management/printer-tags)
- [Camera Streaming](https://docs.printago.io/docs/printing/printer-management/camera-streaming)
- [AI Failure Detection](https://docs.printago.io/docs/printing/printer-management/ai-failure-detection)
- [Print History & Telemetry](https://docs.printago.io/docs/printing/print-history)
- [GCODE Macros](https://docs.printago.io/docs/printing/gcode-macros)
- [Staggered Start](https://docs.printago.io/docs/printing/staggered-start)
- [Routing Rules](https://docs.printago.io/docs/printing/routing-rules)
- [FabMatic Continuous Printing](https://docs.printago.io/docs/printing/fabmatic-continuous-printing)
- [Plate Merging](https://docs.printago.io/docs/printing/plate-merging)
- [Plate Tags](https://docs.printago.io/docs/printing/plate-tags)
- [QR Workflows](https://docs.printago.io/docs/printing/qr-workflows)
- [Maintenance Tracker](https://docs.printago.io/docs/printing/maintenance-tracker)

### Printago Studio

- [Printago Studio](https://docs.printago.io/docs/printing/studio/studio)
- [Assistant](https://docs.printago.io/docs/printing/studio/assistant)
- [Preparing a Plate](https://docs.printago.io/docs/printing/studio/preparing-plates)
- [Text](https://docs.printago.io/docs/printing/studio/text)
- [Hardware Features](https://docs.printago.io/docs/printing/studio/features)
- [Resizing](https://docs.printago.io/docs/printing/studio/resizing)
- [Slicing and Preview](https://docs.printago.io/docs/printing/studio/slicing-and-preview)
- [OpenSCAD Parts](https://docs.printago.io/docs/printing/studio/openscad-parts)
- [Viewing Sliced Files](https://docs.printago.io/docs/printing/studio/sliced-files)
- [Adding to the Queue and Saving](https://docs.printago.io/docs/printing/studio/queue-and-save)
- [Keyboard Shortcuts and Search](https://docs.printago.io/docs/printing/studio/shortcuts)

### Commerce

- [SKU Management](https://docs.printago.io/docs/commerce/sku-management)
- [SKU Variants](https://docs.printago.io/docs/commerce/sku-variants)
- [Matching Orders to Variants](https://docs.printago.io/docs/commerce/sku-variant-matching)
- [Variant Examples](https://docs.printago.io/docs/commerce/sku-variant-examples)
- [Sequences (Serial Numbers)](https://docs.printago.io/docs/commerce/sequences)
- [Printing SKUs](https://docs.printago.io/docs/commerce/printing-skus)
- [Orders](https://docs.printago.io/docs/commerce/orders)

### Mobile App

- [Printago Mobile App](https://docs.printago.io/docs/mobile-app/overview)
- [Using the Mobile App](https://docs.printago.io/docs/mobile-app/using-the-app)
- [Push Notifications](https://docs.printago.io/docs/mobile-app/notifications)
- [Using the App on a Tablet](https://docs.printago.io/docs/mobile-app/tablet)

### Integrations

- [Etsy](https://docs.printago.io/docs/integrations/etsy)
- [Shopify](https://docs.printago.io/docs/integrations/shopify)
- [eBay](https://docs.printago.io/docs/integrations/ebay)
- [WooCommerce](https://docs.printago.io/docs/integrations/woocommerce)
- [TikTok Shop](https://docs.printago.io/docs/integrations/tiktok-shop)
- [ShipStation](https://docs.printago.io/docs/integrations/shipstation)
- [Shippo](https://docs.printago.io/docs/integrations/shippo)
- [Wix](https://docs.printago.io/docs/integrations/wix)
- [Amazon](https://docs.printago.io/docs/integrations/amazon)
- [OneDrive](https://docs.printago.io/docs/integrations/onedrive)
- [Spoolman](https://docs.printago.io/docs/integrations/spoolman)

### Addons

- [Addons](https://docs.printago.io/docs/addons/overview)
- [Classwork](https://docs.printago.io/docs/addons/classwork)
- [Cost Catalog](https://docs.printago.io/docs/addons/cost-catalog)

### Education

- [Setting Up Printago for Education](https://docs.printago.io/docs/education/getting-started)

### Tools & Workflows

- [Hot Drop File Upload](https://docs.printago.io/docs/tools/hot-drop-file-upload)
- [Folder Watching](https://docs.printago.io/docs/tools/folder-watching)
- [Bulk Actions](https://docs.printago.io/docs/tools/bulk-actions)
- [Part and SKU Folders](https://docs.printago.io/docs/tools/folders)
- [Global Search](https://docs.printago.io/docs/tools/global-search)
- [Keyboard Shortcuts](https://docs.printago.io/docs/tools/keyboard-shortcuts)
- [Notifications](https://docs.printago.io/docs/tools/notifications)
- [Installing Printago](https://docs.printago.io/docs/tools/pwa-install)

### Organization

- [User Management](https://docs.printago.io/docs/organization/user-management)
- [Roles & Permissions List](https://docs.printago.io/docs/organization/permissions)
- [Audit Log](https://docs.printago.io/docs/organization/audit-log)
- [Deleting Your Account](https://docs.printago.io/docs/organization/delete-account)

### API

- [API Keys](https://docs.printago.io/docs/api/keys)
- [Authentication & Quotas](https://docs.printago.io/docs/api/authentication-and-quotas)
- [Examples](https://docs.printago.io/docs/api/examples)
- [Developers Site](https://docs.printago.io/docs/api/developers-site)
- [Printago CLI](https://docs.printago.io/docs/api/cli)
- [AI Agents & Skills](https://docs.printago.io/docs/api/ai-agents)
- [MCP Server](https://docs.printago.io/docs/api/mcp)

### Settings

- [Account Settings](https://docs.printago.io/docs/settings/account-settings)
- [General Settings](https://docs.printago.io/docs/settings/general-settings)
- [Custom Fields](https://docs.printago.io/docs/settings/custom-fields)
- [Subscription Management](https://docs.printago.io/docs/settings/subscription-management)

### Troubleshooting

- [Troubleshooting](https://docs.printago.io/docs/troubleshooting/common-issues)

### Support

- [Help & Support](https://docs.printago.io/docs/support)

### Optional

- [Docs map](https://docs.printago.io/docs_map.md)

## Bambuddy

Revisión del 12 de diciembre de 2026. Mantener Quirón como punto de entrada del taller y ensayar una integración desacoplada. El [repositorio de Bambuddy](https://github.com/maziggy/bambuddy) declara AGPL-3.0. Se usó como referencia de interoperabilidad, con una implementación independiente de Quirón. Mantener una versión propia de toda la aplicación obligaría a conciliar cada actualización con nuestros cambios.

| Área | Quirón | Referencia y decisión |
| --- | --- | --- |
| Operación y negocio | Cotizador, clientes, sectores, roles, lotes, reservas y pedidos | Conservar los datos comerciales y los permisos en Quirón. |
| Lectura directa Bambu LAN | MQTT con TLS, informes parciales, solicitud de estado al conectar y ante silencio, pausa y reanudación condicionadas al estado | [Mensajes y diferencias de firmware](https://github.com/maziggy/bambuddy/blob/main/backend/app/services/bambu_mqtt.py). Comparar lecturas por modelo, especialmente AMS, temperaturas y desconexiones. |
| Fuente alternativa | [Adaptador de lectura del monitor local](../conector-granja/README.md#prueba-opcional-de-bambuddy-en-la-misma-pc) | [API y permisos](https://wiki.bambuddy.cool/features/api-keys/), [estado](https://github.com/maziggy/bambuddy/blob/main/backend/app/api/routes/printers.py) y [esquema](https://github.com/maziggy/bambuddy/blob/main/backend/app/schemas/printer.py). Un único origen por máquina. Una lectura correcta no implica que el equipo admita órdenes. |
| Envío y cola | La cola de la web de prueba es simulada | Bambuddy contempla [transferencia de archivos](https://github.com/maziggy/bambuddy/blob/main/backend/app/services/bambu_ftp.py) y [cola](https://github.com/maziggy/bambuddy/blob/main/backend/app/api/routes/print_queue.py). Pendiente probar ingreso de una placa y confirmación de ejecución, sin doble despacho. |
| Escala | Los 80 equipos de la web son de ejemplo | Probar una impresora, después un sector y luego la flota. Comparar tiempo de actualización, cortes, trabajos duplicados, reanudaciones y memoria. Verificar una única cámara al abrir una ficha. |

### Capturas de referencia aportadas

- **082 · Impresoras.** Implementada en el piloto la vista Detallada por sector, con comparación de temperaturas, avance, tiempo estimado y ranuras. La grilla usa datos de demostración. La fuente local se prueba por separado.
- **068 y 069 · Configuración y estadísticas.** Evaluar paneles reordenables y ocultables por usuario, tasa de éxito, causas de fallos, actividad por hora, duración, consumo por material y energía medida. Reservar costos para roles autorizados.
- **070 a 075 · Pedidos.** Separar pendientes de intervención, producción, preparación de bultos y despachos. Explorar una lista consolidada de piezas para el armado de pedidos.
- **076 · Bobinas.** Comparar inventario activo y archivado, filtros por marca y ubicación, proveedor, etiquetas, QR, mínimos y movimientos por bobina. Los porcentajes del AMS requieren conciliación antes de cambiar gramos de stock.
- **077 a 081 · Historial, perfiles y mantenimiento.** Revisar trazabilidad por intento, perfiles del laminador y mantenimiento por horas. Excluir el gestor de archivos de esta propuesta.


### Recorrido de Bambuddy en Video Project 2.mp4

- **00:21 a 00:42 · Filamento.** En Detallada, tocar una ranura de Bambu 01 para ver identificación, lote, diámetro, peso y reservas. Usar la segunda ranura de Bambu 06 para probar una asignación con la máquina libre. El inventario simulado se guarda en el navegador o en el servidor compartido según la instalación. No acciona motores.
- **01:16 a 01:30 · Mantenimiento.** En Diagnóstico de Bambu 06, indicar un motivo y retirar de producción. Verificar que la cola rechace esa máquina, recargar y volver desde Revisión. Solo administración y supervisión pueden hacerlo en el servidor. La demostración pública permite recorrer ambas acciones.
- **01:40 · Diagnóstico.** La tarjeta de prueba resume datos simulados. El monitor local lee el [estado publicado por la API](https://github.com/maziggy/bambuddy/blob/main/backend/app/schemas/printer.py). Muestra la selección del AMS, bobinas externas, luz, puerta y, durante una pausa, las ranuras previa y esperada cuando se informan. Probar con una impresora real antes de operar. No modificar el stock con porcentajes de telemetría.
- **Pendiente.** Confirmar capacidades por modelo para controles de luz, ejes, carga física, RFID y alimentación. Verificar desconexión y cambios de bobina en una impresora antes de escalar. Conservar la cámara bajo demanda. El código de Quirón es independiente y el adaptador opcional consulta Bambuddy sin modificarlo.
