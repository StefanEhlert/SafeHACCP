import { Typography } from '@mui/material'
import PageLayout from '../components/PageLayout'

export default function Dashboard() {
  return (
    <PageLayout
      title="Dashboard"
      description="Willkommen bei SafeHACCP. Hier sehen Sie Temperaturübersichten, Reinigungszyklen und Dokumente."
    >
      <Typography color="text.secondary">
        Übersicht und Schnellzugriffe werden hier angezeigt.
      </Typography>
    </PageLayout>
  )
}
