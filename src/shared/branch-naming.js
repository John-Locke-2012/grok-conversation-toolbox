export function makeNextBranchTitle(parentTitle, existingTitles) {
  const normalizedParentTitle = parentTitle.normalize('NFC').trim();
  const occupied = new Set(
    existingTitles
      .filter((title) => typeof title === 'string')
      .map((title) => title.normalize('NFC').trim()),
  );

  for (let index = 1; index <= 9999; index += 1) {
    const candidate = `${normalizedParentTitle}（${index}）`;
    if (!occupied.has(candidate)) return candidate;
  }
  throw new Error('同名分支数量过多，无法分配新标题。');
}
