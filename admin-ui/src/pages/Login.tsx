import { useState, useEffect } from 'react'
import { Box, Card, CardContent, TextField, Button, Typography, Alert, Snackbar, InputAdornment, IconButton, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material'

const VisibilityIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z" />
  </svg>
)
const VisibilityOffIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z" />
  </svg>
)

const API = '/api'

/** Haupt-App (Frontend) – z.B. http://ip:5173 */
function getMainAppUrl(): string {
  const base = typeof import.meta.env !== 'undefined' && import.meta.env.VITE_MAIN_APP_ORIGIN
    ? (import.meta.env.VITE_MAIN_APP_ORIGIN as string).replace(/\/$/, '')
    : `${window.location.protocol}//${window.location.hostname}:5173`
  return base + '/'
}

interface BootstrapStatus {
  couchConfigured: boolean
  couchReachable: boolean
  hasUsers: boolean
  needsCouchConfig: boolean
  needsSetup: boolean
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init)
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState<BootstrapStatus | null>(null)
  const [couchUrl, setCouchUrl] = useState('http://localhost:5984')
  const [couchDb, setCouchDb] = useState('safehaccp')
  const [couchUsername, setCouchUsername] = useState('')
  const [couchPassword, setCouchPassword] = useState('')
  const [forceCouchForm, setForceCouchForm] = useState(false)
  const [showCouchPw, setShowCouchPw] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const [dockerDialogOpen, setDockerDialogOpen] = useState(false)

  const dockerComposeYaml = `couchdb:
  image: couchdb:3
  ports:
    - "5984:5984"
  environment:
    COUCHDB_USER: ${couchUsername || 'admin'}
    COUCHDB_PASSWORD: ${couchPassword ? `"${couchPassword.replace(/"/g, '\\"')}"` : 'changeme'}
  volumes:
    - couchdb_data:/opt/couchdb/data
  healthcheck:
    test: ["CMD", "curl", "-f", "http://localhost:5984/"]
    interval: 10s
    timeout: 5s
    retries: 5

