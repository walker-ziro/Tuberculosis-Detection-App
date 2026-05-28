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

If `API_KEY` is set in `.env`, enter the same key in the portal access field before loading or
changing records.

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
npm run start
```
