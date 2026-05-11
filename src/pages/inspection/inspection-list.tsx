import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Trash2, Download, Eye, Search, ShieldCheck, AlertTriangle, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const resultConfig: Record<string, { label: string; icon: any; color: string }> = {
  ok:        { label: 'In Ordnung',   icon: ShieldCheck,    color: 'text-green-600 bg-green-50' },
  attention: { label: 'Achtung',      icon: AlertTriangle,  color: 'text-amber-600 bg-amber-50' },
  critical:  { label: 'Kritisch',     icon: XCircle,        color: 'text-red-600 bg-red-50' },
};

export default function InspectionListPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['inspection-protocols', page],
    queryFn: () => api.get('/inspection-protocols', { params: { page } }).then(r => r.data),
  });

  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/inspection-protocols/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['inspection-protocols'] }); toast.success('Protokoll gelöscht'); setDeleteId(null); },
  });

  const protocols = (data?.data ?? []) as any[];
  const lastPage = data?.last_page ?? 1;

  const filtered = protocols.filter(p =>
    !search ||
    p.protocol_number?.toLowerCase().includes(search.toLowerCase()) ||
    p.vehicle?.license_plate?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
            Prüfprotokolle
          </h1>
          <p className="text-sm text-gray-500 mt-1">Digitale Fahrzeuginspektionen</p>
        </div>
        <Button onClick={() => navigate('/pruefprotokoll/neu')}>
          <Plus className="w-4 h-4 mr-2" /> Neue Inspektion
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <Input className="pl-9" placeholder="Protokoll-Nr. oder Kennzeichen..." value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="border rounded-xl overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead>Protokoll-Nr.</TableHead>
              <TableHead>Fahrzeug</TableHead>
              <TableHead>Kunde</TableHead>
              <TableHead>Km-Stand</TableHead>
              <TableHead>Ergebnis</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Datum</TableHead>
              <TableHead className="text-right">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-400">Laden...</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-400">Keine Prüfprotokolle gefunden</TableCell></TableRow>
            ) : filtered.map((p: any) => {
              const rc = resultConfig[p.overall_result] ?? resultConfig.ok;
              const Icon = rc.icon;
              const customerName = p.customer?.company_name || `${p.customer?.first_name ?? ''} ${p.customer?.last_name ?? ''}`;
              return (
                <TableRow key={p.id} className="hover:bg-gray-50">
                  <TableCell className="font-mono font-semibold text-sm">{p.protocol_number}</TableCell>
                  <TableCell>
                    <div className="font-semibold">{p.vehicle?.license_plate ?? '—'}</div>
                    <div className="text-xs text-gray-500">{p.vehicle?.brand} {p.vehicle?.model}</div>
                  </TableCell>
                  <TableCell className="text-sm">{customerName.trim() || '—'}</TableCell>
                  <TableCell className="text-sm">{p.mileage ? p.mileage.toLocaleString('de-DE') + ' km' : '—'}</TableCell>
                  <TableCell>
                    <span className={cn('flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full w-fit', rc.color)}>
                      <Icon className="w-3 h-3" /> {rc.label}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className={cn('px-2 py-1 rounded-full text-xs font-semibold',
                      p.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                    )}>
                      {p.status === 'completed' ? 'Abgeschlossen' : 'Entwurf'}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">
                    {new Date(p.created_at).toLocaleDateString('de-DE')}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/pruefprotokoll/${p.id}`)}>
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button size="sm" variant="ghost" asChild>
                        <a href={`${import.meta.env.VITE_API_URL ?? 'http://localhost:8000/api'}/inspection-protocols/${p.id}/pdf`}
                           target="_blank" rel="noopener noreferrer">
                          <Download className="w-4 h-4" />
                        </a>
                      </Button>
                      <Button size="sm" variant="ghost" className="text-red-500" onClick={() => setDeleteId(p.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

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
