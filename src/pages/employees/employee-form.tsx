import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

const DAY_NAMES = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

const schema = z.object({
  name: z.string().min(1, 'Pflichtfeld'),
  email: z.string().email('Ungültige E-Mail'),
  phone: z.string().nullable().optional(),
  password: z.string().optional(),
  is_active: z.boolean().default(true),
  position: z.string().nullable().optional(),
  specialization: z.string().nullable().optional(),
  hourly_wage: z.number().nullable().optional(),
  hire_date: z.string().nullable().optional(),
  birth_date: z.string().nullable().optional(),
  vacation_days_per_year: z.number().nullable().optional(),
  emergency_contact_name: z.string().nullable().optional(),
  emergency_contact_phone: z.string().nullable().optional(),
  work_schedule: z.array(z.object({
    day_of_week: z.number(),
    start_time: z.string(),
    end_time: z.string(),
    break_minutes: z.number().default(30),
    is_working: z.boolean(),
  })).optional(),
});

type FormData = z.infer<typeof schema>;

const defaultSchedule = DAY_NAMES.map((_, i) => ({
  day_of_week: i,
  start_time: '08:00',
  end_time: '17:00',
  break_minutes: 30,
  is_working: i < 5,
}));

export default function EmployeeFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [schedule, setSchedule] = useState(defaultSchedule);

  const form = useForm<FormData>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      name: '', email: '', phone: '', password: '',
      is_active: true, position: '', specialization: '',
      hourly_wage: null, hire_date: '', birth_date: '',
      vacation_days_per_year: 28,
      emergency_contact_name: '', emergency_contact_phone: '',
    },
  });

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/employees/${id}`)
      .then((r) => {
        const emp = r.data.employee;
        form.reset({
          name: emp.name,
          email: emp.email,
          phone: emp.phone ?? '',
          is_active: emp.is_active,
          position: emp.employee_profile?.position ?? '',
          specialization: emp.employee_profile?.specialization ?? '',
          hourly_wage: emp.employee_profile?.hourly_wage ? Number(emp.employee_profile.hourly_wage) : null,
          hire_date: emp.employee_profile?.hire_date?.slice(0, 10) ?? '',
          birth_date: emp.employee_profile?.birth_date?.slice(0, 10) ?? '',
          vacation_days_per_year: emp.employee_profile?.vacation_days_per_year ?? 28,
          emergency_contact_name: emp.employee_profile?.emergency_contact_name ?? '',
          emergency_contact_phone: emp.employee_profile?.emergency_contact_phone ?? '',
        });
        if (emp.work_schedules?.length) {
          setSchedule(emp.work_schedules.map((ws: any) => ({
            day_of_week: ws.day_of_week,
            start_time: (ws.start_time ?? '08:00').slice(0, 5),
            end_time: (ws.end_time ?? '17:00').slice(0, 5),
            break_minutes: ws.break_minutes ?? 30,
            is_working: ws.is_working,
          })));
        }
      })
      .catch(() => toast.error('Fehler beim Laden.'))
      .finally(() => setLoading(false));
  }, [id, isEdit, form]);

  const onSubmit = async (data: FormData) => {
    setSaving(true);
    const payload = {
      ...data,
      phone: data.phone || null,
      position: data.position || null,
      specialization: data.specialization || null,
      hire_date: data.hire_date || null,
      birth_date: data.birth_date || null,
      emergency_contact_name: data.emergency_contact_name || null,
      emergency_contact_phone: data.emergency_contact_phone || null,
      work_schedule: schedule,
    };
    if (!payload.password) delete (payload as any).password;

    try {
      if (isEdit) {
        await api.put(`/employees/${id}`, payload);
        toast.success('Mitarbeiter aktualisiert.');
      } else {
        await api.post('/employees', payload);
        toast.success('Mitarbeiter angelegt.');
      }
      navigate('/mitarbeiter');
    } catch (err: any) {
      if (err.response?.status === 422) {
        const errs = err.response.data.errors ?? {};
        const first = Object.values(errs)[0] as string[];
        toast.error(first?.[0] ?? 'Validierungsfehler.');
      } else {
        toast.error('Fehler beim Speichern.');
      }
    } finally {
      setSaving(false);
    }
  };

  const updateSchedule = (day: number, field: string, value: any) => {
    setSchedule((prev) => prev.map((s) => s.day_of_week === day ? { ...s, [field]: value } : s));
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate('/mitarbeiter')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold">{isEdit ? 'Mitarbeiter bearbeiten' : 'Neuer Mitarbeiter'}</h1>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          {/* Zugangsdaten */}
          <Card>
            <CardHeader><CardTitle>Zugangsdaten</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem className="col-span-2">
                  <FormLabel>Name *</FormLabel>
                  <FormControl><Input {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>E-Mail *</FormLabel>
                  <FormControl><Input type="email" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefon</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <FormLabel>{isEdit ? 'Neues Passwort (optional)' : 'Passwort *'}</FormLabel>
                  <FormControl><Input type="password" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="is_active" render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select onValueChange={(v) => field.onChange(v === 'true')} value={String(field.value)}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="true">Aktiv</SelectItem>
                      <SelectItem value="false">Inaktiv</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          {/* Arbeitsdaten */}
          <Card>
            <CardHeader><CardTitle>Arbeitsdaten</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="position" render={({ field }) => (
                <FormItem>
                  <FormLabel>Position</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Wählen…" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="meister">Meister</SelectItem>
                      <SelectItem value="mechaniker">Mechaniker</SelectItem>
                      <SelectItem value="azubi">Azubi</SelectItem>
                      <SelectItem value="büro">Büro</SelectItem>
                      <SelectItem value="leitung">Leitung</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="specialization" render={({ field }) => (
                <FormItem>
                  <FormLabel>Spezialisierung</FormLabel>
                  <FormControl><Input placeholder="z.B. Motor, Elektrik…" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="hourly_wage" render={({ field }) => (
                <FormItem>
                  <FormLabel>Stundenlohn (intern, €)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min="0"
                      onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
                      value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="vacation_days_per_year" render={({ field }) => (
                <FormItem>
                  <FormLabel>Urlaubstage/Jahr</FormLabel>
                  <FormControl>
                    <Input type="number" step="1" min="0"
                      onChange={(e) => field.onChange(e.target.value === '' ? 28 : Number(e.target.value))}
                      value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="hire_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Einstellungsdatum</FormLabel>
                  <FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="birth_date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Geburtsdatum</FormLabel>
                  <FormControl><Input type="date" {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="emergency_contact_name" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notfallkontakt Name</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="emergency_contact_phone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Notfallkontakt Tel.</FormLabel>
                  <FormControl><Input {...field} value={field.value ?? ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          {/* Wochenplan */}
          <Card>
            <CardHeader><CardTitle>Wochenplan</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {schedule.map((s) => (
                  <div key={s.day_of_week} className={`grid grid-cols-12 gap-2 items-center rounded-lg p-2 ${s.is_working ? 'bg-background' : 'bg-muted/40 opacity-60'}`}>
                    <div className="col-span-2 font-medium text-sm">{DAY_NAMES[s.day_of_week]}</div>
                    <div className="col-span-2">
                      <button
                        type="button"
                        onClick={() => updateSchedule(s.day_of_week, 'is_working', !s.is_working)}
                        className={`w-full h-8 rounded-md border text-xs font-medium transition-colors ${s.is_working ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground'}`}>
                        {s.is_working ? 'Arbeitstag' : 'Frei'}
                      </button>
                    </div>
                    {s.is_working && (
                      <>
                        <div className="col-span-3">
                          <Input type="time" className="h-8 text-xs" value={s.start_time}
                            onChange={(e) => updateSchedule(s.day_of_week, 'start_time', e.target.value)} />
                        </div>
                        <span className="col-span-1 text-center text-sm text-muted-foreground">bis</span>
                        <div className="col-span-3">
                          <Input type="time" className="h-8 text-xs" value={s.end_time}
                            onChange={(e) => updateSchedule(s.day_of_week, 'end_time', e.target.value)} />
                        </div>
                        <div className="col-span-1 text-center text-xs text-muted-foreground">
                          Pause<br />{s.break_minutes}min
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button type="submit" disabled={saving} className="flex-1">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              {isEdit ? 'Aktualisieren' : 'Mitarbeiter anlegen'}
            </Button>
            <Button type="button" variant="outline" onClick={() => navigate('/mitarbeiter')}>Abbrechen</Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
