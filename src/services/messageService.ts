import type {
  Conversation,
  Message,
  Recipient,
  SendMessageInput,
} from '../types/messaging';

/**
 * Lapisan layanan pesan.
 *
 * Saat ini menggunakan penyimpanan in-memory agar fitur dapat langsung
 * dipakai di frontend. Ganti implementasi `fetchConversations`,
 * `persistMessage`, dan `requestAiReply` dengan panggilan ke Express API
 * (mis. GET/POST /api/conversations, POST /api/messages) pada PR lanjutan.
 */

const conversations = new Map<string, Conversation>();

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

function conversationKeyFor(recipient: Recipient): string {
  return `conv_${recipient.kind}_${recipient.id}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function createMessage(
  conversationId: string,
  sender: Message['sender'],
  text: string,
  status: Message['status'] = 'sent',
): Message {
  return {
    id: generateId('msg'),
    conversationId,
    sender,
    text,
    createdAt: nowIso(),
    status,
  };
}

export function ensureConversation(recipient: Recipient): Conversation {
  const id = conversationKeyFor(recipient);
  const existing = conversations.get(id);
  if (existing) {
    return existing;
  }
  const created: Conversation = {
    id,
    recipient,
    messages: [],
    unreadCount: 0,
    updatedAt: nowIso(),
  };
  conversations.set(id, created);
  return created;
}

export function fetchConversations(): Conversation[] {
  return Array.from(conversations.values()).sort((a, b) =>
    a.updatedAt < b.updatedAt ? 1 : -1,
  );
}

export function fetchConversation(recipient: Recipient): Conversation {
  return ensureConversation(recipient);
}

export function markConversationRead(recipient: Recipient): Conversation {
  const conversation = ensureConversation(recipient);
  conversation.unreadCount = 0;
  conversations.set(conversation.id, conversation);
  return conversation;
}

function persistMessage(conversation: Conversation, message: Message): void {
  conversation.messages = [...conversation.messages, message];
  conversation.updatedAt = message.createdAt;
  conversations.set(conversation.id, conversation);
}

/**
 * Simulasi balasan AI. Pada implementasi produksi, panggil backend LLM
 * melalui endpoint Express yang aman (tanpa mengekspos API key di klien).
 */
async function requestAiReply(userText: string): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 600));
  const trimmed = userText.trim();
  if (!trimmed) {
    return 'Kirimkan pertanyaanmu, aku siap membantu.';
  }
  return `Aku menerima pesanmu: "${trimmed}". Ada lagi yang bisa aku bantu?`;
}

export interface SendMessageResult {
  conversation: Conversation;
  sent: Message;
  reply?: Message;
}

export async function sendMessage(
  input: SendMessageInput,
): Promise<SendMessageResult> {
  const { recipient, text } = input;
  const conversation = ensureConversation(recipient);

  const sent = createMessage(conversation.id, 'me', text, 'sent');
  persistMessage(conversation, sent);

  if (recipient.kind === 'ai') {
    const replyText = await requestAiReply(text);
    const reply = createMessage(conversation.id, 'them', replyText, 'sent');
    persistMessage(conversation, reply);
    return { conversation, sent, reply };
  }

  return { conversation, sent };
}

/** Dipakai oleh realtime channel untuk menerima pesan masuk. */
export function receiveMessage(
  recipient: Recipient,
  text: string,
): Message {
  const conversation = ensureConversation(recipient);
  const incoming = createMessage(conversation.id, 'them', text, 'sent');
  persistMessage(conversation, incoming);
  conversation.unreadCount += 1;
  conversations.set(conversation.id, conversation);
  return incoming;
}

export function resetMessagingStore(): void {
  conversations.clear();
}
