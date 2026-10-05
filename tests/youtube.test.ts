// YouTube link parsing: every shape a coach might paste, and what must be rejected.
import assert from 'node:assert/strict';

import { parseYouTubeId } from '@/lib/youtube';

const ID = 'dQw4w9WgXcQ';

for (const link of [
  `https://www.youtube.com/watch?v=${ID}`,
  `https://youtube.com/watch?v=${ID}&t=42s`,
  `https://m.youtube.com/watch?feature=share&v=${ID}`,
  `https://youtu.be/${ID}`,
  `https://youtu.be/${ID}?si=AbCdEf123`,
  `youtu.be/${ID}`,
  `www.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://www.youtube.com/live/${ID}?feature=share`,
  `https://www.youtube.com/embed/${ID}`,
  `https://www.youtube-nocookie.com/embed/${ID}`,
  `https://music.youtube.com/watch?v=${ID}`,
  `  https://youtu.be/${ID}  `,
  `HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`,
  `https://www.youtube.com:443/watch?v=${ID}#comments`,
]) {
  assert.equal(parseYouTubeId(link), ID, link);
}

for (const bad of [
  '',
  'hello',
  'https://vimeo.com/123456789',
  'https://www.youtube.com/',
  'https://www.youtube.com/@SomeChannel',
  'https://www.youtube.com/playlist?list=PL1234567890',
  'https://www.youtube.com/watch?v=short',
  `https://evil.example/watch?v=${ID}`,
  `https://youtube.com.evil.example/watch?v=${ID}`,
  `https://youtube.com@evil.example/watch?v=${ID}`,
]) {
  assert.equal(parseYouTubeId(bad), null, `should reject: ${bad}`);
}

console.log('All YouTube link assertions passed.');
