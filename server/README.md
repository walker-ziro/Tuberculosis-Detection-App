# TB DSS Server

Minimal sync server for the offline TB DSS app.

## Endpoints

- GET /health
- GET /storage
- GET /screenings?since=ISO_DATE
- POST /screenings (accepts a single record or an array)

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
