import { type ReactNode } from 'react'
import { alpha } from '@mui/material/styles'
import { Box, Paper, Typography } from '@mui/material'

interface PageLayoutProps {
  title: string
  description?: string
  children?: ReactNode
}

export default function PageLayout({ title, description, children }: PageLayoutProps) {
  return (
    <Box
      sx={{
        minHeight: '100%',
        display: 'flex',
        flexDirection: 'column',
        maxWidth: 1200,
        mx: 'auto',
        px: { xs: 2, sm: 4, md: 6 },
        width: '100%',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 2,
          flexWrap: 'wrap',
          flexShrink: 0,
          py: 1,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h4" color="primary" component="h1">
          {title}
        </Typography>
        {description && (
          <>
            <Typography
              component="span"
              sx={{
                color: 'divider',
                display: { xs: 'none', md: 'inline' },
                fontSize: '1.25rem',
              }}
            >
              ·
            </Typography>
            <Typography
              variant="body1"
              color="text.secondary"
              component="span"
              sx={{ display: { xs: 'none', md: 'inline' } }}
            >
              {description}
            </Typography>
          </>
        )}
      </Box>

      <Paper
        elevation={0}
        sx={{
          flex: 1,
          mt: 3,
          minHeight: '60vh',
          minWidth: '90%',
          p: 2,
          borderRadius: 2,
          border: 1,
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.primary.main, 0.04),
        }}
      >
        {children}
      </Paper>
    </Box>
  )
}
