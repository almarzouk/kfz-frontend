import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Home, ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center p-8">
      <p className="text-8xl font-black text-muted-foreground/20">404</p>
      <h1 className="text-3xl font-bold mt-4 mb-2">Seite nicht gefunden</h1>
      <p className="text-muted-foreground mb-8">Die angeforderte Seite existiert nicht oder wurde verschoben.</p>
      <div className="flex gap-3">
        <Button asChild><Link to="/"><Home className="mr-2 h-4 w-4" />Zur Startseite</Link></Button>
        <Button variant="outline" onClick={() => window.history.back()}><ArrowLeft className="mr-2 h-4 w-4" />Zurück</Button>
      </div>
    </div>
  );
}
