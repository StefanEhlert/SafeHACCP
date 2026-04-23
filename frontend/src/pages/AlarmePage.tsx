import React, { useState, useCallback, useEffect, useRef, useLayoutEffect } from 'react'
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  FormControlLabel,
  Checkbox,
  Alert,
  Snackbar,
  Collapse,
  IconButton,
  Popover,
  Tooltip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import AddIcon from '@mui/icons-material/Add'
import CheckIcon from '@mui/icons-material/Check'
import PageLayout from '../components/PageLayout'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchApi } from '../api/client'
import type { Kuehlgeraet } from './KuehlgeraetePage'

interface AlarmRouteRef {
  id: string
  name: string
}

interface AlarmTypeConfig {
  routeIds: string[]
}

interface DeviceAlarmConfig {
  useTemplate: boolean
  warning: AlarmTypeConfig
  alarm: AlarmTypeConfig
  battery: AlarmTypeConfig
  sensorFailure: AlarmTypeConfig
  additionalAlarms: { id: string; name?: string; routeIds: string[] }[]
}

interface AllDevicesAlarmConfig {
  warning: AlarmTypeConfig
  alarm: AlarmTypeConfig
  battery: AlarmTypeConfig
  sensorFailure: AlarmTypeConfig
  status: AlarmTypeConfig
}

interface AlarmDeviceConfig {
  allDevices: AllDevicesAlarmConfig
  devices: Record<string, DeviceAlarmConfig>
}

interface AlarmTexts {
  warning?: string
  alarm?: string
  battery?: string
  sensorFailure?: string
}

interface AlarmSetupResponse {
  alarmRoutes: AlarmRouteRef[]
  alarmDeviceConfig: AlarmDeviceConfig
  alarmTexts?: AlarmTexts
  geraete: Kuehlgeraet[]
}

function defaultAlarmTypeConfig(): AlarmTypeConfig {
  return { routeIds: [] }
}

function defaultDeviceAlarmConfig(): DeviceAlarmConfig {
  return {
    useTemplate: true,
    warning: defaultAlarmTypeConfig(),
    alarm: defaultAlarmTypeConfig(),
    battery: defaultAlarmTypeConfig(),
    sensorFailure: defaultAlarmTypeConfig(),
    additionalAlarms: [],
  }
}

function getDeviceConfig(cfg: AlarmDeviceConfig, deviceId: string): DeviceAlarmConfig {
  const d = cfg.devices[deviceId]
  if (!d) return defaultDeviceAlarmConfig()
  return {
    ...defaultDeviceAlarmConfig(),
    ...d,
    warning: { ...defaultAlarmTypeConfig(), ...d.warning },
    alarm: { ...defaultAlarmTypeConfig(), ...d.alarm },
    battery: { ...defaultAlarmTypeConfig(), ...d.battery },
    sensorFailure: { ...defaultAlarmTypeConfig(), ...d.sensorFailure },
    additionalAlarms: d.additionalAlarms ?? [],
  }
}

function getFirstRouteName(
  alarmRoutes: AlarmRouteRef[],
  routeIds: string[]
): string {
  if (routeIds.length === 0) return ''
  const r = alarmRoutes.find((x) => x.id === routeIds[0])
  return r?.name ?? routeIds[0]
}

const ALARM_TYPE_LABELS: Record<keyof AllDevicesAlarmConfig, string> = {
  warning: 'Warnung (überschreiten Warn-Temperatur)',
  alarm: 'Alarm (überschreiten Alarm-Temperatur)',
  battery: 'Batterie (unter 10 %)',
  sensorFailure: 'Sensor-Ausfall (keine Daten > 1 Tag)',
  status: 'Tägliche Zusammenfassung (alle Geräte)',
}

const ALARM_TYPE_SHORT_LABELS: Record<keyof AllDevicesAlarmConfig, string> = {
  warning: 'Warnung',
  alarm: 'Alarm',
  battery: 'Batterie',
  sensorFailure: 'Sensor-Ausfall',
  status: 'Status',
}

