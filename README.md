# Cotizador 3D · Quirón 3D

Calculadora de costos de impresión 3D con lista de precios, pedidos, pagos y presupuestos para mandar por WhatsApp.

**Usala online:** https://cotizador.quiron3d.com

## Qué hace

- Lee el **.gcode** o el **.3mf laminado** (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura) y completa tiempo, gramos e imagen de la pieza.
- **STL / 3MF sin laminar:** vista 3D, medidas y volumen (el peso y el tiempo los cargás vos o salen del archivo laminado).
- Piezas por placa, varias impresoras, catálogo de materiales, comisión de cobro, precio mínimo y redondeo. En cada pieza de un pedido elegís un descuento (5, 10 o 15 %).
- Lista de precios con duplicar y **actualizar precios** cuando cambian tus costos.
- **Pedidos:** cliente, fecha de entrega sugerida, estados, envío, pagos parciales, saldo, imagen propia por pieza y presupuesto en imagen.
- **Resumen del mes:** ventas, costos, comisiones, gastos del taller, ganancia con margen y por hora de impresión, comparación con el mes anterior, gráfico de 6 meses, lo cobrado y por cobrar, piezas más vendidas y mejores clientes.
- **Clientes:** agenda con los datos de cada cliente, que se completan solos al armar un pedido.
- **Pagos por cliente:** un pago se reparte entre los pedidos de ese cliente; cada pago guarda su fecha y, si querés, el comprobante (en tu Drive).
- **Link para el cliente:** cada cliente puede tener su propio link (`/pedido#…`) para ver solo sus pedidos, etapas, pagos y saldo. Lo sirve tu script de Google y se puede cambiar cuando quieras para cortar el acceso.
- **Avisar un pago:** desde su link, el cliente informa un pago con el comprobante (foto o PDF, hasta 5 MB). Te llega un mail y un aviso arriba del cotizador; lo revisás y lo aceptás (se reparte entre sus pedidos) o lo rechazás. Hasta que lo aceptás no se descuenta. Queda en la hoja **Avisos**.
- **Resumen para el cliente:** todos sus pedidos en una imagen o un PDF para compartir.
- Guardado automático en un archivo cada minuto si hay cambios (Chrome y Edge de computadora), con acceso directo desde «Guardar mis datos» y propuesta al entrar por primera vez. También se puede descargar una copia manual.
- **Conectar otro dispositivo** con un QR, sin copiar la URL ni la clave.

Sin configurar nada, todo se guarda **solo en el navegador** de quien la usa.

## Guardar en un archivo de tu computadora

1. Abrí el cotizador en **Chrome o Edge de Windows** (también funciona en las versiones de escritorio compatibles de otros sistemas).
2. En el primer ingreso, tocá **Elegir dónde guardar**. También podés hacerlo después desde **Guardar mis datos**.
3. Elegí una carpeta y guardá el archivo `cotizador-3d-copia.json`.

La primera copia se escribe en el momento. Mientras el cotizador está abierto, el mismo archivo se actualiza **cada minuto si hubo cambios**, sin generar descargas repetidas. Los datos siguen guardándose al instante en el navegador. Se muestra el nombre del archivo y la fecha del último guardado, y se puede usar **Guardar ahora**. Podés desactivar el guardado desde **Mi taller → Copia de seguridad**.

Al volver a abrir el cotizador, se recuerda el archivo cuando el navegador lo permite. Si hace falta renovar el permiso, aparece **Permitir guardado**; hasta autorizarlo, el archivo no se actualiza. Si hay un error al escribir, se avisa y se conserva el guardado del navegador. No se sobrescribe el archivo al iniciar: se espera a un cambio o a que el usuario guarde explícitamente.

La copia incluye taller, materiales, impresoras, piezas guardadas, pedidos, clientes, gastos y miniaturas. No incluye los archivos originales de impresión ni los archivos de comprobantes alojados en Drive: conservá esos archivos aparte. Para recuperar los datos después de borrar el almacenamiento del navegador, o llevarlos a otra computadora, usá **Restaurar desde archivo**. Elegir un archivo existente para guardar requiere confirmar su reemplazo; para recuperar su contenido hay que restaurarlo.

