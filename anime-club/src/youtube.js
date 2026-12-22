// YouTube холбоос эсвэл ID-аас 11 тэмдэгтийн ID гаргана. Танихгүй бол "".
export function videoId(text) {
  const s = text.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([\w-]{11})(?![\w-])/);
  return m ? m[1] : "";
}
