import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
  Alert,
  List,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ListItemButton,
  ListItemText,
  IconButton,
  Tooltip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Collapse,
  Popover,
  Snackbar,
  InputAdornment,
  Link,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import AddIcon from '@mui/icons-material/Add'
import TelegramIcon from '@mui/icons-material/Telegram'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import HelpOutlineIcon from '@mui/icons-material/HelpOutline'
import WhatsAppIcon from '@mui/icons-material/WhatsApp'
import { QRCodeSVG } from 'qrcode.react'
import { fetchApi } from '../../api/client'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'

type AlarmRouteType = 'email' | 'telegram' | 'mqtt' | 'safehaccpmobile' | 'callmebot'

interface AlarmRouteParams {
  to?: string
  smtpHost?: string
  smtpPort?: number
  smtpEncryption?: 'none' | 'starttls' | 'tls'
  smtpUser?: string
  smtpPass?: string
  botToken?: string
  chatId?: string
  chatIds?: string[]
  topic?: string
  userIds?: string[]
  callmebotSubType?: 'whatsapp' | 'telegram'
  callmebotApikey?: string
  callmebotPhone?: string
  callmebotUser?: string
}

interface AlarmRoute {
  id: string
  name: string
  type: AlarmRouteType
  lastTestedAt?: string
  params: AlarmRouteParams
}

interface User {
  id: string
  username: string
  role: string
}

interface AlarmMessage {
  routeId: string
  sentAt: string
  title: string
  message: string
}

const ROUTE_TYPES: { value: AlarmRouteType; label: string }[] = [
  { value: 'email', label: 'E-Mail' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'callmebot', label: 'CallMeBot' },
  { value: 'mqtt', label: 'MQTT' },
  { value: 'safehaccpmobile', label: 'safeHACCPmobile' },
]

const TYPE_ORDER: Record<AlarmRouteType, number> = {
  email: 0,
  telegram: 1,
  callmebot: 2,
  mqtt: 3,
  safehaccpmobile: 4,
}

function sortRoutesByType(routes: AlarmRoute[]): AlarmRoute[] {
  return [...routes].sort((a, b) => (TYPE_ORDER[a.type] ?? 99) - (TYPE_ORDER[b.type] ?? 99))
}

const SMTP_ENCRYPTION_OPTIONS: { value: 'none' | 'starttls' | 'tls'; label: string }[] = [
  { value: 'none', label: 'Keine Verschlüsselung' },
  { value: 'starttls', label: 'STARTTLS (empfohlen für Port 587)' },
  { value: 'tls', label: 'TLS/SSL (Port 465)' },
]

function genId(): string {
  return 'alarm-' + Math.random().toString(36).slice(2, 11)
}

const TYPE_ICONS: Record<AlarmRouteType, React.ReactElement> = {
  email: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.89 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
    </svg>
  ),
  telegram: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-1.21-.39-1.23-1.21.25-1.79l14.68-5.66c1-.39 1.88.19 1.55 1.83l-2.63 12.38c-.24 1.08-.88 1.35-1.44.84l-3.93-2.89-.99 1.06c-.12.12-.21.22-.37.22z" />
    </svg>
  ),
  mqtt: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z" />
    </svg>
  ),
  safehaccpmobile: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M17 1.01L7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z" />
    </svg>
  ),
  callmebot: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z" />
    </svg>
  ),
}

