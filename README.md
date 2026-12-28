# Parthner Pádel

Aplicación web en español para encontrar jugadores, votar por su categoría y organizar torneos de pádel. Los perfiles públicos muestran el nombre de juego y las estadísticas; no muestran el correo, los votos emitidos ni las inscripciones personales.

## Desarrollo local

Requiere Node.js 22 o superior.

```bash
npm ci
npm run dev
```

Abre `http://localhost:3000`. Las cuentas, los votos y las inscripciones se guardan en la base local `.pglite/`; no hace falta instalar servicios ni configurar un secreto en este modo. Los jugadores y torneos iniciales marcados como **Ejemplo** son ficticios. El catálogo incluye un torneo de muestra de `5ta` para probar la inscripción.

## Jugadores y clubes

- Registra una cuenta de jugador y elige una categoría inicial en **Mi perfil**. Puedes buscar perfiles por nombre sin importar los acentos, filtrar por categoría y consultar **Mis votos**.
- Cada cuenta de jugador con categoría puede votar una vez por otro jugador real y actualizar ese voto. Cada voto cuenta como 100 puntos. Con tres votos o más, la categoría efectiva es la mediana de la escala correspondiente (para una mediana entre dos categorías se redondea hacia la menos alta). El ranking se ordena primero por categoría y luego por puntos. El límite es por cuenta, no una verificación de identidad personal.
- Una inscripción requiere la categoría efectiva del torneo, cupos disponibles y que el evento no haya comenzado. **Mis torneos** muestra el estado y los resultados publicados por el club. Las inscripciones son individuales; no se gestionan parejas, llaves ni pagos.
- Los clubes se aprueban por separado. Tras verificar al club, pide a su representante que cree una cuenta y ejecuta la orden como operador de la plataforma contra la misma base de datos. Con PGlite local, detén el servidor antes de ejecutar la orden y reinícialo después; dos procesos no deben abrir ese mismo directorio a la vez.

```bash
npm run club -- grant correo@dominio.com "Nombre del club"
```

Al entrar con esa cuenta aparecerá **Panel del club**, donde se publican torneos, se cierran o reabren inscripciones, y se registran resultados de torneos finalizados. El club solo puede gestionar sus propios torneos.

## Servidor con PostgreSQL

Configura `DATABASE_URL`, un `BETTER_AUTH_SECRET` aleatorio de al menos 32 caracteres y `BETTER_AUTH_URL` con el origen HTTPS público (sin ruta). Se puede usar `DATABASE_URL_UNPOOLED` para que las migraciones usen una conexión directa. Si el proxy de confianza sobrescribe una cabecera con la IP del cliente, configura su nombre en `BETTER_AUTH_IP_HEADER` para que el límite de intentos sea por IP. No uses una cabecera que el proxy deje en manos del cliente.

```bash
npm ci
npm run build
npm start
```

La compilación aplica las migraciones SQL cuando se configura PostgreSQL. Conserva el secreto y la base de datos entre reinicios. No se incluyen acceso con Google, verificación del correo ni recuperación por correo; para eso hace falta configurar un proveedor.

## Pruebas

```bash
npx playwright install chromium
npm run typecheck
npm test
```

Las pruebas usan bases locales independientes y cubren cuentas, votos, privacidad, cupos concurrentes, publicación del club y el recorrido móvil.