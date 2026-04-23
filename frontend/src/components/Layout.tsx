import { type ReactNode, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { alpha } from '@mui/material/styles'
import { AppBar, Toolbar, Typography, Box, IconButton, Chip } from '@mui/material'
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded'
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded'
import SettingsIcon from '@mui/icons-material/Settings'
import LogoutIcon from '@mui/icons-material/Logout'
import LoginIcon from '@mui/icons-material/Login'
import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import { getToken, clearToken } from '../api/client'
import { useThemeMode } from '../context/ThemeModeContext'
import Sidebar from './Sidebar'

const API_BASE = '/api'

interface LayoutProps {
  children: ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const token = getToken()
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  const { mode, toggleTheme } = useThemeMode()

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const r = await fetch(`${API_BASE}/health`)
      if (!r.ok) throw new Error('Health check failed')
      return r.json() as Promise<{ status: string; service: string; version: string }>
    },
  })

  const handleLogout = () => {
    clearToken()
    window.location.href = '/'
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100vh', minHeight: 0, overflow: 'hidden' }}>
      <AppBar position="static" color="primary" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar variant="dense">
          <IconButton
            color="inherit"
            onClick={() => setSidebarExpanded((e) => !e)}
            size="small"
            sx={{ mr: 0.5 }}
            aria-label={sidebarExpanded ? 'Sidebar einklappen' : 'Sidebar ausklappen'}
          >
            {sidebarExpanded ? <ChevronLeftRoundedIcon /> : <ChevronRightRoundedIcon />}
          </IconButton>
          <Typography
            variant="h6"
            component={Link}
            to="/"
            sx={{ fontWeight: 700, color: 'inherit', textDecoration: 'none' }}
          >
            SafeHACCP
          </Typography>
          <Typography variant="body2" sx={{ ml: 1, opacity: 0.9 }}>
            Sicher. Sauber. Smart.
          </Typography>
          <Box sx={{ flex: 1 }} />
          {health && (
            <Chip
              label={
                <>
                  {health.service}
                  <Box component="span" sx={{ mx: 0.5, opacity: 0.7 }}>:</Box>
                  <Box component="span" sx={{ color: 'success.light', fontWeight: 600 }}>
                    {health.status}
                  </Box>
                </>
              }
              size="small"
              sx={{
                height: 24,
                fontWeight: 500,
                bgcolor: (t) => alpha(t.palette.common.white, 0.2),
                color: 'inherit',
                mr: 2,
                '& .MuiChip-label': { px: 1.5, display: 'flex', alignItems: 'center' },
              }}
            />
          )}
          <IconButton
            color="inherit"
            size="small"
            onClick={toggleTheme}
            sx={{ mr: 0.5 }}
            aria-label={mode === 'light' ? 'Dunkelmodus' : 'Hellmodus'}
          >
            {mode === 'light' ? <DarkModeIcon /> : <LightModeIcon />}
          </IconButton>
          {token ? (
            <>
              <IconButton
                href="/admin/config"
                target="_blank"
                rel="noopener noreferrer"
                color="inherit"
                size="small"
                sx={{ mr: 0.5 }}
                aria-label="Konfiguration (in neuem Tab)"
              >
                <SettingsIcon />
              </IconButton>
              <IconButton color="inherit" size="small" onClick={handleLogout} aria-label="Abmelden">
                <LogoutIcon />
              </IconButton>
            </>
          ) : (
            <IconButton
              href="/admin/config"
              target="_blank"
              rel="noopener noreferrer"
              color="inherit"
              size="small"
              aria-label="Anmelden / Konfiguration (in neuem Tab)"
            >
              <LoginIcon />
            </IconButton>
          )}
        </Toolbar>
      </AppBar>
      <Box sx={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <Sidebar expanded={sidebarExpanded} />
        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            overflowX: 'auto',
            overflowY: 'scroll',
          }}
        >
          {children}
          {/* Spacer: erzwingt Überlauf, damit die Scrollbar dauerhaft Platz reserviert */}
          <Box component="span" aria-hidden sx={{ display: 'block', minHeight: '101%' }} />
        </Box>
      </Box>
      {health?.version && (
        <Box
          sx={{
            position: 'fixed',
            bottom: 12,
            right: 12,
            px: 1.5,
            py: 0.5,
            borderRadius: 1,
            bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
            border: 1,
            borderColor: 'divider',
            typography: 'caption',
            color: 'text.secondary',
            fontWeight: 500,
          }}
        >
          v{health.version}
        </Box>
      )}
    </Box>
  )
}
