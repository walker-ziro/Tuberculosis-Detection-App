# TB DSS Server

Minimal sync server for the offline TB DSS app.

## Endpoints

- GET /health
- GET /storage
- GET /analytics/summary
- GET /screenings?since=ISO_DATE
- POST /screenings (accepts a single record or an array)
- GET /admin
- GET /admin/api/analytics
- GET /admin/api/screenings
- PATCH /admin/api/screenings/:clientId
- DELETE /admin/api/screenings/:clientId
- GET /admin/api/export.csv
- GET /admin/api/export.json

## Admin Portal

Start the server and open:

```bash
http://localhost:4000/admin
```

The portal includes analytics, filtering/search, record review, case and test workflow updates,
follow-up scheduling, archive/unarchive, delete, and CSV/JSON export.

Admin access is controlled by these `.env` values:

```bash
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-this-password
ADMIN_SESSION_SECRET=replace-with-a-long-random-secret
```

The current local `.env` already contains the requested admin user. Start or restart the server,
open `/admin`, then sign in with the configured email and password.

## Storage

The server uses local SQLite by default at `server/data/screenings.db`.

To use MongoDB Atlas, copy `.env.example` to `.env` and set:

```bash
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-url>/tb_dss?retryWrites=true&w=majority
MONGODB_DB=tb_dss
MONGODB_COLLECTION=screenings
```

`GET /health` returns the active storage mode.

## Run

```bash
npm install
npm run build:admin
npm run start
```

The admin portal is a React app built with Vite. Its source lives in `server/admin`,
and the production bundle is served from `server/public/admin`.
