import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pencil, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PageHeader } from '@/components/PageHeader'
import { api, errorMessage } from '@/lib/api'
import type { Role, User } from '@/lib/types'
import { Field } from '@/features/visits/VisitFormDialog'
import { useAuth } from '@/features/auth/AuthProvider'

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'HOST', 'GUARD']),
  password: z.string().optional(),
})
type Form = z.infer<typeof schema>

export default function UsersPage() {
  const qc = useQueryClient()
  const { user: me } = useAuth()
  const users = useQuery({ queryKey: ['users'], queryFn: () => api<User[]>('/users') })
  const [editing, setEditing] = useState<User | 'new' | null>(null)
  const save = useMutation({
    mutationFn: ({ id, ...body }: Partial<Form> & { id?: string; isActive?: boolean }) =>
      id ? api<User>(`/users/${id}`, { method: 'PATCH', body }) : api<User>('/users', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })

  const { register, handleSubmit, reset, setValue, watch, formState } = useForm<Form>({ resolver: zodResolver(schema) })
  useEffect(() => {
    if (editing === 'new') reset({ name: '', email: '', phone: '', role: 'HOST', password: '' })
    else if (editing) reset({ name: editing.name, email: editing.email, phone: editing.phone ?? '', role: editing.role, password: '' })
  }, [editing, reset])

  const onSubmit = async (v: Form) => {
    if (editing === 'new' && (!v.password || v.password.length < 8)) return toast.error('Password must be at least 8 characters')
    try {
      if (editing === 'new') await save.mutateAsync({ ...v, phone: v.phone || undefined })
      else if (editing) await save.mutateAsync({ id: editing.id, name: v.name, role: v.role, phone: v.phone || null as never, ...(v.password ? { password: v.password } : {}) })
      toast.success('Saved')
      setEditing(null)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const toggleActive = async (u: User) => {
    try {
      await save.mutateAsync({ id: u.id, isActive: !u.isActive })
      toast.success(u.isActive ? `${u.name} deactivated` : `${u.name} reactivated`)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <>
      <PageHeader title="Users" description="Admins, hosts (employees/HR) and guards." actions={<Button onClick={() => setEditing('new')}><UserPlus /> Add user</Button>} />
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Active</TableHead><TableHead className="w-10" /></TableRow>
          </TableHeader>
          <TableBody>
            {users.data?.map((u) => (
              <TableRow key={u.id} className={u.isActive ? '' : 'opacity-60'}>
                <TableCell className="font-medium">{u.name}</TableCell>
                <TableCell>{u.email}</TableCell>
                <TableCell><Badge variant="outline">{u.role}</Badge></TableCell>
                <TableCell><Switch checked={u.isActive} disabled={u.id === me?.id} onCheckedChange={() => toggleActive(u)} aria-label={`Active ${u.name}`} /></TableCell>
                <TableCell><Button variant="ghost" size="icon-sm" onClick={() => setEditing(u)} aria-label={`Edit ${u.name}`}><Pencil /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing === 'new' ? 'Add user' : 'Edit user'}</DialogTitle></DialogHeader>
          <form id="user-form" className="grid gap-3" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Field label="Name" error={formState.errors.name?.message}><Input {...register('name')} /></Field>
            <Field label="Email" error={formState.errors.email?.message}><Input type="email" disabled={editing !== 'new'} {...register('email')} /></Field>
            <Field label="Phone"><Input {...register('phone')} /></Field>
            <Field label="Role">
              <Select value={watch('role')} onValueChange={(v) => setValue('role', v as Role)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="HOST">Host (employee / HR)</SelectItem>
                  <SelectItem value="GUARD">Guard</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label={editing === 'new' ? 'Password' : 'New password (optional)'}><Input type="password" autoComplete="new-password" {...register('password')} /></Field>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="user-form" disabled={save.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
