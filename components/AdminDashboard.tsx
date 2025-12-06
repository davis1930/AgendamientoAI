import React, { useState, useEffect } from 'react';
import { Professional, Booking, User } from '../types';
import { Api } from '../services/api';
import Button from './Button';
import Input from './Input';

interface AdminDashboardProps {
  user: User;
  onLogout: () => void;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'professionals' | 'bookings'>('professionals');
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [formData, setFormData] = useState<Partial<Professional>>({
    name: '',
    email: '',
    specialty: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    const [pros, bks] = await Promise.all([
      Api.getProfessionals(),
      Api.getBookings(user)
    ]);
    setProfessionals(pros);
    setBookings(bks);
    setIsLoading(false);
  };

  const handleCreatePro = async () => {
    if(!formData.name || !formData.email) return;
    setIsLoading(true);
    const newPro: Professional = {
      uid: `pro-${Date.now()}`,
      name: formData.name!,
      email: formData.email!,
      specialty: formData.specialty || 'General',
      workDays: [1,2,3,4,5],
      schedules: { morning: {start:'08:00', end:'12:00'}, afternoon: {start:'14:00', end:'18:00'}},
      appointmentDuration: 30,
      googleCalendarConnected: false,
      createdBy: user.uid
    };
    await Api.saveProfessional(newPro);
    await loadData();
    setShowModal(false);
    setIsLoading(false);
    setFormData({});
  };

  const handleDeletePro = async (uid: string) => {
    if(!window.confirm('⚠️ ¿Estás seguro de eliminar este profesional?\n\nEsta acción borrará sus datos del sistema. Si el usuario intenta entrar nuevamente, se le denegará el acceso.')) return;
    setIsLoading(true);
    try {
      await Api.deleteProfessional(uid);
      await loadData();
      alert("✅ Profesional eliminado correctamente.");
    } catch (e: any) {
      console.error(e);
      alert("❌ Error al eliminar: " + (e.message || "Error desconocido"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetViaEmail = async (uid: string) => {
    try {
      setIsLoading(true);
      const email = await Api.resetProfessionalPassword(uid);
      alert(`✅ Correo oficial enviado a: ${email}\n\nEl usuario recibirá un link seguro de Firebase para cambiar su contraseña.`);
    } catch (e: any) {
      alert("❌ Error: " + (e.message || "No se pudo enviar el correo"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <header className="bg-indigo-900 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
             <div className="bg-indigo-700 p-2 rounded-lg font-bold">ING</div>
             <div>
               <h1 className="text-xl font-bold">Panel de Ingeniería</h1>
               <p className="text-xs text-indigo-300">Admin: {user.name}</p>
             </div>
          </div>
          <Button variant="secondary" onClick={onLogout} className="text-sm">Cerrar Sesión</Button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8">
        <div className="flex gap-4 mb-6 border-b border-gray-300">
          <button 
            onClick={() => setActiveTab('professionals')}
            className={`pb-3 px-4 font-medium transition-colors ${activeTab === 'professionals' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Profesionales
          </button>
          <button 
            onClick={() => setActiveTab('bookings')}
            className={`pb-3 px-4 font-medium transition-colors ${activeTab === 'bookings' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Gestión de Citas
          </button>
        </div>

        {activeTab === 'professionals' ? (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-800">Listado de Profesionales</h2>
              <Button onClick={() => setShowModal(true)}>+ Nuevo Profesional</Button>
            </div>

            <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-gray-600 text-sm border-b">
                  <tr>
                    <th className="p-4">Nombre / Email</th>
                    <th className="p-4">Especialidad</th>
                    <th className="p-4">Configuración</th>
                    <th className="p-4">Seguridad</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {professionals.map(pro => (
                    <tr key={pro.uid} className="hover:bg-gray-50">
                      <td className="p-4">
                        <div className="font-medium text-gray-900">{pro.name}</div>
                        <div className="text-xs text-gray-500">{pro.email}</div>
                      </td>
                      <td className="p-4 text-gray-600 text-sm">
                          {pro.specialty}
                      </td>
                      <td className="p-4 text-sm">
                        <span className="block text-xs text-gray-500">Citas: {pro.appointmentDuration || 30} min</span>
                        {pro.googleCalendarConnected ? (
                          <span className="inline-flex mt-1 items-center px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800">
                            G-Cal: OK
                          </span>
                        ) : (
                          <span className="inline-flex mt-1 items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">
                            G-Cal: Off
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <Button 
                            variant="secondary" 
                            className="text-xs px-3 py-1.5 w-full md:w-auto" 
                            onClick={() => handleResetViaEmail(pro.uid)}
                            title="Enviar correo oficial de restablecimiento de contraseña"
                        >
                            📧 Reset Password
                        </Button>
                      </td>
                      <td className="p-4 text-right">
                        <Button variant="danger" className="text-xs px-3 py-1.5" onClick={() => handleDeletePro(pro.uid)}>Eliminar</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold text-gray-800">Todas las Citas</h2>
            <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-gray-600 text-sm border-b">
                  <tr>
                    <th className="p-4">Fecha/Hora</th>
                    <th className="p-4">Profesional</th>
                    <th className="p-4">Paciente</th>
                    <th className="p-4">Contacto</th>
                    <th className="p-4">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                   {bookings.map(bk => (
                     <tr key={bk.id}>
                       <td className="p-4 text-sm font-medium">{bk.date} <br/> <span className="text-gray-500 font-normal">{bk.startTime}</span></td>
                       <td className="p-4 text-sm">{bk.professionalName}</td>
                       <td className="p-4 text-sm">{bk.userName}</td>
                       <td className="p-4 text-sm text-gray-500">{bk.userPhone}</td>
                       <td className="p-4">
                         <span className={`px-2 py-1 rounded-full text-xs ${bk.status === 'confirmed' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                           {bk.status}
                         </span>
                       </td>
                     </tr>
                   ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modal for Create Pro */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-4">Registrar Profesional</h3>
            <Input 
              label="Nombre Completo" 
              value={formData.name} 
              onChange={e => setFormData({...formData, name: e.target.value})} 
            />
            <Input 
              label="Email" 
              type="email"
              value={formData.email} 
              onChange={e => setFormData({...formData, email: e.target.value})} 
            />
            <Input 
              label="Especialidad" 
              value={formData.specialty} 
              onChange={e => setFormData({...formData, specialty: e.target.value})} 
            />
            <div className="flex gap-2 mt-6 justify-end">
              <Button variant="secondary" onClick={() => setShowModal(false)}>Cancelar</Button>
              <Button onClick={handleCreatePro} isLoading={isLoading}>Guardar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;