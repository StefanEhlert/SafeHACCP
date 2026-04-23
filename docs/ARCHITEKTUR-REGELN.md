# Architektur-Regeln und Datenfluss

Dieses Dokument definiert Regeln, damit neue Features konsistent gebaut werden und keine aufwändigen Refaktorierungen nötig werden.

## 1. Datenherkunft klären

**Bevor** eine neue Funktion oder ein neuer Datenbereich implementiert wird, muss geklärt sein:

| Frage | Wo steht die Antwort? |
|-------|------------------------|
| Wo werden die Daten gespeichert? | Backend (CouchDB/MariaDB) vs. nur Frontend |
| Wer ist die „Single Source of Truth“? | Immer Backend, wenn persistente Daten |
| Sind Werte ableitbar oder müssen sie gespeichert werden? | Z.B. Standorte aus Geräten ableitbar → nicht separat speichern |

### Beispiel: Kühlgeräte

- **Gerätedaten** (Bezeichnung, Standort, Soll/Warn/Alarm): Backend (CouchDB) – Single Source of Truth
- **Standorte**: Im Frontend aus den gelieferten Gerätedaten abgeleitet – keine separate API
- **Datenkanäle**: Backend liefert sie (externe Quelle) – Frontend holt sie per API

## 2. Checkliste für neue Features

Vor der Implementierung diese Punkte klären und dokumentieren:

- [ ] **API-Design:** Welche Endpoints? (GET/POST/PUT/DELETE)
- [ ] **Datenmodell:** Welche Felder, wo gespeichert?
- [ ] **Ableitbare Werte:** Was kann aus vorhandenen Daten berechnet werden?
- [ ] **Loading/Error:** Wie sollen Lade- und Fehlerzustände dargestellt werden?
- [ ] **Berechtigungen:** Wer darf lesen/schreiben?
- [ ] **Caching/Invalidation:** Welche Queries müssen nach Mutations invalidiert werden?

## 3. Backend-Regeln

- **CRUD:** Für jede persistente Entität eigene Routen (z.B. `/api/temperatures/geraete`)
- **Response-Format:** Konsistent `{ entities: [...] }` oder `{ entity: {...} }`
- **Fehler:** Strukturierte Fehler mit `message` oder `error`
- **CouchDB:** Entitäten in eigenen Dokumenten (z.B. `temperatures-geraete`)

## 4. Frontend-Regeln

- **Daten aus API:** Nutzung von `useQuery`/`useMutation` (React Query), kein lokaler State für persistente Daten
- **Abgeleitete Werte:** Im Frontend aus API-Daten berechnen (z.B. `standorte = [...new Set(geraete.map(g => g.standort))]`)
- **Loading:** Immer Loading-Zustand anzeigen (z.B. „Laden…“ in Tabelle/Liste)
- **Fehler:** Mutations-Fehler dem Nutzer anzeigen (Snackbar/Toast)
- **Invalidation:** Nach Create/Update/Delete die betroffenen Queries invalidieren

## 5. Naming und Struktur

- **API-Pfade:** Kleinschreibung, Plural für Listen (`/temperatures/geraete`)
- **IDs:** UUID oder nanoid, vom Backend vergeben
- **Typen:** TypeScript-Interfaces für alle API-Responses

## 6. Änderungen an diesem Dokument

- Bei neuen Entitäten oder Mustern: Regeln hier ergänzen
- Bei Abweichungen: begründen und ggf. Regeln anpassen
