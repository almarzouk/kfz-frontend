import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Save, Loader2, User, Lock } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';
import { useAuthStore } from '@/stores/auth-store';

const profileSchema = z.object({
  name: z.string().min(1, 'Pflichtfeld'),
  email: z.string().email('Gültige E-Mail'),
  phone: z.string().nullable().optional(),
});

const passwordSchema = z.object({
  current_password: z.string().min(1, 'Pflichtfeld'),
  password: z.string().min(8, 'Mindestens 8 Zeichen'),
  password_confirmation: z.string().min(1, 'Pflichtfeld'),
}).refine((d) => d.password === d.password_confirmation, { message: 'Passwörter stimmen nicht überein', path: ['password_confirmation'] });

type ProfileData = z.infer<typeof profileSchema>;
type PasswordData = z.infer<typeof passwordSchema>;

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const profileForm = useForm<ProfileData>({
    resolver: zodResolver(profileSchema) as any,
    defaultValues: { name: '', email: '', phone: '' },
  });

  const passwordForm = useForm<PasswordData>({
    resolver: zodResolver(passwordSchema) as any,
    defaultValues: { current_password: '', password: '', password_confirmation: '' },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({ name: user.name ?? '', email: user.email ?? '', phone: (user as any).phone ?? '' });
    }
  }, [user]);

  const onProfileSubmit = async (data: ProfileData) => {
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', data);
      if (setUser) setUser(res.data.user ?? res.data);
      toast.success('Profil gespeichert.');
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setSavingProfile(false); }
  };

  const onPasswordSubmit = async (data: PasswordData) => {
    setSavingPassword(true);
    try {
      await api.put('/auth/password', data);
      toast.success('Passwort geändert.');
      passwordForm.reset();
    } catch (e: any) { toast.error(e?.response?.data?.message ?? 'Fehler.'); }
    finally { setSavingPassword(false); }
  };

  return (
    <div className="space-y-6 max-w-lg">
      <h1 className="text-2xl font-bold">Mein Profil</h1>

      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><User className="h-4 w-4" />Profilangaben</CardTitle></CardHeader>
        <CardContent>
          <Form {...profileForm}>
            <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-4">
              <FormField control={profileForm.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={profileForm.control} name="email" render={({ field }) => (<FormItem><FormLabel>E-Mail</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={profileForm.control} name="phone" render={({ field }) => (<FormItem><FormLabel>Telefon</FormLabel><FormControl><Input {...field} value={field.value ?? ''} /></FormControl><FormMessage /></FormItem>)} />
              <Button type="submit" disabled={savingProfile}>{savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Speichern</Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Lock className="h-4 w-4" />Passwort ändern</CardTitle></CardHeader>
        <CardContent>
          <Form {...passwordForm}>
            <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
              <FormField control={passwordForm.control} name="current_password" render={({ field }) => (<FormItem><FormLabel>Aktuelles Passwort</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={passwordForm.control} name="password" render={({ field }) => (<FormItem><FormLabel>Neues Passwort</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={passwordForm.control} name="password_confirmation" render={({ field }) => (<FormItem><FormLabel>Passwort bestätigen</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>)} />
              <Button type="submit" disabled={savingPassword}>{savingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lock className="mr-2 h-4 w-4" />}Passwort ändern</Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
