# Simplificar el guardado para vender el cotizador

Requisito explícito del propietario: iniciar sesión con Google y trabajar. Ningún comprador debe instalar Apps Script, copiar claves, crear proyectos o autorizar de nuevo en cada visita.

## Orden de trabajo

1. Resolver la recuperación actual con copia local y fuentes conservadas. No migrar la cuenta ni los identificadores durante el incidente.
2. Conservar una única fuente principal por cuenta para clientes, pedidos, pagos, piezas y costos. La cuenta debe abrir exactamente ese conjunto en todos los dispositivos, con cola durable, conflictos visibles y recuperación.
3. Tratar la planilla como exportación/respaldo opcional, con un flujo de conexión claro. Antes de usar una planilla anterior, importar su versión correcta con comparación por registro. No ejecutar una copia antigua sobre una fuente más completa.
4. Sustituir la conexión normal por URL/clave de Apps Script por Google OAuth y la API de Sheets. Para una planilla existente, permitir elegirla una vez; para una nueva, crearla desde la aplicación. Con `drive.file`, una planilla ajena a la aplicación necesita selección/autorización por archivo (por ejemplo Google Picker).
5. Consolidar el inicio de sesión y los permisos en la menor cantidad de pasos. Conservar la sesión y renovar los permisos concedidos desde un servicio seguro. Separar claramente «sesión iniciada», «datos sincronizados» y «permiso vencido para una función opcional».

## Lo que requiere implementación del servicio

Actualmente los permisos de Drive/Calendar usan un access token corto en `sessionStorage`, sin un servicio que conserve y renueve autorizaciones. Cambiarlo por un token permanente en JavaScript no soluciona el flujo de producto de manera adecuada.

Preparar un broker OAuth del lado del servidor con sesión autenticada, vínculo por identidad estable, renovación y revocación; custodiar secretos y refresh tokens en el servidor. El propietario configurará las credenciales y redirecciones de la aplicación una sola vez. Los usuarios finales solo verán el consentimiento normal de Google y, cuando corresponda, la elección de su planilla. No pedir secretos por el chat ni colocarlos en el repositorio.

La configuración de identidad y la de permisos deben pertenecer al flujo de la misma aplicación. Antes de cambiar proyectos o clientes OAuth, preservar el UID y los datos actuales y verificar compatibilidad. No asociar cuentas por coincidencia de correo como sustituto de identidad verificada.

La integración antigua se mantiene accesible como compatibilidad avanzada mientras exista información del propietario allí, pero sale del camino normal de alta. La entrega de recuperación no presenta esta migración ni la renovación de permisos como ya implementadas.

## Criterios de aceptación

- Usuario nuevo: una entrada con Google; crear y recargar un pedido y un cliente sin configuraciones técnicas.
- Misma cuenta en otro dispositivo: mismos registros y pagos, incluidos cambios sin conexión y cambios concurrentes.
- Usuario con planilla anterior: seleccionar fuente, preservar resguardos, comparar e importar sin perder registros ni duplicar pagos.
- Cerrar y volver a abrir navegador, dejar vencer un access token y recuperar la red: continuar sin pegar claves ni repetir consentimientos mientras Google mantenga la autorización.
- Si Google revoca el permiso: aviso específico para esa función y reconexión sencilla, sin vaciar ni cambiar el espacio de datos.
- Desconectar planilla, cerrar sesión o cancelar un permiso: conservar todos los datos y pendientes de la cuenta correspondiente.
