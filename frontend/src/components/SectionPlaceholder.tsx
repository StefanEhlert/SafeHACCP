import { Box, Typography } from '@mui/material'

interface SectionPlaceholderProps {
  title: string
  description?: string
  isSummary?: boolean
}

export default function SectionPlaceholder({ title, description, isSummary }: SectionPlaceholderProps) {
  return (
    <Box sx={{ maxWidth: 1200, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom color="primary">
        {title}
      </Typography>
      <Typography color="text.secondary" paragraph>
        {description ?? 'Bereich in Vorbereitung. Hier werden später Inhalte und Zusammenfassungen angezeigt.'}
        {isSummary && ' Hier finden Sie eine Übersicht und Schnellzugriffe zu den Unterbereichen.'}
      </Typography>
    </Box>
  )
}
