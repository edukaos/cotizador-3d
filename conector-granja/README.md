# Monitor de granja de Quirón

Desde Mi taller → Modo Granja, la pestaña Cola ofrece una vista de ejemplo y el acceso al monitor local. El ejemplo funciona en un navegador. El monitor local trabaja en la computadora que ejecuta el conector. La interfaz permite filtrar máquinas, ver último dato, avance, temperaturas y capas, y revisar los últimos 300 cambios. El conector conserva el historial de eventos en SQLite.

## Primera prueba sin impresora

Con Node.js 24 o superior, abrí una terminal en esta carpeta y ejecutá `npm run demo`. Abrí http://127.0.0.1:49321 en la misma computadora. El ejemplo usa tres máquinas y una base temporal en memoria. Para ejecutar las pruebas usá `npm test`. Ambas operaciones funcionan sin instalar paquetes adicionales.

## Conectar equipos

1. Ejecutá `npm install` en esta carpeta para instalar el cliente MQTT.
2. Copiá impresoras.ejemplo.json fuera del repositorio. Indicá su ruta con la variable QUIRON_FARM_CONFIG. Usá un ID estable por equipo.
3. Para cada impresora indicá su dirección, serie, nombre y la variable de entorno que contiene el código LAN. Configurá caFile con la ruta al certificado de confianza correspondiente al equipo y tlsName con el nombre que figura en su certificado. Obtené esos datos del taller. La configuración de acceso LAN varía según el firmware. El conector verifica el certificado.
4. Ejecutá `npm start`. El servicio escucha únicamente en la computadora local. Al recibir informes de la impresora, el monitor actualiza sus tarjetas. Tras 90 segundos sin datos marca pérdida de conexión. El intervalo sin datos queda identificado en el historial.
5. El historial real se guarda en la carpeta .quiron-granja del usuario. QUIRON_DATA_DIR permite cambiarla. Los eventos de la vista de prueba se mantienen aparte.
6. Para pausar o reanudar usá la acción del detalle de máquina. La interfaz distingue el envío de la orden del estado informado. La disponibilidad efectiva de ambas órdenes depende del firmware. Validar con el operario presente en la prueba final.

## Alcance de esta entrega

La pantalla web privada y el monitor local se abren por separado. El conector local consume el protocolo MQTT LAN de Bambu; la visualización en otros equipos, la vinculación automática con pedidos, las pruebas de compatibilidad por modelo y el despliegue multiusuario requieren integración posterior. El historial manual del Cotizador sigue disponible en Cola. La verificación con una impresora física queda pendiente.

