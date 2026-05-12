import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '@/components/layout/app-layout';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { GuestRoute } from '@/components/auth/guest-route';
import { SectionGuard } from '@/components/auth/section-guard';
import LoginPage from '@/pages/login';
import DashboardPage from '@/pages/dashboard';
import CustomerListPage from '@/pages/customers/customer-list';
import CustomerFormPage from '@/pages/customers/customer-form';
import CustomerDetailPage from '@/pages/customers/customer-detail';
import VehicleListPage from '@/pages/vehicles/vehicle-list';
import VehicleFormPage from '@/pages/vehicles/vehicle-form';
import VehicleDetailPage from '@/pages/vehicles/vehicle-detail';
import OrderListPage from '@/pages/orders/order-list';
import OrderKanbanPage from '@/pages/orders/order-kanban';
import OrderFormPage from '@/pages/orders/order-form';
import OrderDetailPage from '@/pages/orders/order-detail';
import AppointmentsPage from '@/pages/appointments/appointment-calendar';
import AppointmentFormPage from '@/pages/appointments/appointment-form';
import AppointmentDetailPage from '@/pages/appointments/appointment-detail';
import PartListPage from '@/pages/parts/part-list';
import PartFormPage from '@/pages/parts/part-form';
import PartDetailPage from '@/pages/parts/part-detail';
import PartReorderPage from '@/pages/parts/part-reorder';
import VehicleTimelinePage from '@/pages/vehicles/vehicle-timeline';
import QuotationListPage from '@/pages/quotations/quotation-list';
import QuotationFormPage from '@/pages/quotations/quotation-form';
import QuotationDetailPage from '@/pages/quotations/quotation-detail';
import InvoiceListPage from '@/pages/invoices/invoice-list';
import InvoiceFormPage from '@/pages/invoices/invoice-form';
import InvoiceDetailPage from '@/pages/invoices/invoice-detail';
import PaymentListPage from '@/pages/payments/payment-list';
import EmployeeListPage from '@/pages/employees/employee-list';
import EmployeeFormPage from '@/pages/employees/employee-form';
import EmployeeDetailPage from '@/pages/employees/employee-detail';
import ZeiterfassungPage from '@/pages/employees/zeiterfassung-page';
import UrlaubPage from '@/pages/employees/urlaub-page';
import TireStorageListPage from '@/pages/tires/tire-storage-list';
import SettingsPage from '@/pages/settings/settings-page';
import BerechtigungenPage from '@/pages/settings/berechtigungen-page';
import BerichtePage from '@/pages/reports/berichte-page';
import SupplierListPage from '@/pages/suppliers/supplier-list';
import SupplierFormPage from '@/pages/suppliers/supplier-form';
import SupplierDetailPage from '@/pages/suppliers/supplier-detail';
import SubscriptionListPage from '@/pages/subscriptions/subscription-list';
import SubscriptionFormPage from '@/pages/subscriptions/subscription-form';
import SubscriptionDetailPage from '@/pages/subscriptions/subscription-detail';
import SubscriptionPlansPage from '@/pages/subscriptions/subscription-plans';
import NotFoundPage from '@/pages/errors/not-found-page';
import ProfilePage from '@/pages/profile/profile-page';
import ActivityLogPage from '@/pages/activity-log/activity-log-page';
import CustomerPortalPage from '@/pages/portal/customer-portal';
import PurchaseOrderListPage from '@/pages/purchase-orders/purchase-order-list';
import PurchaseOrderFormPage from '@/pages/purchase-orders/purchase-order-form';
import PurchaseOrderDetailPage from '@/pages/purchase-orders/purchase-order-detail';
import CashbookPage from '@/pages/cashbook/cashbook-page';
import ReminderListPage from '@/pages/reminders/reminder-list';
import UserListPage from '@/pages/users/user-list';
import MechanikerViewPage from '@/pages/mechaniker/mechaniker-view';
import DiscountListPage from '@/pages/discounts/discount-list';
import HandoverListPage from '@/pages/handover/handover-list';
import HandoverFormPage from '@/pages/handover/handover-form';
import InspectionListPage from '@/pages/inspection/inspection-list';
import InspectionFormPage from '@/pages/inspection/inspection-form';
import EmailTemplatesPage from '@/pages/email-templates/email-templates-page';
import AutoRemindersPage from '@/pages/auto-reminders/auto-reminders-page';
import PlatformMessagesPage from '@/pages/messages/platform-messages';
import LandingPage from '@/pages/landing/landing-page';
import RegisterPage from '@/pages/register';
import InvitePage from '@/pages/invite';
import InviteSuccessPage from '@/pages/invite-success';
import BillingPage from '@/pages/billing/index';
import UpgradePage from '@/pages/billing/upgrade';
import AdminDashboardPage from '@/pages/admin/dashboard';
import AdminTenantsPage from '@/pages/admin/tenants';
import AdminTenantDetailPage from '@/pages/admin/tenant-detail';
import AdminPlansPage from '@/pages/admin/plans';
import AdminActivityLogsPage from '@/pages/admin/activity-logs';
import AdminUsersPage from '@/pages/admin/users';
import AdminRevenuePage from '@/pages/admin/revenue';
import AdminSystemPage from '@/pages/admin/system';
import AdminOperationsPage from '@/pages/admin/operations';
import AdminAnalyticsPage from '@/pages/admin/analytics';
import AdminSubscriptionsPage from '@/pages/admin/subscriptions';
import AdminAnnouncementsPage from '@/pages/admin/announcements';
import { SuperAdminGuard } from '@/components/auth/super-admin-guard';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <LandingPage />,
  },
  {
    element: <GuestRoute />,
    children: [
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        path: '/register',
        element: <RegisterPage />,
      },
    ],
  },
  {
    path: '/portal/:token',
    element: <CustomerPortalPage />,
  },
  {
    path: '/invite/success',
    element: <InviteSuccessPage />,
  },
  {
    path: '/invite/:token',
    element: <InvitePage />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          // Dashboard — alle eingeloggten Benutzer
          {
            element: <SectionGuard section="dashboard" />,
            children: [{ path: '/dashboard', element: <DashboardPage /> }],
          },

          // Mechaniker-Ansicht
          { path: '/werkstatt', element: <MechanikerViewPage /> },

          // Kunden
          {
            element: <SectionGuard section="kunden" />,
            children: [
              { path: '/kunden', element: <CustomerListPage /> },
              { path: '/kunden/neu', element: <CustomerFormPage /> },
              { path: '/kunden/:id', element: <CustomerDetailPage /> },
              { path: '/kunden/:id/bearbeiten', element: <CustomerFormPage /> },
            ],
          },

          // Fahrzeuge
          {
            element: <SectionGuard section="fahrzeuge" />,
            children: [
              { path: '/fahrzeuge', element: <VehicleListPage /> },
              { path: '/fahrzeuge/neu', element: <VehicleFormPage /> },
              { path: '/fahrzeuge/:id', element: <VehicleDetailPage /> },
              { path: '/fahrzeuge/:id/bearbeiten', element: <VehicleFormPage /> },
              { path: '/fahrzeuge/:id/zeitachse', element: <VehicleTimelinePage /> },
            ],
          },

          // Aufträge
          {
            element: <SectionGuard section="auftraege" />,
            children: [
              { path: '/auftraege', element: <OrderListPage /> },
              { path: '/auftraege/kanban', element: <OrderKanbanPage /> },
              { path: '/auftraege/neu', element: <OrderFormPage /> },
              { path: '/auftraege/:id', element: <OrderDetailPage /> },
              { path: '/auftraege/:id/bearbeiten', element: <OrderFormPage /> },
            ],
          },

          // Termine
          {
            element: <SectionGuard section="termine" />,
            children: [
              { path: '/termine', element: <AppointmentsPage /> },
              { path: '/termine/neu', element: <AppointmentFormPage /> },
              { path: '/termine/:id', element: <AppointmentDetailPage /> },
              { path: '/termine/:id/bearbeiten', element: <AppointmentFormPage /> },
            ],
          },

          // Ersatzteile
          {
            element: <SectionGuard section="ersatzteile" />,
            children: [
              { path: '/ersatzteile', element: <PartListPage /> },
              { path: '/ersatzteile/neu', element: <PartFormPage /> },
              { path: '/ersatzteile/bestellvorschlaege', element: <PartReorderPage /> },
              { path: '/ersatzteile/:id', element: <PartDetailPage /> },
              { path: '/ersatzteile/:id/bearbeiten', element: <PartFormPage /> },
            ],
          },

          // Lieferanten
          {
            element: <SectionGuard section="lieferanten" />,
            children: [
              { path: '/lieferanten', element: <SupplierListPage /> },
              { path: '/lieferanten/neu', element: <SupplierFormPage /> },
              { path: '/lieferanten/:id', element: <SupplierDetailPage /> },
              { path: '/lieferanten/:id/bearbeiten', element: <SupplierFormPage /> },
            ],
          },

          // Abonnements
          {
            element: <SectionGuard section="abonnements" />,
            children: [
              { path: '/abonnements', element: <SubscriptionListPage /> },
              { path: '/abonnements/neu', element: <SubscriptionFormPage /> },
              { path: '/abonnements/:id', element: <SubscriptionDetailPage /> },
              { path: '/abonnements/:id/bearbeiten', element: <SubscriptionFormPage /> },
              { path: '/abo-pakete', element: <SubscriptionPlansPage /> },
            ],
          },

          // Kostenvoranschläge
          {
            element: <SectionGuard section="kostenvoranschlaege" />,
            children: [
              { path: '/kostenvoranschlaege', element: <QuotationListPage /> },
              { path: '/kostenvoranschlaege/neu', element: <QuotationFormPage /> },
              { path: '/kostenvoranschlaege/:id', element: <QuotationDetailPage /> },
              { path: '/kostenvoranschlaege/:id/bearbeiten', element: <QuotationFormPage /> },
            ],
          },

          // Rechnungen
          {
            element: <SectionGuard section="rechnungen" />,
            children: [
              { path: '/rechnungen', element: <InvoiceListPage /> },
              { path: '/rechnungen/neu', element: <InvoiceFormPage /> },
              { path: '/rechnungen/:id', element: <InvoiceDetailPage /> },
              { path: '/rechnungen/:id/bearbeiten', element: <InvoiceFormPage /> },
            ],
          },

          // Zahlungen
          {
            element: <SectionGuard section="zahlungen" />,
            children: [
              { path: '/zahlungen', element: <PaymentListPage /> },
            ],
          },

          // Mitarbeiter
          {
            element: <SectionGuard section="mitarbeiter" />,
            children: [
              { path: '/mitarbeiter', element: <EmployeeListPage /> },
              { path: '/mitarbeiter/neu', element: <EmployeeFormPage /> },
              { path: '/mitarbeiter/:id', element: <EmployeeDetailPage /> },
              { path: '/mitarbeiter/:id/bearbeiten', element: <EmployeeFormPage /> },
            ],
          },

          // Zeiterfassung
          {
            element: <SectionGuard section="zeiterfassung" />,
            children: [
              { path: '/zeiterfassung', element: <ZeiterfassungPage /> },
            ],
          },
          {
            element: <SectionGuard section="urlaub" />,
            children: [
              { path: '/urlaub', element: <UrlaubPage /> },
            ],
          },
          {
            element: <SectionGuard section="reifenlagerung" />,
            children: [
              { path: '/reifenlagerung', element: <TireStorageListPage /> },
            ],
          },

          // Berichte
          {
            element: <SectionGuard section="berichte" />,
            children: [
              { path: '/berichte', element: <BerichtePage /> },
            ],
          },

          // Einstellungen — nur super-admin / admin
          {
            element: <SectionGuard section="einstellungen" />,
            children: [
              { path: '/einstellungen', element: <SettingsPage /> },
            ],
          },

          // Aktivitätslog — nur Admin / Werkstattleiter
          {
            element: <SectionGuard section="aktivitaetslog" />,
            children: [
              { path: '/aktivitaetslog', element: <ActivityLogPage /> },
            ],
          },

          // Berechtigungen — nur super-admin / admin
          {
            element: <SectionGuard section="berechtigungen" />,
            children: [
              { path: '/berechtigungen', element: <BerechtigungenPage /> },
            ],
          },

          // Einkaufsbestellungen
          {
            element: <SectionGuard section="bestellungen" />,
            children: [
              { path: '/bestellungen', element: <PurchaseOrderListPage /> },
              { path: '/bestellungen/neu', element: <PurchaseOrderFormPage /> },
              { path: '/bestellungen/:id', element: <PurchaseOrderDetailPage /> },
              { path: '/bestellungen/:id/bearbeiten', element: <PurchaseOrderFormPage /> },
            ],
          },

          // Kassenbuch
          {
            element: <SectionGuard section="kassenbuch" />,
            children: [
              { path: '/kassenbuch', element: <CashbookPage /> },
            ],
          },

          // Mahnungen
          {
            element: <SectionGuard section="mahnungen" />,
            children: [
              { path: '/mahnungen', element: <ReminderListPage /> },
            ],
          },

          // Benutzerverwaltung
          {
            element: <SectionGuard section="benutzer" />,
            children: [
              { path: '/benutzer', element: <UserListPage /> },
            ],
          },

          // Rabatte & Aktionen
          { path: '/rabatte', element: <DiscountListPage /> },

          // Übergabeprotokoll
          { path: '/uebergabe', element: <HandoverListPage /> },
          { path: '/uebergabe/neu', element: <HandoverFormPage /> },
          { path: '/uebergabe/:id', element: <HandoverFormPage /> },

          // Prüfprotokoll
          { path: '/pruefprotokoll', element: <InspectionListPage /> },
          { path: '/pruefprotokoll/neu', element: <InspectionFormPage /> },
          { path: '/pruefprotokoll/:id', element: <InspectionFormPage /> },

          // E-Mail-Vorlagen
          { path: '/email-vorlagen', element: <EmailTemplatesPage /> },

          // Auto-Erinnerungen
          { path: '/erinnerungen', element: <AutoRemindersPage /> },

          // Plattform-Nachrichten (super admin <-> workshop owners)
          { path: '/nachrichten', element: <PlatformMessagesPage /> },

          // Billing & Subscription (SaaS)
          { path: '/billing', element: <BillingPage /> },
          { path: '/billing/upgrade', element: <UpgradePage /> },

          // Super Admin — nur für super-admin zugänglich
          {
            element: <SuperAdminGuard />,
            children: [
              { path: '/admin',                   element: <AdminDashboardPage /> },
              { path: '/admin/tenants',           element: <AdminTenantsPage /> },
              { path: '/admin/tenants/:id',       element: <AdminTenantDetailPage /> },
              { path: '/admin/plans',             element: <AdminPlansPage /> },
              { path: '/admin/activity-logs',     element: <AdminActivityLogsPage /> },
              { path: '/admin/users',             element: <AdminUsersPage /> },
              { path: '/admin/revenue',           element: <AdminRevenuePage /> },
              { path: '/admin/system',            element: <AdminSystemPage /> },
              { path: '/admin/operations',        element: <AdminOperationsPage /> },
              { path: '/admin/messages',          element: <PlatformMessagesPage /> },
              { path: '/admin/analytics',         element: <AdminAnalyticsPage /> },
              { path: '/admin/subscriptions',     element: <AdminSubscriptionsPage /> },
              { path: '/admin/announcements',     element: <AdminAnnouncementsPage /> },
            ],
          },

          // Profil — alle eingeloggten Benutzer
          { path: '/profil', element: <ProfilePage /> },

          // 404
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
], {
  future: {
    v7_startTransition: true,
  },
});
