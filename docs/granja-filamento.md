# Filamento y códigos

En la [demo de Filamento](https://granja-test.cotizador-3d-4tn.pages.dev/granja/#filamento) el inventario es ficticio y queda en el navegador. Los movimientos de prueba se generan aparte de las estadísticas históricas de impresión. En el piloto en red el servidor conserva los movimientos y verifica la versión al guardar. Ante un conflicto de otro puesto, revisá el estado actualizado antes de repetir la operación.

## Recibir una compra

1. Abrí **Filamento → Escanear**. Conectá un lector en modo teclado con Enter al final de cada lectura. También podés pegar el código y tocar **Leer**.
2. Leé una etiqueta por envase. Una misma caja puede tener varios códigos válidos. Cada lectura cuenta como otro envase. Usá el botón **−** para corregir.
3. Verificá el total, el lote y el lugar de depósito. Para cambiar la cantidad manualmente, pasá la línea al formulario. Al pasarla sale de la lista de lecturas.
4. Tocá **Confirmar ingreso**. El sistema crea una identificación por bobina. Para distintos lotes registrá ingresos separados.

Para una compra de 20 bobinas de 5 kg elegí 5 kg de peso neto y 20 como cantidad. El total debe ser 100 kg. **Bobinas por código** indica cuántas trae un envase. Si escaneás cada bobina por separado, usá 1.

## Mantener el catálogo

En [Códigos y etiquetas](https://granja-test.cotizador-3d-4tn.pages.dev/granja/#codigos), buscá por marca, material, color o código. En **Nueva ficha** podés escanear un código o generar uno interno y crear materiales, colores y marcas. Guardar una ficha o asociar un código adicional no modifica existencias.

En PrintaLot Tan, el código de producto 0736684240417 y la etiqueta ZIJL61049 abren la misma ficha. En PLAST.AR Rosa chicle, fabricado por PrintaLot, usá 0736684243425 u OVLY14318. Los enlaces QR de información no identifican una variante. Para probar sin lector elegí **Probar PrintaLot Tan** en la demo.

**Ver QR** permite imprimir la etiqueta o descargar el código como PNG. El QR del catálogo identifica una presentación. El QR de una bobina abre su saldo e historial. La lectura de fotos acepta QR. Los códigos de barras lineales se ingresan con lector o teclado.

## Control del depósito

- **Resumen** muestra saldos físicos, reservas e ingresos. El consumo incluye merma. El período filtra movimientos, el saldo es actual.
- **Bobinas** muestra la marca, lote y ubicación. Usá **Movimiento** para registrar consumos, descartes o el peso neto medido. Las reservas limitan el retiro.
- **Reposición** estima cuánto falta para cubrir la cola pendiente y conservar el mínimo por material y color. Limpiá los filtros para ver el total de la granja.
- La cobertura global usa los kilos disponibles y el consumo diario estimado, editable con el lápiz. Los 100 kg por día de la demo son un supuesto.
- Los pedidos agrupan material y color. Confirmá también diámetro, marca y compatibilidad del equipo antes de usar un insumo.

## Recursos de marca

Se usaron las etiquetas de ejemplo y versiones tipográficas simplificadas. Los símbolos de Bambu Lab, ELEGOO, Creality y Anycubic provienen de [Simple Icons](https://github.com/simple-icons/simple-icons). Son identificadores visuales de terceros. Las marcas nuevas se muestran por nombre. Los tonos de pantalla son aproximados. Las librerías locales qrcode-generator y jsQR incluyen sus licencias en granja/vendor.
