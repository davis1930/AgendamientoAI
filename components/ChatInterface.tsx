import React, { useState, useEffect, useRef } from 'react';
import { Api } from '../services/api';
import { Professional, Message } from '../types';
import Button from './Button';

type ChatState = 'WELCOME' | 'SELECT_PROFESSIONAL' | 'SELECT_DATE' | 'SELECT_SLOT' | 'ENTER_DETAILS' | 'CONFIRM' | 'DONE';

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatState, setChatState] = useState<ChatState>('WELCOME');
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [selectedPro, setSelectedPro] = useState<Professional | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [userDetails, setUserDetails] = useState({ name: '', phone: '' });
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initial Welcome
  useEffect(() => {
    addMessage({
      text: "👋 ¡Hola! Bienvenido al sistema de citas de la Clínica. ¿Estás buscando agendar una cita?",
      sender: 'bot',
      type: 'options',
      options: [{ label: "Sí, agendar cita", value: "start" }]
    });
    // Load pros in background
    Api.getProfessionals().then(setProfessionals);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addMessage = (msg: Omit<Message, 'id' | 'timestamp'>) => {
    setMessages(prev => [...prev, {
      ...msg,
      id: Date.now().toString(),
      timestamp: Date.now()
    }]);
  };

  const handleOptionSelect = async (value: any, label: string) => {
    // Add user selection as message
    addMessage({ text: label, sender: 'user', type: 'text' });

    if (chatState === 'WELCOME' && value === 'start') {
      setChatState('SELECT_PROFESSIONAL');
      setIsLoading(true);
      // Simulate thinking
      setTimeout(() => {
        setIsLoading(false);
        const options = professionals.map(p => ({ label: p.name + " - " + p.specialty, value: p.uid }));
        addMessage({
          text: "Perfecto. Por favor selecciona un profesional:",
          sender: 'bot',
          type: 'options',
          options
        });
      }, 600);
    } 
    
    else if (chatState === 'SELECT_PROFESSIONAL') {
      const pro = professionals.find(p => p.uid === value);
      if (pro) {
        setSelectedPro(pro);
        setChatState('SELECT_DATE');
        setTimeout(() => {
          addMessage({
            text: `Has seleccionado a ${pro.name}. ¿Para qué fecha deseas la cita? (YYYY-MM-DD)`,
            sender: 'bot',
            type: 'date-picker'
          });
        }, 500);
      }
    }

    else if (chatState === 'SELECT_SLOT') {
      setSelectedSlot(value);
      setChatState('ENTER_DETAILS');
      setTimeout(() => {
        addMessage({
          text: `Excelente elección (${value}). Para confirmar, necesito tu nombre completo y teléfono.`,
          sender: 'bot',
          type: 'input'
        });
      }, 500);
    }
  };

  const handleDateSubmit = async (date: string) => {
    addMessage({ text: date, sender: 'user', type: 'text' });
    setSelectedDate(date);
    setChatState('SELECT_SLOT');
    setIsLoading(true);
    
    addMessage({ text: "Consultando disponibilidad...", sender: 'bot', type: 'text' });

    try {
      const slots = await Api.getAvailableSlots(selectedPro!.uid, date);
      setIsLoading(false);
      
      if (slots.length === 0) {
        addMessage({
          text: "Lo siento, no hay horarios disponibles para esa fecha. Por favor elige otra.",
          sender: 'bot',
          type: 'date-picker'
        });
        setChatState('SELECT_DATE'); // Go back a step
      } else {
        addMessage({
          text: "Estos son los horarios disponibles:",
          sender: 'bot',
          type: 'options',
          options: slots.map(s => ({ label: s, value: s }))
        });
      }
    } catch (e) {
      setIsLoading(false);
      addMessage({ text: "Error consultando horarios.", sender: 'bot', type: 'text' });
    }
  };

  const handleDetailsSubmit = async (name: string, phone: string) => {
    addMessage({ text: `${name}, ${phone}`, sender: 'user', type: 'text' });
    setUserDetails({ name, phone });
    setChatState('CONFIRM');
    setIsLoading(true);

    try {
      const booking = await Api.bookAppointment(selectedPro!.uid, selectedSlot, { name, phone }, selectedDate);
      setIsLoading(false);
      setChatState('DONE');
      
      addMessage({
        text: `✅ ¡Cita confirmada!\n\nProfesional: ${selectedPro?.name}\nFecha: ${selectedDate}\nHora: ${selectedSlot}\n\nTe hemos enviado un correo de confirmación.`,
        sender: 'bot',
        type: 'text'
      });
      
      addMessage({
        text: "¿Deseas agendar otra cita?",
        sender: 'bot',
        type: 'options',
        options: [{ label: "Nueva Cita", value: "restart" }]
      });
    } catch (e) {
      setIsLoading(false);
      addMessage({ text: "Hubo un error al crear la cita. Inténtalo de nuevo.", sender: 'bot', type: 'text' });
    }
  };

  const handleRestart = () => {
    window.location.reload(); // Simple restart for demo
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50 max-w-md mx-auto shadow-2xl overflow-hidden border-x border-gray-200">
      {/* Header */}
      <div className="bg-gradient-to-r from-teal-500 to-teal-600 p-4 text-white flex items-center shadow-md z-10">
        <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mr-3 text-xl">
          🤖
        </div>
        <div>
          <h1 className="font-bold text-lg leading-tight">Asistente Virtual</h1>
          <p className="text-xs text-teal-100">Citas en línea 24/7</p>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white scrollbar-hide">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] p-3 rounded-2xl shadow-sm text-sm whitespace-pre-wrap ${
                msg.sender === 'user'
                  ? 'bg-teal-500 text-white rounded-tr-none'
                  : 'bg-gray-100 text-gray-800 rounded-tl-none'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 p-3 rounded-2xl rounded-tl-none flex gap-1">
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></span>
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-75"></span>
              <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-150"></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area (Context Sensitive) */}
      <div className="p-4 bg-gray-50 border-t border-gray-200 min-h-[80px]">
        {/* Options State */}
        {(chatState === 'WELCOME' || chatState === 'SELECT_PROFESSIONAL' || chatState === 'SELECT_SLOT' || (chatState === 'DONE' && messages[messages.length-1].type === 'options')) && 
         messages.length > 0 && messages[messages.length - 1].sender === 'bot' && messages[messages.length - 1].type === 'options' && (
          <div className="flex flex-wrap gap-2 justify-center">
             {messages[messages.length - 1].options?.map((opt) => (
               <button
                 key={opt.value}
                 onClick={() => opt.value === 'restart' ? handleRestart() : handleOptionSelect(opt.value, opt.label)}
                 className="bg-white border border-teal-500 text-teal-600 hover:bg-teal-50 px-4 py-2 rounded-full text-sm font-medium transition-colors shadow-sm"
               >
                 {opt.label}
               </button>
             ))}
          </div>
        )}

        {/* Date Picker State */}
        {chatState === 'SELECT_DATE' && !isLoading && (
          <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); handleDateSubmit(fd.get('date') as string); }} className="flex gap-2">
            <input 
              name="date" 
              type="date" 
              required 
              min={new Date().toISOString().split('T')[0]}
              className="flex-1 border rounded-lg px-3 py-2 focus:ring-2 focus:ring-teal-500 outline-none" 
            />
            <Button type="submit" className="bg-teal-600 hover:bg-teal-700">Enviar</Button>
          </form>
        )}

        {/* Input Text State */}
        {chatState === 'ENTER_DETAILS' && !isLoading && (
          <form onSubmit={(e) => { 
            e.preventDefault(); 
            const fd = new FormData(e.currentTarget); 
            handleDetailsSubmit(fd.get('name') as string, fd.get('phone') as string); 
          }} className="flex flex-col gap-2">
            <input name="name" placeholder="Nombre completo" required className="border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 outline-none" />
            <input name="phone" placeholder="Teléfono" required className="border rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-teal-500 outline-none" />
            <Button type="submit" className="bg-teal-600 hover:bg-teal-700 w-full mt-1">Confirmar Cita</Button>
          </form>
        )}
      </div>
    </div>
  );
};

export default ChatInterface;