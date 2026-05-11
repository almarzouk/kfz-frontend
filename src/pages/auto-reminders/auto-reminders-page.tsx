import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Bell, Play, CheckCircle, XCircle, Clock, Mail,
  Search, Wrench, Snowflake, Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const typeInfo: Record<string, { label: string; icon: React.ElementType; description: string; unit: string }> = {
  tuev:            { label: 'TÜV-Erinnerung',         icon: Search,    description: 'Kunden X Tage vor TÜV-Ablauf benachrichtigen', unit: 'Tage vorher' },
  maintenance_km:  { label: 'Wartungserinnerung',      icon: Wrench,    description: 'Erinnerung wenn Wartungsintervall fast erreicht', unit: 'km Intervall' },
  tire_winter:     { label: 'Winterreifen-Erinnerung', icon: Snowflake, description: 'Monatliche Erinnerung für Winterreifenwechsel', unit: 'Monat (1-12)' },
  tire_summer:     { label: 'Sommerreifen-Erinnerung', icon: Sun,       description: 'Monatliche Erinnerung für Sommerreifenwechsel', unit: 'Monat (1-12)' },
};

interface ReminderSetting {
  id: number | null;
  type: string;
  is_active: boolean;
  days_before: number | null;
  km_threshold: number | null;
  month_trigger: number | null;
  notes: string | null;
}

interface LogEntry {
  id: number;
  type: string;
  email: string | null;
  subject: string | null;
  status: string;
  sent_at: string | null;
  created_at: string;
  vehicle: { license_plate: string; brand: string; model: string } | null;
  customer: { first_name: string; last_name: string; company_name: string | null } | null;
}

