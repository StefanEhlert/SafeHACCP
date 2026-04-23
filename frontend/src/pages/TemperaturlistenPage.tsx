import React, { useState, useRef, useCallback } from 'react'
import {
  Box,
  Typography,
  FormControl,
  InputAdornment,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  Tooltip,
  Button,
  Snackbar,
  CircularProgress,
  IconButton,
  Collapse,
  Popover,
} from '@mui/material'
import Battery0BarIcon from '@mui/icons-material/Battery0Bar'
import Battery1BarIcon from '@mui/icons-material/Battery1Bar'
import Battery2BarIcon from '@mui/icons-material/Battery2Bar'
import Battery3BarIcon from '@mui/icons-material/Battery3Bar'
import Battery4BarIcon from '@mui/icons-material/Battery4Bar'
import Battery5BarIcon from '@mui/icons-material/Battery5Bar'
import BatteryFullIcon from '@mui/icons-material/BatteryFull'
import DeleteIcon from '@mui/icons-material/Delete'
import CleaningServicesIcon from '@mui/icons-material/CleaningServices'
import PageLayout from '../components/PageLayout'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchApi, getToken } from '../api/client'

interface Kuehlgeraet {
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
  batteryValue?: number | null
}

interface ChannelDailyDoc {
  channelId: string
  date: string
  lastTimestamp: string | null
  battery: number | null
  mp1: number | null
  mp2: number | null
  mp3: number | null
  mp4: number | null
  mp5: number | null
  mp6: number | null
  mp7: number | null
  mp8: number | null
  comment: string
  reinigung: string | null
}

function formatDateDE(dateStr: string): string {
  const [y, m, d] = dateStr.split('-')
  return `${d}.${m}.${y}`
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
    <Tooltip title={value != null ? `${Math.round(pct)} %` : '—'}>
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          minWidth: 24,
          height: 24,
          color,
        }}
      >
        {icon}
      </Box>
    </Tooltip>
  )
}

const MONAT_NAMEN = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'
]

const COMMENT_HOVER_DELAY_MS = 800
const COMMENT_CLOSE_COOLDOWN_MS = 500

const REINIGUNG_OPTIONS = [
  { value: 'MHD-Kontrolle', label: 'MHD-Kontrolle' },
  { value: 'Gereinigt', label: 'Gereinigt' },
  { value: 'Desinfiziert', label: 'Desinfiziert' },
  { value: 'Generalreinigung', label: 'Generalreinigung' },
] as const

function reinigungToAbbr(v: string | null | undefined): string {
  if (!v) return ''
  switch (v) {
    case 'MHD-Kontrolle': return 'MHD'
    case 'Gereinigt': return 'RNG'
    case 'Desinfiziert': return 'DES'
    case 'Generalreinigung': return 'GNR'
    default: return v
  }
}

function CommentEditField({
  value,
  onChange,
  onClose,
  saving,
}: {
  value: string
  onChange: (v: string) => void
  onClose: (overrideValue?: string) => void
  saving: boolean
}) {
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onClose()
    }
  }

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation()
    onClose('')
  }

  return (
    <TextField
      inputRef={inputRef}
      size="small"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => onClose()}
      onKeyDown={handleKeyDown}
      placeholder="Kommentar eingeben…"
      disabled={saving}
      sx={{ p: 1, minWidth: 220, '& fieldset': { borderColor: 'divider' } }}
      inputProps={{ maxLength: 200 }}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
              size="small"
              onClick={handleDelete}
              onMouseDown={(e) => e.preventDefault()}
              disabled={saving}
              aria-label="Kommentar löschen"
              sx={{ color: 'action.active', p: 0.25 }}
            >
              <DeleteIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  )
}

