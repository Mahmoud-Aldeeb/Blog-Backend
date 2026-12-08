# Blog API

The backend for Mahmoud's blog: posts, comments and replies, likes, follows, users, categories, and password reset. Node 22, Express 5, Mongoose, TypeScript. Images go through Cloudinary, uploads through Multer and Sharp.

Live: https://blog-backend-pink-phi.vercel.app
Frontend: https://blog-frontend-psi-beryl.vercel.app

## Architecture

The API is layered, and each layer only talks to the one below it:

```
HTTP  ->  routes/  ->  controllers/  ->  services/  ->  repositories/  ->  models/
          middleware/     (thin)         (rules)        (queries)         (schemas)
```

```
app.ts                 Express app, exported (no listener): config, limits, routes
index.ts               local entry point: imports app and listens
api/index.js           Vercel entry point: exports the compiled app
config/                env access, dotenv loading, database connection, rate limits
domain/                ApiError and the request/response types shared by the layers
validation/            Joi schemas for every request body, and validate()
routes/                routers mounted under /api, one file per resource
controllers/           read the request, call one service, send the result
services/              the rules: ownership, replies, follows, auth, images
repositories/          every mongoose query, one file per collection
models/                Mongoose schemas, virtuals, indexes
middlewares/           auth guards, id validation, upload, single error handler
utils/                 Cloudinary, email, sharp pipeline, tokens, async wrapper
types/                 Express request typing
dist/                  compiled output (not committed)
```

**Where a change goes**

- A new query belongs in `repositories/`, never in a controller.
- A new rule (who may do what, what counts as a valid reply, how a follow is
  stored) belongs in `services/`.
- A controller should stay a few lines: read from `req`, call the service, send
  the result with the status that route has always used.
- Failures are thrown as `ApiError` (`domain/errors.ts`) and answered in one
  place, `middlewares/error.ts`, which keeps each endpoint's existing body: a
  plain-text 400 where the API has always sent text, JSON with `message` where
  it has always sent JSON.
- Environment variables are read through `config/env.ts`, so a missing value
  fails in one predictable place and the names are listed once.

**Adding an endpoint**: schema in `validation/schemas.ts`, query in the
repository, rule in the service, a three-line controller, and the route with its
guards. Nothing else needs to change.

## Local development

```bash
npm install
cp .env.example .env    # then fill in the values below
npm run dev             # nodemon + ts-node on index.ts
npm run build           # tsc to dist/
npm start               # node dist/index.js
```

`tsc --noEmit` must be clean before pushing; the Vercel build runs `tsc` too.

## Environment variables

| Name | Used for |
| --- | --- |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | signing auth tokens |
| `NODE_ENV` | `production` skips loading `.env` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | image storage |
| `APP_EMAIL_ADDRESS`, `APP_EMAIL_PASSWORD` | Gmail account that sends verification and reset mail |
| `GOOGLE_CLIENT_ID` | Google sign-in token verification |
| `FRONTEND_URL`, `CORS_ORIGINS` | allowed origins, comma separated |

## Endpoints

All paths are prefixed with `/api`.

### Auth

| Method | Path | Access |
| --- | --- | --- |
| POST | `/auth/register` | public |
| POST | `/auth/login` | public |
| POST | `/auth/google` | public, takes a Google id token |
| GET | `/auth/:userId/verify/:token` | public |

### Users

| Method | Path | Access |
| --- | --- | --- |
| GET | `/users/profile` | admin, full user list with post counts |
| GET | `/users/profile/:id` | public, includes `followersCount` and `followingCount` |
| PUT | `/users/profile/:id` | owner |
| DELETE | `/users/profile/:id` | owner or admin |
| POST | `/users/profile/profile-photo-upload` | logged in, multipart `image` |
| GET | `/users/profile/:id/followers?page=1` | public, 30 per page |
| GET | `/users/profile/:id/following?page=1` | public, 30 per page |
| GET | `/users/follow/:id` | logged in, `{ isFollowing }` |
| POST | `/users/follow/:id` | logged in |
| DELETE | `/users/follow/:id` | logged in |
| GET | `/users/count` | admin |
| GET | `/users/countAll` | public |

### Posts

| Method | Path | Access |
| --- | --- | --- |
| GET | `/posts?pageNumber=1&category=React` | public, 6 per page |
| GET | `/posts/search?q=&pageNumber=` | public, title, body or writer name, 6 per page |
| GET | `/posts/bookmarks?pageNumber=` | logged in, own saved posts, newest save first |
| GET | `/posts/bookmarks/ids` | logged in, the post ids this reader saved |
| PUT | `/posts/:id/bookmark` | logged in, saves or unsaves |
| POST | `/posts` | logged in, multipart `image` |
| GET | `/posts/count` | public |
| GET | `/posts/:id` | public, includes comments |
| PUT | `/posts/:id` | owner or admin |
| DELETE | `/posts/:id` | owner or admin |
| PUT | `/posts/upload-image/:id` | owner or admin |
| GET | `/posts/:id/likes?page=1` | public, 30 per page |
| PUT | `/posts/like/:id` | logged in, toggles |

