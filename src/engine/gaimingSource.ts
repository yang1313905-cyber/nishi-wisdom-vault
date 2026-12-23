// Keep the original TXT in memory only. Chapter numbers alone are not unique.
const HEADER_RE = /^(?:第([0-9]+)(?:章|篇(?=【))?|番外)(.*)$/;
const NOISE_RE =
  /本小章还未完[^！!\n]*[！!]?|小主，这个章节后面还有哦[^！!\n]*[！!]?|[（(](?:评论见图|见下图|见图|[^()（）\n]*\?\?[^()（）\n]*)[）)]\?*|\?{2,}|[^\n]*(?:爱下电子书|ixdzs|『还在连载中|点我头像进群)[^\n]*/gi;
const ONLY_PUNCT_RE = /^[^\p{L}\p{N}_]+$/u;

export async function readGaimingSource(bytes: ArrayBuffer, expectedHash: string, count: number) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  if (hash !== expectedHash) throw new Error('版本不符，请选择生成知识库时使用的原始 TXT。');
  const chapters: string[][] = [];
  const text = new TextDecoder('gb18030', { fatal: true }).decode(bytes);
  for (const line of text.replaceAll('shuhaige.net', '').split(/\r\n?|\n/)) {
    if (HEADER_RE.test(line)) {
      chapters.push([]);
    } else if (chapters.length) {
      const clean = line.replace(NOISE_RE, '').trim();
      if (clean && !ONLY_PUNCT_RE.test(clean)) {
        chapters[chapters.length - 1].push(clean);
      }
    }
  }
  if (chapters.length !== count) throw new Error('章节数量不符，已取消加载。');
  return chapters;
}
