import React, { useState, useEffect } from 'react';
import { DriverLoginPage } from './components/DriverLoginPage';
import { StudentLoginPage } from './components/StudentLoginPage';
import { AdminLoginPage } from './components/AdminLoginPage';
import { DriverDashboard } from './components/DriverDashboard';
import { StudentViewEnhanced } from './components/StudentViewEnhanced';
import { AdminDashboardFull } from './components/AdminDashboardFull';
import { Button } from './components/ui/button';
import { Card, CardContent } from './components/ui/card';
import { Toaster } from './components/ui/sonner';
import { projectId, publicAnonKey } from '/utils/supabase/info';
import { Car, GraduationCap, Settings, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';

interface DriverData {
  id: string;
  name: string;
  carNumber: string;
  vehicleType: string;
  capacity: number;
  isOnline: boolean;
  currentLocation: string | null;
  tripStatus: 'idle' | 'active';
  tripDirection: string | null;
  isFull: boolean;
}

interface StudentData {
  id: string;
  name: string;
  studentId: string;
}

interface AdminData {
  id: string;
  username: string;
  role: string;
}

type UserMode = 'home' | 'driver-login' | 'driver' | 'student-login' | 'student' | 'admin-login' | 'admin';

const SESSION_KEY = 'campus_transport_session';

function saveSession(mode: UserMode, data: any) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ mode, data, savedAt: Date.now() }));
  } catch {}
}

function clearSession() {
  try { localStorage.removeItem(SESSION_KEY); } catch {}
}

function loadSession(): { mode: UserMode; data: any } | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Driver sessions expire after 5 hours to match server expiry
    if (parsed.mode === 'driver') {
      const ageMs = Date.now() - parsed.savedAt;
      if (ageMs > 5 * 60 * 60 * 1000) { clearSession(); return null; }
    }
    return parsed;
  } catch { return null; }
}