export default function AutoRemindersPage() {
  const qc = useQueryClient();
  const [isTriggeringAll, setIsTriggeringAll] = useState(false);

  const { data: settings = [] } = useQuery<ReminderSetting[]>({
    queryKey: ['auto-reminder-settings'],
    queryFn: () => api.get('/auto-reminders/settings').then(r => r.data),
  });

  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['auto-reminder-logs'],
    queryFn: () => api.get('/auto-reminders/logs').then(r => r.data),
  });

  const updateSetting = useMutation({
    mutationFn: ({ type, data }: { type: string; data: Partial<ReminderSetting> }) =>
      api.put(`/auto-reminders/settings/${type}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['auto-reminder-settings'] }); toast.success('Einstellung gespeichert'); },
    onError: () => toast.error('Fehler beim Speichern'),
  });

  const triggerAll = async () => {
    setIsTriggeringAll(true);
    try {
      const res = await api.post('/auto-reminders/trigger', { type: 'all' });
      qc.invalidateQueries({ queryKey: ['auto-reminder-logs'] });
      toast.success(`Erinnerungen gesendet: ${JSON.stringify(res.data.results)}`);
    } catch { toast.error('Fehler beim Auslösen'); }
    finally { setIsTriggeringAll(false); }
  };

  const logs: LogEntry[] = logsData?.data ?? [];

  const getFieldValue = (s: ReminderSetting) => {
    if (s.type === 'tuev') return s.days_before ?? 30;
    if (s.type === 'maintenance_km') return s.km_threshold ?? 10000;
    return s.month_trigger ?? (s.type === 'tire_winter' ? 10 : 3);
  };

  const handleFieldChange = (type: string, value: string) => {
    const num = parseInt(value);
    if (isNaN(num)) return;
    const patch: any = {};
    if (type === 'tuev') patch.days_before = num;
    else if (type === 'maintenance_km') patch.km_threshold = num;
    else patch.month_trigger = num;
    updateSetting.mutate({ type, data: patch });
  };

  const statusBadge = (status: string) => {
    if (status === 'sent') return <Badge className="bg-green-100 text-green-700 text-xs"><CheckCircle className="w-3 h-3 mr-1" />Gesendet</Badge>;
    if (status === 'failed') return <Badge className="bg-red-100 text-red-700 text-xs"><XCircle className="w-3 h-3 mr-1" />Fehler</Badge>;
    return <Badge className="bg-gray-100 text-gray-600 text-xs">Übersprungen</Badge>;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Bell className="w-6 h-6 text-orange-500" /> Auto-Erinnerungen
          </h1>
          <p className="text-sm text-gray-500 mt-1">Automatische Benachrichtigungen an Kunden konfigurieren</p>
        </div>
        <Button onClick={triggerAll} disabled={isTriggeringAll} className="bg-orange-500 hover:bg-orange-600">
          <Play className="w-4 h-4 mr-2" />
          {isTriggeringAll ? 'Läuft...' : 'Jetzt ausführen'}
        </Button>
      </div>

      <Tabs defaultValue="settings">
        <TabsList>
          <TabsTrigger value="settings">Einstellungen</TabsTrigger>
          <TabsTrigger value="logs">Versandprotokoll</TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="space-y-4 pt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {settings.map(s => {
              const info = typeInfo[s.type];
              if (!info) return null;

              return (
                <Card key={s.type} className={cn('border-l-4 transition-all', s.is_active ? 'border-l-orange-500' : 'border-l-gray-200')}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2">
                        <info.icon className="w-5 h-5 text-orange-500" />
                        {info.label}
                      </CardTitle>
                      <Switch
                        checked={s.is_active}
                        onCheckedChange={checked => updateSetting.mutate({ type: s.type, data: { is_active: checked } })}
                      />
                    </div>
                    <p className="text-xs text-gray-500">{info.description}</p>
                  </CardHeader>
                  <CardContent>
                    <div className={cn('transition-opacity', !s.is_active && 'opacity-40 pointer-events-none')}>
                      <Label className="text-xs">{info.unit}</Label>
                      <div className="flex gap-2 mt-1">
                        <Input
                          type="number"
                          defaultValue={getFieldValue(s)}
                          className="h-8 text-sm"
                          onBlur={e => handleFieldChange(s.type, e.target.value)}
                        />
                        {s.type === 'tuev' && <span className="text-xs text-gray-500 self-center">Tage</span>}
                        {s.type === 'maintenance_km' && <span className="text-xs text-gray-500 self-center">km</span>}
                        {(s.type === 'tire_winter' || s.type === 'tire_summer') && (
                          <span className="text-xs text-gray-500 self-center">
                            {s.month_trigger ? new Date(2000, (s.month_trigger ?? 1) - 1, 1).toLocaleString('de-DE', { month: 'long' }) : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t flex items-center gap-1 text-xs text-gray-500">
                      <Mail className="w-3 h-3" />
                      E-Mail-Vorlage: <strong className="ml-1">{s.type.replace('_', '-')}-reminder</strong>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-4">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-sm text-blue-800">Automatische Ausführung</div>
                  <p className="text-xs text-blue-700 mt-1">
                    Erinnerungen werden täglich um 08:00 Uhr automatisch gesendet.
                    Sie können die Erinnerungen auch manuell mit "Jetzt ausführen" auslösen.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="pt-4">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead>Typ</TableHead>
                    <TableHead>Fahrzeug</TableHead>
                    <TableHead>Kunde / E-Mail</TableHead>
                    <TableHead>Betreff</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Datum</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logsLoading ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-gray-400">Laden...</TableCell></TableRow>
                  ) : logs.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-gray-400">Noch keine Erinnerungen gesendet</TableCell></TableRow>
                  ) : logs.map(log => {
                    const info = typeInfo[log.type];
                    const customerName = log.customer?.company_name || `${log.customer?.first_name ?? ''} ${log.customer?.last_name ?? ''}`;
                    return (
                      <TableRow key={log.id}>
                        <TableCell>
                          <span className="text-sm flex items-center gap-1.5">
                            {info ? <info.icon className="w-4 h-4 text-orange-500 shrink-0" /> : <Mail className="w-4 h-4 text-gray-400 shrink-0" />}
                            {info?.label ?? log.type}
                          </span>
                        </TableCell>
                        <TableCell>
                          {log.vehicle ? (
                            <div>
                              <div className="font-semibold text-sm">{log.vehicle.license_plate}</div>
                              <div className="text-xs text-gray-500">{log.vehicle.brand} {log.vehicle.model}</div>
                            </div>
                          ) : '—'}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">{customerName.trim() || '—'}</div>
                          <div className="text-xs text-gray-500">{log.email}</div>
                        </TableCell>
                        <TableCell className="text-sm max-w-xs truncate">{log.subject ?? '—'}</TableCell>
                        <TableCell>{statusBadge(log.status)}</TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {new Date(log.created_at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
