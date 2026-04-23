import { useState, useEffect, useCallback } from 'react'
import {
  Box,
  Card,
  CardContent,
  TextField,
  Typography,
  Alert,
  Snackbar,
  List,
  ListItemButton,
  ListItemText,
  IconButton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import Battery0BarIcon from '@mui/icons-material/Battery0Bar'
import Battery1BarIcon from '@mui/icons-material/Battery1Bar'
import Battery2BarIcon from '@mui/icons-material/Battery2Bar'
import Battery3BarIcon from '@mui/icons-material/Battery3Bar'
import Battery4BarIcon from '@mui/icons-material/Battery4Bar'
import Battery5BarIcon from '@mui/icons-material/Battery5Bar'
import BatteryFullIcon from '@mui/icons-material/BatteryFull'
import { fetchApi } from '../../api/client'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'

type AcquisitionType = 'table_per_channel' | 'single_row_per_channel' | 'document_per_channel'

interface DbConnection {
  id: string
  name: string
  type: string
}

interface DataChannel {
  id: string
  name: string
  connectionId: string
  acquisitionType: AcquisitionType
  status?: 'ok' | 'error' | 'unknown'
  statusMessage?: string
  tableName?: string
  timestampColumn?: string
  valueColumn?: string
}

const ACQUISITION_OPTIONS: { value: AcquisitionType; label: string }[] = [
  { value: 'table_per_channel', label: 'Eigene Tabelle je Kanal' },
  { value: 'single_row_per_channel', label: 'Einzelne Zeile je Kanal' },
  { value: 'document_per_channel', label: 'Eigenes Dokument je Kanal' },
]

const BATTERY_SUFFIX = '_batterie'

function genId(): string {
  return 'ch-' + Math.random().toString(36).slice(2, 11)
}

function isBatteryChannel(name: string): boolean {
  return name.endsWith(BATTERY_SUFFIX)
}

const BATTERY_ICON_WIDTH = 28

function BatteryIcon({ value, onClick }: { value: number | null; onClick?: () => void }) {
  const pct = value == null ? 0 : Math.min(100, Math.max(0, Number(value)))
  const level = pct <= 0 ? 0 : pct <= 20 ? 1 : pct <= 40 ? 2 : pct <= 60 ? 3 : pct <= 80 ? 4 : 5
  const icons = [
    <Battery0BarIcon key="0" fontSize="small" />,
    <Battery1BarIcon key="1" fontSize="small" />,
    <Battery2BarIcon key="2" fontSize="small" />,
    <Battery3BarIcon key="3" fontSize="small" />,
    <Battery4BarIcon key="4" fontSize="small" />,
    <Battery5BarIcon key="5" fontSize="small" />,
    <BatteryFullIcon key="full" fontSize="small" />,
  ]
  const icon = level === 0 ? icons[0] : level >= 5 ? icons[6] : icons[level]
  const content = (
    <Tooltip title={onClick ? 'Klicken zum Bearbeiten des Batterie-Kanals' : (value != null ? `${Math.round(pct)} %` : 'Batterie-Kanal (kein Wert)')}>
      <Box
        component="span"
        onClick={onClick ? (e) => { e.stopPropagation(); onClick() } : undefined}
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          width: BATTERY_ICON_WIDTH,
          justifyContent: 'center',
          cursor: onClick ? 'pointer' : undefined,
          color: pct <= 20 ? 'error.main' : pct <= 40 ? 'warning.main' : 'success.main',
        }}
      >
        {icon}
      </Box>
    </Tooltip>
  )
  return content
}

/** Status aus letztem Zeitstempel: < 1 Tag grün, 1–2 Tage grau, > 2 Tage rot, kein Wert grau */
function statusFromTimestamp(isoTimestamp: string | null): 'ok' | 'error' | 'unknown' {
  if (!isoTimestamp) return 'unknown'
  const ts = new Date(isoTimestamp).getTime()
  if (isNaN(ts)) return 'unknown'
  const ageMs = Date.now() - ts
  const oneDay = 24 * 60 * 60 * 1000
  const twoDays = 2 * oneDay
  if (ageMs < oneDay) return 'ok'
  if (ageMs < twoDays) return 'unknown'
  return 'error'
}

