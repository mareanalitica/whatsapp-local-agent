// Structure-aware chunking: split on headings first, then pack
// paragraphs up to the size budget with a small overlap so a fact
// split across a boundary is still retrievable.
export interface Chunk {
  id: string;
  source: string;
  heading: string;
  text: string;
}

export function chunkDocument(
  source: string,
  markdown: string,
  maxChars = 1200,
  overlapChars = 150,
): Chunk[] {
  const sections = markdown.split(/^#{1,3}\s+/m).filter(Boolean);
  const chunks: Chunk[] = [];

  for (const section of sections) {
    const [headingLine, ...rest] = section.split('\n');
    const heading = headingLine.trim();
    const body = rest.join('\n').trim();
    if (!body) continue;

    let start = 0;
    while (start < body.length) {
      const end = Math.min(start + maxChars, body.length);
      chunks.push({
        id: `${source}#${chunks.length}`,
        source,
        heading,
        text: body.slice(start, end),
      });
      if (end === body.length) break;
      start = end - overlapChars;
    }
  }
  return chunks;
}