export default function App() {
  const [userMode, setUserMode] = useState<UserMode>('home');
  const [driverData, setDriverData] = useState<DriverData | null>(null);
  const [studentData, setStudentData] = useState<StudentData | null>(null);
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [sessionRestored, setSessionRestored] = useState(false);

  const apiUrl = `https://${projectId}.supabase.co/functions/v1`;
  const apiKey = publicAnonKey;

  // Restore session on mount
  useEffect(() => {
    const session = loadSession();
    if (session) {
      if (session.mode === 'driver' && session.data) {
        setDriverData(session.data);
        setUserMode('driver');
      } else if (session.mode === 'student' && session.data) {
        setStudentData(session.data);
        setUserMode('student');
      } else if (session.mode === 'admin' && session.data) {
        setAdminData(session.data);
        setUserMode('admin');
      }
    }
    setSessionRestored(true);
  }, []);

  // Don't render until session is checked (avoids flash of home screen)
  if (!sessionRestored) return null;

  const handleDriverLogin = async (
    name: string,
    carNumber: string,
    vehicleType: string
  ) => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/auth/driver/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ name, carNumber, vehicleType }),
      });

      if (response.ok) {
        const data = await response.json();
        setDriverData(data.driver);
        setUserMode('driver');
        saveSession('driver', data.driver);
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Login failed');
      }
    } catch (error) {
      console.error('Driver login error:', error);
      throw error;
    }
  };

  // Student login: name + studentId only, no password
  const handleStudentLogin = async (name: string, studentId: string) => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/auth/student/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ name, studentId }),
      });

      if (response.ok) {
        const data = await response.json();
        setStudentData(data.student);
        setUserMode('student');
        saveSession('student', data.student);
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Login failed');
      }
    } catch (error) {
      console.error('Student login error:', error);
      throw error;
    }
  };

  const handleAdminLogin = async (username: string, password: string) => {
    try {
      const response = await fetch(`${apiUrl}/make-server-9ff07449/auth/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ username, password }),
      });

      if (response.ok) {
        const data = await response.json();
        setAdminData(data.admin);
        setUserMode('admin');
        saveSession('admin', data.admin);
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Login failed');
      }
    } catch (error) {
      console.error('Admin login error:', error);
      throw error;
    }
  };

  const handleDriverLogout = () => {
    setDriverData(null);
    setUserMode('home');
    clearSession();
  };

  const handleBack = () => {
    setUserMode('home');
    clearSession();
  };

  // Home Screen - Portal Selection
  if (userMode === 'home') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center p-4">
        <Toaster position="top-center" />
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-4xl"
        >
          {/* Logo & Title */}
          <div className="text-center mb-12">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
              className="mx-auto mb-6 w-24 h-24 bg-white rounded-3xl flex items-center justify-center shadow-2xl"
            >
              <Car className="w-12 h-12 text-indigo-600" />
            </motion.div>
            <h1 className="text-5xl font-bold text-white mb-3">Campus Transport</h1>
            <p className="text-xl text-white/90">
              Real-time Transportation Management System
            </p>
          </div>

          {/* Portal Cards */}
          <div className="grid md:grid-cols-3 gap-6">
            {/* Driver Portal */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card className="shadow-2xl border-0 overflow-hidden group hover:shadow-3xl transition-all cursor-pointer"
                    onClick={() => setUserMode('driver-login')}>
                <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white">
                  <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
                    <Car className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-bold mb-2">Driver Portal</h2>
                  <p className="text-white/90 text-sm mb-4">
                    Manage your trips, locations, and availability
                  </p>
                </div>
                <CardContent className="pt-6 pb-6">
                  <Button 
                    className="w-full group-hover:translate-x-2 transition-transform"
                    onClick={() => setUserMode('driver-login')}
                  >
                    Login as Driver
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>

            {/* Student Portal */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <Card className="shadow-2xl border-0 overflow-hidden group hover:shadow-3xl transition-all cursor-pointer"
                    onClick={() => setUserMode('student-login')}>
                <div className="bg-gradient-to-br from-green-600 to-teal-700 p-6 text-white">
                  <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
                    <GraduationCap className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-bold mb-2">Student Portal</h2>
                  <p className="text-white/90 text-sm mb-4">
                    Track transport live, request vans in real-time
                  </p>
                </div>
                <CardContent className="pt-6 pb-6">
                  <Button 
                    className="w-full group-hover:translate-x-2 transition-transform bg-gradient-to-r from-green-600 to-teal-700 hover:from-green-700 hover:to-teal-800"
                    onClick={() => setUserMode('student-login')}
                  >
                    Login as Student
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>

            {/* Admin Portal */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 }}
            >
              <Card className="shadow-2xl border-0 overflow-hidden group hover:shadow-3xl transition-all cursor-pointer"
                    onClick={() => setUserMode('admin-login')}>
                <div className="bg-gradient-to-br from-purple-600 to-indigo-800 p-6 text-white">
                  <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mb-4">
                    <Settings className="w-8 h-8" />
                  </div>
                  <h2 className="text-2xl font-bold mb-2">Admin Portal</h2>
                  <p className="text-white/90 text-sm mb-4">
                    Monitor system, manage drivers and requests
                  </p>
                </div>
                <CardContent className="pt-6 pb-6">
                  <Button 
                    className="w-full group-hover:translate-x-2 transition-transform bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-700 hover:to-indigo-800"
                    onClick={() => setUserMode('admin-login')}
                  >
                    Admin Login
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          {/* Footer Info */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
            className="mt-12 text-center"
          >
            <p className="text-white/80 text-sm">
              Secure • Real-time • Reliable Transportation Management
            </p>
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // Driver Login Page
  if (userMode === 'driver-login') {
    return (
      <>
        <Toaster position="top-center" />
        <DriverLoginPage onLogin={handleDriverLogin} onBack={handleBack} />
      </>
    );
  }

  // Driver Dashboard
  if (userMode === 'driver' && driverData) {
    return (
      <>
        <Toaster position="top-center" />
        <DriverDashboard
          driverData={driverData}
          onLogout={handleDriverLogout}
          apiUrl={apiUrl}
          apiKey={apiKey}
        />
      </>
    );
  }

  // Student Login Page
  if (userMode === 'student-login') {
    return (
      <>
        <Toaster position="top-center" />
        <StudentLoginPage onLogin={handleStudentLogin} onBack={handleBack} />
      </>
    );
  }

  // Student Dashboard
  if (userMode === 'student' && studentData) {
    return (
      <>
        <Toaster position="top-center" />
        <div className="relative">
          <Button
            onClick={handleBack}
            variant="ghost"
            className="absolute top-4 left-4 z-20 bg-white/80 hover:bg-white"
          >
            ← Logout
          </Button>
          <StudentViewEnhanced 
            apiUrl={apiUrl} 
            apiKey={apiKey}
            studentData={studentData}
          />
        </div>
      </>
    );
  }

  // Admin Login Page
  if (userMode === 'admin-login') {
    return (
      <>
        <Toaster position="top-center" />
        <AdminLoginPage onLogin={handleAdminLogin} onBack={handleBack} />
      </>
    );
  }

  // Admin Dashboard
  if (userMode === 'admin' && adminData) {
    return (
      <>
        <Toaster position="top-center" />
        <div className="relative">
          <Button
            onClick={handleBack}
            variant="ghost"
            className="absolute top-4 left-4 z-20 bg-white/80 hover:bg-white"
          >
            ← Logout
          </Button>
          <AdminDashboardFull apiUrl={apiUrl} apiKey={apiKey} />
        </div>
      </>
    );
  }

  return null;
}
