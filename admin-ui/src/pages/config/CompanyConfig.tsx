import { useState, useEffect, useCallback, useRef } from 'react'
import { Box, Card, CardContent, TextField, Typography, Alert, Snackbar, IconButton, Tooltip } from '@mui/material'
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate'
import DeleteIcon from '@mui/icons-material/Delete'
import { fetchApi } from '../../api/client'
import { useDebouncedSave } from '../../hooks/useDebouncedSave'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

interface CompanyData {
  name?: string
  address?: string
  zip?: string
  city?: string
  country?: string
  phone?: string
  email?: string
  vatId?: string
  logoUrl?: string
}

export default function CompanyConfig() {
  const [data, setData] = useState<CompanyData>({})
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [logoHover, setLogoHover] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetchApi<{ data: CompanyData | null }>('/company')
      .then((r) => { if (r.data) setData(r.data); setLoaded(true) })
      .catch(() => setLoaded(true))
  }, [])

  const save = useCallback(async (d: CompanyData) => {
    setError('')
    try {
      await fetchApi('/company', { method: 'PUT', body: JSON.stringify(d) })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen')
    }
  }, [])

  useDebouncedSave(data, save, 600, loaded)

  const setLogo = useCallback((dataUrl: string) => {
    setData((prev) => ({ ...prev, logoUrl: dataUrl }))
  }, [])

  const clearLogo = useCallback(() => {
    setData((prev) => ({ ...prev, logoUrl: '' }))
  }, [])

  const handleAddLogo = useCallback(async () => {
    try {
      const items = await navigator.clipboard.read().catch(() => [])
      for (const item of items) {
        for (const type of IMAGE_TYPES) {
          if (item.types.includes(type)) {
            const blob = await item.getType(type)
            const dataUrl = await blobToDataUrl(blob)
            setLogo(dataUrl)
            return
          }
        }
      }
    } catch { /* clipboard read failed or no image */ }
    fileInputRef.current?.click()
  }, [setLogo])

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !IMAGE_TYPES.includes(file.type)) return
    blobToDataUrl(file).then(setLogo)
  }, [setLogo])

  const hasLogo = !!(data.logoUrl && (data.logoUrl.startsWith('data:') || data.logoUrl.startsWith('http')))

  const snackbarMessage = error || (saved ? 'Gespeichert.' : '')
  const snackbarSeverity = error ? 'error' : 'success'

  return (
    <>
      <Snackbar
        open={!!snackbarMessage}
        autoHideDuration={saved ? 2500 : undefined}
        onClose={() => { setError(''); setSaved(false) }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbarSeverity} onClose={() => { setError(''); setSaved(false) }} sx={{ width: '100%' }}>
          {snackbarMessage}
        </Alert>
      </Snackbar>
      <Typography variant="h5" gutterBottom>Firmendaten</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Diese Daten werden in generierten Dokumenten (Protokolle, Reports) verwendet.
      </Typography>
      <Card className="config-container" sx={{ maxWidth: 700 }}>
        <CardContent>
          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            <Box sx={{ flex: 1, minWidth: 280 }}>
          <TextField fullWidth label="Firmenname" value={data.name ?? ''} onChange={(e) => setData({ ...data, name: e.target.value })} sx={{ mb: 1.5 }} />
          <TextField fullWidth label="Straße / Nr." value={data.address ?? ''} onChange={(e) => setData({ ...data, address: e.target.value })} sx={{ mb: 1.5 }} />
          <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
            <TextField label="PLZ" value={data.zip ?? ''} onChange={(e) => setData({ ...data, zip: e.target.value })} sx={{ width: 100 }} />
            <TextField label="Ort" value={data.city ?? ''} onChange={(e) => setData({ ...data, city: e.target.value })} sx={{ flex: 1 }} />
          </Box>
          <TextField fullWidth label="Land" value={data.country ?? ''} onChange={(e) => setData({ ...data, country: e.target.value })} sx={{ mb: 1.5 }} />
          <TextField fullWidth label="Telefon" value={data.phone ?? ''} onChange={(e) => setData({ ...data, phone: e.target.value })} sx={{ mb: 1.5 }} />
          <TextField fullWidth label="E-Mail" type="email" value={data.email ?? ''} onChange={(e) => setData({ ...data, email: e.target.value })} sx={{ mb: 1.5 }} />
          <TextField fullWidth label="USt-ID" value={data.vatId ?? ''} onChange={(e) => setData({ ...data, vatId: e.target.value })} />
            </Box>
            <Box
              sx={{
                width: 140,
                height: 140,
                flexShrink: 0,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                overflow: 'hidden',
                bgcolor: 'grey.100',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}
              onMouseEnter={() => setLogoHover(true)}
              onMouseLeave={() => setLogoHover(false)}
            >
              {hasLogo ? (
                <Box component="img" src={data.logoUrl} alt="Logo" sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              ) : (
                <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', px: 1 }}>Logo</Typography>
              )}
              {logoHover && (
                <Box sx={{ position: 'absolute', bottom: 4, right: 4, display: 'flex', gap: 0.5 }}>
                  <Tooltip title={hasLogo ? 'Logo ersetzen (Zwischenablage oder Datei)' : 'Logo hinzufügen (Zwischenablage oder Datei)'}>
                    <IconButton
                      size="small"
                      onClick={handleAddLogo}
                      sx={{ bgcolor: 'background.paper', boxShadow: 1, '&:hover': { bgcolor: 'background.paper' } }}
                      aria-label="Logo hinzufügen oder ersetzen"
                    >
                      <AddPhotoAlternateIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  {hasLogo && (
                    <Tooltip title="Logo entfernen">
                      <IconButton
                        size="small"
                        onClick={clearLogo}
                        sx={{ bgcolor: 'background.paper', boxShadow: 1, '&:hover': { bgcolor: 'background.paper' } }}
                        aria-label="Logo entfernen"
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
              )}
            </Box>
          </Box>
          <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileSelect} aria-hidden />
        </CardContent>
      </Card>
    </>
  )
}
