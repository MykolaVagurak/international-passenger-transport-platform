import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { AuthProvider } from './context/AuthContext';
import { CabinLayoutEditorPage } from './pages/CabinLayoutEditorPage';
import { DispatcherDashboardPage } from './pages/DispatcherDashboardPage';
import { DispatcherTransfersPage } from './pages/DispatcherTransfersPage';
import { DriverBoardingPage } from './pages/DriverBoardingPage';
import { IndividualTransferPage } from './pages/IndividualTransferPage';
import { ManageRoutesPage } from './pages/ManageRoutesPage';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { SearchTripsPage } from './pages/SearchTripsPage';
import { TripBookingPage } from './pages/TripBookingPage';

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <Routes>
              <Route path="/" element={<SearchTripsPage />} />
              <Route path="/trips/:tripId" element={<TripBookingPage />} />
              <Route path="/transfer" element={<IndividualTransferPage />} />
              <Route path="/my-tickets" element={<MyTicketsPage />} />
              <Route path="/dispatcher" element={<DispatcherDashboardPage />} />
              <Route
                path="/dispatcher/layout"
                element={<CabinLayoutEditorPage />}
              />
              <Route
                path="/dispatcher/routes"
                element={<ManageRoutesPage />}
              />
              <Route
                path="/dispatcher/transfers"
                element={<DispatcherTransfersPage />}
              />
              <Route path="/driver" element={<DriverBoardingPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
