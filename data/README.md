# Límites para la cobertura

`municipios.geojson` contiene las áreas geoestadísticas municipales de los 11 municipios acordados en Nuevo León. **Fuente: INEGI, Marco Geoestadístico, diciembre de 2025**, consultado el 23 de diciembre de 2026. La información se utiliza bajo los [Términos de Libre Uso de la Información del INEGI](https://www.inegi.org.mx/inegi/terminos.html).

Se descargó cada municipio del [servicio vectorial del Catálogo Único](https://www.inegi.org.mx/servicios/descargas/Consulta_info_vectorial.pdf) con la URL `https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgem/19/{clave}`. Se combinaron las geometrías GeoJSON sin simplificarlas ni modificar sus coordenadas; solo se conservaron las propiedades `name` y `cvegeo`. Las coordenadas están en longitud y latitud (WGS 84). Se comprobó que hay exactamente una entidad por clave, que las geometrías son `MultiPolygon`, que sus anillos están cerrados y que sus coordenadas están dentro de un rango coherente para Nuevo León.

| Clave | Municipio |
| --- | --- |
| 19006 | Apodaca |
| 19018 | García |
| 19019 | San Pedro Garza García |
| 19021 | General Escobedo (Escobedo) |
| 19026 | Guadalupe |
| 19031 | Juárez |
| 19039 | Monterrey |
| 19045 | Salinas Victoria |
| 19046 | San Nicolás de los Garza |
| 19048 | Santa Catarina |
| 19049 | Santiago |

El Marco Geoestadístico está diseñado para referenciar información estadística y no debe interpretarse como fuente legal de límites político-administrativos. La clasificación de ubicaciones próximas a los bordes depende de la precisión y vigencia de esta edición. Para actualizarla, hay que volver a consultar las 11 claves, revisar los metadatos y repetir las comprobaciones antes de sustituir el archivo.
