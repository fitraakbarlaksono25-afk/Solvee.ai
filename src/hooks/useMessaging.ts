import { useCallback, useMemo, useState } from 'react';
import type { Conversation, Message, Recipient } from '../types/messaging';
import {
  fetchConversations,
  markConversationRead,
  sendMessage as sendMessageService,
} from '../services/messageService';

interface UseMessagingResult {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  activeRecipient: Recipient | null;
  isSending: boolean;
  totalUnread: number;
  openConversation: (recipient: Recipient) => void;
  closeConversation: () => void;
  send: (text: string) => Promise<Message | null>;
}

function sortConversations(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function useMessaging(): UseMessagingResult {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    fetchConversations(),
  );
  const [activeRecipient, setActiveRecipient] = useState<Recipient | null>(null);
  const [isSending, setIsSending] = useState(false);

  const activeConversation = useMemo(() => {
    if (!activeRecipient) {
      return null;
    }
    return (
      conversations.find(
        (c) =>
          c.recipient.id === activeRecipient.id &&
          c.recipient.kind === activeRecipient.kind,
      ) ?? null
    );
  }, [activeRecipient, conversations]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations],
  );

  const openConversation = useCallback((recipient: Recipient) => {
    markConversationRead(recipient);
    setConversations(sortConversations(fetchConversations()));
    setActiveRecipient(recipient);
  }, []);

  const closeConversation = useCallback(() => {
    setActiveRecipient(null);
  }, []);

  const send = useCallback(
    async (text: string): Promise<Message | null> => {
      if (!activeRecipient || !text.trim()) {
        return null;
      }
      setIsSending(true);
      try {
        const result = await sendMessageService({
          recipient: activeRecipient,
          text,
        });
        setConversations(sortConversations(fetchConversations()));
        return result.sent;
      } finally {
        setIsSending(false);
      }
    },
    [activeRecipient],
  );

  return {
    conversations,
    activeConversation,
    activeRecipient,
    isSending,
    totalUnread,
    openConversation,
    closeConversation,
    send,
  };
}
