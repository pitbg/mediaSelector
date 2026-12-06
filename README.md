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

## Abrir en Plex (opcional)

Añade al .env:

    PLEX_URL=http://192.168.1.100:32400
    PLEX_TOKEN=TU_TOKEN
    PLEX_CACHE_SECONDS=600

Usa la URL de tu Plex Media Server accesible desde Docker y un token con acceso a las bibliotecas de películas y series. Para obtenerlo sigue https://support.plex.tv/articles/204059436-finding-an-authentication-token-x-plex-token/ . No publiques ese token ni lo compartas con invitados.

Tras seleccionar un título aparece Ver en Plex si existe una coincidencia única por TMDB/TVDB/IMDb. El backend usa peticiones GET y mantiene un índice de identificadores en memoria durante diez minutos. No utiliza los estados de visionado ni los perfiles, no realiza acciones de reproducción ni modifica Plex. En escritorio el enlace abre app.plex.tv en otra pestaña. En móviles Android e iOS intenta abrir la ficha exacta en la aplicación Plex instalada mediante un enlace plex://; Android Chromium utiliza un intent dirigido a Plex con alternativa web. También se ofrece siempre un enlace explícito a Plex Web en móvil. No se incluye el token ni se inicia la reproducción automáticamente. La compatibilidad de los enlaces nativos depende de la versión de Plex y del navegador; formato probado por la comunidad en Plex 2026.20.0: https://forums.plex.tv/t/supported-deep-link-to-a-specific-library-items-detail-page-on-android-mobile-and-windows-desktop/944608/4 . Cada usuario debe iniciar sesión con su propia cuenta o perfil y tener permiso para ese título. El acceso remoto y la reproducción siguen dependiendo de Plex. Si la integración no está configurada, quéver funciona igual que antes. Una coincidencia ausente o duplicada no genera un enlace incorrecto.

## Compartir por WhatsApp y redes sociales

Configura PUBLIC_URL en .env con el origen público real, por ejemplo https://quever.example.com (sin rutas). Si no lo configuras, se utiliza el host y protocolo de la petición directa; detrás de un proxy HTTPS debes configurarlo explícitamente.

La imagen PNG de 1200 × 630 se genera automáticamente a partir de assets/share-card.svg al construir Docker, y se sirve en /share-card.png. La página principal incluye metadatos Open Graph y Twitter Cards renderizados en el HTML inicial.

Si tienes APP_USER y APP_PASSWORD configurados, comparte https://TU-DOMINIO/share: esta página informativa y su imagen son públicas, pero el selector y /api/catalog siguen protegidos. No contiene títulos ni datos privados. Si tu proxy también aplica autenticación, permite el acceso anónimo únicamente a /share, /share.css, /share-card.png e /icon.svg para que funcione esa vista previa. No desactives la protección de la biblioteca.

La URL compartida y la imagen deben ser accesibles para el cliente que genera la vista previa; no se garantiza con IP privadas, VPN, certificados no válidos o enlaces previamente cacheados. No hace falta publicar la biblioteca solo para conseguir una vista previa.

Para desarrollo sin Docker, instala rsvg-convert y ejecuta:

    rsvg-convert assets/share-card.svg -o public/share-card.png

## Cómo funciona

- Interfaz propia de quéver: navegación inferior en móvil, menú lateral en escritorio, búsqueda y catálogo de películas y series.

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

## quéver para Google TV / Android TV

APK en [GitHub Releases](https://github.com/pitbg/mediaSelector/releases) y en el workflow [Build quéver TV APK](https://github.com/pitbg/mediaSelector/actions/workflows/android-tv.yml). Instala `quever-tv.apk` manualmente (Android 6/API 23 o superior) y actualiza también el servidor web con `git pull` y `docker compose up -d --build` para habilitar el modo TV. La primera vez introduce la URL raíz accesible desde la TV, por ejemplo `http://192.168.1.100:17382` o tu dominio HTTPS. El mando permite navegar con flechas y aceptar; Atrás/Menú abre el menú de recarga, servidor y salida. La app utiliza un WebView con modo TV específico y no replica el catálogo ni guarda tokens de Plex. El botón Ver en Plex intenta abrir la ficha mediante la app instalada; si la versión de Plex TV no admite ese esquema, puede abrir Plex para buscar el título. No reproduce automáticamente ni cambia de perfil. Usa HTTPS para credenciales y acceso remoto; HTTP se admite para redes locales de confianza. No se ignoran errores de certificados.

Para compilar localmente: instala JDK 21, Android SDK Platform 35 y Build Tools 35.0.0, define ANDROID_HOME y ejecuta `bash android-tv/build.sh`. Genera `android-tv/build/quever-tv.apk`. Por defecto se firma con una clave de pruebas nueva por build; para actualizar sobre una versión previa sin desinstalar, configura una clave persistente y los secretos GitHub `TV_KEYSTORE_B64`, `TV_KEY_ALIAS`, `TV_KEY_PASSWORD`, `TV_STORE_PASSWORD`. No publiques el almacén de claves. La app todavía no está publicada en Google Play.
