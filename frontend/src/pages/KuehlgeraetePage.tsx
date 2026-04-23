import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import {
  Box,
  TextField,
  Button,
  ToggleButton,
  ToggleButtonGroup,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Collapse,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  InputAdornment,
  Autocomplete,
  Tooltip,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import SearchIcon from '@mui/icons-material/Search'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import Battery0BarIcon from '@mui/icons-material/Battery0Bar'
import Battery1BarIcon from '@mui/icons-material/Battery1Bar'
import Battery2BarIcon from '@mui/icons-material/Battery2Bar'
import Battery3BarIcon from '@mui/icons-material/Battery3Bar'
import Battery4BarIcon from '@mui/icons-material/Battery4Bar'
import Battery5BarIcon from '@mui/icons-material/Battery5Bar'
import BatteryFullIcon from '@mui/icons-material/BatteryFull'
import PageLayout from '../components/PageLayout'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchApi } from '../api/client'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { DatePicker } from '@mui/x-date-pickers/DatePicker'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import dayjs from 'dayjs'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'

export interface Kuehlgeraet {
  id: string
  bezeichnung: string
  standort: string
  channelId: string | null
  aktDurchschnitt: number | null
  sollTemp: number
  warnTemp: number
  alarmTemp: number
  tempOffset: number
}

interface DataChannel {
  id: string
  name: string
  type?: 'temperature' | 'other'
  offset?: number
  batteryValue?: number | null
  aktDurchschnitt?: number | null
}

function formatChartTime(iso: string): string {
  try {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}$/.test(iso)) {
      const hour = iso.slice(11, 13)
      return `${hour.padStart(2, '0')}:00`
    }
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    if (iso.includes('T')) {
      return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }
    return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })
  } catch {
    return iso
  }
}

const CHART_COLOR = '#1565c0'

function formatDateForInput(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function aggregateHourly(rows: { timestamp: string; value: number }[]): { timestamp: string; value: number }[] {
  if (rows.length === 0) return []
  const buckets = new Map<string, number[]>()
  for (const r of rows) {
    const d = new Date(r.timestamp)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const h = String(d.getHours()).padStart(2, '0')
    const key = `${y}-${m}-${day}T${h}`
    const arr = buckets.get(key) ?? []
    arr.push(r.value)
    buckets.set(key, arr)
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, vals]) => ({
      timestamp: key,
      value: vals.reduce((s, v) => s + v, 0) / vals.length,
    }))
}

function TemperatureChart({ channelId, sollTemp }: { channelId: string | null; sollTemp?: number }) {
  const today = formatDateForInput(new Date())
  const [selectedDate, setSelectedDate] = useState(today)
  const [resolution, setResolution] = useState<'roh' | 'stunde'>('stunde')

  const { data, isLoading } = useQuery({
    queryKey: ['temperatures', 'channels', channelId, 'daily', selectedDate, 'raw'],
    queryFn: async () => {
      if (!channelId) return { rawData: [] as { timestamp: string; value: number }[] }
      try {
        return await fetchApi<{ rawData: { timestamp: string; value: number }[] }>(
          `/temperatures/channels/${channelId}/daily/${selectedDate}/raw`
        )
      } catch {
        return { rawData: [] as { timestamp: string; value: number }[] }
      }
    },
    enabled: !!channelId && !!selectedDate,
  })

  const rows = data?.rawData ?? []
  const sorted = useMemo(
    () => [...rows].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()),
    [rows]
  )
  const aggregated = resolution === 'stunde' ? aggregateHourly(sorted) : sorted
  const chartData = aggregated.map((r) => ({
    time: formatChartTime(r.timestamp),
    timestamp: r.timestamp,
    temp: r.value,
  }))

  if (!channelId) {
    return (
      <Typography variant="body2" color="text.secondary">
        Kein Datenkanal zugeordnet.
      </Typography>
    )
  }

  const controls = (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        mb: 1,
        flexWrap: 'wrap',
        contain: 'layout',
      }}
    >
      <Box sx={{ flexShrink: 0 }}>
        <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="de">
          <DatePicker
            label="Datum"
            value={dayjs(selectedDate)}
            onChange={(v) => setSelectedDate(v ? v.format('YYYY-MM-DD') : today)}
            slotProps={{ textField: { size: 'small', sx: { width: 160 } } }}
          />
        </LocalizationProvider>
      </Box>
      <Box sx={{ flexShrink: 0 }}>
        <ToggleButtonGroup
        value={resolution}
        exclusive
        onChange={(_, v) => v != null && setResolution(v)}
        size="small"
      >
        <ToggleButton value="roh">Rohdaten</ToggleButton>
        <ToggleButton value="stunde">Stunden</ToggleButton>
      </ToggleButtonGroup>
      </Box>
    </Box>
  )

  return (
    <Box sx={{ width: '100%', bgcolor: 'transparent' }}>
      {controls}
      <Box sx={{ width: '100%', minWidth: 300, height: 240, minHeight: 240, bgcolor: 'transparent' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 240 }}>
            <Typography variant="body2" color="text.secondary">
              Lade Daten…
            </Typography>
          </Box>
        ) : chartData.length === 0 ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 240 }}>
            <Typography variant="body2" color="text.secondary">
              Keine Temperaturdaten für diesen Tag.
            </Typography>
          </Box>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.6} />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} stroke="#666" />
              <YAxis dataKey="temp" unit=" °C" tick={{ fontSize: 11 }} stroke="#666" />
              {sollTemp != null && (
                <ReferenceLine
                  y={sollTemp}
                  stroke="#2e7d32"
                  strokeOpacity={0.7}
                  strokeDasharray="4 4"
                  label={{ value: 'SOLL', fill: '#2e7d32', fontSize: 10 }}
                />
              )}
              <RechartsTooltip
                formatter={(v) => [v != null ? `${Number(v).toFixed(1)} °C` : '', 'Temperatur']}
                labelFormatter={(label) => `Zeit: ${String(label ?? '')}`}
              />
              <Line
                type="monotone"
                dataKey="temp"
                stroke={CHART_COLOR}
                strokeWidth={2.5}
                dot={{ r: 2, fill: CHART_COLOR }}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Box>
    </Box>
  )
}

