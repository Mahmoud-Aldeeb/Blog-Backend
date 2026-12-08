# Blog: API

The Express API behind the blog. It serves the feed, posts, comments and replies, likes, follows, bookmarks, notifications, search and the newsletter list, and it holds the admin endpoints the dashboard calls.

- Live: https://blog-backend-pink-phi.vercel.app (health check: `/api/health`)
- Frontend: https://blog-frontend-psi-beryl.vercel.app ([Blog-Frontend](https://github.com/Mahmoud-Aldeeb/Blog-Frontend))

## Stack

| | |
| --- | --- |
| Runtime | Node 22, Express 5, TypeScript 7 |
| Database | MongoDB Atlas through Mongoose 9 |
| Auth | JWT bearer tokens (`jsonwebtoken`), bcryptjs, Google ID tokens (`google-auth-library`) |
| Validation | Joi schemas for every request body, `joi-password-complexity` for passwords |
| Hardening | `helmet`, `hpp`, a CORS allowlist, `express-rate-limit` with three budgets |
| Images | Multer for the upload, Sharp to resize and re-encode to WebP, Cloudinary to store |
| Email | Nodemailer on a Gmail account: verification, password reset, comment notices, the newsletter |
| Tests | `node:test` over the compiled sources |

## What it powers

The admin dashboard and its tables read from this API: the counts on the cards, the user list, every comment on the site, and the newsletter queue.

![The admin dashboard](docs/screenshots/admin-dashboard.png)

![Every comment, editable and removable](docs/screenshots/admin-comments.png)

## Running it locally

```bash
npm install
cp .env.example .env    # then fill in the values below
npm run dev             # nodemon + ts-node on index.ts
npm run build           # tsc to dist/
npm start               # node dist/index.js
npm test                # compiles with tsconfig.test.json, then runs node:test
npx tsc --noEmit        # must be clean; the Vercel build runs tsc too
```

## Environment variables

| Name | Used for |
| --- | --- |
| `MONGO_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | signing auth tokens |
| `NODE_ENV` | `production` skips loading `.env` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | image storage |
| `APP_EMAIL_ADDRESS`, `APP_EMAIL_PASSWORD` | the Gmail account that sends every email |
| `GOOGLE_CLIENT_ID` | verifying Google sign-in tokens |
| `FRONTEND_URL`, `CORS_ORIGINS` | the links in emails, and the allowed origins (comma separated) |
| `CRON_SECRET` | the bearer token the newsletter cron route requires |

Every name is read through `config/env.ts`, so a missing value fails in one place and the list is written once.

## Architecture

Each layer talks only to the one below it:

```
HTTP  ->  routes/  ->  controllers/  ->  services/  ->  repositories/  ->  models/
          middleware/     (thin)         (rules)        (queries)         (schemas)