En incógnito se pierde el almacenamiento del navegador al cerrar la sesión, pero el archivo guardado en disco permanece. En navegadores sin acceso de escritura a archivos (por ejemplo Firefox, Safari y celulares), se ofrece **Descargar copia**, sin prometer guardado automático. No es necesario instalar un script ni iniciar sesión con Google para usar este modo.

## Guardar en tu Google (Sheet + Drive + Calendar)

Con un script gratuito en tu cuenta de Google, la lista y los pedidos van a una **Google Sheet**, los archivos a una carpeta de **Drive** y las entregas a tu **Calendar**.

1. Creá una **Google Sheet** nueva (por ejemplo «Cotizador 3D»).
2. En la planilla: **Extensiones › Apps Script**.
3. Borrá lo que haya y pegá el contenido de [`Codigo.gs`](Codigo.gs).
4. Guardá (ícono del disquete). Arriba, elegí la función **configurar** y tocá **Ejecutar**. Google te pide permisos: **Revisar permisos › tu cuenta › Configuración avanzada › Ir a (proyecto) › Permitir**. (Aparece el aviso de "app no verificada" porque el script es tuyo; es normal.)
5. En el **Registro de ejecución** aparece **tu CLAVE** (se genera sola). Guardala; si la perdés, ejecutá **configurar** de nuevo y se vuelve a mostrar.
6. **Implementar › Nueva implementación** › engranaje › **Aplicación web**.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - **Implementar** y copiá la **URL de la aplicación web** (termina en `/exec`).
7. En el cotizador tocá **Conectar con Google**, pegá la URL y tu clave, y listo.

La URL y la clave quedan guardadas solo en tu navegador. Sin la clave, nadie puede leer ni escribir tus datos aunque tenga la URL.

**Si tu clave se filtró** (por ejemplo, alguien vio el QR para conectar otro dispositivo): en el script, elegí la función **nuevaClave** y tocá **Ejecutar**. La clave nueva aparece en el Registro de ejecución y la anterior deja de funcionar. Volvé a conectar tus dispositivos con la nueva.

Si después cambiás el código del script: **Implementar › Gestionar implementaciones › lápiz › Versión: Nueva versión › Implementar** (la URL sigue siendo la misma). Ojo: abrilo desde [script.google.com](https://script.google.com) › Mis proyectos, el mismo proyecto que implementaste; si entrás por Extensiones › Apps Script desde otra planilla, puede abrirse otro proyecto.

### Qué queda en tu Google

- Hoja **Cotizaciones**: pieza, material, impresora, gramos, tiempo, costo, precio y links a los archivos.
- Hoja **Pedidos**: cliente, contacto, entrega, estado, total, cobrado, saldo, envío, piezas y notas.
- Hoja **Clientes**: tu agenda (nombre, WhatsApp, Instagram, mail, dirección y notas).
- Hoja **Avisos**: los pagos que te avisan los clientes desde su link, con el comprobante y si los aceptaste o rechazaste.
- Hoja **Gastos**: gastos del taller que no son de un pedido (filamento, repuestos, publicidad). Se restan de la ganancia del mes.
- Hojas ocultas **Config** e **Imagenes**: tu taller y las miniaturas de las piezas.
- Carpeta de Drive **Quirón 3D – Pedidos** con los STL, gcode y fotos (hasta 15 MB por archivo).
- Eventos de día completo en tu Calendar con la fecha de entrega y aviso el día anterior.

Editá la planilla a mano con cuidado: la columna **datos** es la que usa el cotizador.

## Verificación del guardado automático

Con Node.js, Playwright y Chromium disponibles: `node --test tests/backup.test.cjs`. Si Chromium está en otra ubicación, indicarla con `CHROMIUM_PATH`.

Las pruebas verifican los archivos escritos por Chromium y su persistencia en IndexedDB, el intervalo durante trabajo continuo, la restauración de datos, permisos, errores de escritura, cambios durante un guardado, archivos existentes y descarga manual. Solo se simulan el selector de Windows y los avisos de permisos: el diálogo nativo se debe comprobar en Chrome o Edge de escritorio.
