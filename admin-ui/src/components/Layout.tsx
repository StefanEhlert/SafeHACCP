import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Box,
  IconButton,
  Tooltip,
} from '@mui/material'
import { clearToken } from '../api/client'

const MENU = [
  { path: '/config', label: 'Übersicht', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg> },
  { path: '/config/databases', label: 'Datenbanken', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C7.58 3 4 4.79 4 7s3.58 4 8 4 8-1.79 8-4-3.58-4-8-4zm0 6c-4.42 0-8-1.79-8-4s3.58-4 8-4 8 1.79 8 4-3.58 4-8 4zm0 6c-4.42 0-8-1.79-8-4s3.58-4 8-4 8 1.79 8 4-3.58 4-8 4z"/></svg> },
  { path: '/config/channels', label: 'Datenkanäle', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z"/></svg> },
  { path: '/config/company', label: 'Firmendaten', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z"/></svg> },
  { path: '/config/mqtt', label: 'MQTT', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/></svg> },
  { path: '/config/printers', label: 'Drucker', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z"/></svg> },
  { path: '/config/alarmwege', label: 'Alarmwege', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zm-3.5-6.5c.83 0 1.5-.67 1.5-1.5s-.67-1.5-1.5-1.5-1.5.67-1.5 1.5.67 1.5 1.5 1.5z"/></svg> },
  { path: '/config/users', label: 'Benutzer', icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg> },
]

const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" style={{ transform: open ? 'rotate(0deg)' : 'rotate(180deg)' }}>
    <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
  </svg>
)

const SIDEBAR_WIDTH = 260
const SIDEBAR_COLLAPSED = 72

export default function Layout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => {
    clearToken()
    navigate('/')
    window.location.reload()
  }

  const width = sidebarOpen ? SIDEBAR_WIDTH : SIDEBAR_COLLAPSED

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Drawer
        variant="permanent"
        sx={{
          width,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width,
            boxSizing: 'border-box',
            transition: 'width 0.2s',
            mt: '64px',
            borderRight: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
          },
        }}
      >
        <Box sx={{ py: 2, px: sidebarOpen ? 2 : 1.5 }}>
          <List disablePadding>
            {MENU.map(({ path, label, icon }) => (
              <Tooltip key={path} title={sidebarOpen ? '' : label} placement="right" disableHoverListener={sidebarOpen}>
                <ListItemButton
                  selected={location.pathname === path}
                  onClick={() => navigate(path)}
                  sx={{
                    borderRadius: 1,
                    mb: 0.5,
                    justifyContent: sidebarOpen ? 'flex-start' : 'center',
                    px: sidebarOpen ? 2 : 1.5,
                    minHeight: 48,
                  }}
                >
                  <Box sx={{ display: 'flex', flexShrink: 0, mr: sidebarOpen ? 2 : 0, color: 'inherit', '& svg': { width: 24, height: 24 } }}>
                    {icon}
                  </Box>
                  {sidebarOpen && (
                    <ListItemText primary={label} primaryTypographyProps={{ noWrap: true }} sx={{ overflow: 'hidden' }} />
                  )}
                </ListItemButton>
              </Tooltip>
            ))}
          </List>
        </Box>
      </Drawer>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
          <Toolbar>
            <IconButton
              color="inherit"
              onClick={() => setSidebarOpen((o) => !o)}
              sx={{ mr: 1 }}
              aria-label={sidebarOpen ? 'Sidebar einklappen' : 'Sidebar ausklappen'}
            >
              <ChevronIcon open={sidebarOpen} />
            </IconButton>
            <Typography variant="h6" sx={{ flex: 1 }}>
              SafeHACCP Konfiguration
            </Typography>
            <Button color="inherit" onClick={handleLogout}>
              Abmelden
            </Button>
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ flex: 1, p: 2, mt: '64px', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {children}
        </Box>
      </Box>
    </Box>
  )
}
