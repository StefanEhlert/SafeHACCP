import { useState, useEffect, useCallback } from 'react'
import { Box, Card, CardContent, TextField, Button, Typography, Alert, Snackbar, IconButton, Tooltip } from '@mui/material'
import PrintIcon from '@mui/icons-material/Print'
import DeleteIcon from '@mui/icons-material/Delete'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import { fetchApi } from '../../api/client'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'

interface Printer { name: string; address: string; port?: number }

export default function PrintersConfig() {
  const [list, setList] = useState<Printer[]>([])
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchApi<{ printers: { list: (Printer & { queue?: string })[] } }>('/config')
      .then((r) => {
        const raw = r.printers?.list ?? []
        setList(raw.map((p) => ({
          name: p.name,
          address: p.address ?? p.queue ?? '',
          port: p.port ?? 9100,
        })))
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  const save = useCallback(async (l: Printer[]) => {
    setError('')
    try {
      await fetchApi('/config/printers', {
        method: 'PUT',
        body: JSON.stringify({ list: l }),
      })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    }
  }, [])

  useDebouncedSave(list, save, 600, loaded)

  const add = () => setList([...list, { name: '', address: '', port: 9100 }])
  const remove = (i: number) => setList(list.filter((_, j) => j !== i))
  const update = (i: number, p: Partial<Printer>) => setList(list.map((x, j) => j === i ? { ...x, ...p } : x))

  const [testingIndex, setTestingIndex] = useState<number | null>(null)
  const [testPrintOk, setTestPrintOk] = useState(false)
  const [testPrintMessage, setTestPrintMessage] = useState('')
  const handleTestPrint = async (p: Printer, i: number) => {
    if (!p.address.trim()) return
    setError('')
    setTestingIndex(i)
    setTestPrintOk(false)
    setTestPrintMessage('')
    try {
      const res = await fetchApi<{ message?: string }>('/config/printers/test', {
        method: 'POST',
        body: JSON.stringify({ address: p.address.trim(), port: p.port ?? 9100, name: p.name || 'Testdrucker' }),
      })
      setTestPrintMessage(res?.message ?? 'Testseite an Drucker gesendet.')
      setTestPrintOk(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Testdruck fehlgeschlagen')
    } finally {
      setTestingIndex(null)
    }
  }

  const snackbarMessage = error || (saved ? 'Gespeichert.' : '') || (testPrintOk ? testPrintMessage : '')
  const snackbarSeverity = error ? 'error' : 'success'

  return (
    <>
      <Snackbar
        open={!!snackbarMessage}
        autoHideDuration={saved || testPrintOk ? 4000 : undefined}
        onClose={() => { setError(''); setSaved(false); setTestPrintOk(false); setTestPrintMessage('') }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbarSeverity} onClose={() => { setError(''); setSaved(false); setTestPrintOk(false); setTestPrintMessage('') }} sx={{ width: '100%' }}>
          {snackbarMessage}
        </Alert>
      </Snackbar>
      <Typography variant="h5" gutterBottom>Drucker</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Netzwerkdrucker per IP/Hostname: Raw (Port 9100) oder IPP (Port 631). Bei Testdruck wird automatisch auf IPP zurückgefallen, wenn Raw fehlschlägt.
      </Typography>
      <Card className="config-container" sx={{ width: '100%', maxWidth: 900 }}>
        <CardContent>
          {list.map((p, i) => (
            <Box key={i} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1.5, alignItems: 'center' }}>
              <TextField label="Name" value={p.name} onChange={(e) => update(i, { name: e.target.value })} size="small" placeholder="z.B. Lager-Drucker" sx={{ minWidth: 140 }} />
              <TextField label="IP-Adresse / Hostname" value={p.address} onChange={(e) => update(i, { address: e.target.value })} size="small" placeholder="192.168.1.100" required sx={{ minWidth: 160 }} />
              <TextField label="Port" type="number" value={p.port ?? 9100} onChange={(e) => update(i, { port: parseInt(e.target.value, 10) || 9100 })} size="small" inputProps={{ min: 1, max: 65535 }} sx={{ width: 90 }} />
              <Tooltip title="Testseite drucken">
                <span style={{ flexShrink: 0 }}>
                  <IconButton
                    size="small"
                    onClick={() => handleTestPrint(p, i)}
                    disabled={!p.address.trim() || testingIndex === i}
                    aria-label="Testseite drucken"
                  >
                    <PrintIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Drucker-Weboberfläche öffnen">
                <span style={{ flexShrink: 0 }}>
                  <IconButton
                    size="small"
                    onClick={() => p.address.trim() && window.open(`http://${p.address.trim()}/`, '_blank', 'noopener,noreferrer')}
                    disabled={!p.address.trim()}
                    aria-label="Drucker-Weboberfläche öffnen"
                  >
                    <OpenInNewIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Entfernen">
                <IconButton size="small" color="error" onClick={() => remove(i)} aria-label="Entfernen" sx={{ flexShrink: 0 }}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          ))}
          <Button variant="outlined" onClick={add}>Drucker hinzufügen</Button>
        </CardContent>
      </Card>
    </>
  )
}
