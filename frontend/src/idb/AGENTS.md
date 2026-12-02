# Storage, Worker and API boundaries (frontend)

This file is authoritative for `frontend/**` storage and async work.

## IndexedDB

- Use **only** the `idb` package (`openDB`) for IndexedDB, **except** theme mode persistence (`light`/`dark`) which uses `idb-keyval` in `src/lib/theme.ts`. Never call raw `indexedDB`, `localStorage` or `sessionStorage`.
- IndexedDB stores **durable/offline UI state only**: view mode, locale/language preference, WhatsApp draft JIDs/channel input, recent search text, resume view target (an id, never the resume record).
- `src/store/**` (TanStack Store) is the source of truth while the app runs. `src/idb/persistence.ts` is the only subscribe→persist bridge and `hydrateUiState()` runs once before React mounts.
- Server data is **never** written to IndexedDB. TanStack Query cache owns it.

## Web Workers

- CPU-heavy filter/sort/transform work lives in `src/workers/**` and is called from hooks through typed `postMessage` payloads defined in `src/types/worker.ts`.
- Worker modules must not import DOM/React code; they are pure message handlers.

## Service Worker / Cache API

- `public/sw.js` is registered only when `import.meta.env.PROD` is true.
- It caches the app shell and static same-origin GET assets only. It never caches `/api/*`, WhatsApp worker calls (`localhost:4001` or any cross-origin request), mutating requests, auth or security data.
- All caching is network-first with an explicit cache fallback. HTTP errors are returned to the caller and never replaced with stale data.

## API calling rule

- All API calls go through TanStack Query: `queryOptions`, `useQuery`, `useMutation`, and route loaders via `ensureQueryData`.
- No raw `fetch` in components or page files. All `fetch` calls live in `src/lib/api.ts` query/mutation helpers, including WhatsApp worker URL calls.
