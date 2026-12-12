# MF Kinesiología Activa

Sitio público y sistema de turnos para Kinesiología y Pilates. La aplicación usa Next.js, PostgreSQL, Prisma y Auth.js con Google.

## Desarrollo local

Requisitos: Node.js compatible con Next.js 16 y una base PostgreSQL.

1. Instalá dependencias: `npm install`.
2. Copiá `.env.example` a `.env.local` y completá las variables.
3. Aplicá las migraciones a la base indicada por `DIRECT_URL`: `npm run db:deploy`.
4. Cargá la configuración inicial en la base indicada por `DATABASE_URL`: `npm run db:seed`.
5. Iniciá la aplicación: `npm run dev`.

El seed prepara cupos iniciales, categorías, horarios de Kinesiología, contenido de ejemplo y correos autorizados. No completa `usaCamilla` ni `duracionBloques` de las categorías: son decisiones que debe confirmar el dueño. Antes de abrir reservas, también hay que cargar los horarios reales de Pilates y revisar cupos, apertura semanal, límite de cancelación, correo del personal y contenido de ejemplo.

Comandos de validación: `npm test`, `npx tsc --noEmit`, `npm run lint`, `npx prisma validate` y `npm run build`.

## Variables de entorno

Usá `.env.example` como lista de nombres; no copies credenciales reales al repositorio.

- `DATABASE_URL`: conexión de la aplicación a PostgreSQL, normalmente el pooler de Supabase (puerto 6543; agregá `pgbouncer=true` si lo requiere la configuración del pooler).
- `DIRECT_URL`: conexión directa o session pooler (puerto 5432) para Prisma Migrate. `prisma.config.ts` la prefiere para migraciones.
- `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`: sesión y OAuth de Google. En Google OAuth registrá como callback `https://TU-DOMINIO/api/auth/callback/google`.
- `OWNER_EMAILS`, `STAFF_EMAILS`: listas separadas por coma que consume el seed inicial. El panel del dueño permite administrar el personal después.
- `NEXT_PUBLIC_WHATSAPP_NUMBER`: número público internacional, solo dígitos y sin `+`. Si falta, se conserva el número actualmente configurado en el sitio.
- `NEXT_PUBLIC_SITE_URL`, `APP_TIMEZONE`: URL pública y zona horaria del sitio (`America/Argentina/Buenos_Aires`).
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`: subida de imágenes de contenido desde el panel del dueño. La clave de service role es privada; no la nombres con prefijo `NEXT_PUBLIC_`.

No uses las credenciales de producción en pruebas locales. `npm run build` genera el cliente Prisma y compila Next.js, pero no aplica migraciones ni debe usarse como sustituto de `npm run db:deploy`.

## Operación

### Cargar un paciente y activar un pack

- Una persona con cuenta entra con Google y completa su nombre y celular. Para alguien que no usa la web, la secretaría puede crear la ficha desde **Pacientes**.
- La secretaría busca o abre la ficha, elige **Agregar pack**, completa área, cantidad de clases, clases por semana, fecha y forma de pago. El sistema calcula el vencimiento a 30 días. No se cobra ni se confirma el pago en línea: la secretaría lo verifica y activa manualmente.
- Los packs vencidos no se extienden desde la sección de secretaría. Una reactivación excepcional requiere rol DUENO, motivo y registro de auditoría.
- Para habilitar una cuenta de personal por primera vez, agregá su correo en `STAFF_EMAILS` o `OWNER_EMAILS` y ejecutá el seed con las variables correctas. Luego el dueño puede agregar, cambiar o desactivar correos desde **Usuarios del personal**. La persona debe ingresar con esa misma cuenta de Google.

### Datos y privacidad

El esquema no contiene campos clínicos. Se guardan datos de contacto, nivel de Pilates, reservas, pagos manualmente informados y notas administrativas; no ingreses información clínica en esas notas. El enlace al aviso de privacidad está en el pie del sitio.

Las pantallas de paciente obtienen la identidad desde la sesión y filtran sus turnos, packs y avisos por ese ID. Las acciones de administración vuelven a validar rol y autorización en el servidor.

## Backups

El repositorio no configura ni ejecuta backups de Supabase. Por ahora el proyecto queda en el plan Free, así que no tiene backups automáticos administrados: hay que exportar periódicamente y guardar las copias fuera del proyecto, cifradas y con acceso restringido. Según la documentación vigente de Supabase, los proyectos Pro, Team y Enterprise tienen backups diarios administrados (retención publicada de 7, 14 y hasta 30 días, respectivamente). Point-in-Time Recovery es una opción adicional paga.

Antes de producción, verificá el plan y la retención en **Supabase → Database → Backups** y acordá una prueba de restauración. Los backups de base de datos no incluyen archivos de Supabase Storage; definí también una copia para las fotos. No borres el proyecto suponiendo que las copias se conservan.

## Vercel y dominio

La URL `https://mf-kinesiologia.vercel.app` ya responde con el deploy existente y HTTPS. Es un subdominio de Vercel, no un dominio propio. Este checkout no tiene el proyecto Vercel enlazado ni la CLI configurada, y los cambios locales de esta preparación todavía no están publicados. Para desplegarlos:

1. Importá el repositorio en Vercel y configurá las variables anteriores en **Settings → Environment Variables** para los entornos que correspondan. `DATABASE_URL` es la conexión de runtime; `DIRECT_URL` se usa para migraciones.
2. Configurá el callback de Google para el dominio final y cargá el dominio elegido en **Settings → Domains**.
3. Seguí los registros DNS que Vercel muestre para ese dominio (A para apex o CNAME para subdominio) y esperá la verificación. Vercel provisiona HTTPS cuando termina de verificarlo.
4. Antes del primer deploy con tráfico, hacé una copia de seguridad disponible, revisá las variables y ejecutá `npx prisma migrate deploy` desde una terminal de confianza con `DIRECT_URL` apuntando a la base correcta.
5. Hacé un deploy de preview, verificá login, alta de paciente, reservas, permisos y carga de fotos; después promovelo a producción y revisá logs.

El build (`prisma generate && next build`) no modifica la base. No se ejecutó ninguna migración contra una base real desde este repositorio.
