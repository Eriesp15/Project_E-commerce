import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        style: {
          borderRadius: "0.9rem",
          fontFamily: "inherit",
        },
      }}
    />
  );
}
