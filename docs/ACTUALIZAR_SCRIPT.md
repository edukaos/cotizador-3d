# Actualizar tu integración existente de Google

La versión 4 de [Codigo.gs](../Codigo.gs) corrige la privacidad de los enlaces: un cliente no puede recibir pedidos de otro por compartir nombre. También incluye las correcciones anteriores de configuración concurrente, redondeo y avisos de Calendar.

1. Abrí el mismo proyecto de Apps Script que ya utiliza el cotizador. Usá **script.google.com → Mis proyectos**; no crees otra planilla ni otro proyecto.
2. Conservá una copia del código actual y sus valores de `CLAVE`, `CARPETA`, `CALENDARIO` y `PLANILLA_ID`. Reemplazá el código por la nueva versión, manteniendo esos valores personalizados. Si `CLAVE` estaba vacía, dejala vacía: la clave generada está en las propiedades del proyecto y se conserva.
3. Elegí **Implementar → Gestionar implementaciones → Editar → Nueva versión → Implementar**.
4. Conservá la implementación existente: su URL `/exec` debe seguir siendo la misma. El acceso y la clave que ya tenías no cambian.

El servidor nuevo informa `version: 4` al abrir la URL de la implementación. No es necesario volver a ejecutar `configurar` ni generar una clave nueva.

## Compatibilidad

La aplicación conserva el modo de conexión anterior. El servidor nuevo evita sobrescribir una configuración que otro dispositivo haya cambiado, mantiene la precisión del seguimiento hasta redondear el total y devuelve un aviso visible si el pedido se guardó pero Calendar falló. Se puede reintentar la agenda desde el pedido.

Una versión antigua del script puede seguir guardando datos, pero no ofrece todas estas correcciones ni la protección de privacidad de la versión 4. El cambio del sitio en Cloudflare no actualiza automáticamente tu proyecto privado de Apps Script.

## Pedidos antiguos y enlaces ya enviados

Los pedidos sin `clientId` no se muestran por coincidencia de nombre. Al compartir desde el cotizador, confirmá cuáles pertenecen a ese cliente para vincularlos. Si hay clientes con el mismo nombre, diferencialos primero en la agenda. Un identificador de cliente borrado nunca se reasigna automáticamente a otra persona.

Los enlaces existentes conservan sus tokens, pero la corrección de privacidad se aplica únicamente después de actualizar esta implementación privada. No es suficiente con actualizar la página web.
