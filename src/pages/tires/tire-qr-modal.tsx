import { useRef } from 'react';
import QRCode from 'react-qr-code';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

interface TireStorage {
  id: number;
  qr_code: string;
  customer?: { name: string };
  vehicle?: { license_plate: string; brand?: string; make?: string; model: string };
  tire_brand?: string;
  tire_size?: string;
  season: string;
  storage_location?: string;
}

interface Props {
  tire: TireStorage;
  onClose: () => void;
}

const SEASON_LABEL: Record<string, string> = { sommer: 'Sommer', winter: 'Winter', ganzjahr: 'Ganzjahr' };

export default function TireQrModal({ tire, onClose }: Props) {
  const svgRef = useRef<HTMLDivElement>(null);

  const handleDownload = () => {
    const svgEl = svgRef.current?.querySelector('svg');
    if (!svgEl) return;

    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svgEl);
    const blob = new Blob([svgStr], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `reifen-qr-${tire.id}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>QR-Code – Reifen #{tire.id}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          <div ref={svgRef} className="p-4 bg-white rounded-lg border">
            <QRCode
              value={tire.qr_code}
              size={180}
              level="M"
            />
          </div>

          <div className="text-sm text-center space-y-1 text-muted-foreground">
            {tire.customer && <p className="font-medium text-foreground">{tire.customer.name}</p>}
            {tire.vehicle && <p>{tire.vehicle.license_plate} — {(tire.vehicle.brand ?? tire.vehicle.make ?? '').trim()} {tire.vehicle.model}</p>}
            {(tire.tire_brand || tire.tire_size) && (
              <p>{[tire.tire_brand, tire.tire_size].filter(Boolean).join(' ')}</p>
            )}
            <p>{SEASON_LABEL[tire.season] ?? tire.season}</p>
            {tire.storage_location && <p>Lager: {tire.storage_location}</p>}
            <p className="text-xs break-all font-mono mt-2 opacity-60">{tire.qr_code}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Schließen</Button>
          <Button onClick={handleDownload}>
            <Download className="h-4 w-4 mr-2" />
            SVG herunterladen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
