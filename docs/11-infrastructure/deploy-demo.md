# Put the demo online, free and without a bank card

Three parts: the database on Neon, the API on Render, the console on GitHub Pages. The limits below are from the official pages, read on 2026-12-26. Neither Neon nor Render says on these pages that a card is needed for the free plan. If a sign-up asks for one, stop there: nothing here needs it.

| Part | Where | Free limits |
|---|---|---|
| Database | [Neon](https://neon.com/docs/introduction/plans) | 1 GB, 100 compute hours a month, sleeps after 5 minutes |
| API | [Render](https://render.com/docs/free) | 512 MB, 750 hours a month, sleeps after 15 minutes without a visitor |
| Console | [GitHub Pages](https://docs.github.com/en/pages) | public repositories |

Without a card nothing can be charged. Above a limit, the service stops until the next month.

## 1. Database

1. Sign up at neon.com, with GitHub if you like.
2. Create a project. Region: **AWS Europe (Frankfurt)**, the same city as the API.
3. Press **Connect** and copy the connection string. It begins with `postgresql://`. It contains the password: paste it only into Render, never into a file, an issue or a chat.

## 2. API

1. Sign up at render.com with GitHub and allow access to this repository.
2. **New**, then **Blueprint**, then this repository. Render reads [render.yaml](../../render.yaml).
3. Render asks for `POSTGRES_URI`. Paste the connection string.
4. Wait for the first build. When it is live, open `https://<name>.onrender.com/healthz`: it answers `ok`.

A copy of this repository needs its own console address in `ALLOWED_ORIGINS` in `render.yaml`.

## 3. Console

1. On GitHub: **Settings**, **Pages**, under "Build and deployment" choose **GitHub Actions** as the source.
2. **Settings**, **Secrets and variables**, **Actions**, tab **Variables**, **New repository variable**. Name `CONSOLE_API_URL`, value the address of the API, for example `https://<name>.onrender.com`. It is no secret.
3. **Actions**, **console**, **Run workflow**. The address of the page is shown when it is done: `https://<user>.github.io/verdictflow/`.

From now on every push that passes the checks is published. The API is built again only when its files changed (`buildFilter` in `render.yaml`). SEEN once, on 2026-12-26: two commits were pushed together, only the first changed the API, and Render built nothing. Then press **Manual Deploy**, **Deploy latest commit**.

## After the first deployment

| Check | Why |
|---|---|
| Time a visit after 15 idle minutes | On Render the console was live 52 s after the page was opened (MEASURED once, 2026-12-26, after 21 idle minutes). On a laptop with 0.1 processor the start takes 72 s ([demo.md](demo.md)). The console shows recorded decisions meanwhile |
| Send a request with a false `CF-Connecting-IP`: it must get 403 | `render.yaml` takes the visitor's address from this header for the limit of 30 changes per minute. MEASURED on 2026-12-26: the proxy in front of Render refuses a false one. `X-Forwarded-For` is not used, because a visitor can write into it |
| Look at the build minutes | Every change of the platform builds an image. Render publishes no number on the page above |

## Switch it off

Suspend the service on Render, delete the project on Neon, delete the variable `CONSOLE_API_URL` and unpublish the page under **Settings**, **Pages**.
