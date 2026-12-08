import { Route, Routes } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout.jsx';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';
import Home from '../pages/Home.jsx';
import About from '../pages/About.jsx';
import Services from '../pages/Services.jsx';
import Contact from '../pages/Contact.jsx';
import Policy from '../pages/Policy.jsx';
import Therapists from '../pages/Therapists.jsx';
import TherapistDetails from '../pages/TherapistDetails.jsx';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';
import ForgotPassword from '../pages/ForgotPassword.jsx';
import ResetPassword from '../pages/ResetPassword.jsx';
import Booking from '../pages/Booking.jsx';
import Checkout from '../pages/Checkout.jsx';
import PaymentResult from '../pages/PaymentResult.jsx';
import PatientDashboard from '../pages/PatientDashboard.jsx';
import PatientAppointments from '../pages/PatientAppointments.jsx';
import PatientProfile from '../pages/PatientProfile.jsx';
import TherapistDashboard from '../pages/TherapistDashboard.jsx';
import TherapistAppointments from '../pages/TherapistAppointments.jsx';
import TherapistAvailability from '../pages/TherapistAvailability.jsx';
import TherapistProfile from '../pages/TherapistProfile.jsx';
import AdminDashboard from '../pages/AdminDashboard.jsx';
import AdminTherapists from '../pages/AdminTherapists.jsx';
import AdminAppointments from '../pages/AdminAppointments.jsx';
import AdminPayments from '../pages/AdminPayments.jsx';
import AdminUsers from '../pages/AdminUsers.jsx';
import AdminAuditLogs from '../pages/AdminAuditLogs.jsx';
import AdminSchedule from '../pages/AdminSchedule.jsx';
import AdminSettings from '../pages/AdminSettings.jsx';
import NotFound from '../pages/NotFound.jsx';


import ContactSuccess from '../pages/ContactSuccess.jsx';

export default function AppRoutes() {
  return (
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
  );
}
