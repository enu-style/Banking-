import { Toaster as Sonner } from 'sonner';

// Success and error notifications (top right).
export function Toaster(props) {
  return (
    <Sonner
      position="top-right"
      closeButton
      richColors
      toastOptions={{ classNames: { toast: 'rounded-xl font-sans shadow-pop' } }}
      {...props}
    />
  );
}
