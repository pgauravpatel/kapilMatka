import { useRef } from 'react';
import './OtpInput.css';

export default function OtpInput({ value, onChange, disabled = false }) {
  const inputs = useRef([]);

  const setDigit = (index, input) => {
    const digits = input.replace(/\D/g, '');
    if (digits.length > 1) {
      const next = digits.slice(0, 6);
      onChange(next);
      inputs.current[Math.min(next.length, 5)]?.focus();
      return;
    }

    const next = value.split('');
    if (digits) next[index] = digits;
    else next.splice(index, 1);
    onChange(next.join('').slice(0, 6));
    if (digits && index < 5) inputs.current[index + 1]?.focus();
  };

  return (
    <div className="otp-input" role="group" aria-label="6-digit verification code">
      {Array.from({ length: 6 }, (_item, index) => (
        <input
          key={index}
          ref={element => { inputs.current[index] = element; }}
          className="input"
          aria-label={`Verification code digit ${index + 1}`}
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          value={value[index] || ''}
          disabled={disabled}
          onChange={event => setDigit(index, event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Backspace' && !value[index] && index > 0) {
              inputs.current[index - 1]?.focus();
            }
          }}
          onPaste={event => {
            const pasted = event.clipboardData.getData('text');
            if (/\d{1,6}/.test(pasted)) {
              event.preventDefault();
              setDigit(index, pasted);
            }
          }}
        />
      ))}
    </div>
  );
}