export default function AlarmwegeConfig() {
  const [routes, setRoutes] = useState<AlarmRoute[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [testSuccess, setTestSuccess] = useState('')
  const [testing, setTesting] = useState(false)
  const [testingTelegram, setTestingTelegram] = useState(false)
  const [testingCallMeBot, setTestingCallMeBot] = useState(false)
  const [messages, setMessages] = useState<AlarmMessage[]>([])
  const [telegramModalOpen, setTelegramModalOpen] = useState(false)
  const [connectLoading, setConnectLoading] = useState(false)
  const [connectError, setConnectError] = useState('')
  const [link, setLink] = useState('')
  const [connectionToken, setConnectionToken] = useState('')
  const [connected, setConnected] = useState(false)
  const [showAnleitung, setShowAnleitung] = useState(false)
  const [botTokenHelpAnchor, setBotTokenHelpAnchor] = useState<HTMLElement | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const [smtpHosts, setSmtpHosts] = useState<{ smtpHost: string; smtpPort?: number }[]>([])

  useEffect(() => {
    fetchApi<{ alarmRoutes?: AlarmRoute[]; smtpHosts?: { smtpHost: string; smtpPort?: number }[] }>('/config')
      .then((r) => {
        const list = r.alarmRoutes ?? []
        setRoutes(list)
        setSmtpHosts(r.smtpHosts ?? [])
        if (list.length > 0 && !selectedId) setSelectedId(list[0].id)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  useEffect(() => {
    fetchApi<{ data: User[] }>('/users')
      .then((r) => setUsers(r.data ?? []))
      .catch(() => setUsers([]))
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setMessages([])
      return
    }
    fetchApi<{ messages: AlarmMessage[] }>(`/config/alarm-routes/${selectedId}/messages`)
      .then((r) => setMessages(r.messages ?? []))
      .catch(() => setMessages([]))
  }, [selectedId])

  const refreshMessages = useCallback(() => {
    if (!selectedId) return
    fetchApi<{ messages: AlarmMessage[] }>(`/config/alarm-routes/${selectedId}/messages`)
      .then((r) => setMessages(r.messages ?? []))
      .catch(() => setMessages([]))
  }, [selectedId])

  const selected = routes.find((r) => r.id === selectedId)

  const saveRoutes = useCallback(async (list: AlarmRoute[]) => {
    setError('')
    try {
      const res = await fetchApi<{ alarmRoutes?: AlarmRoute[]; smtpHosts?: { smtpHost: string; smtpPort?: number }[] }>(
        '/config/alarm-routes',
        { method: 'PUT', body: JSON.stringify({ list }) }
      )
      setRoutes(res.alarmRoutes ?? list)
      if (res.smtpHosts) setSmtpHosts(res.smtpHosts)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    }
  }, [])

  useDebouncedSave(routes, saveRoutes, 600, loaded)

  const addRoute = () => {
    const newRoute: AlarmRoute = {
      id: genId(),
      name: 'Neuer Alarmweg',
      type: 'email',
      params: {},
    }
    const next = [...routes, newRoute]
    setRoutes(next)
    setSelectedId(newRoute.id)
  }

  const removeRoute = (id: string) => {
    const next = routes.filter((r) => r.id !== id)
    setRoutes(next)
    setSelectedId(next.length > 0 ? next[0].id : null)
  }

  const updateRoute = (id: string, patch: Partial<AlarmRoute>) => {
    setRoutes((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    )
  }

  const updateParams = (id: string, key: keyof AlarmRouteParams, value: unknown) => {
    setRoutes((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, params: { ...r.params, [key]: value } } : r
      )
    )
  }

  const handleTestEmail = async () => {
    if (!selected || selected.type !== 'email') return
    setError('')
    setTestSuccess('')
    setTesting(true)
    try {
      const res = await fetchApi<{ success: boolean; message?: string }>(
        '/config/alarm-routes/test-email',
        {
          method: 'POST',
          body: JSON.stringify({
            routeId: selected.id,
            to: selected.params.to ?? '',
            params: {
              smtpHost: selected.params.smtpHost,
              smtpPort: selected.params.smtpPort ?? 587,
              smtpEncryption: selected.params.smtpEncryption ?? 'starttls',
              smtpUser: selected.params.smtpUser,
              smtpPass: selected.params.smtpPass,
            },
          }),
        }
      )
      if (res.success) {
        setTestSuccess(res.message ?? 'Test-E-Mail gesendet.')
        updateRoute(selected.id, { lastTestedAt: new Date().toISOString() })
        refreshMessages()
        setTimeout(() => setTestSuccess(''), 5000)
      } else {
        setError(res.message ?? 'Test fehlgeschlagen')
      }
    } catch (err) {
      const data = err as { message?: string }
      setError(data?.message ?? (err instanceof Error ? err.message : 'Test fehlgeschlagen'))
    } finally {
      setTesting(false)
    }
  }

  const handleTestTelegram = async () => {
    if (!selected || selected.type !== 'telegram') return
    if (getTelegramChatIds(selected).length === 0) {
      setError('Bitte zuerst per Assistent verbinden oder Chat-ID eintragen.')
      return
    }
    setError('')
    setTestSuccess('')
    setTestingTelegram(true)
    try {
      const res = await fetchApi<{ success: boolean; message?: string }>(
        '/config/alarm-routes/test-telegram',
        { method: 'POST', body: JSON.stringify({ routeId: selected.id }) }
      )
      if (res.success) {
        setTestSuccess(res.message ?? 'Testnachricht gesendet.')
        updateRoute(selected.id, { lastTestedAt: new Date().toISOString() })
        refreshMessages()
        setTimeout(() => setTestSuccess(''), 5000)
      } else {
        setError(res.message ?? 'Test fehlgeschlagen')
      }
    } catch (err) {
      const data = err as { message?: string }
      setError(data?.message ?? (err instanceof Error ? err.message : 'Test fehlgeschlagen'))
    } finally {
      setTestingTelegram(false)
    }
  }

  const handleTestCallMeBot = async () => {
    if (!selected || selected.type !== 'callmebot') return
    const subType = selected.params.callmebotSubType ?? 'whatsapp'
    if (subType === 'whatsapp' && (!selected.params.callmebotPhone?.trim() || !selected.params.callmebotApikey?.trim())) {
      setError('Telefonnummer und API-Key erforderlich.')
      return
    }
    if (subType === 'telegram' && !selected.params.callmebotUser?.trim()) {
      setError('Telegram-Benutzername (@username) erforderlich.')
      return
    }
    setError('')
    setTestSuccess('')
    setTestingCallMeBot(true)
    try {
      const res = await fetchApi<{ success: boolean; message?: string }>(
        '/config/alarm-routes/test-callmebot',
        { method: 'POST', body: JSON.stringify({ routeId: selected.id }) }
      )
      if (res.success) {
        setTestSuccess(res.message ?? 'Testnachricht gesendet.')
        updateRoute(selected.id, { lastTestedAt: new Date().toISOString() })
        refreshMessages()
        setTimeout(() => setTestSuccess(''), 5000)
      } else {
        setError(res.message ?? 'Test fehlgeschlagen')
      }
    } catch (err) {
      const data = err as { message?: string }
      setError(data?.message ?? (err instanceof Error ? err.message : 'Test fehlgeschlagen'))
    } finally {
      setTestingCallMeBot(false)
    }
  }

  const handleOpenTelegramConnect = async () => {
    if (!selected || selected.type !== 'telegram') return
    const botToken = (selected.params.botToken ?? '').trim()
    if (!botToken) {
      setError('Bitte Bot-Token eingeben.')
      return
    }
    setConnectLoading(true)
    setConnectError('')
    setLink('')
    setConnectionToken('')
    setConnected(false)
    try {
      await saveRoutes(routes)
      const res = await fetchApi<{ link: string; connectionToken: string }>(
        `/config/alarm-routes/${selected.id}/telegram/connect`,
        { method: 'POST', body: JSON.stringify({ botToken }) }
      )
      setLink(res.link)
      setConnectionToken(res.connectionToken)
      setTelegramModalOpen(true)
    } catch (err) {
      const data = err as { message?: string }
      setConnectError(data?.message ?? (err instanceof Error ? err.message : 'Verbindung fehlgeschlagen'))
    } finally {
      setConnectLoading(false)
    }
  }

  const handleCloseTelegramModal = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
    setTelegramModalOpen(false)
    setLink('')
    setConnectionToken('')
    setConnected(false)
  }, [])

  useEffect(() => {
    if (!telegramModalOpen || !connectionToken || !selected || connected) return
    const poll = async () => {
      try {
        const res = await fetchApi<{ connected: boolean; chatId?: string; chatIds?: string[] }>(
          `/config/alarm-routes/${selected.id}/telegram/connection-status?token=${encodeURIComponent(connectionToken)}`
        )
        if (res.connected && res.chatIds) {
          setConnected(true)
          if (pollRef.current) {
            clearInterval(pollRef.current)
            pollRef.current = null
          }
          updateParams(selected.id, 'chatIds', res.chatIds)
          updateParams(selected.id, 'chatId', undefined)
          if (res.chatId) updateRoute(selected.id, { lastTestedAt: new Date().toISOString() })
          refreshMessages()
        }
      } catch {
        // ignorieren
      }
    }
    poll()
    pollRef.current = setInterval(poll, 3000)
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [telegramModalOpen, connectionToken, selected?.id])

  const getTelegramChatIds = (r: AlarmRoute): string[] => {
    const ids = r.params.chatIds ?? []
    if (r.params.chatId && !ids.includes(r.params.chatId)) return [r.params.chatId, ...ids]
    return ids
  }

  const toggleUserId = (id: string, userId: string) => {
    const r = routes.find((x) => x.id === id)
    if (!r) return
    const current = r.params.userIds ?? []
    const next = current.includes(userId)
      ? current.filter((u) => u !== userId)
      : [...current, userId]
    updateParams(id, 'userIds', next)
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box sx={{ flexShrink: 0 }}>
        <Typography variant="h5" gutterBottom>
          Alarmwege
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Benachrichtigungskanäle für Alarme konfigurieren. Änderungen werden automatisch gespeichert.
        </Typography>
        <Snackbar
          open={!!(error || testSuccess)}
          autoHideDuration={testSuccess ? 4000 : undefined}
          onClose={() => { setError(''); setTestSuccess('') }}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert severity={error ? 'error' : 'success'} onClose={() => { setError(''); setTestSuccess('') }} sx={{ width: '100%' }}>
            {error || testSuccess}
          </Alert>
        </Snackbar>
      </Box>
      <Box sx={{ display: 'flex', gap: 2, flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <Card className="config-container" sx={{ minWidth: 260, maxWidth: 320, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <CardContent sx={{ flex: 1, minHeight: 0, overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="subtitle2">Alarmwege</Typography>
              <Tooltip title="Alarmweg hinzufügen">
                <IconButton size="small" onClick={addRoute} aria-label="Hinzufügen">
                  <AddIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
            <List dense disablePadding>
              {sortRoutesByType(routes).map((r) => (
                <ListItemButton
                  key={r.id}
                  selected={selectedId === r.id}
                  onClick={() => setSelectedId(r.id)}
                  sx={{ borderRadius: 1, mb: 0.5 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', minWidth: 0 }}>
                    <Tooltip title={r.lastTestedAt ? 'Getestet' : 'Noch nicht getestet'}>
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          flexShrink: 0,
                          color: r.lastTestedAt ? 'success.main' : 'grey.500',
                        }}
                      >
                        {r.type === 'callmebot' && r.params?.callmebotSubType === 'telegram' ? (
                          <TelegramIcon sx={{ width: 20, height: 20 }} />
                        ) : r.type === 'callmebot' ? (
                          <WhatsAppIcon sx={{ width: 20, height: 20 }} />
                        ) : (
                          TYPE_ICONS[r.type]
                        )}
                      </Box>
                    </Tooltip>
                    <ListItemText primary={r.name || '(unbenannt)'} primaryTypographyProps={{ noWrap: true }} />
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeRoute(r.id)
                      }}
                      aria-label="Löschen"
                      sx={{ flexShrink: 0 }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </ListItemButton>
              ))}
              {routes.length === 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                  Keine Alarmwege. Klicken Sie + um einen hinzuzufügen.
                </Typography>
              )}
            </List>
          </CardContent>
        </Card>

        <Card className="config-container" sx={{ flex: 1, minWidth: 340, maxWidth: 500, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <CardContent sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            {selected ? (
              <>
                <TextField
                  fullWidth
                  label="Individueller Name"
                  value={selected.name}
                  onChange={(e) => updateRoute(selected.id, { name: e.target.value })}
                  placeholder="z.B. Lager-Mail, Nachtwache Telegram"
                  sx={{ mb: 2 }}
                />
                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Typ der Verbindung</InputLabel>
                  <Select
                    value={selected.type}
                    label="Typ der Verbindung"
                    onChange={(e) =>
                      updateRoute(selected.id, {
                        type: e.target.value as AlarmRouteType,
                        params: {},
                      })
                    }
                  >
                    {ROUTE_TYPES.map((t) => (
                      <MenuItem key={t.value} value={t.value}>
                        {t.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {selected.type === 'email' && (() => {
                  const emailRoutes = routes.filter((r) => r.type === 'email')
                  const isFirstEmailRoute = emailRoutes.length > 0 && emailRoutes[0].id === selected.id
                  const smtpOptional = !isFirstEmailRoute
                  const canTest = !!selected.params.to?.trim() && (!!selected.params.smtpHost?.trim() || smtpHosts.length > 0)
                  const optionalAdornment = smtpOptional ? (
                    <InputAdornment position="end">
                      <Typography component="span" variant="caption" color="text.secondary">(optional)</Typography>
                    </InputAdornment>
                  ) : undefined
                  return (
                    <>
                      {smtpHosts.length > 0 && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                          Gespeicherte SMTP-Verbindungen (Fallback):{' '}
                          {smtpHosts.map((s) => `${s.smtpHost}:${s.smtpPort ?? 587}`).join(', ')}
                        </Typography>
                      )}
                      <TextField
                        fullWidth
                        label="E-Mail-Adresse(n)"
                        value={selected.params.to ?? ''}
                        onChange={(e) => updateParams(selected.id, 'to', e.target.value)}
                        placeholder="empfaenger@beispiel.de, zweite@beispiel.de"
                        sx={{ mb: 1.5 }}
                      />
                      <TextField
                        fullWidth
                        label="SMTP-Host"
                        value={selected.params.smtpHost ?? ''}
                        onChange={(e) => updateParams(selected.id, 'smtpHost', e.target.value)}
                        placeholder="smtp.beispiel.de"
                        InputProps={{ endAdornment: optionalAdornment }}
                        sx={{ mb: 1.5 }}
                      />
                      <TextField
                        fullWidth
                        type="number"
                        label="SMTP-Port"
                        value={selected.params.smtpPort ?? 587}
                        onChange={(e) =>
                          updateParams(selected.id, 'smtpPort', parseInt(e.target.value, 10) || 587)
                        }
                        InputProps={{ endAdornment: optionalAdornment }}
                        sx={{ mb: 1.5 }}
                      />
                      <FormControl fullWidth sx={{ mb: 1.5 }}>
                        <InputLabel>Verschlüsselung{smtpOptional ? ' (optional)' : ''}</InputLabel>
                        <Select
                          value={selected.params.smtpEncryption ?? 'starttls'}
                          label={`Verschlüsselung${smtpOptional ? ' (optional)' : ''}`}
                          onChange={(e) =>
                            updateParams(selected.id, 'smtpEncryption', e.target.value as 'none' | 'starttls' | 'tls')
                          }
                        >
                          {SMTP_ENCRYPTION_OPTIONS.map((opt) => (
                            <MenuItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                      <TextField
                        fullWidth
                        label="SMTP-Benutzer"
                        value={selected.params.smtpUser ?? ''}
                        onChange={(e) => updateParams(selected.id, 'smtpUser', e.target.value)}
                        InputProps={{ endAdornment: optionalAdornment ?? <InputAdornment position="end"><Typography component="span" variant="caption" color="text.secondary">(optional)</Typography></InputAdornment> }}
                        sx={{ mb: 1.5 }}
                      />
                      <TextField
                        fullWidth
                        type="password"
                        label="SMTP-Passwort"
                        value={selected.params.smtpPass ?? ''}
                        onChange={(e) => updateParams(selected.id, 'smtpPass', e.target.value)}
                        InputProps={{ endAdornment: optionalAdornment ?? <InputAdornment position="end"><Typography component="span" variant="caption" color="text.secondary">(optional)</Typography></InputAdornment> }}
                        sx={{ mb: 2 }}
                      />
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button
                          variant="contained"
                          onClick={handleTestEmail}
                          disabled={testing || !canTest}
                        >
                          {testing ? 'Wird gesendet…' : 'Test-E-Mail senden'}
                        </Button>
                      </Box>
                    </>
                  )
                })()}

                {selected.type === 'telegram' && (
                  <>
                    <TextField
                      fullWidth
                      label="Bot-Token"
                      value={selected.params.botToken ?? ''}
                      onChange={(e) => updateParams(selected.id, 'botToken', e.target.value)}
                      placeholder="123456789:ABCdefGHIjklMNOpqrsTUVwxyz"
                      InputProps={{
                        endAdornment: (
                          <InputAdornment position="end">
                            <Tooltip title="Hilfe: Bot-Token erhalten">
                              <IconButton
                                size="small"
                                onClick={(e) => setBotTokenHelpAnchor(e.currentTarget)}
                                onMouseDown={(e) => e.preventDefault()}
                                aria-label="Hilfe zum Bot-Token"
                                edge="end"
                              >
                                <HelpOutlineIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </InputAdornment>
                        ),
                      }}
                      sx={{ mb: 1.5 }}
                    />
                    <Popover
                      open={!!botTokenHelpAnchor}
                      anchorEl={botTokenHelpAnchor}
                      onClose={() => setBotTokenHelpAnchor(null)}
                      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                    >
                      <Box sx={{ p: 2, maxWidth: 360 }}>
                        <Typography variant="subtitle2" gutterBottom>
                          Bot-Token erhalten
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
                          {`1. Öffnen Sie Telegram (App oder Web).

2. Suchen Sie nach „@BotFather“.

3. Senden Sie /newbot (neuer Bot) oder /mybots (vorhandenen Bot bearbeiten).

4. Folgen Sie den Anweisungen und wählen Sie einen Namen für Ihren Bot.

5. BotFather sendet Ihnen den Bot-Token (z. B. 123456789:ABCdef…).

6. Kopieren Sie den Token und fügen Sie ihn hier ein.`}
                        </Typography>
                      </Box>
                    </Popover>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mb: 2 }}>
                      <Button
                        variant="outlined"
                        startIcon={<TelegramIcon />}
                        onClick={handleOpenTelegramConnect}
                        disabled={connectLoading || !selected.params.botToken?.trim()}
                      >
                        {connectLoading ? 'Verbindung wird vorbereitet…' : 'Telegram verbinden'}
                      </Button>
                      {getTelegramChatIds(selected).length > 0 && (
                        <>
                          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
                            Verbunden: {getTelegramChatIds(selected).join(', ')}
                          </Typography>
                          <Button
                            variant="contained"
                            onClick={handleTestTelegram}
                            disabled={testingTelegram || !selected.params.botToken?.trim()}
                            sx={{ ml: 'auto' }}
                          >
                            {testingTelegram ? 'Wird gesendet…' : 'Test senden'}
                          </Button>
                        </>
                      )}
                    </Box>
                    {getTelegramChatIds(selected).length === 0 && (
                      <TextField
                        fullWidth
                        label="Chat-ID (optional, manuell)"
                        value={selected.params.chatId ?? ''}
                        onChange={(e) => updateParams(selected.id, 'chatId', e.target.value)}
                        placeholder="-1001234567890"
                        helperText="Oder per Assistent verbinden. Telegram-Chat-ID oder Gruppen-ID."
                        sx={{ mb: 2 }}
                      />
                    )}
                  </>
                )}

                {selected.type === 'callmebot' && (
                  <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                      <Link href="https://www.callmebot.com/" target="_blank" rel="noopener noreferrer">
                        Auf CallMeBot.com anmelden
                      </Link>
                      {' '}– Kostenlose Benachrichtigungen per WhatsApp oder Telegram (nur persönliche Nutzung).
                    </Typography>
                    <FormControl fullWidth sx={{ mb: 1.5 }}>
                      <InputLabel>Kanal</InputLabel>
                      <Select
                        value={selected.params.callmebotSubType ?? 'whatsapp'}
                        label="Kanal"
                        onChange={(e) => updateParams(selected.id, 'callmebotSubType', e.target.value as 'whatsapp' | 'telegram')}
                      >
                        <MenuItem value="whatsapp">WhatsApp</MenuItem>
                        <MenuItem value="telegram">Telegram</MenuItem>
                      </Select>
                    </FormControl>
                    {selected.params.callmebotSubType === 'telegram' ? (
                      <TextField
                        fullWidth
                        label="Telegram-Benutzername"
                        value={selected.params.callmebotUser ?? ''}
                        onChange={(e) => updateParams(selected.id, 'callmebotUser', e.target.value)}
                        placeholder="@dein_benutzername"
                        helperText="Mit @ beginnend. Zuerst bei @CallMeBot_txtbot mit /start anmelden."
                        sx={{ mb: 1.5 }}
                      />
                    ) : (
                      <>
                        <TextField
                          fullWidth
                          label="Telefonnummer"
                          value={selected.params.callmebotPhone ?? ''}
                          onChange={(e) => updateParams(selected.id, 'callmebotPhone', e.target.value)}
                          placeholder="+49 123 456789"
                          helperText="Mit Ländervorwahl. Bei CallMeBot für WhatsApp registrieren."
                          sx={{ mb: 1.5 }}
                        />
                        <TextField
                          fullWidth
                          label="API-Key"
                          type="password"
                          value={selected.params.callmebotApikey ?? ''}
                          onChange={(e) => updateParams(selected.id, 'callmebotApikey', e.target.value)}
                          placeholder="API-Key von CallMeBot"
                          helperText="Nach Registrierung per WhatsApp erhalten."
                          sx={{ mb: 1.5 }}
                        />
                      </>
                    )}
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <Button
                        variant="contained"
                        onClick={handleTestCallMeBot}
                        disabled={
                          testingCallMeBot ||
                          ((selected.params.callmebotSubType ?? 'whatsapp') === 'whatsapp'
                            ? !selected.params.callmebotPhone?.trim() || !selected.params.callmebotApikey?.trim()
                            : !selected.params.callmebotUser?.trim())
                        }
                      >
                        {testingCallMeBot ? 'Wird gesendet…' : 'Test senden'}
                      </Button>
                    </Box>
                  </>
                )}

                {selected.type === 'mqtt' && (
                  <TextField
                    fullWidth
                    label="Topic"
                    value={selected.params.topic ?? ''}
                    onChange={(e) => updateParams(selected.id, 'topic', e.target.value)}
                    placeholder="safehaccp/alarms/temperatur"
                    helperText="MQTT-Topic für Alarme (nutzt ggf. MQTT-Broker aus MQTT-Konfiguration)"
                    sx={{ mb: 2 }}
                  />
                )}

                {selected.type === 'safehaccpmobile' && (
                  <>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>
                      Benutzer für App-Benachrichtigung
                    </Typography>
                    <FormGroup sx={{ mb: 2 }}>
                      {users.map((u) => (
                        <FormControlLabel
                          key={u.id}
                          control={
                            <Checkbox
                              checked={(selected.params.userIds ?? []).includes(u.id)}
                              onChange={() => toggleUserId(selected.id, u.id)}
                            />
                          }
                          label={`${u.username} (${u.role})`}
                        />
                      ))}
                      {users.length === 0 && (
                        <Typography variant="body2" color="text.secondary">
                          Keine Benutzer vorhanden.
                        </Typography>
                      )}
                    </FormGroup>
                  </>
                )}
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Wählen Sie einen Alarmweg oder fügen Sie einen neuen hinzu.
              </Typography>
            )}
          </CardContent>
        </Card>

        <Card className="config-container" sx={{ minWidth: 300, maxWidth: 400, display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
          <CardContent sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
            <Typography variant="subtitle2" sx={{ mb: 1, flexShrink: 0 }}>
              Gesendete Nachrichten
            </Typography>
            {selectedId ? (
              messages.length > 0 ? (
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontSize: '0.75rem' }}>Datum & Uhrzeit</TableCell>
                      <TableCell sx={{ fontSize: '0.75rem' }}>Titel</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {messages.map((m, i) => (
                      <Tooltip key={i} title={m.message} placement="left">
                        <TableRow hover sx={{ cursor: 'default' }}>
                          <TableCell sx={{ fontSize: '0.75rem' }}>
                            {m.sentAt
                              ? new Date(m.sentAt).toLocaleString('de-DE', {
                                  dateStyle: 'short',
                                  timeStyle: 'medium',
                                })
                              : '—'}
                          </TableCell>
                          <TableCell sx={{ fontSize: '0.75rem' }}>{m.title || '—'}</TableCell>
                        </TableRow>
                      </Tooltip>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Noch keine Nachrichten über diesen Alarmweg gesendet.
                </Typography>
              )
            ) : (
              <Typography variant="body2" color="text.secondary">
                Alarmweg auswählen.
              </Typography>
            )}
          </CardContent>
        </Card>
      </Box>

      <Dialog open={telegramModalOpen} onClose={handleCloseTelegramModal} maxWidth="sm" fullWidth>
        <DialogTitle>Telegram verbinden</DialogTitle>
        <DialogContent>
          <Snackbar
            open={!!(connectError || connected)}
            autoHideDuration={connected ? 4000 : undefined}
            onClose={() => { setConnectError(''); setConnected(false) }}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          >
            <Alert
              severity={connectError ? 'error' : 'success'}
              onClose={() => { setConnectError(''); setConnected(false) }}
              sx={{ width: '100%' }}
            >
              {connectError || (connected ? 'Erfolgreich verbunden. Sie erhalten nun Alarme über Telegram.' : '')}
            </Alert>
          </Snackbar>
          {link ? (
            <>
              <Typography variant="body2" sx={{ mb: 1.5 }}>
                Öffnen Sie den folgenden Link auf Ihrem Smartphone (oder tippen Sie /start im Bot):
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <TextField
                  fullWidth
                  size="small"
                  value={link}
                  InputProps={{ readOnly: true }}
                  sx={{ fontFamily: 'monospace', fontSize: '0.85rem' }}
                />
                <Tooltip title="Link kopieren">
                  <IconButton
                    onClick={() => navigator.clipboard?.writeText(link)}
                    size="small"
                    aria-label="Kopieren"
                  >
                    <ContentCopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                <QRCodeSVG value={link} size={160} level="M" />
              </Box>
              <Button
                size="small"
                startIcon={showAnleitung ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                onClick={() => setShowAnleitung(!showAnleitung)}
                sx={{ mb: 1 }}
              >
                Kurzanleitung
              </Button>
              <Collapse in={showAnleitung}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-line' }}>
                  {`1. Telegram auf dem Smartphone öffnen
2. Link antippen oder QR-Code scannen
3. Im Chat auf "Start" tippen
4. Fertig – die Verbindung wird automatisch erkannt.`}
                </Typography>
              </Collapse>
              <Typography variant="body2" color="text.secondary">
                Warten auf Verbindung…
              </Typography>
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseTelegramModal}>{connected ? 'Schließen' : 'Abbrechen'}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