### Comments

| Method | Path | Access |
| --- | --- | --- |
| POST | `/comments` | logged in, optional `parentId` for a reply |
| GET | `/comments` | admin |
| PUT | `/comments/:id` | owner |
| DELETE | `/comments/:id` | owner or admin, removes replies too |
| GET | `/comments/:id/likes?page=1` | public, 30 per page |
| PUT | `/comments/like/:id` | logged in, toggles |

### Notifications

Created as a side effect of a like on a post or comment, a comment, a reply and a follow. Nobody is notified about their own actions. Liking again does not add a second one, and unliking or unfollowing removes it. Deleting a post or comment removes its notifications. A failure to write one never fails the action that caused it.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/notifications?page=1` | logged in, own only, 20 per page, newest first |
| GET | `/notifications/unread-count` | logged in |
| PUT | `/notifications/read-all` | logged in |
| PUT | `/notifications/:id/read` | logged in, own only |

### Categories and password

| Method | Path | Access |
| --- | --- | --- |
| GET | `/categories` | public |
| POST | `/newsletter/subscribe` | public, sends a confirmation link, 10 per 15 minutes |
| GET | `/newsletter/confirm/:token` | public, single use, 24 hours |
| GET | `/newsletter/unsubscribe/:token` | public, works from any send, repeatable |
| GET | `/newsletter/subscribers?page=1` | admin, counts by state and the list |
| POST | `/newsletter/send/:postId` | admin, queues a post for the confirmed list |
| POST | `/newsletter/send/:sendId/batch` | admin, sends the next 20, safe to repeat |
| GET | `/newsletter/cron/batch` | scheduler only, needs the `CRON_SECRET` bearer token, drains the queue |
| GET | `/newsletter/sends` | admin, what went out and how it ended |
| GET | `/categories/count` | public |
| POST | `/categories` | admin |
| DELETE | `/categories/:id` | admin |
| POST | `/password/reset-password-link` | public |
| GET | `/password/reset-password/:userId/:token` | public |
| POST | `/password/reset-password/:userId/:token` | public |

## Deploying

Vercel builds the project and serves the compiled app:

- `vercel.json` sets `buildCommand: npm run build` and `installCommand: npm ci --include=dev`, routes every path to `api/index`, and bundles `dist/**` with the function. Its `schedules` entry calls `/api/newsletter/cron/batch` every 15 minutes; Vercel sends the `CRON_SECRET` as a bearer token, and the route refuses to run without it.
- `api/index.js` requires `../dist/app` and exports the Express app. No listener is started there.
- TypeScript and the `@types` packages are regular dependencies, because the build needs them.
- `tsconfig.json` deliberately does not set `compilerOptions.types`. Vercel type-checks the function entry, and forcing the `node` type library there fails when the type package is not in the function bundle.

## Numbers

Measured on the live frontend before this release (December 2026), Chrome via Puppeteer against production, warm cache, three runs, median shown. The feed page is `/posts`, which is the infinite-scroll view. These are a dated baseline, not a claim about the current build: nothing in the tables below was re-measured for the December 7 release.

### Page load

| Measure | Desktop 1280 | Phone 390 |
| --- | --- | --- |
| Time to first byte | 40 ms | 17 ms |
| First contentful paint | 424 ms | 316 ms |
| Largest contentful paint | 988 ms | 744 ms |
| Layout shift (CLS) | 0.178 | 0.009 |
| JavaScript, one bundle | 156 KB | 156 KB |
| CSS | 23 KB | 23 KB |
| Requests before paint | 8 | 8 |

### Feed

| Measure | Result |
| --- | --- |
| First batch | 6 posts, cards on screen about 1.9 s after navigation on desktop and 1.7 s on a phone, single run each |
| Next batch on scroll | 6 posts, 300 to 500 ms per batch |
| Whole archive | 40 posts after four scrolls, no page reload |
| Transferred on desktop through four scrolls | 3.2 MB, mostly post images |

### SEO

| Item | State |
| --- | --- |
| `/sitemap.xml` | 47 URLs: home, feed, category feeds, and every post |
| `/robots.txt` | allows everything except `/admin-dashboard`, points at the sitemap |
| Post reachability | every post is linked from the feed, the writer's profile and the sitemap |
| Per-post title and description | served since December 7, 2026: a request for `/posts/details/<id>` returns that post's own `<title>` and meta description, plus `og:title`, `og:description`, `og:image` and `og:url`. The rest of the app is still one client-rendered bundle carrying the site-wide tags |

Both of the fixes listed here shipped on December 7, 2026, on the frontend:

- The home hero is gone: the feed is the landing page now (`/`), so the section that moved about 44 px under the hero is no longer on the page these numbers describe. The 0.178 above stays as the December baseline for the page it measured.
- Per-post metadata is served: a small function in front of the app answers `/posts/details/<id>` with the post's own title, description and preview tags. The rest of the app, the feed included, is still client rendered.
