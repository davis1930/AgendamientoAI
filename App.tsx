import React, { useState, useEffect } from 'react';
import { User } from './types';
import { Api } from './services/api';
import ChatInterface from './components/ChatInterface';
import AdminDashboard from './components/AdminDashboard';
import ProfessionalDashboard from './components/ProfessionalDashboard';
import Button from './components/Button';
import Input from './components/Input';
import type { User as FirebaseUser } from 'firebase/auth'; // Use type import
import { MOCK_ADMIN, MOCK_PROFESSIONALS } from './constants';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [view, setView] = useState<'landing' | 'login' | 'register' | 'chat'>('landing');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');

  // States for Auth
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // UI Error State
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [domainError, setDomainError] = useState<string | null>(null);

  // State for completing Google Registration
  const [pendingGoogleUser, setPendingGoogleUser] = useState<FirebaseUser | null>(null);
  const [pendingRole, setPendingRole] = useState<'admin' | 'professional'>('professional');
  const [masterKey, setMasterKey] = useState('');

  // Traditional Register State
  const [regData, setRegData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'professional' as 'admin' | 'professional',
    masterKey: ''
  });

  // LOG HELPER: Print domain to console on mount
  useEffect(() => {
    const domain = window.location.hostname || window.location.host;
    console.log("%cDOMINIO ACTUAL (Agregalo a Firebase): " + domain, "color: #ff0000; font-size: 16px; font-weight: bold;");
  }, []);

  // --- SELF HEALING & RETRY ---
  const handleRetryConnection = async () => {
    setIsLoading(true);
    setLoadingText("Intentando inicializar base de datos...");
    setErrorMessage(null);
    try {
      await Api.initializeSystem();
      setLoadingText("¡Conexión exitosa! Recargando...");
      setTimeout(() => {
        setIsLoading(false);
        setErrorMessage(null);
      }, 1000);
    } catch (e: any) {
      setIsLoading(false);
      handleAuthError(e); // Volver a mostrar el error si falla (significa que NO la habilitaron en consola)
    }
  };

  // --- ERROR HELPER ---
  const handleAuthError = (e: any) => {
    console.error("Auth Error Full Object:", e);
    const code = e.code || '';
    const msg = e.message || '';

    // Error Crítico: Base de datos no existe
    if (
        msg.includes('FIRESTORE_NOT_FOUND') ||
        msg.includes('Cloud Firestore API has not been used') || 
        (code === 'permission-denied' && !msg.includes('Reglas')) ||
        msg.includes('client is offline') // Catch original generic offline error too
    ) {
      setErrorMessage(`⛔ PASO MANUAL REQUERIDO
      
Para que la App funcione, debes habilitar Firestore manualmente por seguridad:

1. Ve a console.firebase.google.com
2. Entra al proyecto 'agendamientoai'
3. Menú: 'Firestore Database' > 'Create Database'
4. Elige ubicación y 'Start in Test Mode'

👇 UNA VEZ HECHO ESTO, PRESIONA EL BOTÓN DE ABAJO 👇`);
      return;
    }

    if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        let domain = window.location.hostname || window.location.host;
        setDomainError(domain || 'No se pudo detectar el dominio');
    } else if (code === 'auth/popup-closed-by-user') {
        setErrorMessage("⚠️ Se cerró la ventana de Google antes de terminar.");
    } else if (code === 'auth/popup-blocked') {
        setErrorMessage("⚠️ El navegador bloqueó la ventana emergente.");
    } else if (code === 'auth/email-already-in-use') {
        setErrorMessage("⚠️ Este correo ya está registrado.");
    } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        setErrorMessage("❌ Credenciales incorrectas.");
    } else if (msg.includes('auth/operation-not-allowed')) {
        setErrorMessage("⚠️ Habilita 'Email/Password' en Firebase Console > Authentication.");
    } else {
        setErrorMessage(`Error: ${msg}`);
    }
  };

  // --- TIMEOUT HELPER ---
  const withTimeout = <T,>(promise: Promise<T>, ms: number = 10000, context: string): Promise<T> => {
    const timeout = new Promise<never>((_, reject) => {
      const id = setTimeout(() => {
        clearTimeout(id);
        reject(new Error(`Tiempo de espera agotado en ${context}. Posible causa: No has creado la base de datos Firestore.`));
      }, ms);
    });
    return Promise.race([promise, timeout]);
  };

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    setLoadingText('Conectando con Google...');
    setErrorMessage(null);
    setDomainError(null);
    
    try {
      const { user, isNewUser, firebaseUser } = await withTimeout(
        Api.loginWithGoogle(), 
        60000, 
        "Google Auth"
      );
      
      if (isNewUser) {
        setPendingGoogleUser(firebaseUser);
      } else {
        setCurrentUser(user);
      }
    } catch (e: any) {
      handleAuthError(e);
    } finally {
      setIsLoading(false);
      setLoadingText('');
    }
  };

  const handleFinishGoogleRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setIsLoading(true);
    setLoadingText('Creando perfil en base de datos...');
    setErrorMessage(null);
    try {
      const user = await withTimeout(
        Api.finishGoogleRegistration(pendingGoogleUser, pendingRole, masterKey),
        15000,
        "Guardar Registro"
      );
      setCurrentUser(user);
      setPendingGoogleUser(null);
    } catch (e: any) {
      handleAuthError(e);
    } finally {
      setIsLoading(false);
      setLoadingText('');
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setLoadingText('Verificando credenciales...');
    setErrorMessage(null);
    try {
      const user = await withTimeout(
        Api.login(email, password),
        10000,
        "Login"
      );
      setCurrentUser(user);
    } catch (e: any) {
      handleAuthError(e);
    } finally {
      setIsLoading(false);
      setLoadingText('');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regData.password.length < 6) {
      setErrorMessage("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setIsLoading(true);
    setLoadingText('Creando usuario...');
    setErrorMessage(null);
    
    try {
      const user = await withTimeout(
        Api.register({
          name: regData.name,
          email: regData.email,
          password: regData.password,
          role: regData.role,
          masterKey: regData.masterKey
        }),
        15000,
        "Registro"
      );
      setCurrentUser(user);
    } catch (e: any) {
      handleAuthError(e);
    } finally {
      setIsLoading(false);
      setLoadingText('');
    }
  };

  const handleLogout = async () => {
    await Api.logout();
    setCurrentUser(null);
    setView('landing');
    setEmail('');
    setPassword('');
    setPendingGoogleUser(null);
    setErrorMessage(null);
    setDomainError(null);
  };

  // --- DEV MODE BYPASS ---
  const handleDevBypass = (role: 'admin' | 'professional') => {
    if (role === 'admin') {
      setCurrentUser(MOCK_ADMIN);
    } else {
      const p = MOCK_PROFESSIONALS[0];
      setCurrentUser({ uid: p.uid, email: p.email, role: 'professional', name: p.name });
    }
    setDomainError(null);
  };

  // --- COMPONENTS ---
  const GoogleButton = ({ text }: { text: string }) => (
    <div className="w-full">
      <button
        type="button"
        onClick={handleGoogleAuth}
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 bg-white border border-gray-300 rounded-lg px-4 py-2 text-gray-700 font-medium hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
        </svg>
        {text}
      </button>
      <div className="mt-2 bg-yellow-50 p-2 rounded border border-yellow-200 text-xs text-yellow-800 text-center">
        <b>¿Google dice "App no verificada"?</b>
        <br/>
        Haz clic en <span className="underline">Configuración avanzada</span> y luego en <span className="underline">Ir a agendamientoai (no seguro)</span> para continuar.
      </div>
    </div>
  );

  const ErrorBanner = () => {
    if (!errorMessage) return null;
    return (
      <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded-md">
        <div className="flex flex-col gap-2">
          <div className="ml-3">
            <p className="text-sm text-red-700 font-bold whitespace-pre-wrap">{errorMessage}</p>
          </div>
          {errorMessage.includes('PASO MANUAL') && (
            <Button onClick={handleRetryConnection} className="bg-red-600 hover:bg-red-700 mt-2 w-full text-white">
              🔄 YA LA HABILITÉ, INICIALIZAR AHORA
            </Button>
          )}
        </div>
      </div>
    );
  };

  // --- RENDER LOGIC ---

  // 1. Logged In Views
  if (currentUser) {
    if (currentUser.role === 'admin') {
      return <AdminDashboard user={currentUser} onLogout={handleLogout} />;
    }
    if (currentUser.role === 'professional') {
      return <ProfessionalDashboard user={currentUser} onLogout={handleLogout} />;
    }
  }

  // 2. UNAUTHORIZED DOMAIN ERROR SCREEN
  if (domainError) {
    // Robustly try to get the current URL for the user to copy
    const currentUrl = window.location.hostname || window.location.host || window.location.href;
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 p-4">
        <div className="bg-white p-8 rounded-xl shadow-2xl max-w-lg w-full text-center space-y-6">
          <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
             <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900">Seguridad de Firebase</h2>
          <div className="bg-gray-50 p-4 rounded-lg text-left text-sm text-gray-700 space-y-3 border border-gray-200">
             <p className="font-semibold text-red-600">Dominio no autorizado detectado.</p>
             <p>Para usar Google Sign-In, debes autorizar este dominio en tu consola de Firebase.</p>
             
             <div className="bg-gray-800 text-white p-3 rounded border border-gray-600 mt-2">
                <p className="text-xs text-gray-400 uppercase font-bold mb-1">Copia y agrega este dominio:</p>
                <code className="block font-mono text-lg break-all select-all cursor-pointer hover:text-green-400 transition-colors text-center py-2" 
                      onClick={() => navigator.clipboard.writeText(currentUrl)}
                      title="Click para copiar">
                  {currentUrl}
                </code>
             </div>
             
             <div className="space-y-2 mt-4 pt-4 border-t border-gray-200">
               <p className="font-bold">Pasos en Firebase Console:</p>
               <ol className="list-decimal pl-4 space-y-2 text-xs sm:text-sm">
                 <li>Ve a <a href="https://console.firebase.google.com/project/agendamientoai/authentication/settings" target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline font-medium hover:text-indigo-800">Authentication &gt; Settings</a>.</li>
                 <li>Selecciona la pestaña <strong>Dominios autorizados (Authorized domains)</strong>.</li>
                 <li>Botón <strong>Agregar dominio (Add domain)</strong>.</li>
                 <li>Pega: <strong>{currentUrl}</strong></li>
               </ol>
             </div>
          </div>
          
          <div className="pt-4 border-t border-gray-100 flex flex-col gap-2">
             <button onClick={() => setDomainError(null)} className="text-indigo-600 hover:underline text-sm font-medium">Reintentar</button>
             
             <div className="mt-4">
               <p className="text-xs text-gray-400 mb-2 uppercase">Modo de Prueba (Sin Auth)</p>
               <div className="flex gap-2 justify-center">
                  <Button onClick={() => handleDevBypass('admin')} className="text-xs bg-gray-200 text-gray-800 hover:bg-gray-300 border-none">Simular Admin</Button>
                  <Button onClick={() => handleDevBypass('professional')} className="text-xs bg-gray-200 text-gray-800 hover:bg-gray-300 border-none">Simular Doctor</Button>
               </div>
             </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Pending Google Registration View
  if (pendingGoogleUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900">Finalizar Registro</h2>
            <p className="text-gray-500 mt-2">Hola, {pendingGoogleUser.displayName}</p>
          </div>
          
          <ErrorBanner />

          <form onSubmit={handleFinishGoogleRegistration} className="space-y-4">
             <div className="flex flex-col gap-1 mb-3">
              <label className="text-sm font-medium text-gray-700">Rol en la Clínica</label>
              <select 
                className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={pendingRole}
                onChange={e => setPendingRole(e.target.value as any)}
              >
                <option value="professional">Profesional de Salud</option>
                <option value="admin">Ingeniería / Maestro (Admin)</option>
              </select>
            </div>

            {pendingRole === 'admin' && (
              <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                <Input 
                  label="Clave Maestra" 
                  type="password"
                  placeholder="Requerido para administradores"
                  value={masterKey}
                  onChange={e => setMasterKey(e.target.value)}
                />
              </div>
            )}

            <Button type="submit" className="w-full" isLoading={isLoading}>{isLoading ? loadingText : "Confirmar y Acceder"}</Button>
            <button type="button" onClick={() => setPendingGoogleUser(null)} className="w-full text-center text-sm text-gray-500 hover:text-red-500">Cancelar</button>
          </form>
        </div>
      </div>
    );
  }

  // 4. Chat View
  if (view === 'chat') {
    return <ChatInterface onBack={() => setView('landing')} />;
  }

  // 5. Register View
  if (view === 'register') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900">Crear Cuenta</h2>
            <p className="text-gray-500 mt-2">Unete a MedBooking</p>
          </div>
          
          <div className="space-y-4">
            <GoogleButton text="Registrarse con Google" />
            
            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-300"></div></div>
              <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">O con email</span></div>
            </div>

            <ErrorBanner />

            <form onSubmit={handleRegister} className="space-y-4">
              <Input label="Nombre" required value={regData.name} onChange={e => setRegData({...regData, name: e.target.value})} />
              <Input label="Email" type="email" required value={regData.email} onChange={e => setRegData({...regData, email: e.target.value})} />
              <Input label="Contraseña" type="password" required minLength={6} value={regData.password} onChange={e => setRegData({...regData, password: e.target.value})} />
              <div className="flex flex-col gap-1 mb-3">
                <label className="text-sm font-medium text-gray-700">Rol</label>
                <select className="border border-gray-300 rounded-lg px-3 py-2" value={regData.role} onChange={e => setRegData({...regData, role: e.target.value as any})}>
                  <option value="professional">Profesional</option>
                  <option value="admin">Ingeniería</option>
                </select>
              </div>
              {regData.role === 'admin' && (
                <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                  <Input label="Clave Maestra" type="password" value={regData.masterKey} onChange={e => setRegData({...regData, masterKey: e.target.value})} />
                </div>
              )}
              <Button type="submit" className="w-full" isLoading={isLoading}>{isLoading ? loadingText : "Registrarse"}</Button>
            </form>
          </div>
          <div className="text-center text-sm">
            <button onClick={() => { setView('login'); setErrorMessage(null); }} className="text-indigo-600 hover:underline">¿Ya tienes cuenta? Inicia Sesión</button>
            <div className="mt-4"><button onClick={() => setView('landing')} className="text-gray-500">← Volver al inicio</button></div>
          </div>
        </div>
      </div>
    );
  }

  // 6. Login View
  if (view === 'login') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-sm w-full space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-900">Acceso Interno</h2>
            <p className="text-gray-500 mt-2">Personal de Clínica</p>
          </div>
          
          <div className="space-y-4">
            <GoogleButton text="Acceder con Google" />

            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-300"></div></div>
              <div className="relative flex justify-center text-sm"><span className="px-2 bg-white text-gray-500">O con email</span></div>
            </div>

            <ErrorBanner />

            <form onSubmit={handleLogin} className="space-y-4">
              <Input label="Email" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
              <Input label="Contraseña" type="password" required value={password} onChange={e => setPassword(e.target.value)} />
              <Button type="submit" className="w-full" isLoading={isLoading}>{isLoading ? loadingText : "Ingresar"}</Button>
            </form>
          </div>

          <div className="text-center text-sm space-y-4">
            <div>
              <span className="text-gray-500">¿No tienes cuenta? </span>
              <button onClick={() => { setView('register'); setErrorMessage(null); }} className="text-indigo-600 hover:underline font-medium">Regístrate</button>
            </div>
            <hr />
            <button onClick={() => setView('landing')} className="text-gray-500 hover:text-gray-700">← Volver al inicio</button>
          </div>
        </div>
      </div>
    );
  }

  // Landing
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 to-indigo-700 flex flex-col items-center justify-center text-white p-6">
      <div className="max-w-4xl w-full flex flex-col md:flex-row items-center justify-between gap-12">
        <div className="space-y-6 text-center md:text-left">
          <h1 className="text-5xl font-extrabold tracking-tight">MedBooking<br/><span className="text-teal-400">System</span></h1>
          <p className="text-lg text-indigo-200 max-w-md">
            La plataforma inteligente para gestión de citas médicas. Chatbot para pacientes, dashboard para doctores y control total para ingeniería.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start">
            <button onClick={() => setView('chat')} className="bg-teal-500 hover:bg-teal-400 text-white font-bold py-3 px-8 rounded-full shadow-lg transform transition hover:-translate-y-1">
              Soy Paciente (Agendar Cita)
            </button>
            <button onClick={() => setView('login')} className="bg-white/10 hover:bg-white/20 text-white font-semibold py-3 px-8 rounded-full backdrop-blur-sm transition">
              Soy Personal de Salud
            </button>
          </div>
        </div>
        <div className="hidden md:block">
            <div className="w-80 h-96 bg-gradient-to-tr from-teal-500/20 to-indigo-500/20 rounded-3xl border border-white/10 backdrop-blur-md p-6 relative shadow-2xl">
               <div className="absolute top-4 left-4 right-4 h-8 bg-white/10 rounded-full animate-pulse"></div>
               <div className="absolute top-16 left-4 w-2/3 h-4 bg-white/5 rounded-full"></div>
               <div className="absolute bottom-8 right-8 w-12 h-12 bg-teal-500 rounded-full flex items-center justify-center shadow-lg">💬</div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default App;