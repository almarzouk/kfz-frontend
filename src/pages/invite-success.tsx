import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Car, LogIn, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function InviteSuccessPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-green-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-100 p-10 text-center space-y-6">

        {/* Logo */}
        <div className="inline-flex items-center gap-2 bg-blue-50 rounded-full px-4 py-2 text-sm font-semibold text-blue-700 mx-auto">
          <Car className="h-4 w-4" />
          KFZ-Plans
        </div>

        {/* Success icon */}
        <div className="flex justify-center">
          <div className="h-20 w-20 rounded-full bg-emerald-100 flex items-center justify-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-500" />
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-black text-gray-900">Zahlung erfolgreich!</h1>
          <p className="text-gray-500 mt-2 text-sm leading-relaxed">
            Ihr Account wird gerade eingerichtet. Das dauert nur einen Moment.
          </p>
        </div>

        {/* Steps */}
        <div className="bg-gray-50 rounded-xl p-4 text-left space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-gray-800">Zahlung bestätigt</p>
              <p className="text-xs text-gray-500">Ihr Abonnement ist aktiv.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-gray-800">Account wird eingerichtet</p>
              <p className="text-xs text-gray-500">Rollen, Einstellungen und Sequenzen werden konfiguriert.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-blue-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-gray-800">Jetzt einloggen</p>
              <p className="text-xs text-gray-500">
                Melden Sie sich mit Ihrer E-Mail-Adresse und dem von Ihnen
                gewählten Passwort an.
              </p>
            </div>
          </div>
        </div>

        <Button
          className="w-full gap-2"
          size="lg"
          onClick={() => navigate('/login')}
        >
          <LogIn className="h-4 w-4" />
          Zum Login
        </Button>

        <p className="text-xs text-gray-400">
          Bei Fragen wenden Sie sich an den Support.
        </p>
      </div>
    </div>
  );
}