function ReinigungEditField({
  value,
  onChange,
  onClose,
  saving,
}: {
  value: string | null
  onChange: (v: string | null) => void
  onClose: (overrideValue?: string | null) => void
  saving: boolean
}) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onClose()
    }
  }

  const handleChange = (e: { target: { value: string } }) => {
    const v = e.target.value === '' ? null : e.target.value
    onChange(v)
    onClose(v)
  }

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation()
    onClose(null)
  }

  return (
    <TextField
      select
      size="small"
      value={value ?? ''}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      disabled={saving}
      autoFocus
      placeholder="Reinigung wählen"
      sx={{ p: 1, minWidth: 200, '& fieldset': { borderColor: 'divider' } }}
      inputProps={{ 'aria-label': 'Reinigung' }}
      SelectProps={{
        IconComponent: () => null,
      }}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
                size="small"
                onClick={handleDelete}
                onMouseDown={(e) => e.preventDefault()}
                disabled={saving}
                aria-label="Reinigung löschen"
                sx={{ color: 'action.active', p: 0.25 }}
              >
                <DeleteIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </InputAdornment>
          ),
      }}
    >
      <MenuItem value="">
        <em>Keine</em>
      </MenuItem>
      {REINIGUNG_OPTIONS.map((opt) => (
        <MenuItem key={opt.value} value={opt.value}>
          {opt.label}
        </MenuItem>
      ))}
    </TextField>
  )
}

