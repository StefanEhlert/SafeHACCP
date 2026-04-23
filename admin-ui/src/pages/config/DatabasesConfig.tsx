import { useState, useEffect, useCallback } from 'react'
import {
  Box,
  Card,
  CardContent,
  TextField,
  Typography,
  Alert,
  Snackbar,
  Button,
  List,
  ListItemButton,
  ListItemText,
  IconButton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import { fetchApi } from '../../api/client'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'

type ConnectionType = 'mariadb' | 'mysql' | 'postgresql' | 'couchdb' | 'mongodb' | 'json' | 'xml' | 'excel'

interface ConnectionParams {
  host?: string
  port?: number
  user?: string
  password?: string
  database?: string
  url?: string
  db?: string
  username?: string
  path?: string
  ssl?: boolean
}

interface DbConnection {
  id: string
  name: string
  type: ConnectionType
  status?: 'ok' | 'error' | 'unknown'
  statusMessage?: string
  params: ConnectionParams
}

const DB_TYPES: { value: ConnectionType; label: string }[] = [
  { value: 'mariadb', label: 'MariaDB' },
  { value: 'mysql', label: 'MySQL' },
  { value: 'postgresql', label: 'PostgreSQL' },
  { value: 'couchdb', label: 'CouchDB' },
  { value: 'mongodb', label: 'MongoDB' },
  { value: 'json', label: 'JSON (Datei)' },
  { value: 'xml', label: 'XML (Datei)' },
  { value: 'excel', label: 'Excel (Datei)' },
]

const DEFAULT_PORTS: Record<ConnectionType, number> = {
  mariadb: 3306,
  mysql: 3306,
  postgresql: 5432,
  couchdb: 5984,
  mongodb: 27017,
  json: 0,
  xml: 0,
  excel: 0,
}

function genId(): string {
  return 'conn-' + Math.random().toString(36).slice(2, 11)
}

export default function DatabasesConfig() {
  const [connections, setConnections] = useState<DbConnection[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [testing, setTesting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchApi<{ connections?: DbConnection[] }>('/config')
      .then((r) => {
        const list = r.connections ?? []
        setConnections(list)
        if (list.length > 0 && !selectedId) setSelectedId(list[0].id)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  const selected = connections.find((c) => c.id === selectedId)

  const saveConnections = useCallback(async (list: DbConnection[]) => {
    setError('')
    try {
      await fetchApi('/config/connections', {
        method: 'PUT',
        body: JSON.stringify({ list }),
      })
      setConnections(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    }
  }, [])

  useDebouncedSave(connections, saveConnections, 600, loaded)

  const addConnection = () => {
    const newConn: DbConnection = {
      id: genId(),
      name: 'Neue Verbindung',
      type: 'mariadb',
      status: 'unknown',
      params: { host: 'localhost', port: 3306 },
    }
    const next = [...connections, newConn]
    setConnections(next)
    setSelectedId(newConn.id)
  }

  const removeConnection = (id: string) => {
    const next = connections.filter((c) => c.id !== id)
    setConnections(next)
    setSelectedId(next.length > 0 ? next[0].id : null)
  }

  const updateConnection = (id: string, patch: Partial<DbConnection>) => {
    setConnections((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }

  const handleTestAndSave = async () => {
    if (!selected) return
    setError('')
    setTesting(true)
    try {
      const res = await fetchApi<{ success: boolean; message?: string }>('/config/databases/test', {
        method: 'POST',
        body: JSON.stringify({ type: selected.type, params: selected.params }),
      })
      if (res.success) {
        const next = connections.map((c) =>
          c.id === selected.id
            ? { ...c, status: 'ok' as const, statusMessage: res.message }
            : c
        )
        setConnections(next)
        await fetchApi('/config/connections', {
          method: 'PUT',
          body: JSON.stringify({ list: next }),
        })
      } else {
        const next = connections.map((c) =>
          c.id === selected.id
            ? { ...c, status: 'error' as const, statusMessage: res.message }
            : c
        )
        setConnections(next)
        setError(res.message ?? 'Verbindungstest fehlgeschlagen')
      }
    } catch (err) {
      const next = connections.map((c) =>
        c.id === selected.id ? { ...c, status: 'error' as const } : c
      )
      setConnections(next)
      setError(err instanceof Error ? err.message : 'Test fehlgeschlagen')
    } finally {
      setTesting(false)
    }
  }

  const StatusDot = ({ status }: { status?: 'ok' | 'error' | 'unknown' }) => {
    const color =
      status === 'ok' ? 'success.main' : status === 'error' ? 'error.main' : 'grey.400'
    return (
      <Box
        sx={{
          width: 10,
          height: 10,
          borderRadius: '50%',
          bgcolor: color,
          flexShrink: 0,
        }}
      />
    )
  }

  const isFileType = (t: ConnectionType) => t === 'json' || t === 'xml' || t === 'excel'

  return (
    <>
      <Typography variant="h5" gutterBottom>
        Datenbanken
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Mehrere Verbindungen einrichten. Änderungen werden automatisch gespeichert. Dateiformate:
        Lese-Zugriff wird geprüft.
      </Typography>
      <Snackbar open={!!error} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" onClose={() => setError('')} sx={{ width: '100%' }}>{error}</Alert>
      </Snackbar>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Card className="config-container" sx={{ minWidth: 260, maxWidth: 320 }}>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="subtitle2">Verbindungen</Typography>
              <Tooltip title="Verbindung hinzufügen">
                <IconButton size="small" onClick={addConnection} aria-label="Hinzufügen">
                  <AddIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            <List dense disablePadding>
              {connections.map((c) => (
                <ListItemButton
                  key={c.id}
                  selected={selectedId === c.id}
                  onClick={() => setSelectedId(c.id)}
                  sx={{ borderRadius: 1, mb: 0.5 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', minWidth: 0 }}>
                    <StatusDot status={c.status} />
                    <ListItemText primary={c.name || '(unbenannt)'} primaryTypographyProps={{ noWrap: true }} />
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeConnection(c.id)
                      }}
                      aria-label="Löschen"
                      sx={{ flexShrink: 0 }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </ListItemButton>
              ))}
              {connections.length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                  Keine Verbindungen. Klicken Sie + um eine hinzuzufügen.
                </Typography>
              )}
            </List>
          </CardContent>
        </Card>

        <Card className="config-container" sx={{ flex: 1, minWidth: 340, maxWidth: 480 }}>
          <CardContent>
            {selected ? (
              <>
                <TextField
                  fullWidth
                  label="Individueller Name"
                  value={selected.name}
                  onChange={(e) => updateConnection(selected.id, { name: e.target.value })}
                  placeholder="z.B. Lager-DB, Temperaturdaten"
                  sx={{ mb: 2 }}
                />
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Datenbank-Typ</InputLabel>
                  <Select
                    value={selected.type}
                    label="Datenbank-Typ"
                    onChange={(e) =>
                      updateConnection(selected.id, {
                        type: e.target.value as ConnectionType,
                        params: {
                          ...selected.params,
                          port: DEFAULT_PORTS[e.target.value as ConnectionType] || selected.params.port,
                        },
                      })
                    }
                  >
                    {DB_TYPES.map((t) => (
                      <MenuItem key={t.value} value={t.value}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {isFileType(selected.type) ? (
                  <TextField
                    fullWidth
                    label="Dateipfad"
                    value={selected.params.path ?? ''}
                    onChange={(e) =>
                      updateConnection(selected.id, {
                        params: { ...selected.params, path: e.target.value },
                      })
                    }
                    placeholder="z.B. /pfad/zu/datei.json oder relativ zum Server"
                    sx={{ mb: 2 }}
                  />
                ) : (
                  <>
                    {(selected.type === 'mariadb' ||
                      selected.type === 'mysql' ||
                      selected.type === 'postgresql') && (
                      <>
                        <TextField
                          fullWidth
                          label="Host"
                          value={selected.params.host ?? 'localhost'}
                          onChange={(e) =>
                            updateConnection(selected.id, {
                              params: { ...selected.params, host: e.target.value },
                            })
                          }
                          sx={{ mb: 1.5 }}
                        />
                        <TextField
                          fullWidth
                          type="number"
                          label="Port"
                          value={selected.params.port ?? DEFAULT_PORTS[selected.type]}
                          onChange={(e) =>
                            updateConnection(selected.id, {
                              params: {
                                ...selected.params,
                                port: parseInt(e.target.value, 10) || DEFAULT_PORTS[selected.type],
                              },
                            })
                          }
                          sx={{ mb: 1.5 }}
                        />
                        <TextField
                          fullWidth
                          label="Benutzer"
                          value={selected.params.user ?? ''}
                          onChange={(e) =>
                            updateConnection(selected.id, {
                              params: { ...selected.params, user: e.target.value },
                            })
                          }
                          sx={{ mb: 1.5 }}
                        />
                        <TextField
                          fullWidth
                          type="password"
                          label="Passwort (optional)"
                          value={selected.params.password ?? ''}
                          onChange={(e) =>
                            updateConnection(selected.id, {
                              params: { ...selected.params, password: e.target.value },
                            })
                          }
                          sx={{ mb: 1.5 }}
                        />
                        <TextField
                          fullWidth
                          label="Datenbank"
                          value={selected.params.database ?? ''}
                          onChange={(e) =>
                            updateConnection(selected.id, {
                              params: { ...selected.params, database: e.target.value },
                            })
                          }
                          sx={{ mb: selected.type === 'postgresql' ? 1.5 : 2 }}
                        />
                        {selected.type === 'postgresql' && (
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={selected.params.ssl ?? false}
                                onChange={(e) =>
                                  updateConnection(selected.id, {
                                    params: { ...selected.params, ssl: e.target.checked },
                                  })
                                }
                              />
                            }
                            label="SSL verwenden"
                            sx={{ mb: 2 }}
                          />
                        )}
                      </>
                    )}
                    {(selected.type === 'couchdb' || selected.type === 'mongodb') && (
                      <>
                        <TextField
                          fullWidth
                          label="URL"
                          value={selected.params.url ?? ''}
                          onChange={(e) =>
                            updateConnection(selected.id, {
                              params: { ...selected.params, url: e.target.value },
                            })
                          }
                          placeholder={
                            selected.type === 'couchdb'
                              ? 'http://localhost:5984'
                              : 'mongodb://localhost:27017'
                          }
                          sx={{ mb: 1.5 }}
                        />
                        {selected.type === 'couchdb' && (
                          <>
                            <TextField
                              fullWidth
                              label="Datenbankname"
                              value={selected.params.db ?? ''}
                              onChange={(e) =>
                                updateConnection(selected.id, {
                                  params: { ...selected.params, db: e.target.value },
                                })
                              }
                              sx={{ mb: 1.5 }}
                            />
                            <TextField
                              fullWidth
                              label="Benutzer (optional)"
                              value={selected.params.username ?? ''}
                              onChange={(e) =>
                                updateConnection(selected.id, {
                                  params: { ...selected.params, username: e.target.value },
                                })
                              }
                              sx={{ mb: 1.5 }}
                            />
                            <TextField
                              fullWidth
                              type="password"
                              label="Passwort (optional)"
                              value={selected.params.password ?? ''}
                              onChange={(e) =>
                                updateConnection(selected.id, {
                                  params: { ...selected.params, password: e.target.value },
                                })
                              }
                              sx={{ mb: 2 }}
                            />
                          </>
                        )}
                      </>
                    )}
                  </>
                )}

                <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    variant="contained"
                    onClick={handleTestAndSave}
                    disabled={testing || (isFileType(selected.type) ? !selected.params.path?.trim() : false)}
                  >
                    {testing ? 'Wird getestet…' : 'Verbindung testen'}
                  </Button>
                </Box>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Wählen Sie eine Verbindung oder fügen Sie eine neue hinzu.
              </Typography>
            )}
          </CardContent>
        </Card>
      </Box>
    </>
  )
}