function BatteryIcon({ value }: { value: number | null }) {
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
  const color = pct <= 20 ? 'error.main' : pct <= 40 ? 'warning.main' : 'success.main'
  return (
    <Tooltip title={value != null ? `${Math.round(pct)} %` : 'Kein Batteriestatus'}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', color }}>{icon}</Box>
    </Tooltip>
  )
}

export default function KuehlgeraetePage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingGeraet, setEditingGeraet] = useState<Kuehlgeraet | null>(null)
  const [deleteConfirmGeraet, setDeleteConfirmGeraet] = useState<Kuehlgeraet | null>(null)

  const { data: geraeteData, isLoading } = useQuery({
    queryKey: ['temperatures', 'geraete'],
    queryFn: () => fetchApi<{ geraete: Kuehlgeraet[] }>('/temperatures/geraete'),
  })
  const geraete = geraeteData?.geraete ?? []

  const { data: channelsData } = useQuery({
    queryKey: ['temperatures', 'channels'],
    queryFn: () => fetchApi<{ channels: DataChannel[] }>('/temperatures/channels'),
  })
  const channels = channelsData?.channels ?? []

  const createMutation = useMutation({
    mutationFn: (data: Omit<Kuehlgeraet, 'id'>) =>
      fetchApi<Kuehlgeraet>('/temperatures/geraete', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['temperatures', 'geraete'] })
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Omit<Kuehlgeraet, 'id'> }) =>
      fetchApi<Kuehlgeraet>(`/temperatures/geraete/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['temperatures', 'geraete'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetchApi(`/temperatures/geraete/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['temperatures', 'geraete'] })
    },
  })

  const channelOffsetMutation = useMutation({
    mutationFn: ({ channelId, offset }: { channelId: string; offset: number }) =>
      fetchApi<{ offset: number }>(`/temperatures/channels/${channelId}`, {
        method: 'PUT',
        body: JSON.stringify({ offset }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['temperatures', 'channels'] })
    },
  })

  const handleChannelOffsetSave = useCallback(
    async (channelId: string, offset: number) => {
      await channelOffsetMutation.mutateAsync({ channelId, offset })
    },
    [channelOffsetMutation]
  )

  const standorte = useMemo(() => {
    const set = new Set(geraete.map((g) => g.standort).filter(Boolean))
    return Array.from(set).sort()
  }, [geraete])

  const filteredGeraete = useMemo(() => {
    if (!filter.trim()) return geraete
    const q = filter.toLowerCase()
    return geraete.filter(
      (g) =>
        g.bezeichnung.toLowerCase().includes(q) ||
        g.standort.toLowerCase().includes(q)
    )
  }, [geraete, filter])

  const tempChannels = useMemo(
    () => channels.filter((c) => c.type === 'temperature'),
    [channels]
  )
  const usedChannelIds = useMemo(
    () => new Set(geraete.filter((g) => g.channelId).map((g) => g.channelId!)),
    [geraete]
  )
  const hasFreeTempChannel = useMemo(
    () => tempChannels.some((c) => !usedChannelIds.has(c.id)),
    [tempChannels, usedChannelIds]
  )

  const handleExpand = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id))
  }, [])

  const handleRowDoubleClick = useCallback((geraet: Kuehlgeraet) => {
    setEditingGeraet(geraet)
    setModalOpen(true)
  }, [])

  const handleAddNew = useCallback(() => {
    setEditingGeraet(null)
    setModalOpen(true)
  }, [])

  const handleEdit = useCallback((e: React.MouseEvent, geraet: Kuehlgeraet) => {
    e.stopPropagation()
    setEditingGeraet(geraet)
    setModalOpen(true)
  }, [])

  const handleDelete = useCallback((e: React.MouseEvent, geraet: Kuehlgeraet) => {
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).blur()
    setDeleteConfirmGeraet(geraet)
  }, [])

  const handleDeleteConfirm = useCallback(() => {
    if (!deleteConfirmGeraet) return
    const id = deleteConfirmGeraet.id
    if (expandedId === id) setExpandedId(null)
    setDeleteConfirmGeraet(null)
    deleteMutation.mutate(id)
  }, [deleteConfirmGeraet, expandedId, deleteMutation])

  const handleDeleteCancel = useCallback(() => {
    setDeleteConfirmGeraet(null)
  }, [])

  const handleModalClose = useCallback(() => {
    setModalOpen(false)
    setEditingGeraet(null)
  }, [])

  const handleModalSave = useCallback(
    (data: Omit<Kuehlgeraet, 'id'>) => {
      if (editingGeraet) {
        updateMutation.mutate({ id: editingGeraet.id, data })
      } else {
        createMutation.mutate(data)
      }
      handleModalClose()
    },
    [editingGeraet, createMutation, updateMutation, handleModalClose]
  )

  return (
    <PageLayout
      title="Kühlgeräte"
      description="Verwaltung und Überwachung der Kühlgeräte."
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField
            placeholder="Volltext-Suche…"
            size="small"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            sx={{ minWidth: 240 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" color="action" />
                </InputAdornment>
              ),
            }}
          />
          {hasFreeTempChannel && (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddNew}
              size="medium"
            >
              Neues Kühlgerät
            </Button>
          )}
        </Box>

        <TableContainer sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" sx={{ width: 48 }} />
                <TableCell sx={{ fontWeight: 600 }}>Gerätebezeichnung</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Standort</TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="center" width={40}>
                  Batterie
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  Akt. Ø
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  SOLL-Temp.
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  Warn-Temp.
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  Alarm-Temp.
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="center" width={100}>
                  Aktionen
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={9} align="center" sx={{ py: 3 }}>
                    Laden…
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                filteredGeraete.map((geraet) => (
                <React.Fragment key={geraet.id}>
                  <TableRow
                    hover
                    sx={{
                      cursor: 'pointer',
                      '&:hover': { bgcolor: 'action.hover' },
                    }}
                    onDoubleClick={() => handleRowDoubleClick(geraet)}
                  >
                    <TableCell padding="checkbox">
                      <IconButton
                        size="small"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleExpand(geraet.id)
                        }}
                        aria-label={expandedId === geraet.id ? 'Einklappen' : 'Aufklappen'}
                      >
                        {expandedId === geraet.id ? (
                          <ExpandLessIcon fontSize="small" />
                        ) : (
                          <ExpandMoreIcon fontSize="small" />
                        )}
                      </IconButton>
                    </TableCell>
                    <TableCell>{geraet.bezeichnung}</TableCell>
                    <TableCell>{geraet.standort}</TableCell>
                    <TableCell align="center">
                      {(() => {
                        const ch = geraet.channelId
                          ? channels.find((c) => c.id === geraet.channelId)
                          : null
                        return ch?.batteryValue != null ? (
                          <BatteryIcon value={ch.batteryValue} />
                        ) : (
                          '–'
                        )
                      })()}
                    </TableCell>
                    <TableCell align="right">
                      {geraet.aktDurchschnitt != null
                        ? `${geraet.aktDurchschnitt.toFixed(1)} °C`
                        : '–'}
                    </TableCell>
                    <TableCell align="right">{geraet.sollTemp} °C</TableCell>
                    <TableCell align="right">{geraet.warnTemp} °C</TableCell>
                    <TableCell align="right">{geraet.alarmTemp} °C</TableCell>
                    <TableCell align="center" onClick={(e) => e.stopPropagation()}>
                      <IconButton
                        size="small"
                        onClick={(e) => handleEdit(e, geraet)}
                        aria-label="Bearbeiten"
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        onClick={(e) => handleDelete(e, geraet)}
                        aria-label="Löschen"
                        color="error"
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={9} sx={{ py: 0, borderBottom: 0, verticalAlign: 'top' }}>
                      <Collapse in={expandedId === geraet.id} timeout="auto" unmountOnExit>
                        <Box
                          sx={{
                            py: 2,
                            px: 2,
                            bgcolor: 'action.hover',
                            borderRadius: '0 0 8px 8px',
                            border: '1px solid',
                            borderColor: 'divider',
                          }}
                        >
                          <TemperatureChart channelId={geraet.channelId} sollTemp={geraet.sollTemp} />
                        </Box>
                      </Collapse>
                    </TableCell>
                  </TableRow>
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        {filteredGeraete.length === 0 && !isLoading && (
          <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            {filter ? 'Keine Treffer.' : 'Noch keine Kühlgeräte angelegt.'}
          </Typography>
        )}
      </Box>

      <Dialog
        open={!!deleteConfirmGeraet}
        onClose={handleDeleteCancel}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id="delete-dialog-title">Kühlgerät löschen</DialogTitle>
        <DialogContent>
          <Typography>
            Kühlgerät „{deleteConfirmGeraet?.bezeichnung}“ wirklich löschen?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleDeleteCancel} autoFocus>
            Abbrechen
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleDeleteConfirm}
          >
            Löschen
          </Button>
        </DialogActions>
      </Dialog>

      <KuehlgeraetModal
        open={modalOpen}
        geraet={editingGeraet}
        geraete={geraete}
        standorte={standorte}
        channels={channels}
        onClose={handleModalClose}
        onSave={handleModalSave}
        onChannelOffsetSave={handleChannelOffsetSave}
      />
    </PageLayout>
  )
}

