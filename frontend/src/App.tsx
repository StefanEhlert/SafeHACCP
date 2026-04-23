import { type ReactNode } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Box } from '@mui/material'
import Layout from './components/Layout'
import ProtectedModuleRoute from './components/ProtectedModuleRoute'
import Dashboard from './pages/Dashboard'
import TemperaturSummaryPage from './pages/TemperaturSummaryPage'
import KuehlgeraetePage from './pages/KuehlgeraetePage'
import TemperaturlistenPage from './pages/TemperaturlistenPage'
import AlarmePage from './pages/AlarmePage'
import ReinigungSummaryPage from './pages/ReinigungSummaryPage'
import GeraeteIntervallePage from './pages/GeraeteIntervallePage'
import ReinigungenPage from './pages/ReinigungenPage'
import CleaningTodoPage from './pages/CleaningTodoPage'
import DokumenteSummaryPage from './pages/DokumenteSummaryPage'
import HygieneProtokollePage from './pages/HygieneProtokollePage'
import BelehrungenIfSGPage from './pages/BelehrungenIfSGPage'
import ArbeitsunfaellePage from './pages/ArbeitsunfaellePage'
import BruchVerderbPage from './pages/BruchVerderbPage'
import HACCPRichtlinienPage from './pages/HACCPRichtlinienPage'
import ArbeitszeitenSummaryPage from './pages/ArbeitszeitenSummaryPage'
import DienstplanPage from './pages/DienstplanPage'
import WunschtageUrlaubPage from './pages/WunschtageUrlaubPage'
import KrankmeldungenPage from './pages/KrankmeldungenPage'
import ArbeitszeitkontoPage from './pages/ArbeitszeitkontoPage'

const withTemperatures = (el: ReactNode) => (
  <ProtectedModuleRoute permission="temperatures">{el}</ProtectedModuleRoute>
)
const withCleaning = (el: ReactNode) => (
  <ProtectedModuleRoute permission="cleaning">{el}</ProtectedModuleRoute>
)
const withDocuments = (el: ReactNode) => (
  <ProtectedModuleRoute permission="documents">{el}</ProtectedModuleRoute>
)

function App() {
  return (
    <Layout>
      <Box component="main" sx={{ flex: 1, p: 2 }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/temperatur" element={withTemperatures(<TemperaturSummaryPage />)} />
          <Route path="/temperatur/kuehlgeraete" element={withTemperatures(<KuehlgeraetePage />)} />
          <Route path="/temperatur/temperaturlisten" element={withTemperatures(<TemperaturlistenPage />)} />
          <Route path="/temperatur/alarme" element={withTemperatures(<AlarmePage />)} />
          <Route path="/reinigung" element={withCleaning(<ReinigungSummaryPage />)} />
          <Route path="/reinigung/geraete-intervalle" element={withCleaning(<GeraeteIntervallePage />)} />
          <Route path="/reinigung/reinigungen" element={withCleaning(<ReinigungenPage />)} />
          <Route path="/reinigung/cleaning-todo" element={withCleaning(<CleaningTodoPage />)} />
          <Route path="/dokumente" element={withDocuments(<DokumenteSummaryPage />)} />
          <Route path="/dokumente/hygiene-protokolle" element={withDocuments(<HygieneProtokollePage />)} />
          <Route path="/dokumente/belehrungen-ifsg" element={withDocuments(<BelehrungenIfSGPage />)} />
          <Route path="/dokumente/arbeitsunfaelle" element={withDocuments(<ArbeitsunfaellePage />)} />
          <Route path="/dokumente/bruch-verderb" element={withDocuments(<BruchVerderbPage />)} />
          <Route path="/dokumente/haccp-richtlinien" element={withDocuments(<HACCPRichtlinienPage />)} />
          <Route path="/arbeitszeiten" element={<ArbeitszeitenSummaryPage />} />
          <Route path="/arbeitszeiten/dienstplan" element={<DienstplanPage />} />
          <Route path="/arbeitszeiten/wunschtage-urlaub" element={<WunschtageUrlaubPage />} />
          <Route path="/arbeitszeiten/krankmeldungen" element={<KrankmeldungenPage />} />
          <Route path="/arbeitszeiten/arbeitszeitkonto" element={<ArbeitszeitkontoPage />} />
          <Route path="/temperatures" element={<Navigate to="/temperatur" replace />} />
          <Route path="/cleaning" element={<Navigate to="/reinigung" replace />} />
          <Route path="/documents" element={<Navigate to="/dokumente" replace />} />
          <Route path="/login" element={<Navigate to="/admin" replace />} />
        </Routes>
      </Box>
    </Layout>
  )
}

export default App