```

- **Controllers** read the request, call one service and send the result with the status that route has always used.
- **Services** hold the rules: who may do what, what counts as a valid reply, how a follow or a bookmark is stored, what a newsletter batch does.
- **Repositories** hold every Mongoose query, one file per collection. No controller builds a query.
- **`domain/`** holds `ApiError` and the request and response types the layers share.
- **Failures** are thrown as `ApiError` and answered in one place, `middlewares/error.ts`.
- **`domain/publicUser.ts`** holds the projection every response uses for an author, so an email, a Google id, a password hash or an unsubscribe token never leaves the API.

Adding an endpoint: a schema in `validation/schemas.ts`, a query in the repository, the rule in the service, a short controller, and the route with its guards. Nothing else changes.

| Change | File |
| --- | --- |
| A new query | `repositories/<collection>Repository.ts` |
| A new rule | `services/<domain>Service.ts` |
| A new request body | `validation/schemas.ts` |
| A new route or guard | `routes/<resource>Route.ts` |
| An error body or status | `domain/errors.ts`, `middlewares/error.ts` |
| An email's wording | `utils/emails.ts` |

## API surface

All paths are prefixed with `/api`. `GET /` returns a short JSON index of the routes, and `GET /api/health` returns uptime and environment. `GET /api-docs` renders the whole surface as one page, built from the routers themselves and from the Joi schema each route validates with, so it cannot drift from the code; `GET /api-docs/openapi.json` is the same description as JSON.

### Auth

| Method | Path | Access |
| --- | --- | --- |
| POST | `/auth/register` | public, rate limited |
| POST | `/auth/login` | public, rate limited |
| POST | `/auth/google` | public, takes a Google ID token |
| GET | `/auth/:userId/verify/:token` | public, the link in the verification email |

### Users

| Method | Path | Access |
| --- | --- | --- |
| GET | `/users/search?q=` | public, usernames for the @mention picker |
| GET | `/users/profile` | admin, every user with their post count |
| GET | `/users/profile/:id` | public, includes `followersCount` and `followingCount` |
| PUT | `/users/profile/:id` | that user |
| DELETE | `/users/profile/:id` | that user or an admin |
| POST | `/users/profile/profile-photo-upload` | signed in, multipart `image` |
| GET | `/users/profile/:id/followers?page=1` | public, 30 per page |
| GET | `/users/profile/:id/following?page=1` | public, 30 per page |
| GET | `/users/follow/:id` | signed in, `{ isFollowing }` |
| POST | `/users/follow/:id` | signed in |
| DELETE | `/users/follow/:id` | signed in |
| GET | `/users/count` | admin |
| GET | `/users/countAll` | public |

### Posts

| Method | Path | Access |
| --- | --- | --- |
| GET | `/posts?pageNumber=1&category=React` | public, 6 per page, newest first |
| GET | `/posts/count` | public |
| GET | `/posts/following?pageNumber=1` | signed in, posts by the writers you follow |
| GET | `/posts/search?q=&pageNumber=1` | public, title, body or writer name, 6 per page |
| GET | `/posts/bookmarks?pageNumber=1` | signed in, newest save first |
| GET | `/posts/bookmarks/ids` | signed in, the ids this reader saved |
| PUT | `/posts/:id/bookmark` | signed in, saves or unsaves |
| GET | `/posts/:id` | public, with its comments |
| POST | `/posts` | signed in, multipart `image` |
| PUT | `/posts/:id` | the writer or an admin |
| DELETE | `/posts/:id` | the writer or an admin |
| PUT | `/posts/upload-image/:id` | the writer or an admin |
| GET | `/posts/:id/likes?page=1` | public, 30 per page |
| PUT | `/posts/like/:id` | signed in, toggles |

### Comments

| Method | Path | Access |
| --- | --- | --- |
| POST | `/comments` | signed in, optional `parentId` for a reply |
| GET | `/comments` | admin, every comment on the site |
| PUT | `/comments/:id` | its author |
| DELETE | `/comments/:id` | its author or an admin, removes the replies too |
| GET | `/comments/:id/likes?page=1` | public, 30 per page |
| PUT | `/comments/like/:id` | signed in, toggles |

### Notifications

| Method | Path | Access |
| --- | --- | --- |
| GET | `/notifications?page=1` | signed in, own only, 20 per page, newest first |
| GET | `/notifications/unread-count` | signed in |
| PUT | `/notifications/read-all` | signed in |
| PUT | `/notifications/:id/read` | signed in, own only |
| GET | `/notifications/email-unsubscribe/:token` | public, reads the state without changing it |
| POST | `/notifications/email-unsubscribe/:token` | public, turns comment emails off |

### Categories and password

| Method | Path | Access |
| --- | --- | --- |
| GET | `/categories` | public |
| GET | `/categories/count` | public |
| POST | `/categories` | admin |
| DELETE | `/categories/:id` | admin |
| POST | `/password/reset-password-link` | public, rate limited |
| GET | `/password/reset-password/:userId/:token` | public, checks the link |
| POST | `/password/reset-password/:userId/:token` | public, sets the new password |

### Newsletter

| Method | Path | Access |
| --- | --- | --- |
| POST | `/newsletter/subscribe` | public, sends the confirmation link, 10 per 15 minutes |
| GET | `/newsletter/confirm/:token` | public, single use, 24 hours |
| GET | `/newsletter/unsubscribe/:token` | public, reads the link and changes nothing |
| POST | `/newsletter/unsubscribe/:token` | public, leaves the list, from any send, repeatable |
| GET | `/newsletter/subscribers?page=1` | admin, counts by state and the list, 50 per page |
| PATCH | `/newsletter/subscribers/:id` | admin, changes an address's state |
| DELETE | `/newsletter/subscribers/:id` | admin |
| POST | `/newsletter/send/:postId` | admin, queues a post for the confirmed list |
| POST | `/newsletter/send/:sendId/batch` | admin, sends the next 20, safe to repeat |
| GET | `/newsletter/sends` | admin, what went out and how it ended |
| GET | `/newsletter/cron/batch` | the scheduler only, needs the `CRON_SECRET` bearer token |

## Admin capability

The dashboard's six tables are backed by these endpoints, and nothing else in the API exposes them:

- **Overview counts**: `GET /users/count`, `GET /posts/count`, `GET /categories/count`, and the full comment list from `GET /comments`.
- **Users**: the whole account list with post counts (`GET /users/profile`), and `DELETE /users/profile/:id` for an admin on any account.
- **Posts**: the writer or an admin can edit, re-image and delete any post.
- **Comments**: `GET /comments` reads every comment on the site; an admin can delete any comment with its replies.
- **Categories**: create and delete, guarded by `verifyTokenAndAdmin`.
- **Newsletter**: queue a post, run batches, read the sends, list, pause and remove subscribers.

## Notifications

A notification is written as a side effect of a like on a post or a comment, a comment, a reply and a follow. Nobody is notified about their own action, liking twice does not add a second one, and unliking or unfollowing removes it. Deleting a post or a comment removes the notifications it caused. A failure to write a notification never fails the action that caused it.

A comment on your post and a reply to your comment also send one email. It respects the reader's `notificationEmails` switch and carries that reader's own unsubscribe token; the unsubscribe route reads the token on `GET` and only changes anything on `POST`, so a link scanner that follows the URL cannot switch a reader's emails off. A reader with no token yet gets one the first time an email is built.

## Newsletter

1. `POST /newsletter/subscribe` stores the address as pending and emails a confirmation link that works once, for 24 hours.
2. `GET /newsletter/confirm/:token` moves it to confirmed. On the unsubscribe link, `GET` only reads the token and `POST` on the same path moves the address to left, from any send, as often as it is used.
3. `POST /newsletter/send/:postId` queues a post: one delivery row per confirmed address, with that address's own unsubscribe token.
4. `POST /newsletter/send/:sendId/batch` sends the next 20 and marks each delivery before the next batch can see it, so repeating the call never sends twice. A send that reaches the end is marked sent with its counts.
5. `GET /newsletter/cron/batch` drains every unfinished send. `vercel.json` calls it every 15 minutes and Vercel sends `CRON_SECRET` as the bearer token; the route refuses to run without it.

Every message carries the post, its link and that reader's unsubscribe link. An admin can pause or remove an address from the subscribers table.

## Images

A photo arrives as multipart form data. Multer takes the file, Sharp corrects its orientation and resizes it to fit 1200 by 1200 at quality 80, and the result is uploaded to Cloudinary as WebP. The frontend resizes large photos in the browser first, because Vercel rejects a request body over 4.5 MB before the function runs.

## Security

- **Guards**: `verifyToken`, `verifyTokenAndAdmin`, `verifyTokenAndOnlyUser` and `verifyTokenAndAuthorization` cover every route that needs them. A malformed `Authorization` header is a 401, not a 500.
- **Rate limits**: 1000 requests per 15 minutes overall, 20 per 15 minutes on `/api/auth` and `/api/password`, and 10 per 15 minutes on subscribing, which sends an email.
- **Input**: every body goes through a Joi schema before a controller sees it.
- **Headers and origins**: `helmet`, `hpp`, and a CORS allowlist from `CORS_ORIGINS`.
- **What a response may contain**: authors are always selected through `PUBLIC_AUTHOR_SELECT`, so an email, a Google id, a password hash or an unsubscribe token is never serialised.

## Tests

```bash
npm test
```

`tsconfig.test.json` compiles the sources and the tests, then `node --test` runs them. The suites mount the real routers, guards and error handler over a real socket with the repositories stubbed, so nothing needs a database:

- `auth`, `authGuard`, `posts`, `comments`, `newsletter`: what each route answers, what the guards refuse, and that a body failing its Joi schema never reaches a controller.
- `publicAuthor`: builds a stored user with an email, an unsubscribe token and a password hash, runs every path that returns an author through `publicAuthor` and `publicProfile`, and fails if any of those values appears in the output. It also reads the compiled sources and fails if a query selects the private fields directly.
- `apiDocs`: fails if a route the routers declare is missing from `/api-docs`, or if a guard is documented wrongly.

CI runs `npm run build` and `npm test` on every push and pull request to `main` (`.github/workflows/ci.yml`).

## Deploying

Vercel builds the TypeScript (`npm run build`) and serves the compiled app as one function:

- `vercel.json` sets `buildCommand`, `installCommand: npm ci --include=dev`, bundles `dist/**` with the function, and rewrites every path to `/api/index`.
- `api/index.js` requires `../dist/app` and exports the Express app. No listener is started there; `index.ts` is the local entry point.
- `tsconfig.json` deliberately leaves `compilerOptions.types` unset: Vercel type-checks the function entry, and forcing the `node` type library there fails when the package is not in the function bundle.
- `schedules` in `vercel.json` calls the newsletter batch route every 15 minutes.

Environment variables are set in the Vercel project, not committed. `.env.example` lists the names.

## Structure

```
app.ts                 the Express app: config, limits, routes, error handling
index.ts               local entry point: imports app and listens
api/index.js           the Vercel function: exports the compiled app
config/                env access, dotenv loading, the database connection, rate limits
domain/                ApiError, request and response types, the public author projection
validation/            Joi schemas for every request body, and validate()
routes/                one router per resource, mounted under /api
controllers/           read the request, call one service, send the result
services/              the rules: ownership, replies, follows, bookmarks, mentions, newsletter
repositories/          every Mongoose query, one file per collection
models/                Mongoose schemas, virtuals, indexes
middlewares/           auth guards, id validation, upload, the cron guard, one error handler
utils/                 Cloudinary, email templates and sending, the Sharp pipeline, tokens
docs/                  the /api-docs page: the endpoint prose, the OpenAPI builder, the renderer
types/                 Express request typing
tests/                 the public author tests
docs/screenshots/      the images in this README
```
