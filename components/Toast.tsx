import React, { useEffect } from 'react';

interface ToastProps {
  message: string;
  type: 'success' | 'error' | 'info';
  onClose: () => void;
}

const Toast: React.FC<ToastProps> = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColors = {
    success: 'bg-green-600',
    error: 'bg-red-600',
    info: 'bg-blue-600'
  };

  return (
    <div className={`fixed top-5 right-5 z-50 ${bgColors[type]} text-white px-6 py-4 rounded-lg shadow-xl flex items-center gap-3 animate-fade-in-down transition-all`}>
      <div className="font-medium">{message}</div>
      <button onClick={onClose} className="opacity-70 hover:opacity-100 ml-2 font-bold">✕</button>
    </div>
  );
};

export default Toast;