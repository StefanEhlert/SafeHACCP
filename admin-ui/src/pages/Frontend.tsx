import { Box, Typography, Button, AppBar, Toolbar } from '@mui/material'
import { Link } from 'react-router-dom'
import SettingsIcon from '@mui/icons-material/Settings'
import { useUser } from '../hooks/useUser'
import { clearToken } from '../api/client'

export default function Frontend() {
  const { user, loading } = useUser()

  if (loading) {
    return (
      <Box sx={{ py: 4, textAlign: 'center' }}>
        <Typography color="text.secondary">Laden…</Typography>
      </Box>
    )
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static">
        <Toolbar>
          <Typography variant="h6" sx={{ flex: 1 }}>SafeHACCP</Typography>
          {user?.role === 'admin' && (
            <Button color="inherit" component={Link} to="/config" startIcon={<SettingsIcon />} sx={{ mr: 1 }}>
              Konfiguration
            </Button>
          )}
          <Button color="inherit" onClick={() => { clearToken(); window.location.href = '/admin/'; }}>
            Abmelden
          </Button>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flex: 1, p: 2, maxWidth: 600, mx: 'auto', width: '100%', py: 4 }}>
      <Typography variant="h4" gutterBottom>
        Willkommen bei SafeHACCP
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        {user?.username ? (
          <>Eingeloggt als <strong>{user.username}</strong> ({user.role === 'admin' ? 'Administrator' : user.role === 'operator' ? 'Operator' : 'Betrachter'}).</>
        ) : (
          'Sie sind angemeldet.'
        )}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Hier ist Ihr zentraler Einstieg. Mit der App können Sie Temperaturen, Reinigungslisten und Dokumente verwalten.
        {user?.role === 'admin' && ' Über „Konfiguration“ rechts oben gelangen Sie zu den Einstellungen.'}
      </Typography>
      </Box>
    </Box>
  )
}