function DailyDataTable({
  channelId,
  vonDate,
  bisDate,
  sollTemp,
}: {
  channelId: string
  vonDate: string
  bisDate: string
  sollTemp: number
}) {
  const queryClient = useQueryClient()
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reinigungHoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const commentBlockHoverRef = useRef(false)
  const commentLastCloseTimeRef = useRef(0)
  const reinigungBlockHoverRef = useRef(false)
  const reinigungLastCloseTimeRef = useRef(0)
  const [commentEdit, setCommentEdit] = useState<{
    date: string
    anchorPosition: { top: number; left: number }
    value: string
    originalValue: string
  } | null>(null)
  const [reinigungEdit, setReinigungEdit] = useState<{
    date: string
    anchorPosition: { top: number; left: number }
    value: string | null
    originalValue: string | null
  } | null>(null)

  const updateMutation = useMutation({
    mutationFn: ({
      date,
      comment,
    }: {
      date: string
      comment: string
    }) =>
      fetchApi(`/temperatures/channels/${channelId}/daily/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ comment }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['temperatures', 'channels', channelId, 'daily', vonDate, bisDate] })
    },
  })

  const reinigungMutation = useMutation({
    mutationFn: ({
      date,
      reinigung,
    }: {
      date: string
      reinigung: string | null
    }) =>
      fetchApi(`/temperatures/channels/${channelId}/daily/${date}`, {
        method: 'PUT',
        body: JSON.stringify({ reinigung }),
      }),
    onMutate: async ({ date, reinigung }) => {
      await queryClient.cancelQueries({ queryKey: ['temperatures', 'channels', channelId, 'daily', vonDate, bisDate] })
      const prev = queryClient.getQueryData<{ data: ChannelDailyDoc[] }>(['temperatures', 'channels', channelId, 'daily', vonDate, bisDate])
      if (prev?.data) {
        queryClient.setQueryData(
          ['temperatures', 'channels', channelId, 'daily', vonDate, bisDate],
          {
            data: prev.data.map((d) =>
              d.date === date ? { ...d, reinigung } : d
            ),
          }
        )
      }
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['temperatures', 'channels', channelId, 'daily', vonDate, bisDate], ctx.prev)
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['temperatures', 'channels', channelId, 'daily', vonDate, bisDate] })
    },
  })

  const handleCommentMouseEnter = useCallback(
    (e: React.MouseEvent<HTMLTableCellElement>, doc: ChannelDailyDoc) => {
      if (commentBlockHoverRef.current) return
      if (Date.now() - commentLastCloseTimeRef.current < COMMENT_CLOSE_COOLDOWN_MS) return
      const el = e.currentTarget
      hoverTimerRef.current = setTimeout(() => {
        if (commentBlockHoverRef.current) return
        const rect = el.getBoundingClientRect()
        setCommentEdit({
          date: doc.date,
          anchorPosition: { top: rect.top, left: rect.left },
          value: doc.comment ?? '',
          originalValue: doc.comment ?? '',
        })
      }, COMMENT_HOVER_DELAY_MS)
    },
    []
  )

  const handleCommentMouseLeave = useCallback(() => {
    commentBlockHoverRef.current = false
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const handleCommentValueChange = useCallback((value: string) => {
    setCommentEdit((prev) => (prev ? { ...prev, value } : null))
  }, [])

  const handleCommentPopoverClose = useCallback(
    (overrideValue?: string) => {
      if (commentEdit) {
        const valueToSave = overrideValue !== undefined ? overrideValue : commentEdit.value
        if (valueToSave !== commentEdit.originalValue) {
          updateMutation.mutate({ date: commentEdit.date, comment: valueToSave })
        }
        commentBlockHoverRef.current = true
        commentLastCloseTimeRef.current = Date.now()
        setCommentEdit(null)
      }
    },
    [commentEdit, updateMutation]
  )

  const handleReinigungMouseEnter = useCallback(
    (e: React.MouseEvent<HTMLTableCellElement>, doc: ChannelDailyDoc) => {
      if (reinigungBlockHoverRef.current) return
      if (Date.now() - reinigungLastCloseTimeRef.current < COMMENT_CLOSE_COOLDOWN_MS) return
      const el = e.currentTarget
      reinigungHoverTimerRef.current = setTimeout(() => {
        if (reinigungBlockHoverRef.current) return
        const rect = el.getBoundingClientRect()
        setReinigungEdit({
          date: doc.date,
          anchorPosition: { top: rect.top, left: rect.left },
          value: doc.reinigung ?? null,
          originalValue: doc.reinigung ?? null,
        })
      }, COMMENT_HOVER_DELAY_MS)
    },
    []
  )

  const handleReinigungMouseLeave = useCallback(() => {
    reinigungBlockHoverRef.current = false
    if (reinigungHoverTimerRef.current) {
      clearTimeout(reinigungHoverTimerRef.current)
      reinigungHoverTimerRef.current = null
    }
  }, [])

  const handleReinigungValueChange = useCallback((value: string | null) => {
    setReinigungEdit((prev) => (prev ? { ...prev, value } : null))
  }, [])

  const handleReinigungPopoverClose = useCallback(
    (overrideValue?: string | null) => {
      if (reinigungEdit) {
        const valueToSave = overrideValue !== undefined ? overrideValue : reinigungEdit.value
        if (valueToSave !== reinigungEdit.originalValue) {
          reinigungMutation.mutate({ date: reinigungEdit.date, reinigung: valueToSave })
        }
        reinigungBlockHoverRef.current = true
        reinigungLastCloseTimeRef.current = Date.now()
        setReinigungEdit(null)
      }
    },
    [reinigungEdit, reinigungMutation]
  )

  const { data, isLoading } = useQuery({
    queryKey: ['temperatures', 'channels', channelId, 'daily', vonDate, bisDate],
    queryFn: () =>
      fetchApi<{ data: ChannelDailyDoc[] }>(
        `/temperatures/channels/${channelId}/daily?from=${vonDate}&to=${bisDate}`
      ),
    enabled: !!channelId && !!vonDate && !!bisDate,
  })
  const docs = data?.data ?? []
  return (
    <Table
      size="small"
      sx={{
        '& thead': { bgcolor: 'action.hover' },
        '& thead th': { borderBottom: '1px solid', borderColor: 'divider' },
        '& thead tr:first-of-type th:first-of-type': { borderTopLeftRadius: 6 },
        '& thead tr:first-of-type th:last-of-type': { borderTopRightRadius: 6 },
        '& td': { borderBottom: 'none' },
        '& tbody tr:nth-of-type(odd)': { bgcolor: 'rgba(0, 0, 0, 0.02)' },
      }}
    >
      <TableHead>
        <TableRow>
          <TableCell sx={{ fontWeight: 600, pr: 0.5 }}>Datum</TableCell>
          <TableCell align="center" sx={{ fontWeight: 600, width: 32, minWidth: 32, maxWidth: 32, px: 0.5 }} />
          <TableCell align="right" sx={{ fontWeight: 600, minWidth: 64, pl: 0.5 }}>SOLL</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>1</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>2</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>3</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>4</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>5</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>6</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>7</TableCell>
          <TableCell align="right" sx={{ fontWeight: 600 }}>8</TableCell>
          <TableCell sx={{ fontWeight: 600 }}>Kommentar</TableCell>
          <TableCell sx={{ fontWeight: 600, width: 52, minWidth: 52, maxWidth: 52 }} align="center">
            <Tooltip title="Reinigung">
              <CleaningServicesIcon fontSize="small" sx={{ display: 'block', mx: 'auto' }} />
            </Tooltip>
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {isLoading && (
          <TableRow>
            <TableCell colSpan={13} align="center" sx={{ py: 2 }}>
              Laden…
            </TableCell>
          </TableRow>
        )}
        {!isLoading && docs.length === 0 && (
          <TableRow>
            <TableCell colSpan={13} align="center" sx={{ py: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Keine Tagesdaten im gewählten Zeitraum.
              </Typography>
            </TableCell>
          </TableRow>
        )}
        {!isLoading &&
          docs.map((doc) => (
            <TableRow key={doc.date}>
              <TableCell sx={{ pr: 0.5 }}>{formatDateDE(doc.date)}</TableCell>
              <TableCell align="center" sx={{ width: 32, minWidth: 32, maxWidth: 32, px: 0.5 }}>
                <Box sx={{ display: 'inline-flex', width: 24, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                  <BatteryIcon value={doc.battery} />
                </Box>
              </TableCell>
              <TableCell align="right" sx={{ pl: 0.5 }}>{sollTemp} °C</TableCell>
              {[doc.mp1, doc.mp2, doc.mp3, doc.mp4, doc.mp5, doc.mp6, doc.mp7, doc.mp8].map((v, i) => {
                const diff = v != null ? v - sollTemp : 0
                const color =
                  v == null ? undefined
                  : diff > 2 ? 'error.main'
                  : diff > 1 ? 'warning.main'
                  : undefined
                return (
                  <TableCell key={i} align="right" sx={color ? { color } : undefined}>
                    {v != null ? v.toFixed(1) : ''}
                  </TableCell>
                )
              })}
              <TableCell
                sx={{
                  maxWidth: 120,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  cursor: 'text',
                  position: 'relative',
                }}
                onMouseEnter={(e) => handleCommentMouseEnter(e, doc)}
                onMouseLeave={handleCommentMouseLeave}
              >
                {doc.comment ?? ''}
                <Popover
                  open={commentEdit?.date === doc.date}
                  anchorReference="anchorPosition"
                  anchorPosition={
                    commentEdit?.date === doc.date
                      ? { top: commentEdit.anchorPosition.top, left: commentEdit.anchorPosition.left }
                      : undefined
                  }
                  onClose={() => handleCommentPopoverClose()}
                  anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
                  transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                  disableRestoreFocus
                  slotProps={{
                    paper: { sx: { minWidth: 200 } },
                  }}
                >
                  <CommentEditField
                    value={commentEdit?.date === doc.date ? commentEdit.value : ''}
                    onChange={handleCommentValueChange}
                    onClose={handleCommentPopoverClose}
                    saving={updateMutation.isPending}
                  />
                </Popover>
              </TableCell>
              <TableCell
                align="center"
                sx={{
                  width: 52,
                  minWidth: 52,
                  maxWidth: 52,
                  cursor: 'pointer',
                  position: 'relative',
                }}
                onMouseEnter={(e) => handleReinigungMouseEnter(e, doc)}
                onMouseLeave={handleReinigungMouseLeave}
              >
                {reinigungToAbbr(doc.reinigung)}
                <Popover
                  open={reinigungEdit?.date === doc.date}
                  anchorReference="anchorPosition"
                  anchorPosition={
                    reinigungEdit?.date === doc.date
                      ? { top: reinigungEdit.anchorPosition.top, left: reinigungEdit.anchorPosition.left }
                      : undefined
                  }
                  onClose={() => handleReinigungPopoverClose()}
                  anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
                  transformOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                  disableRestoreFocus
                  slotProps={{
                    paper: { sx: { minWidth: 200 } },
                  }}
                >
                  <ReinigungEditField
                    value={reinigungEdit?.date === doc.date ? reinigungEdit.value : null}
                    onChange={handleReinigungValueChange}
                    onClose={handleReinigungPopoverClose}
                    saving={reinigungMutation.isPending}
                  />
                </Popover>
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  )
}

function formatDateForInput(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getLastDayOfMonth(year: number, month: number): string {
  const d = new Date(year, month, 0)
  return formatDateForInput(d)
}

export default function TemperaturlistenPage() {
  const aktuellesJahr = new Date().getFullYear()

  const [expandedId, setExpandedId] = useState<string | null>(null)

  const [vonMonat, setVonMonat] = useState(1)
  const [bisMonat, setBisMonat] = useState(12)
  const [jahr, setJahr] = useState(aktuellesJahr)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [generating, setGenerating] = useState(false)
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string }>({ open: false, message: '' })

  const vonDate = `${jahr}-${String(vonMonat).padStart(2, '0')}-01`
  const bisDate = getLastDayOfMonth(jahr, bisMonat)

  const { data: geraeteData, isLoading } = useQuery({
    queryKey: ['temperatures', 'geraete'],
    queryFn: () => fetchApi<{ geraete: Kuehlgeraet[] }>('/temperatures/geraete'),
  })
  const { data: channelsData } = useQuery({
    queryKey: ['temperatures', 'channels'],
    queryFn: () => fetchApi<{ channels: DataChannel[] }>('/temperatures/channels'),
  })

  const geraete = geraeteData?.geraete ?? []
  const channels = channelsData?.channels ?? []

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(geraete.map((g) => g.id)))
    } else {
      setSelectedIds(new Set())
    }
  }

  const handleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const allSelected =
    geraete.length > 0 && geraete.every((g) => selectedIds.has(g.id))
  const someSelected = geraete.some((g) => selectedIds.has(g.id))

  const handleGenerieren = async () => {
    if (selectedIds.size === 0) {
      setSnackbar({ open: true, message: 'Bitte mindestens ein Gerät auswählen.' })
      return
    }
    setGenerating(true)
    setSnackbar({ open: false, message: '' })
    try {
      const token = getToken()
      const res = await fetch('/api/temperatures/print-lists', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          geraetIds: Array.from(selectedIds),
          vonMonat,
          bisMonat,
          jahr,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.message || err.error || `HTTP ${res.status}`)
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Temperaturlisten-${jahr}-${vonMonat}-${bisMonat}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setSnackbar({
        open: true,
        message: err instanceof Error ? err.message : 'Fehler beim Generieren der Listen.',
      })
    } finally {
      setGenerating(false)
    }
  }

  return (
    <PageLayout
      title="Temperaturlisten"
      description="Temperaturlisten und Protokolle."
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 2,
            pt: 1,
            pb: 2,
            borderBottom: 1,
            borderColor: 'divider',
            overflow: 'visible',
          }}
        >
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel id="von-monat-label">Von Monat</InputLabel>
            <Select
              labelId="von-monat-label"
              value={vonMonat}
              label="Von Monat"
              onChange={(e) => setVonMonat(Number(e.target.value))}
            >
              {MONAT_NAMEN.map((name, i) => (
                <MenuItem key={i} value={i + 1}>{name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel id="bis-monat-label">Bis Monat</InputLabel>
            <Select
              labelId="bis-monat-label"
              value={bisMonat}
              label="Bis Monat"
              onChange={(e) => setBisMonat(Number(e.target.value))}
            >
              {MONAT_NAMEN.map((name, i) => (
                <MenuItem key={i} value={i + 1}>{name}</MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            label="Jahr"
            size="small"
            type="number"
            value={jahr}
            onChange={(e) => {
              const raw = e.target.value
              if (raw === '') {
                setJahr(aktuellesJahr)
                return
              }
              const n = parseInt(raw, 10)
              if (!Number.isNaN(n) && n >= aktuellesJahr - 9 && n <= aktuellesJahr) {
                setJahr(n)
              }
            }}
            onBlur={() => {
              if (jahr < aktuellesJahr - 9 || jahr > aktuellesJahr) {
                setJahr(aktuellesJahr)
              }
            }}
            inputProps={{
              min: aktuellesJahr - 9,
              max: aktuellesJahr,
              step: 1,
            }}
            InputLabelProps={{ shrink: true }}
            sx={{ minWidth: 90 }}
          />
          <Button
            variant="contained"
            size="medium"
            onClick={handleGenerieren}
            disabled={generating || selectedIds.size === 0}
            startIcon={generating ? <CircularProgress size={16} color="inherit" /> : null}
          >
            PDF erstellen
          </Button>
        </Box>

        <TableContainer sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
          <Table
            size="small"
            stickyHeader
            sx={{
              '& thead': { bgcolor: 'action.hover' },
              '& thead th': { borderBottom: '1px solid', borderColor: 'divider' },
              '& thead tr:first-of-type th:first-of-type': { borderTopLeftRadius: 6 },
              '& thead tr:first-of-type th:last-of-type': { borderTopRightRadius: 6 },
              '& tbody tr:nth-of-type(odd)': { bgcolor: 'rgba(0, 0, 0, 0.02)' },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" sx={{ width: 48 }}>
                  <Checkbox
                    checked={allSelected}
                    indeterminate={someSelected && !allSelected}
                    onChange={(_, checked) => handleSelectAll(checked)}
                    size="small"
                  />
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Gerätebezeichnung</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Standort</TableCell>
                <TableCell sx={{ fontWeight: 600, width: 32, minWidth: 32, maxWidth: 32, px: 0.5 }} align="center" />
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  Akt. Ø
                </TableCell>
                <TableCell sx={{ fontWeight: 600, minWidth: 72 }} align="right">
                  SOLL-Temp.
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  Warn-Temp.
                </TableCell>
                <TableCell sx={{ fontWeight: 600 }} align="right">
                  Alarm-Temp.
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 3 }}>
                    Laden…
                  </TableCell>
                </TableRow>
              )}
              {!isLoading &&
                geraete.map((geraet) => {
                  const ch = geraet.channelId
                    ? channels.find((c) => c.id === geraet.channelId)
                    : null
                  const isExpanded = expandedId === geraet.id
                  const canExpand = !!geraet.channelId
                  return (
                    <React.Fragment key={geraet.id}>
                      <TableRow
                        hover
                        onClick={canExpand ? () => setExpandedId(isExpanded ? null : geraet.id) : undefined}
                        sx={canExpand ? { cursor: 'pointer' } : undefined}
                      >
                        <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedIds.has(geraet.id)}
                          onChange={(_, checked) =>
                            handleSelectOne(geraet.id, checked)
                          }
                          size="small"
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                      <TableCell>{geraet.bezeichnung}</TableCell>
                      <TableCell>{geraet.standort}</TableCell>
                      <TableCell align="center" sx={{ width: 32, minWidth: 32, maxWidth: 32, px: 0.5 }}>
                        <Box sx={{ display: 'inline-flex', width: 24, minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                          {ch?.batteryValue != null ? (
                            <BatteryIcon value={ch.batteryValue} />
                          ) : (
                            '–'
                          )}
                        </Box>
                      </TableCell>
                      <TableCell align="right">
                        {geraet.aktDurchschnitt != null
                          ? `${geraet.aktDurchschnitt.toFixed(1)} °C`
                          : '–'}
                      </TableCell>
                        <TableCell align="right">{geraet.sollTemp} °C</TableCell>
                        <TableCell align="right">{geraet.warnTemp} °C</TableCell>
                        <TableCell align="right">{geraet.alarmTemp} °C</TableCell>
                      </TableRow>
                      {canExpand && (
                        <TableRow>
                          <TableCell colSpan={8} sx={{ py: 0, borderBottom: 0, verticalAlign: 'top' }}>
                            <Collapse in={isExpanded} timeout="auto" unmountOnExit>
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
                                <DailyDataTable
                                  channelId={geraet.channelId!}
                                  vonDate={vonDate}
                                  bisDate={bisDate}
                                  sollTemp={geraet.sollTemp}
                                />
                              </Box>
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  )
                })}
            </TableBody>
          </Table>
        </TableContainer>

        {!isLoading && geraete.length === 0 && (
          <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            Keine Kühlgeräte vorhanden.
          </Typography>
        )}

        <Snackbar
          open={snackbar.open}
          autoHideDuration={5000}
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          message={snackbar.message}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />
      </Box>
    </PageLayout>
  )
}
