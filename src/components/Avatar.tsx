import React, { useState } from 'react';

interface AvatarProps {
  src?: string;
  firstName: string;
  lastName: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export const StudentAvatar: React.FC<AvatarProps> = ({
  src,
  firstName,
  lastName,
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);
  const initials = `${(lastName || '')[0] || ''}${(firstName || '')[0] || ''}`.toUpperCase() || 'OF';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${lastName} ${firstName}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_MAP[size]} rounded-full object-cover border border-[#D4AF37]/40 shrink-0 bg-[#101B32]`}
      />
    );
  }

  return (
    <div
      aria-label={`${lastName} ${firstName}`}
      className={`${SIZE_MAP[size]} rounded-full bg-gradient-to-br from-[#101B32] to-[#1D3158] text-[#D4AF37] border border-[#D4AF37]/40 font-semibold flex items-center justify-center shrink-0 select-none`}
    >
      {initials}
    </div>
  );
};
