# SafeHACCP – Sicher. Sauber. Smart.

Temperaturauswertung, Reinigungszyklen und Dokumentenablage mit Backend-API, Browser-Frontend und optionaler Anbindung an MariaDB, MQTT (OpenHAB) und Drucker.

## Voraussetzungen

- Node.js 20+
- Optional: MariaDB (Temperaturdaten), CouchDB (App-Daten)

## Lokale Entwicklung

### Backend

```bash
cd backend
npm install
cp ../.env.example ../.env   # und .env anpassen
npm run dev
```

API: http://localhost:3000/api (Health: GET /api/health)

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173 (Proxy zu /api)

### Docker (Produktion/All-in-One Stack)

```bash
cp .env.example .env
# COUCHDB_PASSWORD und JWT_SECRET setzen (Pflicht)
# optional: FRONTEND_PORT anpassen (Default: 8080)
docker compose up -d
```

- Frontend: http://localhost:8080
- Backend API: http://localhost:3000
- CouchDB: http://localhost:5984
- Admin-UI: http://localhost:8080/admin

## Projektstruktur

- `backend/` – Node.js + Fastify + TypeScript (API, CouchDB, MariaDB, MQTT, Firmendaten)
- `frontend/` – React + Vite + MUI (Dashboard, Theme SafeHACCP)
- `docs/` – Dokumentation (z.B. [Architektur-Regeln](docs/ARCHITEKTUR-REGELN.md))
- `docker-compose.yml` – Frontend + Backend + CouchDB
- `.env.example` – Beispiel-Umgebungsvariablen

## Erster Start (Setup)

1. **Backend starten:** `cd backend && npm run dev` (startet auch ohne CouchDB)
2. **Admin-UI bauen:** `cd admin-ui && npm run build` (legt `backend/public/admin` an)
3. **Frontend starten:** `cd frontend && npm run dev`
4. **http://localhost:5173** öffnen, auf **„Anmelden / Konfiguration“** klicken
5. Sie landen in der Konfig-UI unter `/admin`:
   - **Schritt 1:** CouchDB-Verbindung eingeben (URL und Datenbankname) und speichern
   - **Schritt 2:** Ersten Admin-Benutzer anlegen (Benutzername, Passwort min. 6 Zeichen)
6. Danach sind Sie angemeldet und können alle Konfigurationsbereiche nutzen.

**Hinweis:** Die CouchDB-Konfiguration wird in `data/couch-config.json` gespeichert. Alternativ können Sie `COUCH_URL` und `COUCH_DB` in der `.env` setzen – dann ist CouchDB bereits konfiguriert.

## API-Endpoints (Auszug)

- `GET /api/health` – Health-Check (öffentlich)
- `POST /api/auth/login` – Anmelden
- `POST /api/auth/setup` – Ersten Admin anlegen (nur wenn keine Benutzer existieren)
- `GET /api/auth/me` – Aktueller Benutzer (Token erforderlich)
- `GET /api/temperatures` – Temperaturdaten (Token erforderlich)
- `GET /api/company` – Firmendaten (Token erforderlich)
- `PUT /api/company` – Firmendaten speichern (Admin)
- `GET /api/config` – Konfiguration (Admin)
