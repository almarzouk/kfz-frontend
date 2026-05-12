interface TireQrScannerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDetected: (value: string) => void;
}

export default function TireQrScannerDialog({ open, onOpenChange }: TireQrScannerDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-lg p-6 text-center">
        <p className="mb-4 text-muted-foreground">QR-Scanner noch in Entwicklung.</p>
        <button onClick={() => onOpenChange(false)} className="underline text-sm">Schließen</button>
      </div>
    </div>
  );
}
