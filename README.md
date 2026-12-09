# Umbral: Landing

Landing page de Umbral, el sistema de fichas clínicas para terapeutas que atienden por su cuenta.

## Stack

- [Astro](https://astro.build) 7
- [Tailwind CSS](https://tailwindcss.com) v4
- TypeScript (`strict`, vía `astro/tsconfigs/strict`)

## Requisitos

- Node.js 24 (ver `engines` en `package.json`)
- npm

## Desarrollo

```bash
npm install
npm run dev
```

El sitio queda disponible en `http://localhost:4321`.

## Scripts

| Comando                | Qué hace                                                        |
| ---------------------- | --------------------------------------------------------------- |
| `npm run dev`          | Servidor de desarrollo con hot reload                           |
| `npm run build`        | Build de producción en `dist/`                                  |
| `npm run preview`      | Sirve el build de `dist/` localmente                            |
| `npm run check`        | Corre `astro check` (typecheck en modo strict)                  |
| `npm run lint`         | Corre ESLint sobre el proyecto                                  |
| `npm run format`       | Formatea el proyecto con Prettier                               |
| `npm run format:check` | Verifica formato sin escribir cambios (usado en CI)             |
| `npm run test`         | Corre los smoke tests de Vitest. Requiere `npm run build` antes |

## CI

Cada push/PR a `master` corre `format:check`, `lint`, `check`, `build` y `test` vía GitHub Actions (`.github/workflows/ci.yml`). Un job aparte (`audit`) corre `npm audit --omit=dev --audit-level=high` y falla si algo que llega a producción tiene un aviso alto o crítico.

## Deploy

El sitio se despliega automáticamente en Vercel a partir de `main`/`master` en este repositorio.

### Publicaciones de Instagram

La portada muestra las 6 publicaciones más recientes aprobadas en Ground Zero Core. Se leen al construir el sitio y las imágenes quedan copiadas en `dist/instagram/`.

| Variable (Vercel) | Valor                                           |
| ----------------- | ----------------------------------------------- |
| `CORE_FEED_URL`   | `https://core.groundzerodevs.com/api/feed/<id>` |
| `CORE_FEED_TOKEN` | Token del feed del servicio, generado en Core   |

- Sin ninguna de las dos, la sección no aparece (así corren CI y el desarrollo local).
- Si el feed está configurado y no responde, el build falla y Vercel conserva la versión publicada.
- Para que publicar en Core reconstruya el sitio: crear un Deploy Hook en Vercel y cargarlo en Core como destino web `Deploy hook (Vercel)` del servicio.
- Cargar las dos variables solo en el entorno **Production**, para que los builds de preview no reciban el token.
- Si Core está caído o el token se revocó y hay que desplegar igual, quitar las dos variables: el sitio se publica sin la sección.