Referencia de protocolo: [mensajes MQTT de Bambu](https://github.com/Doridian/OpenBambuAPI/blob/main/mqtt.md).

## Máquinas con Moonraker u OctoPrint

En el mismo archivo de configuración agregá entradas con id, name, type (moonraker u octoprint), url (dirección local completa del servidor) y, cuando corresponda, apiKeyEnv (nombre de la variable que contiene la clave). Usá la URL específica de la máquina. Estos conectores consultan el estado cada cinco segundos. Las funciones de pausa y reanudación utilizan la API del equipo. Hay pruebas de normalización con respuestas de ejemplo; queda pendiente validar la conexión a equipos físicos.

## Vinculación de pedidos

Desde el historial del monitor local, elegí **Guardar registro para el pedido** en una impresión terminada, fallida, cancelada o interrumpida por una desconexión. En el Cotizador entrá en **Modo Granja → Cola → Historial de la ficha → Vincular registro del monitor**. Seleccioná el archivo, verificá la máquina y la ficha y confirmá. Cada intento lleva un identificador propio. El registro se conserva en el respaldo y los ejemplos quedan fuera de los totales de la máquina. En **Estadísticas** las filas de Monitor muestran los minutos de impresión, pausa y preparación, además de los resultados e interrupciones. La sincronización continua queda pendiente.

## Prototipo de interfaz

En **Cola**, elegí **Explorar Granja · 80 máquinas de prueba**. El acceso directo desde la raíz del repositorio es granja/index.html. Para armar un HTML autónomo de demostración ejecutá desde la raíz `node granja/portatil.mjs Quiron-Granja-80.html`. La interfaz de prueba se ejecuta en memoria, sin conexión a los equipos.

## Cámara al ampliar una máquina

El monitor local abre la cámara cuando el operario pulsa **Ampliar máquina**. La grilla y los refrescos de estado no solicitan imágenes. El servidor reserva un único canal de video. Si otra pestaña lo ocupa, el visor ofrece reintentar. Cerrar el visor, la ficha o la pestaña libera el canal. Al ocultar la pestaña se detiene la reproducción. Volver a abrir la cámara exige una acción del operario.

La configuración es opcional por impresora. Agregá una propiedad `camera` en el archivo privado de configuración del servidor. Elegí una fuente compatible.

- Para una cámara Bambu con fotogramas JPEG sobre TLS en el puerto 6000, usá `"camera": {"type":"bambu-jpeg"}`. Reutiliza host, certificado y variable del código LAN de esa impresora. La compatibilidad depende del modelo y firmware. Verificar físicamente el equipo antes de habilitarlo en el taller.
- Para un servidor de video MJPEG del taller, usá `"camera": {"type":"mjpeg","url":"http://192.168.1.50:8080/stream"}` con la dirección real del servicio. Si usa autorización Bearer, indicá el nombre de la variable de entorno en `tokenEnv` dentro de camera y usá HTTPS. Para cámaras RTSPS hace falta una fuente convertida a MJPEG o un adaptador adicional.
- Con la propiedad omitida, la ficha muestra que la cámara está sin configurar. La demo presenta una animación local rotulada como simulación.

Los archivos del visor se sirven desde la carpeta hermana granja. Conservá ambas carpetas al instalar. Las imágenes se procesan en memoria y se descartan al cerrar. Las pruebas de software cubren la lectura de mensajes JPEG fragmentados y la exclusividad y liberación del canal. La prueba con impresoras físicas sigue pendiente.

## Prueba opcional de Bambuddy en la misma PC

El monitor local permite comparar la lectura directa con la API de Bambuddy. Cada equipo se configura por **una sola vía**. Si ya existe una entrada para esa impresora, guardá la configuración original y reemplazá temporalmente esa entrada. Usá el mismo identificador de Quirón para conservar la referencia en el historial.

1. Cuando tengas una máquina para probar, vinculala a Bambuddy en la PC del taller. Verificá allí el nombre, el identificador numérico y el puerto de la API.
2. Creá una clave exclusiva con permiso **Read Status** limitado a esa impresora. Guardala como variable de entorno `BAMBUDDY_LECTURA` del proceso del conector. Evitá ponerla en archivos compartidos, la web o la captura del panel.
3. Ejemplo de una entrada en la lista de impresoras de `impresoras.json`. Reemplazá los valores de ejemplo por los del taller.

```json
{"id":"m1","name":"Banco 01","type":"bambuddy","printerId":3,"port":8000,"apiKeyEnv":"BAMBUDDY_LECTURA"}
```

4. Iniciá el monitor y desplegá **Temperaturas y controles**. Comprobá el progreso, la capa, las temperaturas, las bobinas y cualquier aviso HMS. La tarjeta dice **Bambuddy · Solo lectura**. Los controles directos de pausa y reanudación quedan desactivados para ese origen.
5. Desconectá la fuente de prueba, comprobá que desaparezcan los valores anteriores y volvé a conectarla. Verificá que el monitor recupere el trabajo en curso sin enviar órdenes. Para dejar de usar el adaptador, restaurá la configuración directa, reiniciá el monitor y revocá la clave de prueba.

El adaptador consulta exclusivamente la API HTTP en 127.0.0.1 de la misma PC. Utiliza GET, rechaza redirecciones y escalona las consultas con hasta cuatro solicitudes simultáneas. No sincroniza existencias ni toma decisiones de producción. Una pérdida de comunicación puede separar dos tramos del mismo intento en el historial. La disponibilidad de los sensores depende del modelo y firmware. Falta validar el entorno real, incluidas las unidades AMS de una ranura, las máquinas de varias boquillas y la carga de 80 equipos.

[Comparación, alcance del piloto y referencias](../docs/referencias-modo-granja.md#bambuddy)
