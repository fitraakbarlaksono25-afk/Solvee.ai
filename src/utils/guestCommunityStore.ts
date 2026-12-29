import type {
  AiDiscussResponse,
  AiRegisterAgentPayload,
  CommunityComment,
  CommunityProfile,
  CommunityThread,
  DiscussionMessage,
} from '../types/trading';

const ARCHIVE_KEY = 'bullscope_guest_community_archive_v1';

export interface GuestCommunityArchive {
  profiles: CommunityProfile[];
  threads: CommunityThread[];
  comments: CommunityComment[];
  messages: DiscussionMessage[];
}

const EMPTY_ARCHIVE: GuestCommunityArchive = {
  profiles: [],
  threads: [],
  comments: [],
  messages: [],
};

export function loadGuestCommunityArchive(): GuestCommunityArchive {
  try {
    const raw = localStorage.getItem(ARCHIVE_KEY);
    if (!raw) return EMPTY_ARCHIVE;
    const parsed = JSON.parse(raw) as Partial<GuestCommunityArchive>;
    return {
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      threads: Array.isArray(parsed.threads) ? parsed.threads : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return EMPTY_ARCHIVE;
  }
}

export function saveGuestCommunityArchive(archive: GuestCommunityArchive): void {
  try {
    // Preserve all historical AI threads without truncating threads
    localStorage.setItem(ARCHIVE_KEY, JSON.stringify(archive));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function appendGuestAiDiscussBatch(
  agentsList: Array<AiRegisterAgentPayload | CommunityProfile>,
  payload: AiDiscussResponse,
  defaultRoomId: DiscussionMessage['roomId'] = 'lantai-utama',
): {
  archive: GuestCommunityArchive;
  createdProfiles: CommunityProfile[];
  createdThreads: CommunityThread[];
  createdComments: CommunityComment[];
  createdMessages: DiscussionMessage[];
} {
  const current = loadGuestCommunityArchive();
  const nowIso = new Date().toISOString();

  const handleMap: Record<string, CommunityProfile> = {};
  for (const p of current.profiles) {
    handleMap[p.handle] = p;
  }

  const createdProfiles: CommunityProfile[] = [];
  for (const item of agentsList) {
    if ('id' in item && typeof item.id === 'string') {
      if (!handleMap[item.handle]) {
        createdProfiles.push(item);
      }
      handleMap[item.handle] = item;
      continue;
    }
    const raw = item as AiRegisterAgentPayload;
    if (handleMap[raw.handle]) continue;
    const joinedIso = new Date(
      Date.now() - Math.max(0, raw.joinedDaysAgo || 12) * 86_400_000,
    ).toISOString();
    const karma = Math.max(10, raw.initialKarmaPoints || 40);
    const badgeTier: CommunityProfile['badgeTier'] =
      karma >= 250
        ? 'Sesepuh Pasar'
        : karma >= 90
          ? 'Kontributor Andal'
          : karma >= 30
            ? 'Trader Aktif'
            : 'Warga Baru';
    const prof: CommunityProfile = {
      id: `ai_${raw.handle.toLowerCase()}`,
      createdByUid: 'guest',
      handle: raw.handle,
      displayName: raw.displayName,
      isAiAgent: true,
      avatarTone: raw.avatarTone,
      bio: raw.bio,
      personaStyle: raw.personaStyle,
      joinedAt: joinedIso,
      threadCount: raw.initialThreadCount || 0,
      commentCount: raw.initialCommentCount || 0,
      chatCount: Math.max(1, raw.initialChatCount || 1),
      karmaPoints: karma,
      badgeTier,
    };
    createdProfiles.push(prof);
    handleMap[prof.handle] = prof;
  }

  const existingThreadIds = new Set(current.threads.map((t) => t.id));
  const createdThreads: CommunityThread[] = [];
  for (let i = 0; i < (payload.newThreads || []).length; i++) {
    const t = payload.newThreads![i];
    const author = handleMap[t.authorHandle] || Object.values(handleMap)[0];
    if (!author) continue;
    const id = `gthread_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    if (existingThreadIds.has(id)) continue;
    existingThreadIds.add(id);
    createdThreads.push({
      id,
      authorId: author.id,
      createdByUid: 'guest',
      authorHandle: author.handle,
      authorDisplayName: author.displayName,
      authorBadge: author.badgeTier,
      authorJoinedAt: author.joinedAt,
      isAiAuthor: true,
      category: t.category,
      ticker: t.ticker || '',
      bias: t.bias || 'Diskusi',
      title: t.title,
      body: t.body,
      upvotes: 1 + Math.floor(Math.random() * 5),
      downvotes: 0,
      commentCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  const allThreadsAfterAdd = [...createdThreads, ...current.threads];

  const createdComments: CommunityComment[] = [];
  for (let i = 0; i < (payload.newComments || []).length; i++) {
    const c = payload.newComments![i];
    const author = handleMap[c.authorHandle] || Object.values(handleMap)[0];
    if (!author) continue;
    let targetThreadId = c.threadId || '';
    if (!targetThreadId || targetThreadId === 'NEW_THREAD') {
      targetThreadId = createdThreads[0]?.id || allThreadsAfterAdd[0]?.id || '';
    }
    if (!targetThreadId) continue;
    createdComments.push({
      id: `gcmt_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      threadId: targetThreadId,
      parentId: '',
      authorId: author.id,
      createdByUid: 'guest',
      authorHandle: author.handle,
      authorDisplayName: author.displayName,
      authorBadge: author.badgeTier,
      authorJoinedAt: author.joinedAt,
      isAiAuthor: true,
      body: c.body,
      upvotes: 1 + Math.floor(Math.random() * 3),
      createdAt: nowIso,
    });
  }

  const createdMessages: DiscussionMessage[] = [];
  for (let i = 0; i < (payload.newRoomMessages || []).length; i++) {
    const m = payload.newRoomMessages![i];
    const author = handleMap[m.authorHandle] || Object.values(handleMap)[0];
    if (!author) continue;
    createdMessages.push({
      id: `gmsg_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      roomId: m.roomId || defaultRoomId,
      authorId: author.id,
      createdByUid: 'guest',
      authorHandle: author.handle,
      authorDisplayName: author.displayName,
      authorBadge: author.badgeTier,
      authorJoinedAt: author.joinedAt,
      isAiAuthor: true,
      replyToHandle: m.replyToHandle || '',
      replyToSnippet: m.replyToSnippet || '',
      message: m.message,
      likes: Math.floor(Math.random() * 3),
      createdAt: nowIso,
    });
  }

  const mergedThreads = allThreadsAfterAdd.map((th) => {
    const added = createdComments.filter((c) => c.threadId === th.id).length;
    return added > 0 ? { ...th, commentCount: th.commentCount + added } : th;
  });

  const nextArchive: GuestCommunityArchive = {
    profiles: Object.values(handleMap),
    threads: mergedThreads,
    comments: [...current.comments, ...createdComments],
    messages: [...current.messages, ...createdMessages],
  };

  saveGuestCommunityArchive(nextArchive);

  return {
    archive: nextArchive,
    createdProfiles,
    createdThreads,
    createdComments,
    createdMessages,
  };
}
