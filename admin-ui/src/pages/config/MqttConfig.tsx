import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, TextField, FormControlLabel, Switch, Typography, Alert, Snackbar, Button, Box } from '@mui/material'
import { fetchApi } from '../../api/client'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'

interface MqttConfig {
  enabled?: boolean
  url?: string
  topicPrefix?: string
}

export default function MqttConfig() {
  const [cfg, setCfg] = useState<MqttConfig>({ enabled: false, url: 'mqtt://localhost:1883', topicPrefix: 'safehaccp/alarms' })
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [testSuccess, setTestSuccess] = useState('')
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    fetchApi<{ mqtt: MqttConfig | null }>('/config')
      .then((r) => { if (r.mqtt) setCfg((prev) => ({ ...prev, ...r.mqtt })); setLoaded(true) })
      .catch(() => setLoaded(true))
  }, [])

  const save = useCallback(async (c: MqttConfig) => {
    setError('')
    try {
      await fetchApi('/config/mqtt', { method: 'PUT', body: JSON.stringify(c) })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    }
  }, [])

  useDebouncedSave(cfg, save, 600, loaded)

  const handleTestConnection = async () => {
    const url = (cfg.url ?? '').trim()
    if (!url) {
      setError('Bitte Broker-URL eingeben.')
      return
    }
    setError('')
    setTestSuccess('')
    setTesting(true)
    try {
      const res = await fetchApi<{ success: boolean; message?: string }>('/config/mqtt/test', {
        method: 'POST',
        body: JSON.stringify({ url, topicPrefix: cfg.topicPrefix || undefined }),
      })
      if (res.success) {
        setTestSuccess(res.message ?? 'Verbindung erfolgreich.')
      } else {
        setError(res.message ?? 'Test fehlgeschlagen.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Test fehlgeschlagen.')
    } finally {
      setTesting(false)
    }
  }

  const snackbarMessage = error || (saved ? 'Gespeichert.' : '') || testSuccess
  const snackbarSeverity = error ? 'error' : 'success'

  return (
    <>
      <Snackbar
        open={!!snackbarMessage}
        autoHideDuration={saved || testSuccess ? 4000 : undefined}
        onClose={() => { setError(''); setSaved(false); setTestSuccess('') }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbarSeverity} onClose={() => { setError(''); setSaved(false); setTestSuccess('') }} sx={{ width: '100%' }}>
          {snackbarMessage}
        </Alert>
      </Snackbar>
      <Typography variant="h5" gutterBottom>MQTT / OpenHAB</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Optional: Alarme (Temperatur, Reinigung) an einen MQTT-Broker senden. OpenHAB kann subscriben.
      </Typography>
      <Card className="config-container" sx={{ maxWidth: 500 }}>
        <CardContent>
          <FormControlLabel
            control={<Switch checked={!!cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} />}
            label="MQTT aktivieren"
            sx={{ mb: 2, display: 'block' }}
          />
          <TextField
            fullWidth
            label="Broker-URL"
            value={cfg.url ?? ''}
            onChange={(e) => setCfg({ ...cfg, url: e.target.value })}
            placeholder="mqtt://localhost:1883"
            sx={{ mb: 1.5 }}
          />
          <TextField
            fullWidth
            label="Topic-Präfix"
            value={cfg.topicPrefix ?? ''}
            onChange={(e) => setCfg({ ...cfg, topicPrefix: e.target.value })}
            placeholder="safehaccp/alarms"
            sx={{ mb: 2 }}
          />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              onClick={handleTestConnection}
              disabled={testing || !cfg.url?.trim()}
            >
              {testing ? 'Wird getestet…' : 'Verbindung testen'}
            </Button>
          </Box>
        </CardContent>
      </Card>
    </>
  )
}
