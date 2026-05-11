import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ArrowLeft,
  Edit,
  Trash2,
  Clock,
  User,
  Car,
  Tag,
  FileText,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import type { Appointment } from '@/types';
import { useAuthStore } from '@/stores/auth-store';
import { hasPermission } from '@/lib/permission-utils';

const TYPE_LABELS: Record<string, string> = {
  inspektion: 'Inspektion', reparatur: 'Reparatur', tuev: 'TÜV',
  beratung: 'Beratung', reifenwechsel: 'Reifenwechsel', sonstiges: 'Sonstiges',
};

const TYPE_COLORS: Record<string, string> = {
  inspektion:   'bg-blue-100 text-blue-700',
  reparatur:    'bg-orange-100 text-orange-700',
  tuev:         'bg-red-100 text-red-700',
  beratung:     'bg-violet-100 text-violet-700',
  reifenwechsel:'bg-emerald-100 text-emerald-700',
  sonstiges:    'bg-slate-100 text-slate-700',
};

const STATUS_LABELS: Record<string, string> = {
  geplant: 'Geplant', bestaetigt: 'Bestätigt', erschienen: 'Erschienen',
  nicht_erschienen: 'Nicht erschienen', storniert: 'Storniert',
};

const STATUS_STYLES: Record<string, string> = {
  geplant:          'bg-blue-100 text-blue-700',
  bestaetigt:       'bg-emerald-100 text-emerald-700',
  erschienen:       'bg-emerald-200 text-emerald-800',
  nicht_erschienen: 'bg-red-100 text-red-700',
  storniert:        'bg-slate-100 text-slate-500',
};

function fmtDateTime(str: string) {
  return new Date(str).toLocaleString('de-DE', {
    weekday: 'short', year: 'numeric', month: 'short',
    day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export default function AppointmentDetailPage() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const { id } = useParams();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const canEdit = hasPermission(user?.permissions, 'termine', 'bearbeiten');
  const canDelete = hasPermission(user?.permissions, 'termine', 'loeschen');

  useEffect(() => {
    api.get(`/appointments/${id}`)
      .then((res) => setAppointment(res.data.appointment))
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleStatusChange = async (newStatus: string | null) => {
    if (!newStatus) return;
    if (!appointment) return;
    setUpdatingStatus(true);
    try {
      const res = await api.put(`/appointments/${id}/status`, { status: newStatus });
      setAppointment(res.data.appointment);
      toast.success('Status aktualisiert.');
    } catch {
      toast.error('Fehler beim Aktualisieren des Status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!canDelete) return;
    if (!confirm('Termin wirklich löschen?')) return;
    try {
      await api.delete(`/appointments/${id}`);
      toast.success('Termin gelöscht.');
      navigate('/termine');
    } catch {
      toast.error('Fehler beim Löschen.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!appointment) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        Termin nicht gefunden.
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/termine')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{appointment.title}</h1>
            <p className="text-muted-foreground text-sm">Termindetails</p>
          </div>
        </div>
        <div className="flex gap-2">
          {canEdit && (
            <Button variant="outline" asChild>
              <Link to={`/termine/${id}/bearbeiten`}>
                <Edit className="mr-2 h-4 w-4" /> Bearbeiten
              </Link>
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" size="icon" onClick={handleDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Type + Status row */}
      <div className="flex items-center gap-3">
        <span className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${TYPE_COLORS[appointment.type]}`}>
          {TYPE_LABELS[appointment.type]}
        </span>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_STYLES[appointment.status]}`}>
            {STATUS_LABELS[appointment.status]}
          </span>
          <Select
            value={appointment.status}
            onValueChange={handleStatusChange}
            disabled={updatingStatus}
          >
            <SelectTrigger className="h-8 w-[160px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="geplant">Geplant</SelectItem>
              <SelectItem value="bestaetigt">Bestätigt</SelectItem>
              <SelectItem value="erschienen">Erschienen</SelectItem>
              <SelectItem value="nicht_erschienen">Nicht erschienen</SelectItem>
              <SelectItem value="storniert">Storniert</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          {/* Zeitraum */}
          <div className="flex items-start gap-2.5">
            <Clock className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <div>
              <p className="font-medium">Zeitraum</p>
              <p className="text-muted-foreground">
                {fmtDateTime(appointment.start_datetime)} — {fmtDateTime(appointment.end_datetime)}
              </p>
            </div>
          </div>

          {/* Kunde */}
          {appointment.customer && (
            <div className="flex items-start gap-2.5">
              <User className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
              <div>
                <p className="font-medium">Kunde</p>
                <Link
                  to={`/kunden/${appointment.customer.id}`}
                  className="text-primary hover:underline"
                >
                  {appointment.customer.company_name
                    ? appointment.customer.company_name
                    : `${appointment.customer.first_name} ${appointment.customer.last_name}`}
                </Link>
              </div>
            </div>
          )}

          {/* Fahrzeug */}
          {appointment.vehicle && (
            <div className="flex items-start gap-2.5">
              <Car className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
              <div>
                <p className="font-medium">Fahrzeug</p>
                <Link
                  to={`/fahrzeuge/${appointment.vehicle.id}`}
                  className="text-primary hover:underline"
                >
                  {appointment.vehicle.license_plate} – {appointment.vehicle.brand} {appointment.vehicle.model}
                </Link>
              </div>
            </div>
          )}

          {/* Beschreibung */}
          {appointment.description && (
            <div className="flex items-start gap-2.5">
              <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
              <div>
                <p className="font-medium">Beschreibung</p>
                <p className="text-muted-foreground whitespace-pre-wrap">{appointment.description}</p>
              </div>
            </div>
          )}

          {/* Typ */}
          <div className="flex items-start gap-2.5">
            <Tag className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
            <div>
              <p className="font-medium">Termintyp</p>
              <p className="text-muted-foreground">{TYPE_LABELS[appointment.type]}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
