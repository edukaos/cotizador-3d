# Quirón · Piloto compartido

La [web de prueba](https://granja-test.cotizador-3d-4tn.pages.dev/granja/#configuracion) sirve para recorrer la interfaz sin instalar nada. Usá solo datos ficticios. En esa web cada navegador conserva su configuración y los perfiles de ejemplo no dan acceso al taller. El servidor se ejecuta por separado desde la rama granja-test.

## Qué se configura y dónde

- El engranaje de la esquina superior derecha agrupa la empresa, el logo, los usuarios, la conexión y las preferencias.
- El lápiz de cada fila permite cambiar el nombre, el número de inventario y el sector. El número interno es opcional y no cambia el identificador que relaciona la máquina con los pedidos.
- La ficha también permite editar la impresora. La cabecera de cada sector tiene su propio lápiz.
- En Apariencia se eligen tema, menú y vista. La lista es la vista inicial. Las búsquedas y los filtros se limpian al recargar.
- Los parámetros de conexión son una referencia guardada. No habilitan un puerto ni envían órdenes. Las claves y certificados no van en el formulario.

## Una PC

1. Usá la carpeta completa de la rama granja-test en una PC con Node.js 24. Desde la raíz ejecutá `node conector-granja/taller.mjs`. El servidor usa las bibliotecas de Node.
2. En esa misma computadora abrí la dirección que imprime el programa. Para el primer ingreso usá el código de instalación de la consola y creá tu usuario administrador. El código se usa solo para la primera cuenta. Guardá la contraseña de forma privada.
3. En Configuración → Usuarios y roles creá una cuenta por persona. Cada uno puede cambiar su contraseña en Mi cuenta. Cambiar permisos o desactivar una cuenta cierra sus sesiones vigentes. Para probar dos usuarios en una PC usá perfiles separados de Chrome.
4. En Configuración → Editar empresa guardá nombre y logo. El contacto de la empresa queda reservado para los roles administrativos. La cuenta de cada persona conserva sus propias preferencias.

| Rol | Alcance |
|---|---|
| Operario | Cola, selección de máquinas, resultados, movimientos de filamento y estadísticas de producción |
| Supervisor | Operación, gestión de sectores e impresoras, reglas y parámetros de conexión |
| Comercial | Datos mínimos del pedido, cotización, referencia de factura y total acreditado |
| Administrador | Todas las áreas, cuentas, identidad de la empresa y registro de cambios |

## Varios puestos

Antes de habilitar la red, configurá en la PC servidor un nombre interno y un certificado HTTPS de confianza para los puestos. El servicio local se limita a la propia computadora de forma predeterminada. Para la LAN, el responsable de red debe especificar estas variables y volver a iniciar el servicio.

| Variable | Contenido |
|---|---|
| QUIRON_ORIGIN | URL HTTPS exacta con el nombre del certificado y el puerto, por ejemplo https://taller.ejemplo.local:49322 |
| QUIRON_BIND | Dirección IP local de la interfaz del servidor del taller |
| QUIRON_CERT | Ruta al certificado PEM |
| QUIRON_KEY | Ruta de la clave privada PEM, fuera de la carpeta web |
| QUIRON_DATA_DIR | Opcional. Carpeta privada del servidor para la base de datos |

Desde los otros puestos abrí la misma URL HTTPS. Mantené el acceso dentro de la red del taller. No publiques el puerto ni copies archivos de credenciales en GitHub. La configuración del servidor y la del monitor de impresoras son independientes.

## Ensayo de simultaneidad

1. Con dos cuentas abrí Cola de impresión y revisá P-104. Elegí Bambu 06 desde ambos puestos.
2. Al iniciar desde ambos, una sola reserva debe quedar activa. Si el primer puesto ya guardó un cambio, el segundo recibe el aviso para volver a revisar. Las vistas se actualizan aproximadamente cada 3,5 segundos cuando no hay un formulario abierto.
3. Comprobá el material reservado, el registro de actividad y el resultado después del cierre. Las escrituras de la planta usan una versión común. Incluso un cambio simultáneo en otra máquina puede requerir volver a revisar el formulario. Los importes tienen una versión independiente por pedido.
4. En Comercial guardá un importe ficticio y comprobá que no aparezca en Operación. La vista comercial compartida registra totales y una referencia externa. El seguimiento detallado de cheques, las entregas y las comunicaciones siguen siendo ejemplos de la demo pública.

## Alcance y recuperación

El piloto de red inicia con 80 impresoras simuladas. No controla el hardware ni sustituye al monitor existente. La biblioteca de modelos sigue siendo local al navegador y a la cuenta. La cola comparte los datos del trabajo, sin transferir el archivo. No hay facturación fiscal ni sincronización con Drive. No usar datos de clientes hasta validar el despliegue, los respaldos y la seguridad de la red real.

Los datos del servidor se guardan en taller-piloto.sqlite en la carpeta privada configurada o en .quiron-granja dentro del perfil del usuario del sistema. Para respaldarlos, cerrá el servidor y copiá la carpeta privada completa a un destino protegido. Probá la restauración en otra carpeta antes de reemplazar datos.

Para verificar el piloto desde el proyecto ejecutá `node --test pruebas/granja-piloto.test.cjs pruebas/taller-red.test.mjs`.