function StatusDot({ status }: { status?: 'ok' | 'error' | 'unknown' }) {
  const color = status === 'ok' ? 'success.main' : status === 'error' ? 'error.main' : 'grey.400'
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

export default function DataChannelsConfig() {
  const [channels, setChannels] = useState<DataChannel[]>([])
  const [connections, setConnections] = useState<DbConnection[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [tables, setTables] = useState<string[]>([])
  const [columns, setColumns] = useState<string[]>([])
  const [batteryValues, setBatteryValues] = useState<Record<string, number | null>>({})
  const [lastTimestamps, setLastTimestamps] = useState<Record<string, string | null>>({})
  const [avgTemps, setAvgTemps] = useState<Record<string, number | null>>({})
  const [recentData, setRecentData] = useState<{ timestamp: string; value: number }[]>([])

  useEffect(() => {
    fetchApi<{ channels?: DataChannel[]; connections?: DbConnection[] }>('/config')
      .then((r) => {
        setChannels(r.channels ?? [])
        setConnections(r.connections ?? [])
        if ((r.channels ?? []).length > 0 && !selectedId) setSelectedId(r.channels![0].id)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  const selected = channels.find((c) => c.id === selectedId)

  const visibleChannels = channels.filter((c) => !isBatteryChannel(c.name))

  const batteryChannelFor = useCallback(
    (baseName: string): DataChannel | undefined =>
      channels.find((c) => c.name === baseName + BATTERY_SUFFIX),
    [channels]
  )

  useEffect(() => {
    const batteryIds = visibleChannels
      .map((c) => batteryChannelFor(c.name)?.id)
      .filter(Boolean) as string[]
    if (batteryIds.length === 0) return
    const load = async () => {
      const next: Record<string, number | null> = {}
      for (const id of batteryIds) {
        try {
          const r = await fetchApi<{ value: number | null }>(`/config/channels/${id}/battery-value`)
          next[id] = r.value
        } catch {
          next[id] = null
        }
      }
      setBatteryValues((prev) => ({ ...prev, ...next }))
    }
    load()
  }, [channels, visibleChannels, batteryChannelFor])

  // Letzten Zeitstempel pro Kanal laden (für Status-Anzeige: grün/grau/rot nach Alter)
  const channelIds = channels.map((c) => c.id).join(',')
  useEffect(() => {
    const ids = channelIds ? channelIds.split(',') : []
    if (ids.length === 0) return
    const load = async () => {
      const next: Record<string, string | null> = {}
      for (const id of ids) {
        try {
          const r = await fetchApi<{ timestamp: string | null }>(`/config/channels/${id}/last-timestamp`)
          next[id] = r.timestamp
        } catch {
          next[id] = null
        }
      }
      setLastTimestamps((prev) => ({ ...prev, ...next }))
    }
    load()
  }, [channelIds])

  // Durchschnittstemperatur der letzten 5 Tage pro Kanal
  useEffect(() => {
    const ids = channelIds ? channelIds.split(',') : []
    if (ids.length === 0) return
    const load = async () => {
      const next: Record<string, number | null> = {}
      for (const id of ids) {
        try {
          const r = await fetchApi<{ avg: number | null }>(`/config/channels/${id}/avg-last-5-days`)
          next[id] = r.avg
        } catch {
          next[id] = null
        }
      }
      setAvgTemps((prev) => ({ ...prev, ...next }))
    }
    load()
  }, [channelIds])

  // Rezente Daten für ausgewählten Kanal
  useEffect(() => {
    if (!selectedId) {
      setRecentData([])
      return
    }
    fetchApi<{ rows: { timestamp: string; value: number }[] }>(`/config/channels/${selectedId}/recent-data?limit=50`)
      .then((r) => setRecentData(r.rows ?? []))
      .catch(() => setRecentData([]))
  }, [selectedId])

  const saveChannels = useCallback(async (list: DataChannel[]) => {
    setError('')
    try {
      await fetchApi('/config/channels', {
        method: 'PUT',
        body: JSON.stringify({ list }),
      })
      setChannels(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    }
  }, [])

  useDebouncedSave(channels, saveChannels, 600, loaded)

  const addChannel = () => {
    const newCh: DataChannel = {
      id: genId(),
      name: 'Neuer Kanal',
      connectionId: connections[0]?.id ?? '',
      acquisitionType: 'table_per_channel',
      status: 'unknown',
    }
    const next = [...channels, newCh]
    setChannels(next)
    setSelectedId(newCh.id)
  }

  const removeChannel = (id: string) => {
    const next = channels.filter((c) => c.id !== id)
    setChannels(next)
    setSelectedId(next.length > 0 ? next[0].id : null)
  }

  const updateChannel = (id: string, patch: Partial<DataChannel>) => {
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  }

  useEffect(() => {
    if (!selected?.connectionId || selected.acquisitionType !== 'table_per_channel') {
      setTables([])
      setColumns([])
      return
    }
    fetchApi<{ tables: string[] }>(`/config/connections/${selected.connectionId}/tables`)
      .then((r) => setTables(r.tables ?? []))
      .catch(() => setTables([]))
  }, [selected?.connectionId, selected?.acquisitionType])

  useEffect(() => {
    if (!selected?.connectionId || !selected?.tableName) {
      setColumns([])
      return
    }
    const enc = encodeURIComponent(selected.tableName)
    fetchApi<{ columns: string[] }>(`/config/connections/${selected.connectionId}/tables/${enc}/columns`)
      .then((r) => setColumns(r.columns ?? []))
      .catch(() => setColumns([]))
  }, [selected?.connectionId, selected?.tableName])

  return (
    <>
      <Typography variant="h5" gutterBottom>
        Datenkanäle
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Kanäle für die Datengewinnung. Kanäle mit Namenssuffix „_batterie“ werden ausgeblendet und
        zeigen ihren Wert als Batterie-Symbol beim zugehörigen Kanal an.
      </Typography>
      <Snackbar open={!!error} onClose={() => setError('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" onClose={() => setError('')} sx={{ width: '100%' }}>{error}</Alert>
      </Snackbar>
      <Box
        sx={{
          display: 'flex',
          gap: 2,
          flexWrap: 'nowrap',
          alignItems: 'stretch',
          height: 'calc(100vh - 220px)',
          overflow: 'hidden',
        }}
      >
        <Card className="config-container" sx={{ minWidth: 280, maxWidth: 340, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden', p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1, flexShrink: 0 }}>
              <Typography variant="subtitle2">Kanäle</Typography>
              <Tooltip title="Kanal hinzufügen">
                <IconButton size="small" onClick={addChannel} aria-label="Hinzufügen">
                  <AddIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            <List dense disablePadding>
              {visibleChannels.map((c) => {
                const batteryCh = batteryChannelFor(c.name)
                const batteryVal = batteryCh ? batteryValues[batteryCh.id] ?? null : null
                const avgTemp = avgTemps[c.id] ?? null
                const avgStr = avgTemp != null ? `Ø ${avgTemp.toFixed(1)} °C` : '—'
                return (
                  <ListItemButton
                    key={c.id}
                    selected={selectedId === c.id}
                    onClick={() => setSelectedId(c.id)}
                    sx={{ borderRadius: 1, mb: 0.5 }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', minWidth: 0 }}>
                      <StatusDot status={statusFromTimestamp(lastTimestamps[c.id] ?? null)} />
                      <Box sx={{ width: BATTERY_ICON_WIDTH, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
                        {batteryCh ? (
                          <BatteryIcon
                            value={batteryVal}
                            onClick={() => setSelectedId(batteryCh.id)}
                          />
                        ) : null}
                      </Box>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', minWidth: 0, gap: 1 }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name || '(unbenannt)'}</span>
                            <Typography component="span" variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                              {avgStr}
                            </Typography>
                          </Box>
                        }
                        primaryTypographyProps={{ noWrap: false }}
                      />
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation()
                          removeChannel(c.id)
                        }}
                        aria-label="Löschen"
                        sx={{ flexShrink: 0 }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </ListItemButton>
                )
              })}
              {visibleChannels.length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                  Keine Kanäle. Klicken Sie + um einen hinzuzufügen.
                </Typography>
              )}
            </List>
            </Box>
          </CardContent>
        </Card>

        <Card className="config-container" sx={{ flex: 1, minWidth: 340, maxWidth: 480, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <CardContent sx={{ overflowY: 'auto', minHeight: 0 }}>
            {selected ? (
              <>
                <TextField
                  fullWidth
                  label="Individueller Name"
                  value={selected.name}
                  onChange={(e) => updateChannel(selected.id, { name: e.target.value })}
                  placeholder="z.B. Temperatur_Lager (Suffix _batterie für Batterie-Anzeige)"
                  sx={{ mb: 2 }}
                />
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Datenbankverbindung</InputLabel>
                  <Select
                    value={selected.connectionId}
                    label="Datenbankverbindung"
                    onChange={(e) =>
                      updateChannel(selected.id, {
                        connectionId: e.target.value,
                        tableName: undefined,
                        timestampColumn: undefined,
                        valueColumn: undefined,
                      })
                    }
                  >
                    {connections.map((conn) => (
                      <MenuItem key={conn.id} value={conn.id}>
                        {conn.name || conn.id}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Art der Datengewinnung</InputLabel>
                  <Select
                    value={selected.acquisitionType}
                    label="Art der Datengewinnung"
                    onChange={(e) =>
                      updateChannel(selected.id, {
                        acquisitionType: e.target.value as AcquisitionType,
                        tableName: undefined,
                        timestampColumn: undefined,
                        valueColumn: undefined,
                      })
                    }
                  >
                    {ACQUISITION_OPTIONS.map((opt) => (
                      <MenuItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {selected.acquisitionType === 'table_per_channel' && (
                  <>
                    <FormControl fullWidth sx={{ mb: 1.5 }}>
                      <InputLabel>Tabelle</InputLabel>
                      <Select
                        value={selected.tableName ?? ''}
                        label="Tabelle"
                        onChange={(e) =>
                          updateChannel(selected.id, {
                            tableName: e.target.value || undefined,
                            timestampColumn: undefined,
                            valueColumn: undefined,
                          })
                        }
                      >
                        {tables.map((t) => (
                          <MenuItem key={t} value={t}>
                            {t}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    {selected.tableName && (
                      <>
                        <FormControl fullWidth sx={{ mb: 1.5 }}>
                          <InputLabel>Spalte Zeitstempel</InputLabel>
                          <Select
                            value={selected.timestampColumn ?? ''}
                            label="Spalte Zeitstempel"
                            onChange={(e) =>
                              updateChannel(selected.id, { timestampColumn: e.target.value || undefined })
                            }
                          >
                            {columns.map((col) => (
                              <MenuItem key={col} value={col}>
                                {col}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                        <FormControl fullWidth sx={{ mb: 2 }}>
                          <InputLabel>Spalte Wert</InputLabel>
                          <Select
                            value={selected.valueColumn ?? ''}
                            label="Spalte Wert"
                            onChange={(e) =>
                              updateChannel(selected.id, { valueColumn: e.target.value || undefined })
                            }
                          >
                            {columns.map((col) => (
                              <MenuItem key={col} value={col}>
                                {col}
                              </MenuItem>
                            ))}
                          </Select>
                        </FormControl>
                      </>
                    )}
                  </>
                )}

                {(selected.acquisitionType === 'single_row_per_channel' ||
                  selected.acquisitionType === 'document_per_channel') && (
                  <Typography variant="body2" color="text.secondary">
                    Diese Art der Datengewinnung wird später konfigurierbar.
                  </Typography>
                )}
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Wählen Sie einen Kanal oder fügen Sie einen neuen hinzu.
              </Typography>
            )}
          </CardContent>
        </Card>

        <Card className="config-container" sx={{ minWidth: 280, maxWidth: 400, display: 'flex', flexDirection: 'column', overflow: 'hidden', alignSelf: 'stretch', flex: 1, minHeight: 0 }}>
          <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden', p: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 1, flexShrink: 0 }}>Daten</Typography>
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
              {recentData.length > 0 ? (
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>Zeit</TableCell>
                      <TableCell align="right">Wert</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recentData.map((row, i) => (
                      <TableRow key={i}>
                        <TableCell sx={{ fontSize: '0.75rem' }}>
                          {row.timestamp ? new Date(row.timestamp).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'medium' }) : '—'}
                        </TableCell>
                        <TableCell align="right" sx={{ fontSize: '0.75rem' }}>{row.value}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : selectedId ? (
                <Typography variant="body2" color="text.secondary">
                  Keine Daten oder Kanal noch nicht vollständig konfiguriert.
                </Typography>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Kanal auswählen für Datenvorschau.
                </Typography>
              )}
            </Box>
          </CardContent>
        </Card>
      </Box>
    </>
  )
}
