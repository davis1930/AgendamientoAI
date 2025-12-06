import React, { useState, useEffect } from 'react';
import { User, Booking, Professional } from '../types';
import { Api } from '../services/api';
import Button from './Button';
import Input from './Input';
import Toast from './Toast';

interface ProfessionalDashboardProps {
  user: User;
  onLogout: () => void;
}

const ProfessionalDashboard: React.FC<ProfessionalDashboardProps> = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'appointments' | 'profile'>('appointments');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [profile, setProfile] = useState<Professional | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  
  // Toast State
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error' | 'info'} | null>(null);

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    setLoading(true);
    const [bks, proData] = await Promise.all([
      Api.getBookings(user),
      Api.getProfessionalById(user.uid)
    ]);
    setBookings(bks);
    setProfile(proData);
    setLoading(false);
  };

  const handleConnect = async () => {
    setSaving(true); 
    try {
      // Calls real OAuth popup
      await Api.connectGoogleCalendar(user.uid);
      await fetchData(); 
      setToast({ message: "✅ Permisos de Google Calendar concedidos.", type: 'success' });
    } catch (e: any) {
      if(e.code === 'auth/popup-closed-by-user') {
          setToast({ message: "Cancelado por el usuario", type: 'info' });
      } else {
          setToast({ message: "Error al conectar: " + e.message, type: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    try {
      // Calls Real Google API
      const result = await Api.checkRealCalendarConnection();
      setToast({ message: result, type: 'success' });
    } catch (e: any) {
      setToast({ message: e.message || "Error de conexión", type: 'error' });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      await Api.saveProfessional(profile);
      setToast({ message: "✅ Configuración guardada en base de datos", type: 'success' });
    } catch (error) {
      setToast({ message: "❌ Error al guardar perfil", type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const toggleDay = (dayIndex: number) => {
    if (!profile) return;
    const currentDays = profile.workDays;
    const newDays = currentDays.includes(dayIndex)
      ? currentDays.filter(d => d !== dayIndex)
      : [...currentDays, dayIndex].sort();
    setProfile({ ...profile, workDays: newDays });
  };

  const daysMap = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col relative">
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-gray-800">Portal Profesional</h1>
            <p className="text-sm text-gray-500">Dr/a. {user.name}</p>
          </div>
          <div className="flex gap-2">
             <Button variant="ghost" onClick={onLogout}>Salir</Button>
          </div>
        </div>
      </header>

      <div className="bg-white border-b border-gray-200">
          <div className="max-w-5xl mx-auto px-4 flex gap-6">
              <button 
                onClick={() => setActiveTab('appointments')}
                className={`py-3 font-medium text-sm border-b-2 transition-colors ${activeTab === 'appointments' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >
                  Mis Citas
              </button>
              <button 
                onClick={() => setActiveTab('profile')}
                className={`py-3 font-medium text-sm border-b-2 transition-colors ${activeTab === 'profile' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
              >
                  Configuración & Horarios
              </button>
          </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 py-8 flex-1 w-full">
        {loading && <p className="text-center py-10">Cargando...</p>}

        {!loading && activeTab === 'appointments' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
              <h3 className="text-gray-500 text-sm font-medium uppercase">Total Citas</h3>
              <p className="text-4xl font-bold text-indigo-600 mt-2">{bookings.length}</p>
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 md:col-span-2">
               <h3 className="text-lg font-bold text-gray-800 mb-4">Agenda</h3>
               <div className="overflow-x-auto">
                 <table className="w-full text-sm">
                   <thead className="bg-gray-50 text-gray-600 border-b">
                     <tr>
                       <th className="p-3 text-left">Fecha</th>
                       <th className="p-3 text-left">Hora</th>
                       <th className="p-3 text-left">Paciente</th>
                       <th className="p-3 text-left">Estado</th>
                     </tr>
                   </thead>
                   <tbody>
                     {bookings.map(b => (
                       <tr key={b.id} className="border-b last:border-0 hover:bg-gray-50">
                         <td className="p-3">{b.date}</td>
                         <td className="p-3 font-medium">{b.startTime} - {b.endTime}</td>
                         <td className="p-3">{b.userName} <br/><span className="text-xs text-gray-400">{b.userPhone}</span></td>
                         <td className="p-3">
                           <span className="bg-green-100 text-green-800 px-2 py-0.5 rounded text-xs">{b.status}</span>
                         </td>
                       </tr>
                     ))}
                     {bookings.length === 0 && <tr><td colSpan={4} className="p-4 text-center text-gray-500">No tienes citas programadas.</td></tr>}
                   </tbody>
                 </table>
               </div>
            </div>
          </div>
        )}

        {!loading && activeTab === 'profile' && profile && (
            <div className="max-w-2xl mx-auto space-y-6">
                {/* Integration Card */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                        <div>
                            <h3 className="font-bold text-gray-800 flex items-center gap-2">
                                <svg className="w-5 h-5 text-gray-500" viewBox="0 0 24 24" fill="currentColor"><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                                Google Calendar
                            </h3>
                            <div className="text-sm mt-1">
                                {profile.googleCalendarConnected ? (
                                    <span className="text-green-600 flex items-center gap-1">● Conectado como {user.email}</span>
                                ) : (
                                    <span className="text-gray-500">No conectado</span>
                                )}
                            </div>
                        </div>
                        <div className="flex gap-2">
                           {profile.googleCalendarConnected && (
                                <Button 
                                    type="button"
                                    variant="secondary"
                                    onClick={handleTestConnection}
                                    isLoading={testingConnection}
                                    className="text-xs"
                                >
                                    Verificar API
                                </Button>
                           )}
                           <Button 
                               type="button"
                               onClick={handleConnect}
                               isLoading={saving && !testingConnection} // Don't spin if testing
                               className={profile.googleCalendarConnected ? "bg-red-100 text-red-700 border border-red-200 hover:bg-red-200" : "bg-white text-gray-700 border border-gray-300"}
                           >
                               {profile.googleCalendarConnected ? "Re-conectar / Cambiar" : "Conectar Cuenta"}
                           </Button>
                        </div>
                    </div>
                </div>

                {/* Profile Form */}
                <form onSubmit={handleSaveProfile} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 space-y-5">
                    <div className="flex justify-between items-center border-b pb-2">
                        <h3 className="font-bold text-gray-800">Información Básica</h3>
                        <span className="text-xs text-gray-400">ID: {profile.uid}</span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input 
                            label="Nombre Profesional" 
                            value={profile.name} 
                            onChange={e => setProfile({...profile, name: e.target.value})}
                        />
                         <Input 
                            label="Especialidad" 
                            value={profile.specialty} 
                            onChange={e => setProfile({...profile, specialty: e.target.value})}
                        />
                    </div>

                    <h3 className="font-bold text-gray-800 border-b pb-2 pt-4">Configuración de Citas</h3>
                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">Duración de cada Cita</label>
                        <select 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2"
                            value={profile.appointmentDuration || 30}
                            onChange={e => setProfile({...profile, appointmentDuration: Number(e.target.value)})}
                        >
                            <option value={15}>15 Minutos (Rápida)</option>
                            <option value={30}>30 Minutos (Estándar)</option>
                            <option value={45}>45 Minutos</option>
                            <option value={60}>60 Minutos (1 Hora)</option>
                        </select>
                    </div>

                    <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">Días Laborales</label>
                        <div className="flex flex-wrap gap-2">
                            {daysMap.map((day, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => toggleDay(idx)}
                                    className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                                        profile.workDays.includes(idx)
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                    }`}
                                >
                                    {day}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <h4 className="font-semibold text-gray-700 mb-3 text-sm uppercase">Turno Mañana</h4>
                            <div className="flex items-center gap-2">
                                <input 
                                    type="time" 
                                    className="border rounded px-2 py-1 w-full"
                                    value={profile.schedules.morning.start}
                                    onChange={e => setProfile({
                                        ...profile, 
                                        schedules: { ...profile.schedules, morning: { ...profile.schedules.morning, start: e.target.value}}
                                    })}
                                />
                                <span>a</span>
                                <input 
                                    type="time" 
                                    className="border rounded px-2 py-1 w-full"
                                    value={profile.schedules.morning.end}
                                    onChange={e => setProfile({
                                        ...profile, 
                                        schedules: { ...profile.schedules, morning: { ...profile.schedules.morning, end: e.target.value}}
                                    })}
                                />
                            </div>
                        </div>
                        <div className="bg-gray-50 p-4 rounded-lg">
                            <h4 className="font-semibold text-gray-700 mb-3 text-sm uppercase">Turno Tarde</h4>
                            <div className="flex items-center gap-2">
                                <input 
                                    type="time" 
                                    className="border rounded px-2 py-1 w-full"
                                    value={profile.schedules.afternoon.start}
                                    onChange={e => setProfile({
                                        ...profile, 
                                        schedules: { ...profile.schedules, afternoon: { ...profile.schedules.afternoon, start: e.target.value}}
                                    })}
                                />
                                <span>a</span>
                                <input 
                                    type="time" 
                                    className="border rounded px-2 py-1 w-full"
                                    value={profile.schedules.afternoon.end}
                                    onChange={e => setProfile({
                                        ...profile, 
                                        schedules: { ...profile.schedules, afternoon: { ...profile.schedules.afternoon, end: e.target.value}}
                                    })}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                        <Button type="submit" isLoading={saving}>
                             {saving ? "Guardando..." : "Guardar Cambios"}
                        </Button>
                    </div>
                </form>
            </div>
        )}
      </main>
    </div>
  );
};

export default ProfessionalDashboard;