const ALARM_TEXT_TYPES = ['warning', 'alarm', 'battery', 'sensorFailure'] as const
const ALARM_TEXT_LABELS: Record<(typeof ALARM_TEXT_TYPES)[number], string> = {
  warning: 'Warn-Temperatur',
  alarm: 'Alarm-Temperatur',
  battery: 'Batterie',
  sensorFailure: 'Sensor-Ausfall',
}

const ALARM_VARIABLES = [
  { key: 'Gerät', placeholder: '%Gerät%' },
  { key: 'Soll-Wert', placeholder: '%Soll-Wert%' },
  { key: 'Value', placeholder: '%Value%' },
] as const

const DEFAULT_ALARM_TEXTS: AlarmTexts = {
  warning:
    'Achtung! %Gerät% hat seine Soll-Temperatur von %Soll-Wert% um %Value% überschritten! Bitte prüfen, ob Maßnahmen erforderlich sind!',
  alarm:
    'Achtung! %Gerät% hat seine Soll-Temperatur von %Soll-Wert% um %Value% überschritten! Es sind sofortige Maßnahmen erforderlich!',
  battery:
    'Achtung! Die Ladung der Batterie im Gerät: %Gerät% ist auf %Value% gesunken! Bitte neue Batterien einsetzen oder die Akkus laden!',
  sensorFailure:
    'Achtung! %Gerät% liefert seit 24h keine Sensordaten mehr! Entweder die Stromversorgung ist zusammengebrochen oder es liegt ein Defekt in der Informationskette vor - bitte umgehend prüfen und Maßnahmen ergreifen!',
}

