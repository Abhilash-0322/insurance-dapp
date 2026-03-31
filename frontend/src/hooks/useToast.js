import { useState, useCallback } from 'react';

export function useToast() {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((type, title, message, duration = 5000) => {
    const id = Date.now().toString() + Math.random().toString();
    setToasts(prev => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  }, []);

  const success = useCallback((title, msg) => addToast('success', title, msg), [addToast]);
  const error   = useCallback((title, msg) => addToast('error',   title, msg), [addToast]);
  const info    = useCallback((title, msg) => addToast('info',    title, msg), [addToast]);
  const remove  = useCallback((id) => setToasts(prev => prev.filter(t => t.id !== id)), []);

  return { toasts, success, error, info, remove };
}
