import { useState, useEffect } from 'react';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Server, Database, Mail, RefreshCw, Cpu, Globe, HardDrive, Users, Building2 } from 'lucide-react';
import { toast } from 'sonner';

interface SystemInfo {
  platform_name: string;
  platform_version: string;
  php_version: string;
  laravel_version: string;
  db_connection: string;
  cache_driver: string;
  queue_driver: string;
  mail_driver: string;
  app_env: string;
  app_debug: boolean;
  total_users: number;
  total_tenants: number;
  db_size_mb: number;
}

function EnvBadge({ env }: { env: string }) {
  const cls = env === 'production'
    ? 'bg-red-100 text-red-800 border-red-200'
    : env === 'local'
    ? 'bg-green-100 text-green-800 border-green-200'
    : 'bg-amber-100 text-amber-800 border-amber-200';
  return <Badge variant="outline" className={`text-xs font-mono uppercase ${cls}`}>{env}</Badge>;
}

function InfoRow({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`text-sm font-medium ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
  );
}

export default function AdminSystemPage() {
  const [info, setInfo]     = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);

  const load = () => {
    setLoading(true);
    api.get('/super-admin/system')
      .then(r => setInfo(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const clearCache = async () => {
    setClearing(true);
    try {
      // Trigger a simple re-fetch as proxy for cache awareness
      await api.get('/super-admin/system');
      toast.success('System-Informationen neu geladen.');
      load();
    } catch {
      toast.error('Fehler.');
    } finally {
      setClearing(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-muted-foreground">Laden...</div>;
  if (!info)   return null;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-gray-700 to-slate-800 p-6 text-white shadow-xl">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-2xl" />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Server className="h-4 w-4 text-white/80" />
              <span className="text-xs text-white/70">Plattform-Infrastruktur</span>
            </div>
            <h1 className="text-2xl font-black">System &amp; Plattform</h1>
            <p className="text-sm text-white/60 mt-0.5">Umgebungsinfo und Infrastruktur-Übersicht</p>
          </div>
          <Button size="sm" variant="ghost" className="border border-white/20 text-white hover:bg-white/10 hover:text-white gap-1.5" onClick={clearCache} disabled={clearing}>
            <RefreshCw className={`h-3.5 w-3.5 ${clearing ? 'animate-spin' : ''}`} />
            Aktualisieren
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{info.total_tenants}</p>
              <p className="text-xs text-muted-foreground">Workshops</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 bg-purple-100 rounded-lg flex items-center justify-center shrink-0">
              <Users className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{info.total_users.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Plattform-Benutzer</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center shrink-0">
              <HardDrive className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{Number(info.db_size_mb).toFixed(1)}</p>
              <p className="text-xs text-muted-foreground">DB Größe (MB)</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 bg-amber-100 rounded-lg flex items-center justify-center shrink-0">
              <Globe className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-bold">{info.platform_version}</p>
              <p className="text-xs text-muted-foreground">Plattform-Version</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Application Info */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" /> Anwendung
            </CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Plattform-Name"   value={info.platform_name} />
            <InfoRow label="Umgebung"         value={<EnvBadge env={info.app_env} />} />
            <InfoRow label="Debug-Modus"      value={
              <Badge variant="outline" className={`text-xs ${info.app_debug ? 'border-red-300 text-red-700 bg-red-50' : 'border-green-300 text-green-700 bg-green-50'}`}>
                {info.app_debug ? 'ON' : 'OFF'}
              </Badge>
            } />
            <InfoRow label="PHP Version"      value={info.php_version} mono />
            <InfoRow label="Laravel Version"  value={info.laravel_version} mono />
          </CardContent>
        </Card>

        {/* Infrastructure Info */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" /> Infrastruktur
            </CardTitle>
          </CardHeader>
          <CardContent>
            <InfoRow label="Datenbank"    value={info.db_connection} mono />
            <InfoRow label="DB Größe"   value={`${Number(info.db_size_mb).toFixed(2)} MB`} mono />
            <InfoRow label="Cache"      value={info.cache_driver} mono />
            <InfoRow label="Warteschlange" value={info.queue_driver} mono />
            <InfoRow label="E-Mail"       value={
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono">{info.mail_driver}</span>
              </div>
            } />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