export default function AlarmePage() {
  const queryClient = useQueryClient()
  const [config, setConfig] = useState<AlarmDeviceConfig | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>('all')
  const [saveSuccess, setSaveSuccess] = useState('')
  const [saveError, setSaveError] = useState('')
  const [alarmTextsModalOpen, setAlarmTextsModalOpen] = useState(false)
  const [alarmTexts, setAlarmTexts] = useState<AlarmTexts>({})

  const { data, isLoading } = useQuery({
    queryKey: ['alarm-setup'],
    queryFn: () => fetchApi<AlarmSetupResponse>('/temperatures/alarm-setup'),
    select: (r) => r,
  })

  const saveMutation = useMutation({
    mutationFn: (cfg: AlarmDeviceConfig) =>
      fetchApi<AlarmDeviceConfig>('/temperatures/alarm-device-config', {
        method: 'PUT',
        body: JSON.stringify(cfg),
      }),
    onSuccess: (saved) => {
      setConfig(saved)
      queryClient.invalidateQueries({ queryKey: ['alarm-setup'] })
      setSaveSuccess('Alarm-Konfiguration gespeichert.')
      setSaveError('')
    },
    onError: (err: Error) => {
      setSaveError(err.message ?? 'Speichern fehlgeschlagen')
      setSaveSuccess('')
    },
  })

  useEffect(() => {
    if (data?.alarmDeviceConfig && config === null) {
      setConfig(JSON.parse(JSON.stringify(data.alarmDeviceConfig)))
    }
  }, [data?.alarmDeviceConfig])

  useEffect(() => {
    if (data?.alarmTexts) {
      const merged: AlarmTexts = {}
      for (const type of ALARM_TEXT_TYPES) {
        const saved = data.alarmTexts[type]
        merged[type] = (saved && saved.trim() ? saved : DEFAULT_ALARM_TEXTS[type]) ?? ''
      }
      setAlarmTexts(merged)
    }
  }, [data?.alarmTexts])

  const cfg = config ?? data?.alarmDeviceConfig ?? null
  const alarmRoutes = data?.alarmRoutes ?? []
  const geraete = data?.geraete ?? []

  const measureRef = useRef<HTMLSpanElement>(null)
  const longestLabel =
    geraete.length > 0
      ? geraete.reduce((a, b) => (a.bezeichnung.length >= b.bezeichnung.length ? a : b)).bezeichnung
      : 'Alle Geräte'
  const [deviceColWidth, setDeviceColWidth] = useState(120)

  useLayoutEffect(() => {
    if (!measureRef.current) return
    const el = measureRef.current
    const w = Math.max(el.getBoundingClientRect().width, el.scrollWidth)
    setDeviceColWidth(Math.ceil(w) + 48)
  }, [longestLabel])

  const updateAllDevices = useCallback(
    (path: keyof AllDevicesAlarmConfig, routeIds: string[]) => {
      if (!cfg) return
      const nextAllDevices = { ...cfg.allDevices, [path]: { routeIds } }
      const nextDevices = { ...cfg.devices }
      for (const g of geraete) {
        const d = getDeviceConfig(cfg, g.id)
        if (d.useTemplate) {
          nextDevices[g.id] = {
            ...d,
            warning: { routeIds: [...nextAllDevices.warning.routeIds] },
            alarm: { routeIds: [...nextAllDevices.alarm.routeIds] },
            battery: { routeIds: [...nextAllDevices.battery.routeIds] },
            sensorFailure: { routeIds: [...nextAllDevices.sensorFailure.routeIds] },
          }
        }
      }
      const nextConfig = { ...cfg, allDevices: nextAllDevices, devices: nextDevices }
      setConfig(nextConfig)
      saveMutation.mutate(nextConfig)
    },
    [cfg, geraete, saveMutation]
  )

  const updateDevice = useCallback(
    (deviceId: string, patch: Partial<DeviceAlarmConfig>) => {
      if (!cfg) return
      const current = getDeviceConfig(cfg, deviceId)
      const next: DeviceAlarmConfig = { ...current, ...patch }
      const nextConfig = {
        ...cfg,
        devices: {
          ...cfg.devices,
          [deviceId]: next,
        },
      }
      setConfig(nextConfig)
      saveMutation.mutate(nextConfig)
    },
    [cfg, saveMutation]
  )

  const updateDeviceAlarmType = useCallback(
    (deviceId: string, type: keyof Omit<DeviceAlarmConfig, 'useTemplate' | 'additionalAlarms'>, routeIds: string[]) => {
      updateDevice(deviceId, { [type]: { routeIds } })
    },
    [updateDevice]
  )

  const saveAlarmTextsMutation = useMutation({
    mutationFn: (texts: AlarmTexts) =>
      fetchApi<AlarmTexts>('/temperatures/alarm-texts', {
        method: 'PUT',
        body: JSON.stringify(texts),
      }),
    onSuccess: (saved) => {
      setAlarmTexts(saved)
      setSaveSuccess('Alarmtexte gespeichert.')
      setSaveError('')
    },
    onError: (err: Error) => {
      setSaveError(err.message ?? 'Speichern fehlgeschlagen')
    },
  })

  const handleSaveAlarmTexts = useCallback(() => {
    saveAlarmTextsMutation.mutate(alarmTexts)
    setAlarmTextsModalOpen(false)
  }, [alarmTexts, saveAlarmTextsMutation])

  const toggleExpanded = useCallback((id: string) => {
    setExpandedId((prev) => (prev === id ? null : id))
  }, [])

  if (isLoading || !data) {
    return (
      <PageLayout title="Alarme" description="Alarmwege pro Kühlgerät konfigurieren.">
        <Typography color="text.secondary">Laden…</Typography>
      </PageLayout>
    )
  }

  const snackbarMessage = saveSuccess || saveError
  const snackbarSeverity = saveSuccess ? 'success' : 'error'

  return (
    <PageLayout title="Alarme" description="Alarmwege pro Kühlgerät konfigurieren.">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Snackbar
          open={!!snackbarMessage}
          autoHideDuration={saveSuccess ? 4000 : undefined}
          onClose={() => {
            setSaveSuccess('')
            setSaveError('')
          }}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            severity={snackbarSeverity}
            onClose={() => {
              setSaveSuccess('')
              setSaveError('')
            }}
            sx={{ width: '100%' }}
          >
            {snackbarMessage}
          </Alert>
        </Snackbar>

        <Typography variant="body2" color="text.secondary">
          Konfigurieren Sie für jedes Kühlgerät, welche Alarmwege (E-Mail, Telegram, CallMeBot usw.) bei Warnung,
          Alarm, Batterie oder Sensor-Ausfall benachrichtigt werden. Die tägliche Status-Zusammenfassung gilt für alle
          Geräte.
        </Typography>

        {cfg && (
          <Box sx={{ position: 'relative' }}>
            <Typography
              ref={measureRef}
              component="span"
              variant="body2"
              sx={{
                position: 'absolute',
                left: 0,
                top: 0,
                visibility: 'hidden',
                whiteSpace: 'nowrap',
                display: 'inline-block',
              }}
            >
              {longestLabel}
            </Typography>
            <TableContainer sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
              <Table
                size="small"
                stickyHeader
                sx={{
                  width: '100%',
                  tableLayout: 'fixed',
                  '& thead': { bgcolor: 'action.hover' },
                  '& thead th': { borderBottom: '1px solid', borderColor: 'divider' },
                  '& thead tr:first-of-type th:first-of-type': { borderTopLeftRadius: 6 },
                  '& thead tr:first-of-type th:last-of-type': { borderTopRightRadius: 6 },
                  '& tbody tr:nth-of-type(odd)': { bgcolor: 'rgba(0, 0, 0, 0.02)' },
                  '& td': { borderBottom: '1px solid', borderColor: 'divider' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: 40, minWidth: 40, maxWidth: 40, px: 0.5 }} />
                    <TableCell sx={{ fontWeight: 600, width: deviceColWidth, minWidth: deviceColWidth }}>
                      Gerätebezeichnung
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 600,
                        width: `calc((100% - 40px - ${deviceColWidth}px) / 5)`,
                        minWidth: 50,
                      }}
                    >
                      Status
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 600,
                        width: `calc((100% - 40px - ${deviceColWidth}px) / 5)`,
                        minWidth: 50,
                      }}
                    >
                      Warn-Temp.
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 600,
                        width: `calc((100% - 40px - ${deviceColWidth}px) / 5)`,
                        minWidth: 50,
                      }}
                    >
                      Alarm-Temp.
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 600,
                        width: `calc((100% - 40px - ${deviceColWidth}px) / 5)`,
                        minWidth: 50,
                      }}
                    >
                      Batterie
                    </TableCell>
                    <TableCell
                      sx={{
                        fontWeight: 600,
                        width: `calc((100% - 40px - ${deviceColWidth}px) / 5)`,
                        minWidth: 50,
                      }}
                    >
                      Sensor-Ausfall
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {/* Alle Geräte */}
                  <TableRow
                    hover
                    onClick={() => toggleExpanded('all')}
                    sx={{ cursor: 'pointer', fontWeight: 600 }}
                  >
                    <TableCell sx={{ width: 40, minWidth: 40, px: 0.5 }}>
                      {expandedId === 'all' ? (
                        <ExpandLessIcon fontSize="small" />
                      ) : (
                        <ExpandMoreIcon fontSize="small" />
                      )}
                    </TableCell>
                    <TableCell>Alle Geräte</TableCell>
                    <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getFirstRouteName(alarmRoutes, cfg.allDevices.status.routeIds)}
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getFirstRouteName(alarmRoutes, cfg.allDevices.warning.routeIds)}
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getFirstRouteName(alarmRoutes, cfg.allDevices.alarm.routeIds)}
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getFirstRouteName(alarmRoutes, cfg.allDevices.battery.routeIds)}
                    </TableCell>
                    <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {getFirstRouteName(alarmRoutes, cfg.allDevices.sensorFailure.routeIds)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={7} sx={{ py: 0, borderBottom: 0, verticalAlign: 'top' }}>
                      <Collapse in={expandedId === 'all'} timeout="auto" unmountOnExit>
                        <Box
                          sx={{
                            py: 2,
                            px: 2,
                            width: '100%',
                            bgcolor: 'action.hover',
                            borderRadius: '0 0 8px 8px',
                            border: '1px solid',
                            borderColor: 'divider',
                          }}
                        >
                          <Table
                            size="small"
                            sx={{
                              width: '100%',
                              tableLayout: 'fixed',
                              '& td': { borderBottom: '1px solid', borderColor: 'divider' },
                              '& tbody tr:nth-of-type(odd)': { bgcolor: 'rgba(0, 0, 0, 0.02)' },
                            }}
                          >
                            <TableBody>
                              {(['warning', 'alarm', 'battery', 'sensorFailure', 'status'] as const).map((type) => (
                                <AlarmRowAllDevices
                                  key={type}
                                  label={ALARM_TYPE_SHORT_LABELS[type]}
                                  tooltip={ALARM_TYPE_LABELS[type]}
                                  routeIds={cfg.allDevices[type].routeIds}
                                  alarmRoutes={alarmRoutes}
                                  onChange={(ids) => updateAllDevices(type, ids)}
                                />
                              ))}
                            </TableBody>
                          </Table>
                        </Box>
                      </Collapse>
                    </TableCell>
                  </TableRow>

                  {/* Geräte */}
                  {geraete.map((g) => {
                    const devCfg = getDeviceConfig(cfg, g.id)
                    const isExpanded = expandedId === g.id
                    const displayCfg = devCfg.useTemplate ? cfg.allDevices : devCfg
                    return (
                      <React.Fragment key={g.id}>
                        <TableRow
                          hover
                          onClick={() => !devCfg.useTemplate && toggleExpanded(g.id)}
                          sx={{ cursor: devCfg.useTemplate ? 'default' : 'pointer' }}
                        >
                          <TableCell sx={{ width: 40, minWidth: 40, px: 0.5 }}>
                            {devCfg.useTemplate ? (
                              <Checkbox
                                checked
                                size="small"
                                sx={{ p: 0 }}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => updateDevice(g.id, { useTemplate: false })}
                              />
                            ) : isExpanded ? (
                              <ExpandLessIcon fontSize="small" />
                            ) : (
                              <ExpandMoreIcon fontSize="small" />
                            )}
                          </TableCell>
                          <TableCell sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{g.bezeichnung}</TableCell>
                          <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} />
                          <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {getFirstRouteName(alarmRoutes, displayCfg.warning.routeIds)}
                          </TableCell>
                          <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {getFirstRouteName(alarmRoutes, displayCfg.alarm.routeIds)}
                          </TableCell>
                          <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {getFirstRouteName(alarmRoutes, displayCfg.battery.routeIds)}
                          </TableCell>
                          <TableCell sx={{ color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {getFirstRouteName(alarmRoutes, displayCfg.sensorFailure.routeIds)}
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={7} sx={{ py: 0, borderBottom: 0, verticalAlign: 'top' }}>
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
                                <Table
                                  size="small"
                                  sx={{
                                    width: '100%',
                                    tableLayout: 'fixed',
                                    '& td': { borderBottom: '1px solid', borderColor: 'divider' },
                                    '& tbody tr:nth-of-type(odd)': { bgcolor: 'rgba(0, 0, 0, 0.02)' },
                                  }}
                                >
                                  <TableBody>
                                    {!devCfg.useTemplate &&
                                      (['warning', 'alarm', 'battery', 'sensorFailure'] as const).map((type) => (
                                        <AlarmRowAllDevices
                                          key={type}
                                          label={ALARM_TYPE_SHORT_LABELS[type]}
                                          tooltip={ALARM_TYPE_LABELS[type]}
                                          routeIds={devCfg[type].routeIds}
                                          alarmRoutes={alarmRoutes}
                                          onChange={(ids) => updateDeviceAlarmType(g.id, type, ids)}
                                        />
                                      ))}
                                    {devCfg.useTemplate && (
                                      <TableRow sx={{ '& td': { borderBottom: '1px solid', borderColor: 'divider', py: 0.75 } }}>
                                        <TableCell colSpan={3} sx={{ verticalAlign: 'middle' }}>
                                          <Typography variant="body2" color="text.secondary">
                                            Die Alarmwege werden von der Vorlage übernommen.
                                          </Typography>
                                        </TableCell>
                                      </TableRow>
                                    )}
                                    <TableRow
                                      sx={{ '& td': { borderBottom: 'none', py: 0.75 } }}
                                      onClick={() => toggleExpanded(g.id)}
                                    >
                                      <TableCell
                                        colSpan={3}
                                        sx={{
                                          verticalAlign: 'middle',
                                          cursor: 'pointer',
                                          textAlign: 'right',
                                          py: 0.5,
                                        }}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <Box
                                          component="label"
                                          sx={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 0.75,
                                            cursor: 'pointer',
                                            whiteSpace: 'nowrap',
                                            fontSize: '0.8125rem',
                                          }}
                                        >
                                          <Typography component="span" variant="body2" sx={{ lineHeight: 1 }}>
                                            Vorlage verwenden
                                          </Typography>
                                          <Checkbox
                                            size="small"
                                            checked={devCfg.useTemplate}
                                            onChange={(e) => {
                                              updateDevice(g.id, { useTemplate: e.target.checked })
                                              toggleExpanded(g.id)
                                            }}
                                            sx={{ p: 0.25 }}
                                          />
                                        </Box>
                                      </TableCell>
                                    </TableRow>
                                  </TableBody>
                                </Table>
                              </Box>
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      </React.Fragment>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            {geraete.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                Keine Kühlgeräte vorhanden. Legen Sie zuerst Kühlgeräte an.
              </Typography>
            )}

            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
              <Button variant="outlined" onClick={() => setAlarmTextsModalOpen(true)}>
                Alarmtexte konfigurieren
              </Button>
            </Box>
          </Box>
        )}

        <AlarmTextsModal
          open={alarmTextsModalOpen}
          onClose={() => setAlarmTextsModalOpen(false)}
          alarmTexts={alarmTexts}
          onChange={setAlarmTexts}
          onSave={handleSaveAlarmTexts}
          saving={saveAlarmTextsMutation.isPending}
        />
      </Box>
    </PageLayout>
  )
}

