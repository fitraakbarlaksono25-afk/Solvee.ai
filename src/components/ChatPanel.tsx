import React, { useEffect, useRef, useState } from 'react';
import type { Conversation, Recipient } from '../types/messaging';

interface ChatPanelProps {
  recipient: Recipient;
  conversation: Conversation | null;
  isSending: boolean;
  onSend: (text: string) => Promise<unknown>;
  onClose: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  recipient,
  conversation,
  isSending,
  onSend,
  onClose,
}) => {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const messages = conversation?.messages ?? [];

  useEffect(() => {
    const node = listRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages.length]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isSending) {
      return;
    }
    setDraft('');
    await onSend(text);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/30 p-4 sm:items-center sm:justify-center">
      <div className="flex h-[520px] w-full max-w-md flex-col overflow-hidden rounded-lg bg-white shadow-xl">
        <header className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-gray-900">{recipient.name}</p>
            <p className="text-xs text-gray-500">
              {recipient.kind === 'ai' ? 'Asisten AI' : `@${recipient.username ?? recipient.id}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup percakapan"
            className="rounded-md px-2 py-1 text-sm text-gray-500 hover:bg-gray-100"
          >
            Tutup
          </button>
        </header>

        <div ref={listRef} className="flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <p className="mt-8 text-center text-sm text-gray-400">
              Belum ada pesan. Mulai percakapan dengan {recipient.name}.
            </p>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={
                  message.sender === 'me'
                    ? 'ml-auto max-w-[80%] rounded-lg bg-blue-600 px-3 py-2 text-sm text-white'
                    : 'mr-auto max-w-[80%] rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-900'
                }
              >
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
                <p
                  className={
                    message.sender === 'me'
                      ? 'mt-1 text-right text-[10px] text-blue-100'
                      : 'mt-1 text-[10px] text-gray-500'
                  }
                >
                  {new Date(message.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            ))
          )}
          {isSending ? (
            <p className="mr-auto text-xs italic text-gray-400">
              {recipient.kind === 'ai' ? 'AI sedang mengetik\u2026' : 'Mengirim\u2026'}
            </p>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t px-3 py-3">
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Tulis pesan\u2026"
            aria-label="Tulis pesan"
            className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={isSending || draft.trim().length === 0}
            className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Kirim
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatPanel;
