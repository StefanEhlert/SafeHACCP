import { type ReactNode } from 'react'
import { useUser } from '../hooks/useUser'
import { Typography, Box } from '@mui/material'
import type { Permission } from '../hooks/useUser'

interface ProtectedModuleRouteProps {
  permission: Permission
  children: ReactNode
}

export default function ProtectedModuleRoute({ permission, children }: ProtectedModuleRouteProps) {
  const { hasPermission, isLoading, user } = useUser()

  if (isLoading) {
    return (
      <Box sx={{ py: 4 }}>
        <Typography color="text.secondary">Laden…</Typography>
      </Box>
    )
  }

  if (!user) {
    return (
      <Box sx={{ py: 4 }}>
        <Typography color="error">Bitte melden Sie sich an.</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          <a href="/admin">Zur Anmeldung</a>
        </Typography>
      </Box>
    )
  }

  if (!hasPermission(permission)) {
    return (
      <Box sx={{ py: 4 }}>
        <Typography color="error">Zugriff auf diesen Bereich verweigert.</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          Sie haben keine Berechtigung für diesen Programmbereich. Wenden Sie sich an einen Administrator.
        </Typography>
      </Box>
    )
  }

  return <>{children}</>
}
