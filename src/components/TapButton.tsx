import { useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

interface TapButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  onTap: () => void;
}

/** Button that works on Android touch devices without relying on delayed click synthesis. */
export function TapButton({ children, onTap, className, disabled, ...rest }: TapButtonProps) {
  const busyRef = useRef(false);

  const fire = () => {
    if (disabled || busyRef.current) return;
    busyRef.current = true;
    onTap();
    window.setTimeout(() => {
      busyRef.current = false;
    }, 300);
  };

  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onPointerUp={(e) => {
        if (disabled) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        fire();
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fire();
        }
      }}
      {...rest}
    >
      {children}
    </button>
  );
}