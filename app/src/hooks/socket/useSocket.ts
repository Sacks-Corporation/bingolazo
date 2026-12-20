import { use } from 'react';
import { SocketContext } from '../../context/SocketContext';

export function useSocket() {
  const context = use(SocketContext);

  if (!context) {
    throw new Error('useSocket debe usarse dentro de un SocketProvider');
  }

  return context;
}
