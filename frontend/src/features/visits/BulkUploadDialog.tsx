import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { errorMessage } from '@/lib/api'
import { useBulkUpload } from './api'

const TEMPLATE = 'name,phone,email,purpose,date,start,end\nAsha Rao,9876543210,asha@example.com,Round 1 - Java,2026-12-20,10:00,11:00\n'

export function BulkUploadDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const upload = useBulkUpload()
  const result = upload.data

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'visits-template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const submit = async () => {
    if (!file) return
    try {
      const r = await upload.mutateAsync(file)
      if (r.failed === 0) toast.success(`${r.created} visits created`)
      else toast.warning(`${r.created} created, ${r.failed} failed`)
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) { upload.reset(); setFile(null) }
        onOpenChange(o)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bulk upload (interview drive)</DialogTitle>
          <DialogDescription>CSV columns: name, phone, email, purpose, date (YYYY-MM-DD), start, end (HH:mm, office time). Max 1000 rows.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Button variant="link" className="justify-self-start px-0" onClick={downloadTemplate}><Download /> Download template</Button>
          <Input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {result && result.errors.length > 0 && (
            <div className="max-h-56 overflow-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow><TableHead className="w-16">Row</TableHead><TableHead>Error</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {result.errors.map((e) => (
                    <TableRow key={e.row}><TableCell>{e.row}</TableCell><TableCell className="whitespace-normal text-destructive">{e.message}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {result && <p className="text-sm">Created <b>{result.created}</b>, failed <b>{result.failed}</b>.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={submit} disabled={!file || upload.isPending}><Upload /> {upload.isPending ? 'Uploading…' : 'Upload'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
