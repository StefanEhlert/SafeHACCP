import { useState, useEffect } from 'react'
import {
  Card,
  CardContent,
  TextField,
  Button,
  Typography,
  Alert,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Tooltip,
  InputAdornment,
  Box,
} from '@mui/material'
import VisibilityIcon from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { fetchApi } from '../../api/client'

const PERMISSION_LABELS: Record<string, string> = {
  temperatures: 'Temperaturen',
  cleaning: 'Reinigungslisten',
  documents: 'Dokumente',
}

const PERMISSIONS = ['temperatures', 'cleaning', 'documents'] as const

interface User { id: string; username: string; role: string; permissions?: string[]; email?: string; phone?: string }

export default function UsersConfig() {
  const [users, setUsers] = useState<User[]>([])
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [editUser, setEditUser] = useState<User | null>(null)
  const [form, setForm] = useState({ username: '', password: '', role: 'viewer' as string, permissions: PERMISSIONS as unknown as string[], email: '', phone: '' })
  const [showCreatePw, setShowCreatePw] = useState(false)
  const [showEditPw, setShowEditPw] = useState(false)

  const pwAdornment = (visible: boolean, toggle: () => void) => (
    <InputAdornment position="end">
      <IconButton aria-label={visible ? 'Passwort verbergen' : 'Passwort anzeigen'} onClick={toggle} edge="end" size="small">
        {visible ? <VisibilityOffIcon /> : <VisibilityIcon />}
      </IconButton>
    </InputAdornment>
  )

  const load = () => {
    fetchApi<{ data: User[] }>('/users')
      .then((r) => setUsers(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : 'Laden fehlgeschlagen'))
  }

  useEffect(load, [])

  const togglePermission = (perm: string) => {
    const next = form.permissions.includes(perm)
      ? form.permissions.filter((p) => p !== perm)
      : [...form.permissions, perm]
    setForm({ ...form, permissions: next })
  }

  const handleCreate = async () => {
    setError('')
    try {
      const payload = form.role === 'admin'
        ? { username: form.username, password: form.password, role: form.role, email: form.email || undefined, phone: form.phone || undefined }
        : { username: form.username, password: form.password, role: form.role, permissions: form.permissions, email: form.email || undefined, phone: form.phone || undefined }
      await fetchApi('/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setOpen(false)
      setForm({ username: '', password: '', role: 'viewer', permissions: [...PERMISSIONS], email: '', phone: '' })
      setShowCreatePw(false)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erstellen fehlgeschlagen')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Benutzer wirklich löschen?')) return
    setError('')
    try {
      await fetchApi(`/users/${id}`, { method: 'DELETE' })
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Löschen fehlgeschlagen')
    }
  }

  const handleUpdate = async () => {
    if (!editUser) return
    setError('')
    try {
      const body: { role: string; password?: string; permissions?: string[]; email?: string; phone?: string } = { role: form.role }
      if (form.password) body.password = form.password
      if (form.role !== 'admin') body.permissions = form.permissions
      body.email = form.email || undefined
      body.phone = form.phone || undefined
      await fetchApi(`/users/${editUser.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      })
      setEditUser(null)
      setForm({ username: '', password: '', role: 'viewer', permissions: [...PERMISSIONS], email: '', phone: '' })
      setShowEditPw(false)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aktualisieren fehlgeschlagen')
    }
  }

  const adminCount = users.filter((u) => u.role === 'admin').length
  const isLastAdmin = (u: User) => u.role === 'admin' && adminCount === 1

  return (
    <>
      <Typography variant="h5" gutterBottom>Benutzerverwaltung</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Rollen: Admin (voller Zugriff), Operator (Bearbeiten), Viewer (nur Lesen).
      </Typography>
      <Snackbar
        open={!!error}
        onClose={() => setError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="error" onClose={() => setError('')} sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>
      <Card className="config-container">
        <CardContent>
          <Button variant="contained" onClick={() => setOpen(true)} sx={{ mb: 2 }}>
            Benutzer anlegen
          </Button>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Benutzername</TableCell>
                <TableCell>E-Mail</TableCell>
                <TableCell>Telefon</TableCell>
                <TableCell>Rolle</TableCell>
                <TableCell>Bereiche</TableCell>
                <TableCell align="right">Aktionen</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>{u.username}</TableCell>
                  <TableCell>{u.email || '—'}</TableCell>
                  <TableCell>{u.phone || '—'}</TableCell>
                  <TableCell>{u.role}</TableCell>
                  <TableCell>
                    {u.role === 'admin'
                      ? 'Alle'
                      : (u.permissions ?? PERMISSIONS).map((p) => PERMISSION_LABELS[p]).join(', ') || '—'}
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="Bearbeiten">
                      <IconButton size="small" onClick={() => {
                        const perms = u.role === 'admin' ? [...PERMISSIONS] : (u.permissions ?? [...PERMISSIONS])
                        setEditUser(u)
                        setForm({ username: u.username, password: '', role: u.role, permissions: perms, email: u.email ?? '', phone: u.phone ?? '' })
                      }}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={isLastAdmin(u) ? 'Letzter Admin kann nicht gelöscht werden' : 'Löschen'}>
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDelete(u.id)}
                          disabled={isLastAdmin(u)}
                          aria-label="Löschen"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Neuer Benutzer</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Benutzername" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} sx={{ mt: 1, mb: 1 }} required />
          <TextField fullWidth type="email" label="E-Mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@beispiel.de" sx={{ mb: 1 }} />
          <TextField fullWidth label="Telefonnummer" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+49 123 456789" sx={{ mb: 1 }} />
          <TextField fullWidth type={showCreatePw ? 'text' : 'password'} label="Passwort (min. 6 Zeichen)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} sx={{ mb: 1 }} required autoComplete="new-password" InputProps={{ endAdornment: pwAdornment(showCreatePw, () => setShowCreatePw((v) => !v)) }} />
          <Typography variant="subtitle2" color="text.secondary" sx={{ mt: 2, mb: 0.5 }}>Rolle</Typography>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Rolle</InputLabel>
            <Select value={form.role} label="Rolle" onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <MenuItem value="admin">Admin</MenuItem>
              <MenuItem value="operator">Operator</MenuItem>
              <MenuItem value="viewer">Viewer</MenuItem>
            </Select>
          </FormControl>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>Programmbereiche</Typography>
          <Box sx={{ pl: 1 }}>
            {form.role === 'admin' ? (
              <Typography variant="body2" color="text.secondary">Admin hat Zugriff auf alle Bereiche.</Typography>
            ) : (
              <FormGroup>
                {PERMISSIONS.map((p) => (
                  <FormControlLabel
                    key={p}
                    control={<Checkbox checked={form.permissions.includes(p)} onChange={() => togglePermission(p)} />}
                    label={PERMISSION_LABELS[p]}
                  />
                ))}
              </FormGroup>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Abbrechen</Button>
          <Button variant="contained" onClick={handleCreate} disabled={!form.username || form.password.length < 6}>
            Anlegen
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!editUser} onClose={() => { setEditUser(null); setForm({ username: '', password: '', role: 'viewer', permissions: [...PERMISSIONS], email: '', phone: '' }); setShowEditPw(false); }}>
        <DialogTitle>Benutzer bearbeiten</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Benutzername" value={form.username} sx={{ mt: 1, mb: 1 }} disabled />
          <TextField fullWidth type="email" label="E-Mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@beispiel.de" sx={{ mb: 1 }} />
          <TextField fullWidth label="Telefonnummer" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+49 123 456789" sx={{ mb: 1 }} />
          <TextField fullWidth type={showEditPw ? 'text' : 'password'} label="Neues Passwort (leer lassen = unverändert)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} sx={{ mb: 1 }} autoComplete="new-password" InputProps={{ endAdornment: pwAdornment(showEditPw, () => setShowEditPw((v) => !v)) }} />
          <Typography variant="subtitle2" color="text.secondary" sx={{ mt: 2, mb: 0.5 }}>Rolle</Typography>
          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>Rolle</InputLabel>
            <Select value={form.role} label="Rolle" onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <MenuItem value="admin">Admin</MenuItem>
              <MenuItem value="operator">Operator</MenuItem>
              <MenuItem value="viewer">Viewer</MenuItem>
            </Select>
          </FormControl>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>Programmbereiche</Typography>
          <Box sx={{ pl: 1 }}>
            {form.role === 'admin' ? (
              <Typography variant="body2" color="text.secondary">Admin hat Zugriff auf alle Bereiche.</Typography>
            ) : (
              <FormGroup>
                {PERMISSIONS.map((p) => (
                  <FormControlLabel
                    key={p}
                    control={<Checkbox checked={form.permissions.includes(p)} onChange={() => togglePermission(p)} />}
                    label={PERMISSION_LABELS[p]}
                  />
                ))}
              </FormGroup>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setEditUser(null); setForm({ username: '', password: '', role: 'viewer', permissions: [...PERMISSIONS], email: '', phone: '' }); setShowEditPw(false); }}>Abbrechen</Button>
          <Button variant="contained" onClick={handleUpdate} disabled={form.password.length > 0 && form.password.length < 6}>Speichern</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
