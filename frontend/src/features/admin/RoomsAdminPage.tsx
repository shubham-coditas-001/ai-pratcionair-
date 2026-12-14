import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { PageHeader } from '@/components/PageHeader'
import { api, errorMessage } from '@/lib/api'
import type { Room } from '@/lib/types'
import { Field } from '@/features/visits/VisitFormDialog'
import { useRooms } from '@/features/bookings/api'

const AMENITIES = ['TV', 'VC', 'Whiteboard', 'Projector', 'Phone']
const schema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  floor: z.string().trim().min(1, 'Floor is required'),
  capacity: z.coerce.number().int().positive('Capacity must be at least 1'),
  amenities: z.array(z.string()),
})
type Form = z.infer<typeof schema>

export default function RoomsAdminPage() {
  const qc = useQueryClient()
  const rooms = useRooms(true)
  const [editing, setEditing] = useState<Room | 'new' | null>(null)
  const save = useMutation({
    mutationFn: ({ id, ...body }: Partial<Form> & { id?: string; isActive?: boolean }) =>
      id ? api<Room>(`/rooms/${id}`, { method: 'PATCH', body }) : api<Room>('/rooms', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rooms'] }),
  })
  const { register, handleSubmit, reset, watch, setValue, formState } = useForm<Form>({ resolver: zodResolver(schema) as never })

  useEffect(() => {
    if (editing === 'new') reset({ name: '', floor: '', capacity: 4, amenities: [] })
    else if (editing) reset({ name: editing.name, floor: editing.floor, capacity: editing.capacity, amenities: editing.amenities })
  }, [editing, reset])

  const onSubmit = async (v: Form) => {
    try {
      await save.mutateAsync(editing && editing !== 'new' ? { id: editing.id, ...v } : v)
      toast.success('Room saved')
      setEditing(null)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  const amenities = watch('amenities') ?? []
  return (
    <>
      <PageHeader title="Manage rooms" description="Rooms available for booking." actions={<Button onClick={() => setEditing('new')}><Plus /> Add room</Button>} />
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow><TableHead>Room</TableHead><TableHead>Floor</TableHead><TableHead>Capacity</TableHead><TableHead>Amenities</TableHead><TableHead>Bookable</TableHead><TableHead className="w-10" /></TableRow>
          </TableHeader>
          <TableBody>
            {rooms.data?.map((r) => (
              <TableRow key={r.id} className={r.isActive ? '' : 'opacity-60'}>
                <TableCell className="font-medium">{r.name}</TableCell>
                <TableCell>{r.floor}</TableCell>
                <TableCell>{r.capacity}</TableCell>
                <TableCell><div className="flex flex-wrap gap-1">{r.amenities.map((a) => <Badge key={a} variant="secondary">{a}</Badge>)}</div></TableCell>
                <TableCell>
                  <Switch checked={r.isActive} aria-label={`Bookable ${r.name}`} onCheckedChange={(c) => save.mutate({ id: r.id, isActive: c }, { onError: (e) => toast.error(errorMessage(e)) })} />
                </TableCell>
                <TableCell><Button variant="ghost" size="icon-sm" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}><Pencil /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing === 'new' ? 'Add room' : 'Edit room'}</DialogTitle></DialogHeader>
          <form id="room-form" className="grid gap-3 sm:grid-cols-2" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Field label="Name" error={formState.errors.name?.message} className="sm:col-span-2"><Input {...register('name')} /></Field>
            <Field label="Floor" error={formState.errors.floor?.message}><Input {...register('floor')} /></Field>
            <Field label="Capacity" error={formState.errors.capacity?.message}><Input type="number" min={1} {...register('capacity')} /></Field>
            <div className="grid gap-2 sm:col-span-2">
              <span className="text-sm font-medium">Amenities</span>
              <div className="flex flex-wrap gap-3">
                {AMENITIES.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={amenities.includes(a)}
                      onCheckedChange={(c) => setValue('amenities', c ? [...amenities, a] : amenities.filter((x) => x !== a))}
                    />
                    {a}
                  </label>
                ))}
              </div>
            </div>
          </form>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button type="submit" form="room-form" disabled={save.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
