export type RecipientKind = 'user' | 'ai';

export interface Recipient {
  id: string;
  name: string;
  avatarUrl?: string;
  kind: RecipientKind;
  /** Username publik, dipakai di halaman komunitas. */
  username?: string;
}

export type MessageSender = 'me' | 'them';

export type MessageStatus = 'sending' | 'sent' | 'failed';

export interface Message {
  id: string;
  conversationId: string;
  sender: MessageSender;
  text: string;
  createdAt: string; // ISO string
  status: MessageStatus;
}

export interface Conversation {
  id: string;
  recipient: Recipient;
  messages: Message[];
  unreadCount: number;
  updatedAt: string; // ISO string
}

export interface SendMessageInput {
  recipient: Recipient;
  text: string;
}

export const AI_RECIPIENT: Recipient = {
  id: 'ai-assistant',
  name: 'Solvee AI',
  username: 'solvee-ai',
  kind: 'ai',
};
