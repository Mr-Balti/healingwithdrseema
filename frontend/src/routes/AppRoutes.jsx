import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import SeoManager from '../components/SeoManager.jsx';
import Loader from '../components/common/Loader.jsx';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import Home from '../pages/Home.jsx';
const About = lazy(() => import('../pages/About.jsx'));
const Services = lazy(() => import('../pages/Services.jsx'));
const Contact = lazy(() => import('../pages/Contact.jsx'));
const Policy = lazy(() => import('../pages/Policy.jsx'));
const Therapists = lazy(() => import('../pages/Therapists.jsx'));
const TherapistDetails = lazy(() => import('../pages/TherapistDetails.jsx'));
const Login = lazy(() => import('../pages/Login.jsx'));
const Register = lazy(() => import('../pages/Register.jsx'));
const ForgotPassword = lazy(() => import('../pages/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('../pages/ResetPassword.jsx'));
const Booking = lazy(() => import('../pages/Booking.jsx'));
const Checkout = lazy(() => import('../pages/Checkout.jsx'));
const PaymentResult = lazy(() => import('../pages/PaymentResult.jsx'));
const PatientDashboard = lazy(() => import('../pages/PatientDashboard.jsx'));
const PatientAppointments = lazy(() => import('../pages/PatientAppointments.jsx'));
const PatientProfile = lazy(() => import('../pages/PatientProfile.jsx'));
const TherapistDashboard = lazy(() => import('../pages/TherapistDashboard.jsx'));
const TherapistAppointments = lazy(() => import('../pages/TherapistAppointments.jsx'));
const TherapistAvailability = lazy(() => import('../pages/TherapistAvailability.jsx'));
const TherapistProfile = lazy(() => import('../pages/TherapistProfile.jsx'));
const AdminDashboard = lazy(() => import('../pages/AdminDashboard.jsx'));
const AdminTherapists = lazy(() => import('../pages/AdminTherapists.jsx'));
const AdminAppointments = lazy(() => import('../pages/AdminAppointments.jsx'));
const AdminPayments = lazy(() => import('../pages/AdminPayments.jsx'));
const AdminUsers = lazy(() => import('../pages/AdminUsers.jsx'));
const AdminAuditLogs = lazy(() => import('../pages/AdminAuditLogs.jsx'));
const AdminSchedule = lazy(() => import('../pages/AdminSchedule.jsx'));
const AdminSettings = lazy(() => import('../pages/AdminSettings.jsx'));
const NotFound = lazy(() => import('../pages/NotFound.jsx'));


const ContactSuccess = lazy(() => import('../pages/ContactSuccess.jsx'));

export default function AppRoutes() {
  return (
    <>
      <SeoManager />
      <Suspense fallback={<Loader label="Loading…" />}>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="services" element={<Services />} />
        <Route path="contact" element={<Contact />} />
        <Route path="contact-success" element={<ContactSuccess />} />
        <Route path="feedback-success" element={<ContactSuccess />} />
        <Route path="faq" element={<Policy type="faq" />} />
        <Route path="privacy" element={<Policy type="privacy" />} />
        <Route path="terms" element={<Policy type="terms" />} />
        <Route path="refund-policy" element={<Policy type="refund-policy" />} />
        <Route path="therapists" element={<Therapists />} />
        <Route path="therapists/:id" element={<TherapistDetails />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
        <Route path="reset-password" element={<ResetPassword />} />

        {/* Guest & Authenticated Booking Flow */}
        <Route path="book" element={<Booking />} />
        <Route path="book/:therapistId" element={<Booking />} />
        <Route path="checkout/:appointmentId" element={<Checkout />} />
        <Route path="payment-result/:appointmentId" element={<PaymentResult />} />
        <Route path="appointment-slip/:appointmentId" element={<PaymentResult />} />
        <Route path="ticket/:appointmentId" element={<PaymentResult />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route element={<ProtectedRoute roles={['patient']} />}>
        <Route path="dashboard" element={<DashboardLayout />}>
          <Route index element={<PatientDashboard />} />
          <Route path="appointments" element={<PatientAppointments />} />
          <Route path="profile" element={<PatientProfile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['therapist']} />}>
        <Route path="therapist" element={<DashboardLayout />}>
          <Route index element={<TherapistDashboard />} />
          <Route path="appointments" element={<TherapistAppointments />} />
          <Route path="availability" element={<TherapistAvailability />} />
          <Route path="profile" element={<TherapistProfile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['admin']} />}>
        <Route path="admin" element={<DashboardLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="schedule" element={<AdminSchedule />} />
          <Route path="therapists" element={<AdminTherapists />} />
          <Route path="appointments" element={<AdminAppointments />} />
          <Route path="payments" element={<AdminPayments />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="audit" element={<AdminAuditLogs />} />
        </Route>
      </Route>
    </Routes>
      </Suspense>
    </>
  );
}
