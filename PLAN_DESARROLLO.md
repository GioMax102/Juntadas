# Plan de desarrollo: Juntadas

Estado: plan aprobado; implementación inicial en desarrollo y documentada en README.md. Fecha: 23 de diciembre de 2026.

## 1. Objetivo y alcance acordado

Construir una aplicación web de uso personal para encontrar varias opciones de puntos de interés centrales entre dos o más ubicaciones del área metropolitana de Monterrey, México. Cada ubicación se introducirá colocando un punto en el mapa o escribiendo una dirección.

- **Centralidad:** tras una sola consulta de lugares y matriz, elegir entre minimizar la suma de tiempos, minimizar el mayor tiempo individual o minimizar la diferencia entre el mayor y el menor tiempo. Se conservan todos los candidatos válidos para poder compararlos sin repetir consultas.
- **Transporte:** cada participante se modela de forma independiente. En la primera versión el único medio disponible es automóvil; no hace falta un selector hasta que se agreguen otros medios.
- **Momento y tráfico:** Geoapify Free ofrece estimaciones con tráfico aproximado, independientes de la fecha y hora; no representa el tráfico en vivo. La elección acepta esa limitación. Se omite el selector opcional de fecha y hora, con tu confirmación, y se muestra que se trata de una estimación general.
- **Resultado:** mostrar varias opciones ordenadas según el criterio seleccionado y dibujar un área que las agrupe, con las precisiones de las secciones 5 y 6. No construir una base de datos propia de lugares ni un sistema de categorización desde cero. Usar categorías recreativas ya etiquetadas por el proveedor solo cuando resulte sencillo y esté permitido; no crear clasificación propia; Geoapify Places exige categorías y puede omitir lugares sin etiquetas apropiadas.
- **Visual:** priorizar mapa y resultados; agregar rutas, colores y animaciones solo si pueden integrarse con poco esfuerzo y sin comprometer el límite gratuito. La animación no debe fingir que muestra el algoritmo real.
- **Proveedor y presupuesto:** Geoapify Free sin tarjeta, aceptando sus límites; el plan no se cambia a uno de pago automáticamente. El uso del proveedor está sujeto a su cuota gratuita y a las condiciones vigentes.

No se presupone registro de usuarios, almacenamiento de juntadas, geolocalización automática ni colaboración en tiempo real.

## 2. Cobertura y decisiones confirmadas

Los 11 municipios de Nuevo León para el alcance inicial son: **Apodaca, Escobedo, García, Guadalupe, Juárez, Salinas Victoria, San Nicolás de los Garza, San Pedro Garza García, Santa Catarina, Santiago y Monterrey**. Se verificará que cada polígono corresponda al municipio correcto; por ejemplo, la referencia «Escobedo» debe corresponder a General Escobedo, Nuevo León. Los límites geométricos y su licencia se comprobarán con la fuente elegida antes de aplicarlos.

