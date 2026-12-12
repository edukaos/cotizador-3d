# Granja de prueba

El sitio granja-test usa datos ficticios. En Estadísticas, seleccioná el período, el sector y una máquina. Tocá una barra para abrir el día o una impresora para ver sus intentos. El CSV incluye los equipos del filtro. El piloto agrupa por la fecha de cierre y cuenta tandas completas. El tiempo encendida es simulado. Para medirlo en planta se necesita una fuente de encendido verificable. Un corte de señal deja el estado sin confirmar.

## Ensayo de producción

1. En Biblioteca elegí una pieza de ejemplo, P1S, boquilla de 0,4, PLA negro y Sector A. Simulá el laminado y confirmá el inicio en Bambu 06.
2. En Cola de impresión abrí la ficha. Simulá avance y pérdida de señal. Revisá la campana. Reconectá sin reenviar el trabajo ni reservar otra bobina.
3. Registrá el resultado y el consumo. Si hubo un fallo, verificá la cama y confirmá el retiro antes de reimprimir. Revisá el stock y las estadísticas.
4. En Modo experto descargá un original propio y volvé con una placa .gcode.3mf. El índice ZIP identifica archivos, sin validar que sean seguros ni compatibles. El original y la placa se guardan en el navegador. Conservá otra copia. Drive pendiente.

## Red y pruebas de campo

- Primera etapa con PC servidor por Ethernet, router existente y una Bambu. Comprobar modelo, versión, políticas de acceso LAN y cobertura de 2,4 GHz para equipos como P1S. No exponer las impresoras a internet.
- Medir con 1, 5, 20 y 80 equipos. Registrar pérdida de señal, tiempo de actualización, carga de archivos y una cámara a demanda. Probar pérdida de red durante una impresión. No reintentar un envío sin verificar antes el estado.
- Si falta cobertura, agregar puntos de acceso cableados por sector según mediciones. Si faltan bocas, evaluar switch gigabit con alimentación PoE compatible. Prever respaldo eléctrico para red y servidor.
- Verificar los perfiles del fabricante para cada modelo, material, boquilla y placa. El adaptador local laminador.mjs es independiente del piloto y del monitor. Requiere Node 24, ejecutable instalado, perfiles locales y aislamiento del proceso. Para pruebas usar solo modelos propios revisados. Conservar salida antes de ejecutar limpiar(). Falta conectar un servicio autenticado, validar el G-code y verificar permisos de envío en cada firmware.
- La vista de administración es una demostración pública para datos ficticios. Falta control de acceso en el servidor. No ingresar credenciales ni documentación de clientes.

Ejecutar las pruebas de la interfaz y el adaptador con node --test pruebas/granja-piloto.test.cjs. El motor del ensayo está simulado.

## Configuración del piloto

Desde Panel de granja usá Gestionar sectores para crear o editar el nombre, color e ícono. Antes de eliminar uno, elegí otro sector para recibir los equipos y pedidos. Agregar impresora permite indicar modelo, boquilla y tamaño útil. La ficha de cada máquina incluye Editar impresora y la opción de borrado con confirmación. Los equipos con un pedido de la cola en curso quedan protegidos. Los informes se agrupan según los equipos y sectores actuales, incluso para días anteriores. Las máquinas nuevas arrancan sin historial.

La configuración de prueba y los archivos persisten únicamente en este navegador. La actividad de producción y administración se reinicia al recargar. La vista de prueba no constituye autorización para operar máquinas reales.
