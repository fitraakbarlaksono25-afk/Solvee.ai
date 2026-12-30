import React from 'react';
import type { Recipient } from '../types/messaging';
import { MessageButton } from './MessageButton';

interface CommunityMemberCardProps {
  recipient: Recipient;
  bio?: string;
  onSendMessage: (recipient: Recipient) => void;
}

/**
 * Kartu anggota komunitas. Tombol "Kirim Pesan" berada tepat di samping username
 * sehingga pengguna dapat memulai percakapan (dengan pengguna lain atau AI).
 */
export const CommunityMemberCard: React.FC<CommunityMemberCardProps> = ({
  recipient,
  bio,
  onSendMessage,
}) => {
  const initials = recipient.name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
      {recipient.avatarUrl ? (
        <img
          src={recipient.avatarUrl}
          alt={recipient.name}
          className="h-10 w-10 flex-shrink-0 rounded-full object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700"
        >
          {initials}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm font-semibold text-gray-900">
            {recipient.name}
          </span>
          <MessageButton recipient={recipient} onSendMessage={onSendMessage} />
        </div>
        {recipient.username ? (
          <p className="text-xs text-gray-500">@{recipient.username}</p>
        ) : null}
        {bio ? (
          <p className="mt-1 line-clamp-2 text-xs text-gray-600">{bio}</p>
        ) : null}
      </div>
    </div>
  );
};

export default CommunityMemberCard;
