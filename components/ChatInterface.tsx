import React, { useState, useEffect } from 'react';
import { Api } from '../services/api';
import { Professional, Booking } from '../types';
import Button from './Button';

// Step definition for the Wizard
type Step = 
  | 'IDENTIFICATION' 
  | 'REGISTRATION'
  | 'EXISTING_BOOKING' 
  | 'SELECT_PROFESSIONAL' 
  | 'SELECT_DATE' 
  | 'SELECT_SLOT' 
  | 'CONFIRMATION' 
  | 'SUCCESS';

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface ChatInterfaceProps {
  onBack: () => void;
}

const PatientBookingInterface: React.FC<ChatInterfaceProps> = ({ onBack }) => {
  // Global State
  const [step, setStep] = useState<Step>('IDENTIFICATION');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Data State
  const [patientData, setPatientData] = useState({ name: '', phone: '', documentId: '' });
  const [existingBooking, setExistingBooking] = useState<Booking | null>(null);
  
  // Selection State
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [selectedPro, setSelectedPro] = useState<Professional | null>(null);
  const [availableDates, setAvailableDates] = useState<{date: string, label: string, dayName: string}[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string>('');

  // Initial Data Load
  useEffect(() => {
    Api.getProfessionals().then(setProfessionals);
  }, []);

  // --- LOGIC: STEP 1 - IDENTIFICATION (ONLY ID) ---
  const handleIdentitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientData.documentId) return;
    
    setLoading(true);
    setError(null);
    try {
        const active = await Api.checkActiveBooking(patientData.documentId);
        if (active) {
            setExistingBooking(active);
            setStep('EXISTING_BOOKING');
        } else {
            // New user or no active booking -> Ask for details
            setStep('REGISTRATION');
        }
    } catch (e) {
        setError("Error al verificar documento. Intente nuevamente.");
    } finally {
        setLoading(false);
    }
  };

  // --- LOGIC: STEP 1.5 - REGISTRATION ---
  const handleRegistrationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientData.name || !patientData.phone) return;
    setStep('SELECT_PROFESSIONAL');
  };

  // --- LOGIC: EXISTING BOOKING ---
  const handleCancelBooking = async () => {
      if (!existingBooking) return;
      if (!window.confirm("¿Está seguro que desea cancelar su cita actual?")) return;
      
      setLoading(true);
      try {
          await Api.cancelBooking(existingBooking.id);
          setExistingBooking(null);
          // After cancelling, we treat them as a "logged in" user who can book again
          // If we have their name from booking we keep it, otherwise maybe redirect to Registration?
          // For simplicity, let's pre-fill if we can or just go to Registration
          setPatientData(prev => ({
              ...prev,
              name: existingBooking.userName,
              phone: existingBooking.userPhone
          }));
          setStep('SELECT_PROFESSIONAL'); 
      } catch (e) {
          setError("No se pudo cancelar la cita. Contacte a soporte.");
      } finally {
          setLoading(false);
      }
  };

  // --- LOGIC: SELECT PROFESSIONAL ---
  const handleSelectPro = (pro: Professional) => {
      setSelectedPro(pro);
      
      // Generate Dates
      const dates = [];
      let current = new Date();
      current.setDate(current.getDate() + 1); // Start tomorrow
      
      let count = 0;
      while (count < 14) { // Look ahead 2 weeks
        const dayIndex = current.getDay();
        if (pro.workDays.includes(dayIndex)) {
            const dateStr = current.toISOString().split('T')[0];
            const dayName = current.toLocaleDateString('es-ES', { weekday: 'short' });
            const label = current.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
            dates.push({ date: dateStr, label: label, dayName: capitalize(dayName).replace('.', '') });
        }
        current.setDate(current.getDate() + 1);
        count++;
      }
      setAvailableDates(dates);
      setStep('SELECT_DATE');
  };

  // --- LOGIC: SELECT DATE ---
  const handleSelectDate = async (dateStr: string) => {
      if (!selectedPro) return;
      setSelectedDate(dateStr);
      setLoading(true);
      try {
          const slots = await Api.getAvailableSlots(selectedPro.uid, dateStr);
          setAvailableSlots(slots);
          setStep('SELECT_SLOT');
      } catch (e) {
          setError("Error cargando horarios.");
      } finally {
          setLoading(false);
      }
  };

  // --- LOGIC: CONFIRM ---
  const handleConfirm = async () => {
      if (!selectedPro || !selectedDate || !selectedSlot) return;
      setLoading(true);
      try {
          await Api.bookAppointment(
              selectedPro.uid, 
              selectedSlot, 
              patientData, 
              selectedDate
          );
          setStep('SUCCESS');
      } catch (e) {
          setError("Error al agendar. Intente nuevamente.");
      } finally {
          setLoading(false);
      }
  };

  return (
    <div className="min-h-[100dvh] w-full bg-slate-50 flex flex-col font-sans text-gray-800">
      
      {/* HEADER */}
      <header className="bg-gradient-to-r from-indigo-900 to-indigo-800 text-white p-4 shadow-lg sticky top-0 z-20">
        <div className="max-w-xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-3">
                <div className="bg-white/10 p-2 rounded-lg backdrop-blur-sm border border-white/20">
                    <svg className="w-6 h-6 text-teal-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                </div>
                <div>
                    <h1 className="text-lg font-bold tracking-tight leading-tight">MedBooking</h1>
                    <p className="text-[10px] text-indigo-200 uppercase tracking-wider">Agendamiento</p>
                </div>
            </div>
            
            <button 
                onClick={onBack}
                className="p-2 bg-white/10 hover:bg-white/20 hover:text-white text-indigo-100 rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-white/50"
                title="Salir al Menú Principal"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-6 flex flex-col items-center justify-start max-w-xl w-full mx-auto">
        
        {loading && (
            <div className="fixed inset-0 bg-white/50 backdrop-blur-sm z-50 flex items-center justify-center">
                <div className="bg-white p-4 rounded-full shadow-xl">
                    <svg className="animate-spin h-8 w-8 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                </div>
            </div>
        )}

        {error && (
            <div className="w-full bg-red-50 border-l-4 border-red-500 p-4 mb-6 rounded shadow-sm animate-fade-in-up">
                <p className="text-red-700 text-sm font-medium">{error}</p>
            </div>
        )}

        {/* STEP 1: IDENTIFICATION (DOCUMENT ONLY) */}
        {step === 'IDENTIFICATION' && (
            <div className="w-full space-y-6 animate-fade-in-up">
                <div className="text-center mb-8">
                    <h2 className="text-2xl font-bold text-gray-900">Bienvenido</h2>
                    <p className="text-gray-500 mt-2">Ingrese su documento de identidad para consultar o agendar citas.</p>
                </div>
                
                <form onSubmit={handleIdentitySubmit} className="space-y-5 bg-white p-8 rounded-2xl shadow-xl shadow-indigo-100 border border-gray-100">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Cédula / Documento de Identidad</label>
                        <input 
                            required
                            type="text"
                            placeholder="Ej. 123456789"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all text-lg tracking-wide"
                            value={patientData.documentId}
                            onChange={e => setPatientData({...patientData, documentId: e.target.value})}
                        />
                    </div>
                    <Button type="submit" className="w-full py-4 text-lg rounded-xl shadow-lg mt-4 bg-indigo-600 hover:bg-indigo-700">
                        Consultar
                    </Button>
                </form>
            </div>
        )}

        {/* STEP 1.5: REGISTRATION (For New Booking) */}
        {step === 'REGISTRATION' && (
            <div className="w-full space-y-6 animate-fade-in-up">
                 <div className="flex items-center justify-between mb-2">
                     <button onClick={() => setStep('IDENTIFICATION')} className="text-sm text-indigo-600 hover:underline">Atrás</button>
                </div>
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"></path></svg>
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">Completar Datos</h2>
                    <p className="text-gray-500 mt-2">No tienes citas activas. Ingresa tus datos para agendar una nueva.</p>
                </div>
                
                <form onSubmit={handleRegistrationSubmit} className="space-y-5 bg-white p-8 rounded-2xl shadow-xl shadow-indigo-100 border border-gray-100">
                    <div className="p-3 bg-gray-50 rounded-lg border border-gray-100 mb-4">
                        <span className="text-xs text-gray-500 uppercase font-bold">Documento</span>
                        <div className="font-mono text-gray-800 font-bold">{patientData.documentId}</div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Nombre Completo</label>
                        <input 
                            required
                            type="text"
                            placeholder="Ej. Juan Pérez"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                            value={patientData.name}
                            onChange={e => setPatientData({...patientData, name: e.target.value})}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Teléfono de Contacto</label>
                        <input 
                            required
                            type="tel"
                            placeholder="Ej. 300 123 4567"
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                            value={patientData.phone}
                            onChange={e => setPatientData({...patientData, phone: e.target.value})}
                        />
                    </div>
                    <Button type="submit" className="w-full py-4 text-lg rounded-xl shadow-lg mt-4 bg-indigo-600 hover:bg-indigo-700">
                        Continuar Agendamiento
                    </Button>
                </form>
            </div>
        )}

        {/* STEP 2: EXISTING BOOKING FOUND */}
        {step === 'EXISTING_BOOKING' && existingBooking && (
            <div className="w-full animate-fade-in-up">
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 mb-6">
                    <div className="flex items-center gap-3 mb-4">
                        <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                        <h3 className="text-lg font-bold text-amber-900">Ya tiene una cita activa</h3>
                    </div>
                    <p className="text-sm text-amber-800 mb-6 leading-relaxed">
                        El documento <b>{existingBooking.userDocumentId}</b> ya tiene una reserva confirmada. No es posible agendar una nueva sin cancelar la anterior.
                    </p>
                    
                    <div className="bg-white rounded-xl border border-amber-100 p-5 shadow-sm mb-6">
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <p className="text-xs text-gray-500 uppercase font-bold">Profesional</p>
                                <p className="font-semibold text-gray-800">{existingBooking.professionalName}</p>
                            </div>
                            <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded font-bold">Confirmada</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4 mt-4">
                            <div>
                                <p className="text-xs text-gray-500 uppercase font-bold">Fecha</p>
                                <p className="text-lg font-bold text-indigo-700">{existingBooking.date}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-500 uppercase font-bold">Hora</p>
                                <p className="text-lg font-bold text-indigo-700">{existingBooking.startTime}</p>
                            </div>
                        </div>
                         <div className="mt-4 pt-4 border-t border-gray-100">
                             <p className="text-xs text-gray-500 uppercase font-bold">Paciente</p>
                             <p className="text-sm text-gray-800">{existingBooking.userName}</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <Button variant="danger" onClick={handleCancelBooking} className="w-full py-3 rounded-xl bg-red-50 text-red-700 border border-red-200 hover:bg-red-100">
                            Cancelar esta Cita y Agendar Nueva
                        </Button>
                        <Button variant="ghost" onClick={onBack} className="w-full py-3">
                            Salir (Mantener Cita)
                        </Button>
                    </div>
                </div>
            </div>
        )}

        {/* STEP 3: SELECT PROFESSIONAL */}
        {step === 'SELECT_PROFESSIONAL' && (
            <div className="w-full animate-fade-in-up">
                <div className="flex items-center justify-between mb-6">
                     <h2 className="text-xl font-bold text-gray-900">Seleccione Profesional</h2>
                     <button onClick={() => setStep('REGISTRATION')} className="text-sm text-indigo-600 hover:underline">Atrás</button>
                </div>
                
                <div className="grid grid-cols-1 gap-4">
                    {professionals.map(pro => (
                        <div 
                            key={pro.uid}
                            onClick={() => handleSelectPro(pro)}
                            className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-indigo-300 cursor-pointer transition-all flex items-center justify-between group"
                        >
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-600 font-bold text-lg group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                    {pro.name.charAt(0)}
                                </div>
                                <div>
                                    <h3 className="font-bold text-gray-800">{pro.name}</h3>
                                    <p className="text-sm text-gray-500">{pro.specialty}</p>
                                </div>
                            </div>
                            <svg className="w-5 h-5 text-gray-300 group-hover:text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path></svg>
                        </div>
                    ))}
                </div>
            </div>
        )}

        {/* STEP 4: SELECT DATE */}
        {step === 'SELECT_DATE' && (
            <div className="w-full animate-fade-in-up">
                <div className="flex items-center justify-between mb-6">
                     <div>
                        <h2 className="text-xl font-bold text-gray-900">Fecha de Cita</h2>
                        <p className="text-sm text-gray-500">{selectedPro?.name}</p>
                     </div>
                     <button onClick={() => setStep('SELECT_PROFESSIONAL')} className="text-sm text-indigo-600 hover:underline">Atrás</button>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {availableDates.map((d, idx) => (
                        <button
                            key={idx}
                            onClick={() => handleSelectDate(d.date)}
                            className="flex flex-col items-center justify-center p-3 bg-white border border-gray-200 rounded-xl hover:border-indigo-500 hover:shadow-md hover:-translate-y-1 transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <span className="text-xs font-bold text-gray-400 uppercase">{d.dayName}</span>
                            <span className="text-xl font-bold text-gray-800 my-1">{d.label.split(' ')[0]}</span>
                            <span className="text-[10px] text-gray-500">{d.label.split(' ')[1]}</span>
                        </button>
                    ))}
                </div>
            </div>
        )}

        {/* STEP 5: SELECT TIME */}
        {step === 'SELECT_SLOT' && (
            <div className="w-full animate-fade-in-up">
                 <div className="flex items-center justify-between mb-6">
                     <div>
                        <h2 className="text-xl font-bold text-gray-900">Hora de Cita</h2>
                        <p className="text-sm text-gray-500">{selectedDate} - {selectedPro?.name}</p>
                     </div>
                     <button onClick={() => setStep('SELECT_DATE')} className="text-sm text-indigo-600 hover:underline">Atrás</button>
                </div>

                {availableSlots.length === 0 ? (
                    <div className="text-center py-10 bg-gray-50 rounded-xl">
                        <p className="text-gray-500">No hay horarios disponibles este día.</p>
                        <button onClick={() => setStep('SELECT_DATE')} className="mt-4 text-indigo-600 font-medium">Volver a Calendario</button>
                    </div>
                ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                        {availableSlots.map(slot => (
                            <button
                                key={slot}
                                onClick={() => { setSelectedSlot(slot); setStep('CONFIRMATION'); }}
                                className="py-3 bg-white border border-gray-200 text-indigo-600 font-semibold rounded-xl hover:bg-indigo-600 hover:text-white transition-all shadow-sm"
                            >
                                {slot}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        )}

        {/* STEP 6: CONFIRMATION */}
        {step === 'CONFIRMATION' && (
            <div className="w-full animate-fade-in-up">
                <div className="text-center mb-6">
                    <h2 className="text-2xl font-bold text-gray-900">Confirmar Reserva</h2>
                    <p className="text-gray-500">Verifique los detalles antes de continuar.</p>
                </div>

                <div className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden mb-6">
                    <div className="bg-indigo-50 p-4 border-b border-indigo-100 flex justify-between items-center">
                        <span className="text-xs font-bold text-indigo-900 uppercase tracking-wider">Detalles de la Cita</span>
                        <button onClick={() => setStep('SELECT_SLOT')} className="text-xs text-indigo-600 underline">Editar</button>
                    </div>
                    <div className="p-6 space-y-4">
                         <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2"></path></svg>
                            </div>
                            <div>
                                <p className="text-xs text-gray-400 uppercase">Documento</p>
                                <p className="font-semibold text-gray-800">{patientData.documentId}</p>
                            </div>
                        </div>
                        <div className="h-px bg-gray-100"></div>
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                            </div>
                            <div>
                                <p className="text-xs text-gray-400 uppercase">Paciente</p>
                                <p className="font-semibold text-gray-800">{patientData.name}</p>
                                <p className="text-sm text-gray-500">{patientData.phone}</p>
                            </div>
                        </div>
                        <div className="h-px bg-gray-100"></div>
                        <div className="flex items-center gap-4">
                             <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"></path></svg>
                            </div>
                            <div>
                                <p className="text-xs text-gray-400 uppercase">Especialista</p>
                                <p className="font-semibold text-gray-800">{selectedPro?.name}</p>
                                <p className="text-sm text-gray-500">{selectedPro?.specialty}</p>
                            </div>
                        </div>
                         <div className="h-px bg-gray-100"></div>
                        <div className="flex items-center gap-4">
                             <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                            </div>
                            <div>
                                <p className="text-xs text-gray-400 uppercase">Fecha y Hora</p>
                                <p className="font-semibold text-gray-800 text-lg">{selectedDate}</p>
                                <p className="text-indigo-600 font-bold">{selectedSlot}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <Button onClick={handleConfirm} className="w-full py-4 text-lg bg-teal-600 hover:bg-teal-700 shadow-lg shadow-teal-200">
                    Confirmar Cita
                </Button>
            </div>
        )}

        {/* STEP 7: SUCCESS */}
        {step === 'SUCCESS' && (
            <div className="w-full text-center animate-fade-in-up pt-10">
                <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                    <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                </div>
                <h2 className="text-3xl font-bold text-gray-900 mb-2">¡Cita Agendada!</h2>
                <p className="text-gray-500 mb-8 max-w-xs mx-auto">Su cita ha sido confirmada exitosamente en nuestro sistema.</p>
                
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 mb-8 max-w-sm mx-auto">
                    <p className="text-sm text-gray-400 uppercase mb-1">Código de Reserva</p>
                    <p className="text-2xl font-mono font-bold text-gray-800 tracking-wider">#{Math.floor(Math.random() * 10000)}</p>
                </div>

                <Button onClick={onBack} variant="secondary" className="w-full max-w-xs">
                    Volver al Inicio
                </Button>
            </div>
        )}

      </main>
      
      {/* FOOTER */}
      <footer className="p-6 text-center text-xs text-gray-400 border-t border-gray-100">
        &copy; {new Date().getFullYear()} Clínica MedBooking. Todos los derechos reservados.
      </footer>

      <style>{`
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-up { animation: fadeInUp 0.5s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default PatientBookingInterface;