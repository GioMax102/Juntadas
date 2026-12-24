# Juntadas

Aplicación web de uso personal para encontrar hasta cinco lugares de reunión en el área metropolitana de Monterrey. Compara el tiempo estimado en automóvil desde dos a diez ubicaciones y permite ordenar las opciones con tres criterios de centralidad.

## Requisitos

- Node.js 20.19 o posterior y npm.
- Una cuenta y clave de [Geoapify Free](https://myprojects.geoapify.com/). No es necesario registrar una tarjeta para el plan gratuito.
- Conexión a internet para el mapa, la búsqueda de direcciones, los lugares y las rutas.

## Ejecución local

```bash
npm install
cp .env.example .env
```

Edita `.env` con las claves de Geoapify: `GEOAPIFY_API_KEY` para las solicitudes del servidor y `VITE_GEOAPIFY_API_KEY` para el mapa del navegador. Pueden ser claves distintas del mismo proyecto. Restringe la primera a las API y, cuando sea posible, a la IP del servidor; restringe la segunda por dominio y API según las capacidades del proveedor. La clave del navegador es visible para el cliente. No compartas ni subas `.env`.

```bash
npm run dev
```

Abre la dirección local que indique Vite, normalmente <http://127.0.0.1:5173>. Usa el botón de la esquina superior para cambiar entre modo claro y nocturno; el mapa cambia junto con la interfaz. El servidor de la API escucha en `127.0.0.1:3001` y Vite redirige `/api` hacia él. Después de modificar `.env`, reinicia el proceso. Esta configuración está pensada para uso local personal.

```bash
npm test       # pruebas automatizadas
npm run build  # comprobación de tipos y compilación de la interfaz
```

### Servidor con Docker

Con Docker instalado y `.env` configurado, ejecuta desde la raíz del repositorio:

```bash
docker build -t juntadas-api .
docker run --rm --name juntadas-api --env-file .env -p 127.0.0.1:3001:3001 juntadas-api
```

En otra terminal, inicia la interfaz con `npx vite --host 127.0.0.1` y abre la URL indicada. No ejecutes `npm run dev` al mismo tiempo, pues también inicia la API en el puerto 3001. Detén el contenedor con Ctrl+C. El archivo `.env` se pasa al contenedor al ejecutarlo y queda fuera del contexto de construcción y de la imagen. El puerto se publica solo en la máquina local.

Docker encapsula únicamente la API para ejecución local. En Vercel, las rutas de la API siguen ejecutándose como Functions; este Dockerfile no cambia el despliegue público.

## Cómo se calcula

1. Agrega entre dos y diez ubicaciones haciendo clic en el mapa o buscando y seleccionando una dirección. El servidor comprueba que cada origen esté dentro de los once municipios acordados.
2. Geoapify Places busca un conjunto limitado de hasta 20 lugares de categorías recreativas existentes dentro de un radio de 20 km alrededor del promedio geográfico de los orígenes. Se filtran los lugares fuera de la zona; la búsqueda no cubre todos los establecimientos ni garantiza encontrar el mejor lugar de todos los municipios.
3. Geoapify Route Matrix calcula un tiempo de viaje por automóvil desde cada origen hasta cada candidato, usando tráfico `approximated`. Se conservan los tiempos de todos los candidatos válidos y se presentan hasta cinco opciones según el criterio seleccionado. Un resultado incompleto se indica al usuario.
4. El área en el mapa agrupa visualmente las opciones mostradas. No es una isócrona ni una garantía de que todos sus puntos tengan la misma accesibilidad. Cada opción tiene un enlace que abre sus coordenadas en Google Maps; puede mostrar un marcador sin la ficha del negocio. El botón «Mostrar rutas en el mapa» solicita una ruta por origen hacia la opción seleccionada y consume créditos adicionales.

La aplicación no conoce el algoritmo interno de Geoapify. Los tiempos son estimaciones de tráfico aproximado: **no usan tráfico en vivo ni una fecha u hora de salida**. Tampoco consideran un transporte distinto por persona en esta versión.

Tras un solo cálculo puedes cambiar de criterio sin nuevas consultas de lugares ni de matriz:

- **Menor tiempo total:** minimiza la suma de los tiempos de todos los participantes.
- **Menor tiempo máximo:** minimiza el trayecto de la persona que más tarda.
- **Tiempos más parecidos:** minimiza la diferencia entre el tiempo más largo y el más corto. Puede favorecer tiempos similares incluso si todos son largos.

Los empates se resuelven por menor suma de tiempos y después por identificador. Al cambiar de criterio se actualizan las opciones y el área; las rutas dibujadas se limpian y solicitarlas de nuevo consume créditos.

La búsqueda consulta hasta 20 candidatos por cálculo en un radio de 20 km y un máximo de 10 orígenes. Geoapify exige categorías para la búsqueda y puede omitir lugares sin etiquetas apropiadas. Como la consulta está limitada, el primer resultado es el mejor según el criterio elegido entre los candidatos recuperados y evaluados, no necesariamente de toda la ciudad. Las rutas pueden cruzar otros municipios para llegar a un lugar admitido.

## Cobertura y datos

Apodaca, General Escobedo, García, Guadalupe, Juárez, Salinas Victoria, San Nicolás de los Garza, San Pedro Garza García, Santa Catarina, Santiago y Monterrey, Nuevo León. La validación utiliza el Marco Geoestadístico del INEGI, que es una referencia estadística y no una fuente legal de límites municipales. Consulta [data/README.md](data/README.md) para la procedencia y las limitaciones de las geometrías.

Los datos geográficos y lugares de Geoapify dependen de sus fuentes, incluida OpenStreetMap. Mostrar las atribuciones presentes en el mapa y el enlace a Geoapify; la calidad y disponibilidad pueden variar. La cuenta gratuita tiene límites de créditos y de frecuencia compartidos por sus servicios: consulta los [precios y límites vigentes](https://www.geoapify.com/pricing/) antes de utilizarla. El servidor muestra un error si el proveedor rechaza las solicitudes, por ejemplo al agotar la cuota.

## Documentación

[Plan de desarrollo](PLAN_DESARROLLO.md): decisiones, arquitectura, algoritmo, alcance, pruebas y limitaciones. Las claves, ubicaciones y resultados no se guardan de forma persistente por la aplicación.

## Despliegue en Vercel

El frontend se compila con Vite; las rutas `/api/geocode`, `/api/calculate` y `/api/routes` se ejecutan como Vercel Functions de Node.js. El archivo `vercel.json` incluye los límites municipales en cada función. Para desarrollo local se mantiene el servidor de `npm run dev`.

Configura `GEOAPIFY_API_KEY` como variable secreta de servidor y `VITE_GEOAPIFY_API_KEY` como variable de compilación. Usa una clave distinta para el mapa y restríngela por dominio y API en Geoapify: las variables `VITE_` son visibles para el navegador. No subas archivos `.env` al repositorio. El dominio público debe estar autorizado en la configuración de la clave del mapa.

El sitio público comparte la cuota gratuita de Geoapify entre visitantes. La espera entre solicitudes del servidor se aplica por instancia y **no es un límite global**: tráfico alto o distribuido puede agotar la cuota. Supervisa el consumo y considera controles de tráfico de Vercel antes de ampliar el público; los límites del plan gratuito pueden afectar la disponibilidad.
