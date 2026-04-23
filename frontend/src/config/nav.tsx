import type { ReactElement } from 'react'
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded'
import ThermostatIcon from '@mui/icons-material/Thermostat'
import KitchenIcon from '@mui/icons-material/Kitchen'
import ListAltIcon from '@mui/icons-material/ListAlt'
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive'
import CleaningServicesIcon from '@mui/icons-material/CleaningServices'
import EventRepeatIcon from '@mui/icons-material/EventRepeat'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import AssignmentIcon from '@mui/icons-material/Assignment'
import FolderIcon from '@mui/icons-material/Folder'
import HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety'
import SchoolIcon from '@mui/icons-material/School'
import EmergencyIcon from '@mui/icons-material/Emergency'
import BrokenImageOutlinedIcon from '@mui/icons-material/BrokenImageOutlined'
import MenuBookIcon from '@mui/icons-material/MenuBook'
import ScheduleIcon from '@mui/icons-material/Schedule'
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth'
import BeachAccessIcon from '@mui/icons-material/BeachAccess'
import SickIcon from '@mui/icons-material/Sick'
import AccountBalanceWalletIcon from '@mui/icons-material/AccountBalanceWallet'
import type { Permission } from '../hooks/useUser'

export interface NavSubItem {
  path: string
  label: string
  icon: ReactElement
}

export interface NavItem {
  path: string
  label: string
  icon: ReactElement
  permission: Permission | null
  children?: NavSubItem[]
}

export const NAV_ITEMS: NavItem[] = [
  {
    path: '/',
    label: 'Dashboard',
    icon: <DashboardRoundedIcon />,
    permission: null,
  },
  {
    path: '/temperatur',
    label: 'Temperaturkontrolle',
    icon: <ThermostatIcon />,
    permission: 'temperatures',
    children: [
      { path: '/temperatur/kuehlgeraete', label: 'Kühlgeräte', icon: <KitchenIcon /> },
      { path: '/temperatur/temperaturlisten', label: 'Temperaturlisten', icon: <ListAltIcon /> },
      { path: '/temperatur/alarme', label: 'Alarme', icon: <NotificationsActiveIcon /> },
    ],
  },
  {
    path: '/reinigung',
    label: 'Reinigungslisten',
    icon: <CleaningServicesIcon />,
    permission: 'cleaning',
    children: [
      { path: '/reinigung/geraete-intervalle', label: 'Geräte & Intervalle', icon: <EventRepeatIcon /> },
      { path: '/reinigung/reinigungen', label: 'Reinigungen', icon: <CheckCircleOutlineIcon /> },
      { path: '/reinigung/cleaning-todo', label: 'Cleaning-ToDo', icon: <AssignmentIcon /> },
    ],
  },
  {
    path: '/dokumente',
    label: 'Dokumente',
    icon: <FolderIcon />,
    permission: 'documents',
    children: [
      { path: '/dokumente/hygiene-protokolle', label: 'Hygiene-Protokolle', icon: <HealthAndSafetyIcon /> },
      { path: '/dokumente/belehrungen-ifsg', label: 'Belehrungen nach IfSG', icon: <SchoolIcon /> },
      { path: '/dokumente/arbeitsunfaelle', label: 'Arbeitsunfälle', icon: <EmergencyIcon /> },
      { path: '/dokumente/bruch-verderb', label: 'Bruch & Verderb', icon: <BrokenImageOutlinedIcon /> },
      { path: '/dokumente/haccp-richtlinien', label: 'HACCP-Richtlinien', icon: <MenuBookIcon /> },
    ],
  },
  {
    path: '/arbeitszeiten',
    label: 'Arbeitszeiten',
    icon: <ScheduleIcon />,
    permission: null,
    children: [
      { path: '/arbeitszeiten/dienstplan', label: 'Dienstplan', icon: <CalendarMonthIcon /> },
      { path: '/arbeitszeiten/wunschtage-urlaub', label: 'Wunschtage & Urlaub', icon: <BeachAccessIcon /> },
      { path: '/arbeitszeiten/krankmeldungen', label: 'Krankmeldungen', icon: <SickIcon /> },
      { path: '/arbeitszeiten/arbeitszeitkonto', label: 'Arbeitszeitkonto', icon: <AccountBalanceWalletIcon /> },
    ],
  },
]