interface AlarmTextsModalProps {
  open: boolean
  onClose: () => void
  alarmTexts: AlarmTexts
  onChange: (texts: AlarmTexts) => void
  onSave: () => void
  saving: boolean
}

function AlarmTextsModal({ open, onClose, alarmTexts, onChange, onSave, saving }: AlarmTextsModalProps) {
  const [focusedType, setFocusedType] = useState<(typeof ALARM_TEXT_TYPES)[number] | null>(null)
  const inputRefs = useRef<Record<string, HTMLInputElement | HTMLTextAreaElement | null>>({})

  const insertVariable = useCallback(
    (type: (typeof ALARM_TEXT_TYPES)[number], variable: string) => {
      const input = inputRefs.current[type]
      if (!input) return
      const start = input.selectionStart ?? 0
      const end = input.selectionEnd ?? start
      const current = alarmTexts[type] ?? ''
      const before = current.slice(0, start)
      const after = current.slice(end)
      const next = before + variable + after
      onChange({ ...alarmTexts, [type]: next })
      setTimeout(() => {
        input.focus()
        input.setSelectionRange(before.length + variable.length, before.length + variable.length)
      }, 0)
    },
    [alarmTexts, onChange]
  )

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Alarmtexte konfigurieren</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Definieren Sie die Texte für jeden Alarmtyp. Variablen: %Gerät%, %Soll-Wert%, %Value%
        </Typography>
        {ALARM_TEXT_TYPES.map((type) => (
          <Box key={type} sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
              {ALARM_TEXT_LABELS[type]}
            </Typography>
            <TextField
              fullWidth
              multiline
              minRows={2}
              value={alarmTexts[type] ?? ''}
              onChange={(e) => onChange({ ...alarmTexts, [type]: e.target.value })}
              onFocus={() => setFocusedType(type)}
              onBlur={() => setFocusedType(null)}
              inputRef={(el) => {
                inputRefs.current[type] = el
              }}
              placeholder={`z.B. Alarm: %Gerät% – Temperatur %Value%°C (Soll: %Soll-Wert%°C)`}
              sx={{ mb: 0.5 }}
            />
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
              {ALARM_VARIABLES.map((v) => (
                <Button
                  key={v.key}
                  size="small"
                  variant="outlined"
                  sx={{ textTransform: 'none', minWidth: 'auto', py: 0.25, px: 1 }}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    insertVariable(type, v.placeholder)
                  }}
                >
                  {v.placeholder}
                </Button>
              ))}
            </Box>
          </Box>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Abbrechen</Button>
        <Button variant="contained" onClick={onSave} disabled={saving}>
          {saving ? 'Speichern…' : 'Speichern'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

interface AlarmRowAllDevicesProps {
  label: string
  tooltip: string
  routeIds: string[]
  alarmRoutes: AlarmRouteRef[]
  onChange: (ids: string[]) => void
}

function AlarmRowAllDevices({ label, tooltip, routeIds, alarmRoutes, onChange }: AlarmRowAllDevicesProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [pendingIds, setPendingIds] = useState<string[]>(routeIds)

  const handleOpen = (el: HTMLElement) => {
    setPendingIds(routeIds)
    setAnchorEl(el)
  }

  const handleApply = () => {
    onChange(pendingIds)
    setAnchorEl(null)
  }

  return (
    <TableRow sx={{ '& td': { borderBottom: '1px solid', borderColor: 'divider', py: 0.75 } }}>
      {/* Spalte 1: Alarm */}
      <TableCell sx={{ fontWeight: 500, whiteSpace: 'nowrap', pr: 2, verticalAlign: 'middle', width: 120 }}>
        <Tooltip title={tooltip}>
          <span>{label}</span>
        </Tooltip>
      </TableCell>
      {/* Spalte 2: Alarmwege */}
      <TableCell sx={{ verticalAlign: 'middle', overflow: 'hidden', px: 2 }}>
        {routeIds.length > 0 ? (
          <>
            {routeIds.map((id, i) => {
              const r = alarmRoutes.find((x) => x.id === id)
              return (
                <React.Fragment key={id}>
                  {i > 0 && (
                    <Typography component="span" variant="body2" color="text.secondary">
                      ,{' '}
                    </Typography>
                  )}
                  <Typography component="span" variant="body2" color="text.secondary">
                    {r?.name ?? id}
                  </Typography>
                </React.Fragment>
              )
            })}
          </>
        ) : null}
      </TableCell>
      {/* Spalte 3: Action-Button */}
      <TableCell sx={{ verticalAlign: 'middle', width: 48, px: 0.5 }}>
        <Box
          component="span"
          onClick={(e: React.MouseEvent) => handleOpen(e.currentTarget as HTMLElement)}
          role="button"
          tabIndex={0}
          onKeyDown={(e: React.KeyboardEvent) => e.key === 'Enter' && handleOpen(e.currentTarget as HTMLElement)}
          aria-label="Alarmwege auswählen"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: (theme) => (theme.palette.mode === 'dark' ? 'primary.light' : 'primary.main'),
            cursor: 'pointer',
            p: 0.5,
            '&:hover': {
              color: (theme) => (theme.palette.mode === 'dark' ? 'primary.main' : 'primary.dark'),
            },
          }}
        >
          <AddIcon fontSize="small" />
        </Box>
        <Popover
          open={!!anchorEl}
          anchorEl={anchorEl}
          onClose={() => setAnchorEl(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            paper: { sx: { minWidth: 220, maxHeight: 320 } },
          }}
        >
          <Box sx={{ p: 1, maxHeight: 260, overflowY: 'auto' }}>
            {alarmRoutes.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>
                Keine Alarmwege. In der Admin-Konfiguration unter Alarmwege anlegen.
              </Typography>
            ) : (
              <>
                {alarmRoutes.map((r) => (
                  <FormControlLabel
                    key={r.id}
                    control={
                      <Checkbox
                        checked={pendingIds.includes(r.id)}
                        onChange={(_, checked) => {
                          setPendingIds((prev) =>
                            checked ? [...prev, r.id] : prev.filter((id) => id !== r.id)
                          )
                        }}
                        size="small"
                        sx={{
                          color: (theme) => (theme.palette.mode === 'dark' ? 'primary.light' : 'primary.main'),
                          '&.Mui-checked': {
                            color: (theme) => (theme.palette.mode === 'dark' ? 'primary.light' : 'primary.main'),
                          },
                        }}
                      />
                    }
                    label={r.name}
                    sx={{ display: 'block', m: 0, mr: 1 }}
                  />
                ))}
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                  <Tooltip title="Übernehmen">
                    <IconButton
                      size="small"
                      onClick={handleApply}
                      aria-label="Übernehmen"
                      sx={{
                        color: (theme) => (theme.palette.mode === 'dark' ? 'primary.light' : 'primary.main'),
                        '&:hover': {
                          color: (theme) => (theme.palette.mode === 'dark' ? 'primary.main' : 'primary.dark'),
                          bgcolor: (theme) => (theme.palette.mode === 'dark' ? 'action.hover' : undefined),
                        },
                      }}
                    >
                      <CheckIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </>
            )}
          </Box>
        </Popover>
      </TableCell>
    </TableRow>
  )
}