interface KuehlgeraetModalProps {
  open: boolean
  geraet: Kuehlgeraet | null
  geraete: Kuehlgeraet[]
  standorte: string[]
  channels: DataChannel[]
  onClose: () => void
  onSave: (data: Omit<Kuehlgeraet, 'id'>) => void
  onChannelOffsetSave?: (channelId: string, offset: number) => Promise<void>
}

function TempNumberField({
  label,
  value,
  step,
  onChange,
  sx,
}: {
  label: string
  value: number
  step: number
  onChange: (v: number) => void
  sx?: object
}) {
  const [internalValue, setInternalValue] = useState(String(value))
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    if (!isFocused) setInternalValue(String(value))
  }, [value, isFocused])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setInternalValue(raw)
    if (raw === '' || raw === '-') {
      onChange(0)
      return
    }
    const n = Number(raw)
    if (!Number.isNaN(n)) onChange(n)
  }

  const handleFocus = () => {
    setIsFocused(true)
    setInternalValue(String(value))
  }

  const handleBlur = () => {
    setIsFocused(false)
    setInternalValue(String(value))
  }

  const applyStep = (direction: 1 | -1) => {
    const newVal = Math.round((value + direction * step) / step) * step
    onChange(newVal)
    setInternalValue(String(newVal))
  }

  const containerRef = useRef<HTMLDivElement>(null)
  const isFocusedRef = useRef(isFocused)
  isFocusedRef.current = isFocused
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handler = (e: WheelEvent) => {
      if (!isFocusedRef.current) return
      e.preventDefault()
      applyStep(e.deltaY < 0 ? 1 : -1)
    }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [value, step, onChange])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      applyStep(1)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      applyStep(-1)
    }
  }

  return (
    <Box ref={containerRef} sx={sx}>
      <TextField
        label={label}
        type="text"
        inputMode="decimal"
        value={isFocused ? internalValue : `${value} °C`}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        inputProps={{ inputMode: 'decimal' }}
        InputLabelProps={{ shrink: true }}
        fullWidth
      />
    </Box>
  )
}

