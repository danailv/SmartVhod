import { useToast } from './use-toast'
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from './toast'

export function Toaster() {
  const { toasts } = useToast()

  return (
    <ToastProvider duration={5000} label="Съобщение">
      {toasts.map(({ id, title, description, action, ...props }) => (
        <Toast key={id} {...props}>
          <div className="grid gap-1">
            {title && <ToastTitle>{title}</ToastTitle>}
            {description && <ToastDescription>{description}</ToastDescription>}
          </div>
          {action}
          <ToastClose aria-label="Затвори" />
        </Toast>
      ))}
      <ToastViewport label="Съобщения ({hotkey})" />
    </ToastProvider>
  )
}