volumes:
  couchdb_data:`

  const pwEndAdornment = (visible: boolean, toggle: () => void) => (
    <InputAdornment position="end">
      <IconButton aria-label={visible ? 'Passwort verbergen' : 'Passwort anzeigen'} onClick={toggle} edge="end" size="small" sx={{ backgroundColor: 'transparent', '&:hover': { backgroundColor: 'transparent' } }}>
        {visible ? <VisibilityOffIcon /> : <VisibilityIcon />}
      </IconButton>
    </InputAdornment>
  )

  useEffect(() => {
    fetchJson<BootstrapStatus>('/bootstrap/status')
      .then(setStatus)
      .catch(() => setStatus({ couchConfigured: false, couchReachable: false, hasUsers: false, needsCouchConfig: true, needsSetup: false }))
  }, [])

  useEffect(() => {
    if (forceCouchForm && status?.couchConfigured) {
      fetchJson<{ url?: string; db?: string; username?: string }>('/bootstrap/couch')
        .then((c) => {
          if (c.url) setCouchUrl(c.url)
          if (c.db) setCouchDb(c.db)
          if (c.username) setCouchUsername(c.username)
        })
        .catch(() => {})
    }
  }, [forceCouchForm, status?.couchConfigured])

  const handleCouchSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const putRes = await fetchJson<{ success: boolean; reachable: boolean }>('/bootstrap/couch', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: couchUrl, db: couchDb, username: couchUsername || undefined, password: couchPassword || undefined }),
      })
      setForceCouchForm(false)
      if (putRes.reachable) {
        setStatus({
          couchConfigured: true,
          couchReachable: true,
          hasUsers: false,
          needsCouchConfig: false,
          needsSetup: true,
        })
        fetchJson<BootstrapStatus>('/bootstrap/status').then(setStatus).catch(() => {})
      } else {
        setDockerDialogOpen(true)
        const s = await fetchJson<BootstrapStatus>('/bootstrap/status')
        setStatus(s)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
      setDockerDialogOpen(true)
    } finally {
      setLoading(false)
    }
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetchJson<{ token: string; user?: { id: string; username: string; role: string; permissions?: string[] } }>('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      localStorage.setItem('safehaccp_token', res.token)
      if (res.user) localStorage.setItem('safehaccp_user', JSON.stringify(res.user))
      window.location.href = getMainAppUrl()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen')
    } finally {
      setLoading(false)
    }
  }

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await fetchJson<{ token: string; user?: { id: string; username: string; role: string; permissions?: string[] } }>('/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      localStorage.setItem('safehaccp_token', res.token)
      if (res.user) localStorage.setItem('safehaccp_user', JSON.stringify(res.user))
      window.location.href = getMainAppUrl()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup fehlgeschlagen')
    } finally {
      setLoading(false)
    }
  }

  if (status === null) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main', p: 2 }}>
        <Typography color="white">Laden…</Typography>
      </Box>
    )
  }

  const showCouchConfig = status.needsCouchConfig || forceCouchForm
  const showSetup = status.needsSetup
  const showLogin = status.hasUsers

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main', p: 2 }}>
      <Card sx={{ maxWidth: 440, width: '100%' }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h5" gutterBottom color="primary">SafeHACCP Konfiguration</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Sicher. Sauber. Smart.</Typography>
          <Snackbar open={!!error} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
            <Alert severity="error" onClose={() => setError('')} sx={{ width: '100%' }}>{error}</Alert>
          </Snackbar>

          {showCouchConfig ? (
            <form onSubmit={handleCouchSave} autoComplete="off">
              <Typography variant="subtitle1" gutterBottom>Schritt 1: CouchDB verbinden</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Geben Sie die Verbindungsdaten Ihrer CouchDB-Instanz ein. Ohne CouchDB kann kein Admin angelegt werden.
              </Typography>
              <TextField fullWidth label="CouchDB-URL" value={couchUrl} onChange={(e) => setCouchUrl(e.target.value)} placeholder="http://localhost:5984" required sx={{ mb: 1.5 }} helperText="Mit http:// oder https://, z. B. http://server:5984" autoComplete="off" />
              <TextField fullWidth label="Benutzername" value={couchUsername} onChange={(e) => setCouchUsername(e.target.value)} placeholder="admin" sx={{ mb: 1.5 }} autoComplete="off" />
              <TextField fullWidth type={showCouchPw ? 'text' : 'password'} label="Passwort" value={couchPassword} onChange={(e) => setCouchPassword(e.target.value)} placeholder="…" sx={{ mb: 1.5 }} autoComplete="off" InputProps={{ endAdornment: pwEndAdornment(showCouchPw, () => setShowCouchPw((v) => !v)) }} />
              <TextField fullWidth label="Datenbank-Name" value={couchDb} onChange={(e) => setCouchDb(e.target.value)} placeholder="safehaccp" required sx={{ mb: 2 }} helperText="Wird automatisch angelegt, falls nicht vorhanden" autoComplete="off" />
              <Button type="submit" variant="contained" fullWidth disabled={loading}>Verbindung speichern</Button>
            </form>
          ) : showSetup ? (
            <form onSubmit={handleSetup} autoComplete="off">
              <Typography variant="subtitle1" gutterBottom>Schritt 2: Ersten Admin anlegen</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Es existieren noch keine Benutzer. Legen Sie den ersten Administrator an.
              </Typography>
              <TextField fullWidth label="Benutzername" value={username} onChange={(e) => setUsername(e.target.value)} required sx={{ mb: 1.5 }} autoComplete="off" />
              <TextField fullWidth type={showPw ? 'text' : 'password'} label="Passwort (min. 6 Zeichen)" value={password} onChange={(e) => setPassword(e.target.value)} required sx={{ mb: 2 }} autoComplete="off" InputProps={{ endAdornment: pwEndAdornment(showPw, () => setShowPw((v) => !v)) }} />
              <Button type="submit" variant="contained" fullWidth disabled={loading}>Admin anlegen</Button>
            </form>
          ) : status.couchConfigured && !status.couchReachable ? (
            <Box>
              <Alert severity="warning" sx={{ mb: 2 }}>
                CouchDB ist konfiguriert, aber nicht erreichbar. Bitte prüfen Sie die Verbindung.
              </Alert>
              <Button variant="outlined" onClick={() => setDockerDialogOpen(true)} sx={{ mr: 1 }}>Docker-Compose anzeigen</Button>
              <Button variant="outlined" onClick={() => setForceCouchForm(true)}>CouchDB erneut konfigurieren</Button>
            </Box>
          ) : showLogin ? (
            <form onSubmit={handleLogin} autoComplete="off">
              <TextField fullWidth label="Benutzername" value={username} onChange={(e) => setUsername(e.target.value)} required sx={{ mb: 1.5 }} autoComplete="off" />
              <TextField fullWidth type={showPw ? 'text' : 'password'} label="Passwort" value={password} onChange={(e) => setPassword(e.target.value)} required sx={{ mb: 2 }} autoComplete="off" InputProps={{ endAdornment: pwEndAdornment(showPw, () => setShowPw((v) => !v)) }} />
              <Button type="submit" variant="contained" fullWidth disabled={loading}>Anmelden</Button>
            </form>
          ) : (
            <Typography color="text.secondary">CouchDB verbunden, aber Status unklar. Bitte Seite neu laden.</Typography>
          )}
        </CardContent>
      </Card>

      <Dialog open={dockerDialogOpen} onClose={() => setDockerDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Docker-Compose für CouchDB</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Speichern Sie diese Datei als docker-compose.yml und starten Sie mit: docker compose up -d
          </Typography>
          <Box component="pre" sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 1, overflow: 'auto', fontSize: '0.75rem', fontFamily: 'monospace' }}>
            {dockerComposeYaml}
          </Box>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            Datenbank: {couchDb} (wird beim ersten Verbinden automatisch angelegt). URL: {couchUrl}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { navigator.clipboard?.writeText(dockerComposeYaml) }}>In Zwischenablage kopieren</Button>
          <Button onClick={() => setDockerDialogOpen(false)}>Schließen</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
