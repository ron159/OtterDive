/** Count complete UTF-8 characters as TextEncoder would, including lone surrogates. */
export function utf16ColumnAtByte(text: string, byteOffset: number): number {
  let offset = 0;
  let bytes = 0;
  while (offset < text.length && bytes < byteOffset) {
    const first = text.charCodeAt(offset);
    let width = first < 128 ? 1 : first < 2048 ? 2 : 3;
    if (first >= 0xd800 && first <= 0xdbff) {
      const low = text.charCodeAt(offset + 1);
      if (low >= 0xdc00 && low <= 0xdfff) width = 4;
    }
    if (bytes + width > byteOffset) break;
    offset += width === 4 ? 2 : 1;
    bytes += width;
  }
  return offset + 1;
}

export function utf8Size(text: string): number {
  let size = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code < 128) size++;
    else if (code < 2048) size += 2;
    else if (code >= 0xd800 && code <= 0xdbff && text.charCodeAt(i + 1) >= 0xdc00 && text.charCodeAt(i + 1) <= 0xdfff) {
      size += 4;
      i++;
    } else size += 3;
  }
  return size;
}
