# Blog API

The backend for Mahmoud's blog: posts, comments and replies, likes, follows, users, categories, and password reset. Node 22, Express 5, Mongoose, TypeScript. Images go through Cloudinary, uploads through Multer and Sharp.

Live: https://blog-backend-pink-phi.vercel.app
Frontend: https://blog-frontend-psi-beryl.vercel.app

## Layout

```
app.ts                 Express app, exported (no listener)
index.ts               local entry point: imports app and listens
api/index.js           Vercel entry point: exports the compiled app
config/                database connection
controllers/           one file per resource
middlewares/           auth, id validation, errors, upload, image processing
models/                Mongoose models and Joi validators
routes/                routers mounted under /api
utils/                 Cloudinary, email, async wrapper
types/                 Express request typing
dist/                  compiled output (not committed)
```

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

### Categories and password

| Method | Path | Access |
| --- | --- | --- |
| GET | `/categories` | public |
| GET | `/categories/count` | public |
| POST | `/categories` | admin |
| DELETE | `/categories/:id` | admin |
| POST | `/password/reset-password-link` | public |
| GET | `/password/reset-password/:userId/:token` | public |
| POST | `/password/reset-password/:userId/:token` | public |

## Deploying

Vercel builds the project and serves the compiled app:

- `vercel.json` sets `buildCommand: npm run build` and `installCommand: npm ci --include=dev`, routes every path to `api/index`, and bundles `dist/**` with the function.
- `api/index.js` requires `../dist/app` and exports the Express app. No listener is started there.
- TypeScript and the `@types` packages are regular dependencies, because the build needs them.
- `tsconfig.json` deliberately does not set `compilerOptions.types`. Vercel type-checks the function entry, and forcing the `node` type library there fails when the type package is not in the function bundle.

## Numbers

Measured on the live frontend, Chrome via Puppeteer against production, warm cache, three runs, median shown. The feed page is `/posts`, which is the infinite-scroll view.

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
| Per-post title and description | not in the served HTML; the app is a single-page bundle, so the shell carries one site-wide title and description |

Two things worth fixing later, both on the frontend:

- The desktop layout shift (0.178) comes from the section under the hero moving about 44 px at 830 ms, when the content above it finishes loading. Reserving space for the hero image would take it under the 0.1 threshold.
- Per-post metadata needs server rendering or prerendering to show up in the HTML for crawlers that do not run JavaScript.