- **Fecha y hora:** se omite el selector y se indica que los tiempos son aproximados, sin tráfico en vivo.
- **Ubicaciones:** los orígenes y lugares sugeridos estarán dentro de los 11 municipios; se mostrará un mensaje para un origen exterior. Una ruta podrá cruzar otros municipios si es necesario.
- **Opciones:** mostrar hasta cinco lugares ordenados por el criterio elegido y agrupar visualmente los que se muestran; si hay menos, mostrar los disponibles. Cinco es un límite de presentación, no de candidatos evaluados ni una garantía de exhaustividad.
- **Enlace externo:** se consultó si puede abrirse cada punto mediante un enlace de «Google Play». Si la intención es **Google Maps**, es posible generar un enlace por coordenadas sin clave ni facturación de Google; sin solicitar una clave de Google. El usuario confirmó que se refiere a Google Maps; el enlace abre el punto, pero no garantiza mostrar la ficha exacta del negocio. [Documentación de Maps URLs](https://developers.google.com/maps/documentation/urls/get-started).

Las rutas, colores y animaciones se intentarán solo si integrarlos y consumirlos resulta sencillo y cabe en el plan gratuito. Las categorías de ejemplo son restaurantes, antros, parques, museos, centros comerciales y cines; dependen de etiquetas ya existentes y de la cobertura del proveedor.

## 3. Propuesta técnica con Geoapify Free

El proveedor elegido es **Geoapify Free**, sin tarjeta. Propuesta de aplicación: React + TypeScript con Vite para la interfaz, MapLibre GL JS para mostrar un mapa de Geoapify, y un servidor pequeño Node.js + TypeScript para coordinar solicitudes y validar entradas. La selección del lugar será una función pura separada de la interfaz. Un solo repositorio y ninguna base de datos propia de lugares.

| Necesidad | Herramienta prevista |
| --- | --- |
| Mapa interactivo oscuro | MapLibre GL JS + teselas y estilo Geoapify compatibles |
| Dirección a coordenadas | Geocodificación o autocompletado de Geoapify |
| Lugares existentes | Geoapify Places, con etiquetas recreativas disponibles cuando sea sencillo |
| Tiempos en automóvil | Geoapify Route Matrix con `mode=drive` y, como propuesta, `traffic=approximated` |
| Rutas dibujadas si son sencillas | Geoapify Routing con la misma configuración de tráfico que la matriz |
| Delimitación territorial | Geometrías municipales del Marco Geoestadístico del INEGI incluidas en `data/` |

Geoapify utiliza datos basados en OpenStreetMap y otras fuentes según el servicio; se mostrará la atribución requerida por Geoapify y por cada fuente. La calidad de direcciones, POI, red vial y límites en los 11 municipios aún debe comprobarse con casos reales. No se garantiza que cada comercio esté presente ni que sus datos estén actualizados.

### 3.1 Plan gratuito y consumo

Según las páginas consultadas el 23 de diciembre de 2026, el plan Free ofrece **3.000 créditos diarios compartidos**, hasta **5 solicitudes por segundo**, no requiere tarjeta y no pasa automáticamente a uno de pago. El uso de mapas, geocodificación, lugares, rutas y matrices comparte el presupuesto de créditos. Las cuotas, unidades y condiciones pueden cambiar: verificar antes de implementar. El exceso puede provocar rechazo de solicitudes; informar al usuario y no activar un plan de pago. [Precios](https://www.geoapify.com/pricing/) y [condiciones del plan Free](https://www.geoapify.com/get-started-with-maps-api/).

Una matriz calcula combinaciones de orígenes y destinos; Geoapify documenta hasta 1.000 pares por solicitud y una fórmula base de créditos `max(orígenes, destinos) × min(orígenes, destinos, 10)`, con posibles recargos. Por ejemplo, 4 orígenes × 20 candidatos consumen **80 créditos base** de matriz; hay que sumar mapa, búsqueda, posibles recargos, reintentos y rutas. El ejemplo ilustra el consumo, no fija los límites del producto. [Matriz y cálculo de créditos](https://apidocs.geoapify.com/docs/route-matrix/).

Proponer lotes acotados, límite de frecuencia, peticiones solo cuando sean necesarias, claves restringidas, manejo de error de cuota y consulta del consumo en la cuenta. Mostrar atribuciones y no prometer disponibilidad continua. No se registrará una tarjeta ni se contratará alojamiento de pago como parte de este plan.

### 3.2 Delimitación geográfica propuesta

Se usan polígonos de los 11 municipios en lugar de una caja rectangular, que incluiría territorios ajenos. `data/README.md` documenta la fuente, versión y claves de los polígonos incluidos. El [Marco Geoestadístico del INEGI](https://www.inegi.org.mx/programas/mg/default.html) es una alternativa para referencias geoestadísticas: INEGI advierte que sus delimitaciones no deben presentarse como fuente oficial de límites político-administrativos. [Geoapify Boundaries](https://apidocs.geoapify.com/docs/boundaries/) · [advertencia de INEGI](https://www.inegi.org.mx/app/biblioteca/ficha.html?upc=794551196649).

Se consideran incluidos los puntos sobre la frontera; si el archivo de geometrías no está disponible, se informa el fallo en vez de aproximar la cobertura. La precisión depende de la edición incluida. Aplicar la regla territorial confirmada en la sección 2.

## 4. Modelo de red y cálculo de rutas

### 4.1 Grafo y algoritmo

Una red vial se puede modelar como un grafo dirigido y ponderado: nodos para intersecciones o puntos relevantes y aristas para tramos transitables en un sentido. El peso representa el costo según el perfil, por ejemplo segundos estimados para automóvil; en general un trayecto A→B no cuesta lo mismo que B→A. Sentidos únicos, accesos y restricciones de giro afectan los recorridos válidos. Para restricciones de giro puede ser necesario representar también el estado de la arista de entrada.

Geoapify opera el servicio de rutas; la aplicación consume sus tiempos y geometrías, sin descargar ni implementar el grafo de rutas. OSM aporta geometría y atributos viales, pero no tráfico en vivo. No atribuir un algoritmo interno concreto como Dijkstra, A* o Valhalla a Geoapify sin documentación verificable. Dijkstra calcula caminos de costo mínimo con pesos no negativos; A* utiliza una heurística para orientar la búsqueda. No es necesario implementar ninguno si el proveedor resuelve las rutas.

Un punto elegido se asocia a un tramo transitable cercano (*snapping*). La entrada y el acceso de la ruta pueden diferir; comprobar cómo responde Geoapify cuando no hay conexión o el ajuste es excesivo, y comunicar el problema sin inventar rutas.

### 4.2 Tráfico, fecha y transporte

Usar automóvil en la primera versión, con cada origen evaluado independientemente. Geoapify documenta `free_flow` y `approximated`: este último aproxima velocidades en vías propensas a congestión. **No usa tráfico en vivo ni estima condiciones para una fecha y hora de salida específica** en la matriz documentada. Usar el mismo modelo en la matriz y, si se dibujan, en las rutas; presentar los tiempos como aproximaciones generales. [Matriz de Geoapify](https://apidocs.geoapify.com/docs/route-matrix/) · [modelo de tráfico](https://apidocs.geoapify.com/how-to/routing/traffic-route-times).

La solicitud original de fecha y hora sigue registrada, pero no se puede satisfacer correctamente con este proveedor tal como está documentado. Se acordó omitir el selector hasta disponer de esa capacidad; no afirmar que el tiempo corresponde a las condiciones del momento presente.

## 5. Encontrar el lugar central

El camino más corto y la elección del lugar son problemas distintos. El motor de rutas estima cada trayecto; la aplicación compara los resultados de todos los participantes para elegir un POI.

### 5.1 Generación de candidatos

1. Validar al menos dos coordenadas, finitas y dentro de los rangos geográficos; aplicar la regla territorial acordada. Una dirección debe resolverse a una ubicación seleccionada, sin inventar coordenadas cuando sea ambigua.
2. Recuperar POI reales; aprovechar etiquetas recreativas ya existentes cuando sea sencillo, sin construir una clasificación propia. Para acotar una primera consulta puede usarse el centroide geográfico de los orígenes como **semilla de búsqueda**, dentro de un radio de 20 km y con un máximo de 20 candidatos. Estos límites mantienen acotado el consumo y pueden dejar fuera mejores opciones. El centroide no representa necesariamente el centro por tiempo de viaje.
3. Normalizar y deduplicar los candidatos según los identificadores del proveedor. Conservar solo los datos necesarios y respetar sus condiciones de uso y atribución.

La búsqueda de Geoapify Places devuelve candidatos según los filtros, el área y los límites de consulta. La cobertura y el límite de resultados pueden excluir lugares mejores. La solución será óptima **solo entre los candidatos efectivamente recuperados y evaluados**, no sobre todos los lugares de los municipios. La cantidad que se muestra en el mapa no debe confundirse con la cantidad de candidatos evaluados. [Geoapify Places](https://apidocs.geoapify.com/docs/places/).

### 5.2 Matriz y objetivo

Sean `n` orígenes y `m` lugares candidatos. Para cada origen `i` y candidato `p`, calcular `T[i,p]`, duración estimada **desde el origen hasta el lugar**, usando el perfil de automóvil y el modelo de tráfico aproximado. La matriz tiene `n × m` elementos; por ejemplo, 3 personas y 20 candidatos requieren 60 estimaciones de trayecto. Si el proveedor impone límites por petición, dividir en lotes y mantener los índices origen–destino. Diferenciar error de la petición, error individual y ruta inexistente; nunca sustituirlos por cero.

Los criterios ordenan los candidatos válidos por suma, máximo o diferencia entre máximo y mínimo de los tiempos, respectivamente. Se muestran hasta cinco; el primero es el mejor según el criterio elegido **entre los candidatos recuperados y evaluados**:

```text
total[p] = suma(T[i,p])
máximo[p] = max(T[i,p])
diferencia[p] = max(T[i,p]) - min(T[i,p])
opciones = hasta 5 candidatos válidos, ordenados por el criterio elegido
```

En caso de empate se prioriza la menor suma de tiempos y después el identificador del proveedor, sin atribuirle un significado de calidad. Minimizar la diferencia puede dar preferencia a trayectos igualmente largos. Con tiempos `[10, 30]` para A y `[22, 22]` para B, A ocupa el primer lugar con el criterio de suma (40 frente a 44 minutos en total), aunque una persona tarde más en llegar a A. Mostrar los tiempos individuales además de la suma. La suma no garantiza equidad ni que los tiempos sean similares.

Un candidato con una ruta confirmada como inexistente para alguien no es elegible. Si falla una consulta de algún candidato, su puntuación queda desconocida: no se puede garantizar que el mejor candidato evaluado sea el mejor de los recuperados. Informar que el cálculo quedó incompleto y, si se muestra un resultado provisional, identificarlo como tal. Si no hay candidatos o todos son inalcanzables, informar el motivo; no confundir errores del proveedor con ausencia de rutas. Sumar la matriz toma `O(n × m)` y ordenar `m` candidatos toma `O(m log m)`; la obtención de rutas y candidatos domina costo y latencia.

Geoapify Route Matrix devuelve tiempos y distancias para combinaciones de orígenes y destinos; permite hasta 1.000 pares por petición según su documentación. La matriz no proporciona por sí sola las polilíneas: si resulta sencillo mostrarlas, solicitar rutas detalladas después de seleccionar una opción, contabilizando créditos y posibles errores. Usar el mismo modo y modelo de tráfico para matriz y rutas. [Route Matrix](https://apidocs.geoapify.com/docs/route-matrix/) · [Routing](https://apidocs.geoapify.com/docs/routing/).

## 6. Experiencia visual propuesta

Las imágenes y la explicación del usuario inspiran un mapa oscuro de alto contraste, participantes con colores y etiquetas y rutas que convergen en el lugar. Adaptar esa dirección visual a Monterrey sin copiar los nombres ni las ubicaciones de ejemplo.

- Mostrar varias opciones ordenadas según el criterio, su puntuación y los tiempos por origen; distinguir el mejor lugar recuperado. Dibujar una **envolvente visual** de las opciones destacadas cuando haya suficientes puntos; con una o dos, usar una indicación visual equivalente y etiquetada. Agrupar hasta cinco resultados mostrados; el tratamiento geométrico exacto se definirá mediante pruebas. Esta área agrupa marcadores: no representa una isócrona, todos los lugares existentes ni una región óptima demostrada. Distinguirla del área usada para buscar candidatos.
- Cuando el proveedor y el presupuesto lo permitan con poco trabajo, solicitar y dibujar una ruta por origen hasta una opción seleccionada. Mostrar un error de rutas de forma separada si la selección de lugares sí se calculó. Los colores facilitan seguirlas, pero no deben ser la única señal.
- Si la integración es ligera, animar los marcadores y el trazado progresivo de las polilíneas ya recibidas. Es una **ilustración posterior al cálculo**, no una reproducción de las calles examinadas, las convergencias reales ni los pasos de A*/Dijkstra: los servicios pueden no entregar ese historial. Respetar la preferencia de movimiento reducido. La exploración real de todas las calles y zonas multicolor de búsqueda requieren datos y trabajo adicionales; omitirlas si no resultan sencillas.
- Dar controles claros para agregar y corregir ubicaciones, iniciar el cálculo y seleccionar opciones; no mostrar selector de fecha y hora. Atender carga, dirección ambigua, fallo, falta de rutas o lugares y límites de la búsqueda.
- Diseñar para móvil y escritorio, teclado, foco visible, contraste y alternativas textuales; mantener atribuciones visibles.

## 7. Arquitectura y contrato propuestos

Flujo: `interfaz → servidor → geocodificación / lugares / matriz de rutas → selección → interfaz`. La ubicación escrita puede resolverse mediante el componente autorizado del proveedor; el servidor realiza las llamadas que necesiten credenciales protegidas. Mantener una clave de navegador separada, restringida por dominio y API; la clave de servidor solo en variables de entorno y restringida según el proveedor. No subir secretos al repositorio.

Un contrato interno inicial, a ajustar después de las decisiones:

```text
Entrada: dos o más ubicaciones {latitud, longitud, medio: automóvil}.
Salida: opciones [{identificador, nombre, coordenadas, tiempos por origen, suma}],
        para que la interfaz ordene hasta cinco por el criterio elegido.
Errores: entrada inválida, sin candidatos, sin rutas completas o servicio no disponible.
```

Los tiempos son aproximaciones generales, no mediciones del tráfico actual ni predicciones para una hora concreta. Mostrar errores comprensibles y evitar registrar direcciones o coordenadas precisas innecesariamente. No almacenar lugares ni datos personales por defecto. Antes de guardar cualquier contenido o geometría, revisar las condiciones y atribuciones aplicables a Geoapify y a las fuentes de datos.

El servidor validará entradas y tamaños, controlará tiempos de espera, errores, cuotas y límites de consumo. Restringir las claves por origen y API o por IP según el uso y las capacidades del proveedor; una clave de navegador visible no es un secreto. Reintentar solo fallos transitorios de forma acotada. Nunca registrar una tarjeta ni activar un plan pago automáticamente.

## 8. Fases y entregables

| Fase | Trabajo | Criterio para avanzar |
| --- | --- | --- |
| 0. Aprobación | Confirmar alcance, proveedor y enlaces a Google Maps | Aprobado por el usuario antes de implementar |
| 1. Prueba de Geoapify | Probar direcciones, lugares, tiempos, límites municipales, créditos y cobertura real; verificar licencias y atribuciones | Datos suficientes para los casos acordados, o limitaciones comunicadas |
| 2. Base técnica | Preparar proyecto, variables de entorno, validación y conexión mínima con proveedores | Aplicación inicia y consulta servicios sin exponer secretos |
| 3. Entradas y mapa | Mapa adaptable, selección de puntos y resolución de direcciones | Dos o más ubicaciones válidas pueden agregarse y corregirse |
| 4. Cálculo | Recuperar candidatos, construir matriz, aplicar criterio aprobado y manejar fallos | Resultado explicable con tiempos completos o error explícito |
| 5. Presentación | Mostrar varias opciones, área visual, tiempos y estados; rutas y animación solo si son sencillas | Flujo completo utilizable en móvil y escritorio |
| 6. Verificación y entrega | Pruebas, revisión de accesibilidad, costos, privacidad y documentación de ejecución | Criterios de aceptación cumplidos y limitaciones documentadas |

No se estima calendario hasta conocer los resultados de la prueba local. La documentación de implementación deberá incluir instalación, variables de entorno sin valores secretos, ejecución, pruebas, atribuciones y pasos de operación necesarios.

## 9. Plan de pruebas y aceptación

- **Selección:** matriz conocida, incluido el ejemplo A `[10, 30]` y B `[22, 22]` donde debe ganar A por suma; empate determinista y dos o más orígenes.
- **Datos incompletos:** candidato inaccesible, fallo individual de matriz, fallo global, cero POI y coordenadas o direcciones inválidas. El resultado no debe aparentar ser completo si no lo es.
- **Red y cobertura:** casos reales en los 11 municipios, calles de un sentido, ubicaciones lejos de una vía, fronteras y puntos fuera de la zona; comparar tiempos con el servicio fuente y revisar el ajuste a la red.
- **Proveedor:** probar categorías, direcciones ambiguas, cobertura y estimaciones aproximadas en automóvil; simular cuotas y tiempos de espera. Verificar lotes cuando `n × m` supere 1.000 pares o los límites vigentes. No atribuir tráfico real ni efecto de fecha y hora al resultado.
- **Interfaz:** ingreso por mapa y dirección, transparencia sobre la ausencia de tráfico en vivo, área visual con varias opciones, accesibilidad por teclado, contraste, lectura textual, estados y disposición móvil; si hay animación, movimiento reducido y carácter ilustrativo. Verificar atribuciones y advertencias exigidas por el proveedor para los modos habilitados.
- **Fin a fin:** desde al menos dos orígenes de Monterrey hasta varias opciones de POI con tiempos verificables, comprobando que se aplica el criterio acordado. Las pruebas automáticas de selección usan datos controlados; las pruebas reales de proveedor requieren credenciales y consumen créditos gratuitos.

## 10. Riesgos y límites conocidos

- Un proveedor puede omitir un lugar, tener datos desactualizados, no cubrir un modo o no disponer de tráfico en una vía. La prueba de cobertura no garantiza disponibilidad futura.
- Limitar candidatos controla costo pero puede excluir el mejor; ampliar la búsqueda aumenta llamadas y latencia. La estrategia se ajustará con mediciones.
- Las condiciones de licencias, atribución, conservación de datos y precios cambian. Verificarlas antes de integrar y publicar; no se fijan precios sin volumen de uso.
- En una red dirigida, un centro geométrico puede ser poco representativo; el resultado depende del criterio, el modelo de tráfico aproximado, el perfil y los POI consultados.
- Este documento no confirma cobertura suficiente de direcciones o POI en los 11 municipios: esa es una tarea de la fase 1. Geoapify no acredita tráfico en vivo ni fecha futura para la matriz consultada.