function KuehlgeraetModal({ open, geraet, geraete, standorte, channels, onClose, onSave, onChannelOffsetSave }: KuehlgeraetModalProps) {
  const [bezeichnung, setBezeichnung] = useState('')
  const [standort, setStandort] = useState('')
  const [channelId, setChannelId] = useState<string | null>(null)
  const [sollTemp, setSollTemp] = useState(5)
  const [warnTemp, setWarnTemp] = useState(9)
  const [alarmTemp, setAlarmTemp] = useState(13)

  const selectedChannel = channels.find((c) => c.id === channelId) ?? null
  const [channelOffsetLocal, setChannelOffsetLocal] = useState(0)
  const isTempChannel = selectedChannel?.type === 'temperature'

  const usedChannelIds = useMemo(
    () => new Set(geraete.filter((g) => g.channelId).map((g) => g.channelId!)),
    [geraete]
  )
  const availableChannels = useMemo(
    () =>
      channels.filter(
        (c) => !usedChannelIds.has(c.id) || c.id === geraet?.channelId
      ),
    [channels, usedChannelIds, geraet?.channelId]
  )

  useEffect(() => {
    if (selectedChannel) {
      setChannelOffsetLocal(selectedChannel.offset ?? 0)
    }
  }, [selectedChannel?.id, selectedChannel?.offset])

  useEffect(() => {
    if (!geraet && selectedChannel) {
      setBezeichnung(selectedChannel.name)
    }
  }, [geraet, selectedChannel?.id, selectedChannel?.name])

  const { data: channelAvg } = useQuery({
    queryKey: ['temperatures', 'channels', channelId, 'avg'],
    queryFn: () =>
      channelId
        ? fetchApi<{ avg: number | null }>(`/temperatures/channels/${channelId}/avg-last-5-days`)
        : Promise.resolve({ avg: null }),
    enabled: !!channelId,
  })

  const { data: channelBattery } = useQuery({
    queryKey: ['temperatures', 'channels', channelId, 'battery'],
    queryFn: () =>
      channelId
        ? fetchApi<{ value: number | null }>(`/temperatures/channels/${channelId}/battery-value`)
        : Promise.resolve({ value: null }),
    enabled: !!channelId,
  })

  const avgTemp = selectedChannel?.aktDurchschnitt ?? channelAvg?.avg ?? null
  useEffect(() => {
    if (!geraet && avgTemp != null) {
      const v = Math.round(avgTemp * 2) / 2
      setSollTemp(v)
      setWarnTemp(v + 4)
      setAlarmTemp(v + 8)
    }
  }, [geraet, avgTemp])

  const isEdit = !!geraet

  const handleOpen = () => {
    if (geraet) {
      setBezeichnung(geraet.bezeichnung)
      setStandort(geraet.standort)
      setChannelId(geraet.channelId)
      setSollTemp(geraet.sollTemp)
      setWarnTemp(geraet.warnTemp)
      setAlarmTemp(geraet.alarmTemp)
    } else {
      setBezeichnung('')
      setStandort('')
      setChannelId(null)
      setSollTemp(5)
      setWarnTemp(9)
      setAlarmTemp(13)
    }
  }

  useEffect(() => {
    if (open) handleOpen()
  }, [open, geraet?.id])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      bezeichnung: bezeichnung.trim(),
      standort: standort.trim(),
      channelId,
      aktDurchschnitt: channelAvg?.avg ?? null,
      sollTemp,
      warnTemp,
      alarmTemp,
      tempOffset: 0,
    })
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth TransitionProps={{ onEntered: handleOpen }}>
      <form onSubmit={handleSubmit}>
        <DialogTitle>{isEdit ? 'Kühlgerät bearbeiten' : 'Neues Kühlgerät'}</DialogTitle>
        <DialogContent sx={{ pt: 3, overflow: 'visible' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <Box sx={{ flex: '0 1 50%', minWidth: 160 }}>
                {availableChannels.length > 0 ? (
                  <Autocomplete
                    options={availableChannels}
                    value={selectedChannel}
                    onChange={(_, v) => setChannelId(v?.id ?? null)}
                    getOptionLabel={(o) => (typeof o === 'string' ? o : o.name)}
                    filterOptions={(opts, { inputValue }) =>
                      opts.filter((o) =>
                        o.name.toLowerCase().includes((inputValue || '').toLowerCase())
                      )
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Datenkanal"
                        InputLabelProps={{ shrink: true }}
                      />
                    )}
                  />
                ) : (
                  <TextField
                    label="Datenkanal"
                    value=""
                    disabled
                    fullWidth
                    helperText={
                      channels.length === 0
                        ? 'Keine Datenkanäle konfiguriert.'
                        : 'Alle Kanäle sind bereits einem Gerät zugeordnet.'
                    }
                    InputLabelProps={{ shrink: true }}
                  />
                )}
              </Box>
              {channelId && (
                <Box sx={{ flex: 1, minWidth: 0, display: 'flex', gap: 2 }}>
                  <TextField
                    label="Ø"
                    value={
                      selectedChannel?.aktDurchschnitt != null
                        ? selectedChannel.aktDurchschnitt.toFixed(1)
                        : channelAvg?.avg != null
                          ? channelAvg.avg
                          : ''
                    }
                    InputProps={{
                      readOnly: true,
                      endAdornment: <InputAdornment position="end">°C</InputAdornment>,
                    }}
                    InputLabelProps={{ shrink: true }}
                    sx={{ flex: 1 }}
                  />
                  {(selectedChannel?.batteryValue != null || channelBattery?.value != null) && (
                    <TextField
                      label="Batterie"
                      value={
                        selectedChannel?.batteryValue != null
                          ? selectedChannel.batteryValue
                          : channelBattery?.value ?? ''
                      }
                      InputProps={{
                        readOnly: true,
                        endAdornment: <InputAdornment position="end">%</InputAdornment>,
                      }}
                      InputLabelProps={{ shrink: true }}
                      sx={{ flex: 1 }}
                    />
                  )}
                  {isTempChannel && onChannelOffsetSave && (
                    <TempNumberField
                      label="Offset"
                      value={channelOffsetLocal}
                      step={0.5}
                      onChange={(v) => {
                        setChannelOffsetLocal(v)
                        onChannelOffsetSave(channelId, v)
                      }}
                      sx={{ flex: 1 }}
                    />
                  )}
                </Box>
              )}
            </Box>

            <TextField
              label="Gerätebezeichnung"
              value={bezeichnung}
              onChange={(e) => setBezeichnung(e.target.value)}
              required
              fullWidth
              InputLabelProps={{ shrink: true }}
            />

            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <Box sx={{ flex: '0 1 50%', minWidth: 160 }}>
                {standorte.length > 0 ? (
                  <Autocomplete
                    freeSolo
                    options={standorte}
                    value={standort}
                    onInputChange={(_, v) => setStandort(v)}
                    onChange={(_, v) => setStandort(typeof v === 'string' ? v : (v ?? ''))}
                    filterOptions={(opts, { inputValue }) =>
                      opts.filter((o) =>
                        o.toLowerCase().includes((inputValue || '').toLowerCase())
                      )
                    }
                    renderInput={(params) => (
                      <TextField {...params} label="Standort" InputLabelProps={{ shrink: true }} />
                    )}
                  />
                ) : (
                  <TextField
                    label="Standort"
                    value={standort}
                    onChange={(e) => setStandort(e.target.value)}
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                  />
                )}
              </Box>
              <Box sx={{ flex: '1 1 0', display: 'flex', gap: 2, minWidth: 0 }}>
                <TempNumberField
                  label="SOLL"
                  value={sollTemp}
                  step={0.5}
                  onChange={(v) => {
                    setSollTemp(v)
                    setWarnTemp(v + 4)
                    setAlarmTemp(v + 8)
                  }}
                  sx={{ flex: 1 }}
                />
                <TempNumberField
                  label="WARN"
                  value={warnTemp}
                  step={0.5}
                  onChange={setWarnTemp}
                  sx={{ flex: 1 }}
                />
                <TempNumberField
                  label="ALARM"
                  value={alarmTemp}
                  step={0.5}
                  onChange={setAlarmTemp}
                  sx={{ flex: 1 }}
                />
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose}>Abbrechen</Button>
          <Button type="submit" variant="contained">
            {isEdit ? 'Speichern' : 'Anlegen'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
