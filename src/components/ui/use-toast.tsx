export interface ToastActionOption {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  title?: string;
  description?: string;
  variant?: "default" | "destructive" | "success";
  action?: ToastActionOption;
}

export function toast({ title, description, variant = "default", action }: ToastOptions) {
  console.log(`[Toast ${variant.toUpperCase()}]:`, title, description);
  if (typeof window !== "undefined") {
    const event = new CustomEvent("app-toast", { detail: { title, description, variant, action } });
    window.dispatchEvent(event);
  }
}

export function useToast() {
  return {
    toast,
    dismiss: () => {},
  };
}
