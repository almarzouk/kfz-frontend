import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Trash2, Download, Eye, Search, ClipboardList, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Protocol {
  id: number;
  type: 'intake' | 'return';
  status: 'draft' | 'signed' | 'completed';
  mileage: number | null;
  fuel_level: string;
  signer_name: string | null;
  signed_at: string | null;
  created_at: string;
  vehicle: { id: number; license_plate: string; brand: string; model: string } | null;
  customer: { id: number; first_name: string; last_name: string; company_name: string | null } | null;
  order: { id: number; order_number: string } | null;
}

const typeLabel: Record<string, { label: string; color: string }> = {
  intake: { label: 'Übernahme', color: 'bg-blue-100 text-blue-800' },
  return: { label: 'Rückgabe',  color: 'bg-green-100 text-green-800' },
};
const statusLabel: Record<string, { label: string; color: string }> = {
  draft:     { label: 'Entwurf',     color: 'bg-gray-100 text-gray-700' },
  signed:    { label: 'Unterzeichnet', color: 'bg-blue-100 text-blue-700' },
  completed: { label: 'Abgeschlossen', color: 'bg-green-100 text-green-700' },
};

function customerName(c: Protocol['customer']) {
  if (!c) return '—';
  return c.company_name || `${c.first_name} ${c.last_name}`;
}

export default function HandoverListPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const downloadPdf = async (id: number) => {
    setDownloadingId(id);
    try {
      const token   = localStorage.getItem('token');
      const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api';
      const res = await fetch(`${baseUrl}/handover-protocols/${id}/pdf`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf' },
      });
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `uebergabe-${id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('PDF konnte nicht geladen werden');
    } finally {
      setDownloadingId(null);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['handover-protocols', page],
    queryFn: () => api.get('/handover-protocols', { params: { page } }).then(r => r.data),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/handover-protocols/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['handover-protocols'] }); toast.success('Protokoll gelöscht'); setDeleteId(null); },
  });

  const protocols: Protocol[] = data?.data ?? [];
  const lastPage: number = data?.last_page ?? 1;

  const filtered = protocols.filter(p => {
    const matchType = typeFilter === 'all' || p.type === typeFilter;
    const matchSearch = !search ||
      p.vehicle?.license_plate.toLowerCase().includes(search.toLowerCase()) ||
      customerName(p.customer).toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-blue-600" />
            Übergabeprotokolle
          </h1>
          <p className="text-sm text-gray-500 mt-1">Fahrzeugübernahme & -rückgabe dokumentieren</p>
        </div>
        <Button onClick={() => navigate('/uebergabe/neu')}>
          <Plus className="w-4 h-4 mr-2" />
          Neues Protokoll
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input className="pl-9" placeholder="Kennzeichen oder Kunde..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v ?? 'all')}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle Typen</SelectItem>
            <SelectItem value="intake">Übernahme</SelectItem>
            <SelectItem value="return">Rückgabe</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <div className="border rounded-xl overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead>ID</TableHead>
              <TableHead>Typ</TableHead>
              <TableHead>Fahrzeug</TableHead>
              <TableHead>Kunde</TableHead>
              <TableHead>Auftrag</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Datum</TableHead>
              <TableHead className="text-right">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-400">Laden...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-400">Keine Protokolle gefunden</TableCell></TableRow>
            ) : filtered.map(p => (
              <TableRow key={p.id} className="hover:bg-gray-50">
                <TableCell className="font-mono text-sm">#{p.id}</TableCell>
                <TableCell>
                  <span className={cn('px-2 py-1 rounded-full text-xs font-semibold', typeLabel[p.type]?.color)}>
                    {typeLabel[p.type]?.label}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="font-semibold">{p.vehicle?.license_plate ?? '—'}</div>
                  <div className="text-xs text-gray-500">{p.vehicle?.brand} {p.vehicle?.model}</div>
                </TableCell>
                <TableCell>{customerName(p.customer)}</TableCell>
                <TableCell>
                  {p.order ? (
                    <Link to={`/auftraege/${p.order.id}`} className="text-blue-600 hover:underline text-sm">
                      {p.order.order_number}
                    </Link>
                  ) : '—'}
                </TableCell>
                <TableCell>
                  <span className={cn('px-2 py-1 rounded-full text-xs font-semibold', statusLabel[p.status]?.color)}>
                    {statusLabel[p.status]?.label}
                  </span>
                </TableCell>
                <TableCell className="text-sm text-gray-600">
                  {new Date(p.created_at).toLocaleDateString('de-DE')}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => navigate(`/uebergabe/${p.id}`)}>
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => downloadPdf(p.id)}
                      disabled={downloadingId === p.id}
                    >
                      {downloadingId === p.id
                        ? <Loader2 className="w-4 h-4 animate-spin" />
                        : <Download className="w-4 h-4" />}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => setDeleteId(p.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {lastPage > 1 && (
        <div className="flex justify-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Zurück</Button>
          <span className="text-sm text-gray-600 self-center">Seite {page} / {lastPage}</span>
          <Button variant="outline" size="sm" disabled={page >= lastPage} onClick={() => setPage(p => p + 1)}>Weiter</Button>
        </div>
      )}

      <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Protokoll löschen?</DialogTitle></DialogHeader>
          <p className="text-sm text-gray-600">Diese Aktion kann nicht rückgängig gemacht werden.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Abbrechen</Button>
            <Button className="bg-red-600 hover:bg-red-700 text-white" onClick={() => deleteId && del.mutate(deleteId)}>Löschen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
