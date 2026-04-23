import { Routes, Route, Navigate } from 'react-router-dom'
import { Typography } from '@mui/material'
import DatabasesConfig from './config/DatabasesConfig'
import DataChannelsConfig from './config/DataChannelsConfig'
import CompanyConfig from './config/CompanyConfig'
import MqttConfig from './config/MqttConfig'
import PrintersConfig from './config/PrintersConfig'
import AlarmwegeConfig from './config/AlarmwegeConfig'
import UsersConfig from './config/UsersConfig'

function Overview() {
  return (
    <>
      <Typography variant="h5" gutterBottom>Konfigurationsübersicht</Typography>
      <Typography color="text.secondary">
        Wählen Sie einen Bereich aus dem Menü: Datenbanken, Firmendaten, MQTT, Drucker, Alarmwege oder Benutzerverwaltung.
      </Typography>
    </>
  )
}

export default function ConfigDashboard() {
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="databases" element={<DatabasesConfig />} />
      <Route path="channels" element={<DataChannelsConfig />} />
      <Route path="company" element={<CompanyConfig />} />
      <Route path="mqtt" element={<MqttConfig />} />
      <Route path="printers" element={<PrintersConfig />} />
      <Route path="alarmwege" element={<AlarmwegeConfig />} />
      <Route path="users" element={<UsersConfig />} />
      <Route path="*" element={<Navigate to="/config" replace />} />
    </Routes>
  )
}
