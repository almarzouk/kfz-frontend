import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Card, CardContent, CardHeader, CardTitle,
} from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Mail, Save, Eye, Variable, CheckCircle, Info,
  Receipt, Clock, Calendar, Key, Search, Wrench, CircleDot,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface Template {
  id: number | null;
  type: string;
  name: string;
  subject: string;
  body_html: string;
  is_active: boolean;
  available_variables: string[];
}

export default function EmailTemplatesPage() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [bodyHtml, setBodyHtml] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState<{ subject: string; body_html: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const { data: templates = [] } = useQuery<Template[]>({
    queryKey: ['email-templates'],
    queryFn: () => api.get('/email-templates').then(r => r.data),
  });

  const selectedTemplate = templates.find(t => t.type === selected);

  useEffect(() => {
    if (selectedTemplate) {
      setSubject(selectedTemplate.subject ?? '');
      setBodyHtml(selectedTemplate.body_html ?? '');
    }
  }, [selected, templates]);

  useEffect(() => {
    if (templates.length > 0 && !selected) {
      setSelected(templates[0].type);
    }
  }, [templates]);

  const save = async () => {
    if (!selected) return;
    setIsSaving(true);
    try {
      await api.put(`/email-templates/${selected}`, { subject, body_html: bodyHtml });
      qc.invalidateQueries({ queryKey: ['email-templates'] });
      toast.success('Vorlage gespeichert');
    } catch { toast.error('Fehler beim Speichern'); }
    finally { setIsSaving(false); }
  };

  const preview = async () => {
    if (!selected || !subject || !bodyHtml) { toast.error('Betreff und Inhalt ausfüllen'); return; }
    setIsLoadingPreview(true);
    try {
      const res = await api.post(`/email-templates/${selected}/preview`, { subject, body_html: bodyHtml });
      setPreviewData(res.data);
      setShowPreview(true);
    } catch { toast.error('Fehler'); }
    finally { setIsLoadingPreview(false); }
  };

  const insertVariable = (v: string) => {
    setBodyHtml(prev => prev + `{${v}}`);
  };

  const typeIcons: Record<string, React.ElementType> = {
    invoice:              Receipt,
    reminder:             Clock,
    appointment:          Calendar,
    handover:             Key,
    tuev_reminder:        Search,
    maintenance_reminder: Wrench,
    tire_reminder:        CircleDot,
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Mail className="w-6 h-6 text-indigo-600" /> E-Mail-Vorlagen
        </h1>
        <p className="text-sm text-gray-500 mt-1">Passen Sie die E-Mail-Vorlagen für Ihr Unternehmen an</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Template List */}
        <div className="space-y-2">
          <Label className="text-xs text-gray-500 uppercase tracking-wide">Vorlagen</Label>
          {templates.map(t => (
            <button
              key={t.type}
              onClick={() => setSelected(t.type)}
              className={cn(
                'w-full text-left p-3 rounded-xl border transition-all',
                selected === t.type
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-gray-200 hover:border-gray-300 bg-white'
              )}
            >
              <div className="flex items-center gap-2">
                {(() => { const Icon = typeIcons[t.type] ?? Mail; return <Icon className="w-4 h-4 text-indigo-500 shrink-0" />; })()}
                <div className="flex-1 min-w-0">
                  <div className={cn('text-sm font-semibold truncate', selected === t.type ? 'text-indigo-700' : 'text-gray-800')}>
                    {t.name}
                  </div>
                  {t.id ? (
                    <Badge className="text-xs bg-green-100 text-green-700 mt-0.5">
                      <CheckCircle className="w-2.5 h-2.5 mr-1" /> Konfiguriert
                    </Badge>
                  ) : (
                    <Badge className="text-xs bg-gray-100 text-gray-500 mt-0.5">Standard</Badge>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Editor */}
        {selectedTemplate ? (
          <div className="lg:col-span-3 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    {(() => { const Icon = typeIcons[selectedTemplate.type] ?? Mail; return <Icon className="w-5 h-5 text-indigo-500" />; })()}
                    {selectedTemplate.name}
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={preview} disabled={isLoadingPreview}>
                      <Eye className="w-4 h-4 mr-1" />
                      {isLoadingPreview ? 'Laden...' : 'Vorschau'}
                    </Button>
                    <Button size="sm" onClick={save} disabled={isSaving} className="bg-indigo-600 hover:bg-indigo-700">
                      <Save className="w-4 h-4 mr-1" />
                      {isSaving ? 'Speichern...' : 'Speichern'}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Variables */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <div className="flex items-center gap-1 text-xs font-semibold text-blue-700 mb-2">
                    <Variable className="w-3 h-3" /> Verfügbare Variablen (klicken zum Einfügen)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTemplate.available_variables.map(v => (
                      <button
                        key={v}
                        onClick={() => insertVariable(v)}
                        className="text-xs bg-white border border-blue-300 text-blue-700 px-2 py-0.5 rounded-full hover:bg-blue-100 transition-colors font-mono"
                      >
                        {`{${v}}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subject */}
                <div>
                  <Label>Betreff</Label>
                  <Input
                    placeholder="E-Mail Betreff..."
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                  />
                </div>

                {/* Body */}
                <div>
                  <Label>E-Mail-Inhalt (HTML)</Label>
                  <Tabs defaultValue="code">
                    <TabsList className="mb-2">
                      <TabsTrigger value="code">HTML-Code</TabsTrigger>
                      <TabsTrigger value="rendered">Gerendert</TabsTrigger>
                    </TabsList>
                    <TabsContent value="code">
                      <textarea
                        className="w-full h-80 font-mono text-xs border border-gray-200 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-y"
                        value={bodyHtml}
                        onChange={e => setBodyHtml(e.target.value)}
                        placeholder="<p>Sehr geehrte/r {customer_name},</p>..."
                      />
                    </TabsContent>
                    <TabsContent value="rendered">
                      <div
                        className="w-full min-h-[320px] border border-gray-200 rounded-lg p-4 bg-white overflow-auto text-sm"
                        dangerouslySetInnerHTML={{ __html: bodyHtml }}
                      />
                    </TabsContent>
                  </Tabs>
                </div>

                <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700">
                    Variablen werden beim Versenden automatisch ersetzt. Nutzen Sie die Vorschau um das Ergebnis zu sehen.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="lg:col-span-3 flex items-center justify-center text-gray-400">
            Vorlage auswählen
          </div>
        )}
      </div>

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5" /> Vorschau — {selectedTemplate?.name}
            </DialogTitle>
          </DialogHeader>
          {previewData && (
            <div className="space-y-4">
              <div className="bg-gray-50 border rounded-lg p-3">
                <div className="text-xs text-gray-500 mb-1">Betreff:</div>
                <div className="font-semibold text-sm">{previewData.subject}</div>
              </div>
              <div className="border rounded-lg p-4 bg-white min-h-[200px] text-sm overflow-auto">
                <div dangerouslySetInnerHTML={{ __html: previewData.body_html }} />
              </div>
              <p className="text-xs text-gray-400">
                * Demo-Daten werden für die Vorschau verwendet
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPreview(false)}>Schließen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
