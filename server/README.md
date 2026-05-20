# TB DSS Server

Minimal sync server for the offline TB DSS app.

## Endpoints

- GET /health
- GET /storage
- GET /screenings?since=ISO_DATE
- POST /screenings (accepts a single record or an array)

## Storage

The server uses local SQLite by