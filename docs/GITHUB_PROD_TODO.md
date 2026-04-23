# GitHub ToDo fuer Produktivbetrieb

Diese Checkliste deckt die wichtigsten GitHub-Einstellungen fuer eine stabile Produktionsauslieferung mit Docker ab.

## 1) Repository absichern

- [ ] Branch Protection fuer `main` aktivieren (mind. 1 Review, keine direkten Pushes)
- [ ] Required Status Checks definieren (Build + Lint + optional Tests)
- [ ] Admin-Enforcement aktivieren (Regeln gelten auch fuer Owner/Admins)
- [ ] Signierte Commits empfehlen/erzwingen (optional, aber sinnvoll)

## 2) Secrets und Variablen

- [ ] Repository Secret `JWT_SECRET` setzen (starkes, langes Secret)
- [ ] Repository Secret `COUCHDB_PASSWORD` setzen
- [ ] Optional: `PROD_HOST`, `PROD_USER`, `PROD_SSH_KEY` fuer Deployment-Workflow
- [ ] Keine Secrets in `.env` committen (nur `.env.example` pflegen)

## 3) Releases und Versionierung

- [ ] Release-Strategie festlegen (`vX.Y.Z`, SemVer)
- [ ] Tags fuer produktive Deployments verwenden
- [ ] Optional Changelog-Automation aktivieren (Release Notes)

## 4) Container Registry (GHCR)

- [ ] GitHub Container Registry verwenden (`ghcr.io/<owner>/<repo>-backend`, `...-frontend`)
- [ ] `GITHUB_TOKEN`-Berechtigungen in Actions fuer `packages: write` setzen
- [ ] Sichtbarkeit der Container-Images pruefen (private/public je nach Bedarf)

## 5) CI/CD Workflows

- [ ] CI bei Push/PR: `npm ci`, Build fuer Backend/Frontend/Admin-UI
- [ ] Docker Build pruefen: `docker compose build`
- [ ] Optional: Images nach GHCR pushen (nur auf `main` oder bei Tag)
- [ ] Optional: Deployment-Job via SSH auf Produktionsserver

## 6) Projektorganisation

- [ ] CODEOWNERS anlegen (wer reviewt welche Bereiche)
- [ ] Issue Templates fuer Bug/Feature
- [ ] PR Template mit Test-Checkliste
- [ ] Dependabot fuer npm + GitHub Actions aktivieren

## 7) Betrieb und Notfall

- [ ] GitHub Environments (`staging`, `production`) mit Schutzregeln anlegen
- [ ] Deployment nur nach freigegebenem Environment (Required Reviewers)
- [ ] Rollback-Prozess dokumentieren (letztes stabiles Tag)
- [ ] Verantwortlichkeiten fuer Produktionsstoerungen festlegen
