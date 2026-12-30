import React from 'react';
import type { Recipient } from '../types/messaging';

interface MessageButtonProps {
  recipient: Recipient;
  onSendMessage: (recipient: Recipient) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Tombol "Kirim Pesan" yang ditempel di samping username pada halaman komunitas.
 */
export const MessageButton: React.FC<MessageButtonProps> = ({
  recipient,
  onSendMessage,
  disabled = false,
  className,
}) => {
  const isAi = recipient.kind === 'ai';
  const label = isAi ? 'Tanya AI' : 'Kirim Pesan';

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    onSendMessage(recipient);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label={`${label} ke ${recipient.name}`}
      title={`${label} ke ${recipient.name}`}
      className={
        className ??
        'inline-flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50'
      }
    >
      <span aria-hidden="true">{isAi ? '\u2728' : '\u2709'}</span>
      <span>{label}</span>
    </button>
  );
};

export default MessageButton;
