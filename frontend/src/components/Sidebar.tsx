import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  Box,
  Collapse,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Popover,
  Typography,
  useTheme,
  alpha,
} from '@mui/material'
import { NAV_ITEMS, type NavItem } from '../config/nav'

interface SidebarProps {
  expanded: boolean
}
import { useUser } from '../hooks/useUser'

const SIDEBAR_WIDTH_EXPANDED = 260
const SIDEBAR_WIDTH_COLLAPSED = 56
const FLOATING_MENU_TIMEOUT_MS = 15000

function getActivePath(pathname: string, item: NavItem): boolean {
  if (item.path === '/' && pathname === '/') return true
  if (item.path !== '/' && pathname === item.path) return true
  return Boolean(item.children?.some((c) => pathname === c.path || pathname.startsWith(c.path + '/')))
}

function getAccordionOpen(pathname: string, items: NavItem[]): string | null {
  for (const item of items) {
    if (!item.children?.length) continue
    if (pathname === item.path || item.children.some((c) => pathname === c.path || pathname.startsWith(c.path + '/')))
      return item.path
  }
  return null
}

export default function Sidebar({ expanded }: SidebarProps) {
  const theme = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const { hasPermission } = useUser()
  const [accordionOpen, setAccordionOpen] = useState<string | null>(() =>
    getAccordionOpen(location.pathname, NAV_ITEMS)
  )
  const [floatingAnchor, setFloatingAnchor] = useState<HTMLElement | null>(null)
  const [floatingItem, setFloatingItem] = useState<NavItem | null>(null)
  const floatingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission)
  )

  // Sync accordion with current route
  useEffect(() => {
    setAccordionOpen((prev) => {
      const next = getAccordionOpen(location.pathname, NAV_ITEMS)
      return next ?? prev
    })
  }, [location.pathname])

  // Close floating menu after 15s
  useEffect(() => {
    if (!floatingAnchor || !floatingItem) return
    floatingTimeoutRef.current = setTimeout(() => {
      setFloatingAnchor(null)
      setFloatingItem(null)
    }, FLOATING_MENU_TIMEOUT_MS)
    return () => {
      if (floatingTimeoutRef.current) clearTimeout(floatingTimeoutRef.current)
    }
  }, [floatingAnchor, floatingItem])

  const handleMainClick = useCallback(
    (item: NavItem, el?: HTMLElement) => {
      if (expanded) {
        navigate(item.path)
        if (item.children?.length) {
          setAccordionOpen((prev) => (prev === item.path ? null : item.path))
        } else {
          setAccordionOpen(null)
        }
      } else {
        navigate(item.path)
        if (item.children?.length && el) {
          setFloatingAnchor(el)
          setFloatingItem(item)
          if (floatingTimeoutRef.current) clearTimeout(floatingTimeoutRef.current)
        }
      }
    },
    [expanded, navigate]
  )

  const handleSubClick = useCallback(
    (path: string) => {
      navigate(path)
      setFloatingAnchor(null)
      setFloatingItem(null)
      if (floatingTimeoutRef.current) clearTimeout(floatingTimeoutRef.current)
    },
    [navigate]
  )

  const handleCloseFloating = useCallback(() => {
    setFloatingAnchor(null)
    setFloatingItem(null)
    if (floatingTimeoutRef.current) clearTimeout(floatingTimeoutRef.current)
  }, [])

  return (
    <>
      <Box
        component="aside"
        sx={{
          width: expanded ? SIDEBAR_WIDTH_EXPANDED : SIDEBAR_WIDTH_COLLAPSED,
          flexShrink: 0,
          borderRight: 1,
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.primary.main, 0.04),
          display: 'flex',
          flexDirection: 'column',
          transition: theme.transitions.create('width', {
            duration: theme.transitions.duration.enteringScreen,
            easing: theme.transitions.easing.easeInOut,
          }),
          overflow: 'hidden',
        }}
      >
        <List disablePadding sx={{ py: 1, flex: 1 }}>
          {visibleItems.map((item) => {
            const isActive = getActivePath(location.pathname, item)
            const isAccordionOpen = accordionOpen === item.path
            const hasChildren = Boolean(item.children?.length)

            return (
              <Box key={item.path}>
                <ListItemButton
                  onClick={(e) => handleMainClick(item, e.currentTarget)}
                  selected={isActive && !hasChildren}
                  sx={{
                    mx: 1,
                    borderRadius: 2,
                    mb: 0.5,
                    '&.Mui-selected': {
                      bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
                      '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.18) },
                    },
                    transition: theme.transitions.create(['background-color', 'transform'], {
                      duration: theme.transitions.duration.short,
                    }),
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: expanded ? 40 : 32,
                      color: isActive ? 'primary.main' : 'text.secondary',
                    }}
                  >
                    {item.icon}
                  </ListItemIcon>
                  {expanded && (
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{
                        variant: 'body2',
                        fontWeight: isActive ? 600 : 500,
                      }}
                    />
                  )}
                </ListItemButton>

                {expanded && hasChildren && (
                  <Collapse in={isAccordionOpen} timeout="auto" unmountOnExit>
                    <List disablePadding sx={{ pl: 2, pr: 1, pb: 0.5 }}>
                      {item.children!.map((sub) => {
                        const subActive = location.pathname === sub.path
                        return (
                          <ListItemButton
                            key={sub.path}
                            onClick={() => navigate(sub.path)}
                            selected={subActive}
                            sx={{
                              borderRadius: 2,
                              py: 0.75,
                              '&.Mui-selected': {
                                bgcolor: (t) => alpha(t.palette.primary.main, 0.08),
                                '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.14) },
                              },
                              transition: theme.transitions.create('background-color', {
                                duration: theme.transitions.duration.short,
                              }),
                            }}
                          >
                            <ListItemIcon sx={{ minWidth: 36 }}>{sub.icon}</ListItemIcon>
                            <ListItemText
                              primary={sub.label}
                              primaryTypographyProps={{ variant: 'body2' }}
                            />
                          </ListItemButton>
                        )
                      })}
                    </List>
                  </Collapse>
                )}
              </Box>
            )
          })}
        </List>
      </Box>

      <Popover
        open={Boolean(floatingAnchor && floatingItem)}
        anchorEl={floatingAnchor}
        onClose={handleCloseFloating}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.5,
              ml: 0.5,
              minWidth: 220,
              borderRadius: 2,
              boxShadow: theme.shadows[8],
              overflow: 'visible',
              animation: 'fadeIn 0.2s ease-out',
              '@keyframes fadeIn': {
                from: { opacity: 0, transform: 'translateX(-8px)' },
                to: { opacity: 1, transform: 'translateX(0)' },
              },
            },
          },
        }}
      >
        {floatingItem?.children && (
          <List dense sx={{ py: 0.5 }}>
            <Typography variant="overline" sx={{ px: 2, pt: 1, pb: 0.5, color: 'text.secondary' }}>
              {floatingItem.label}
            </Typography>
            {floatingItem.children.map((sub) => {
              const subActive = location.pathname === sub.path
              return (
                <ListItemButton
                  key={sub.path}
                  onClick={() => handleSubClick(sub.path)}
                  selected={subActive}
                  sx={{
                    mx: 1,
                    borderRadius: 2,
                    '&.Mui-selected': {
                      bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36 }}>{sub.icon}</ListItemIcon>
                  <ListItemText primary={sub.label} primaryTypographyProps={{ variant: 'body2' }} />
                </ListItemButton>
              )
            })}
          </List>
        )}
      </Popover>
    </>
  )
}
