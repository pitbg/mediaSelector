# quéver

Menos buscar, más ver. Un selector **mobile first** para tu biblioteca de Sonarr y Radarr. Un cuestionario que se adapta al catálogo y termina con hasta tres recomendaciones. No utiliza servicios de IA, no necesita base de datos y nunca modifica Sonarr ni Radarr.

## Arranque rápido

1. Clona el repositorio y copia la configuración:

    git clone https://github.com/pitbg/mediaSelector.git
    cd mediaSelector
    cp .env.example .env

2. Edita .env con las URLs y API keys de tus instancias (Settings → General → Security). Puedes dejar ambas variables de uno de los servicios vacías si solo usas el otro.

3. Construye y levanta el contenedor:

    docker compose up -d --build

4. Abre http://localhost:17382 o http://IP-DE-TU-SERVIDOR:17382 desde el móvil conectado a la misma red.

### Conexión con los servicios

- Si los contenedores están en una red Docker externa común, descomenta la sección networks de docker-compose.yml y cambia el nombre de la red. Usa http://radarr:7878 y http://sonarr:8989 (ajusta los nombres a tus servicios).
- Si los servicios publican sus puertos en el host, usa http://host.docker.internal:7878 y http://host.docker.internal:8989, siempre que esos puertos sean accesibles desde Docker.
- Si están en otro equipo, usa su IP o DNS de la LAN. No uses localhost para referirte a otro contenedor.
- Si utilizas un URL Base, inclúyelo: http://servidor:7878/radarr.
- Nunca publiques tu .env. Las API keys se envían únicamente desde el backend como X-Api-Key.

Variables: RADARR_URL, RADARR_API_KEY, SONARR_URL, SONARR_API_KEY, MEDIA_PORT (17382), CACHE_SECONDS (300), APP_USER y APP_PASSWORD (ambas opcionales, activan HTTP Basic). No expongas el servicio directamente a Internet; usa un proxy con HTTPS y autenticación si necesitas acceso remoto.

## Cómo funciona

- Interfaz propia de quéver: navegación inferior en móvil, pestañas superiores en escritorio, búsqueda y catálogo de películas y series.

- GET /api/v3/movie: películas con hasFile=true.
- GET /api/v3/series: series con al menos un episodio registrado como descargado.
- Catálogo en caché por cinco minutos por defecto; actualización manual con el botón superior. Si un servicio falla, el otro sigue funcionando; si existe una copia anterior del servicio fallido, se indica que puede estar desactualizada.
- El cuestionario distingue formato, tiempo disponible (por episodio en series), estado de ánimo, género, época y prioridad. Omite preguntas que no ayudan a reducir o diferenciar el catálogo.
- Formato y tiempo son filtros estrictos; el resto son preferencias ponderadas. Los títulos sin duración conocida se excluyen si se limita el tiempo. Los estados de ánimo son aproximaciones mediante géneros.
- Hasta tres opciones, motivos de recomendación, sinopsis, valoración y carátula si se dispone de una URL HTTPS remota. Puedes pedir otras sin repetir las anteriores durante la sesión.
- No reproduce medios ni consulta el historial de Plex: Sonarr/Radarr no contienen el estado de visionado. Tampoco garantiza que los archivos sigan físicamente accesibles si sus bases de datos no se han actualizado.

## Desarrollo

Node.js 22 o superior, sin dependencias NPM.

    npm test
    node --env-file=.env src/server.js

Arquitectura: navegador → servidor HTTP Node → API v3 de Sonarr/Radarr. La lógica del cuestionario se ejecuta en el navegador; las credenciales se mantienen en el servidor. La imagen ejecuta el proceso como usuario no root.

Referencias: https://radarr.video/docs/api/ y https://sonarr.tv/docs/api/

## Actualización

    git pull
    docker compose up -d --build
