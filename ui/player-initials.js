window.picRivalsPlayerInitials = function (name) {
  const initials = String(name || '').trim().split(/\s+/u)
    .map(word => word.match(/\p{L}\p{M}*/u)?.[0])
    .filter(Boolean)
    .slice(0, 2)
    .map(letter => letter.toUpperCase().match(/\p{L}\p{M}*/u)[0])
    .join('');
  return initials || '?';
};
