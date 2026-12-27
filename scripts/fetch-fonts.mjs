import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const base = join(dirname(fileURLToPath(import.meta.url)), '..');
const fonts = [
  ['amiri', 'Amiri-Regular.ttf', 'https://raw.githubusercontent.com/aliftype/amiri/main/fonts/Amiri-Regular.ttf'],
  ['amiri-bold', 'Amiri-Bold.ttf', 'https://raw.githubusercontent.com/aliftype/amiri/main/fonts/Amiri-Bold.ttf'],
  ['amiri-quran', 'AmiriQuran.ttf', 'https://raw.githubusercontent.com/aliftype/amiri/main/fonts/AmiriQuran.ttf'],
  ['naskh', 'NotoNaskhArabic-Bold.ttf', 'https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Bold.ttf'],
  ['kufi', 'NotoKufiArabic-SemiBold.ttf', 'https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoKufiArabic/hinted/ttf/NotoKufiArabic-SemiBold.ttf'],
  ['sans', 'NotoSansArabic-Regular.ttf', 'https://raw.githubusercontent.com/notofonts/notofonts.github.io/main/fonts/NotoSansArabic/hinted/ttf/NotoSansArabic-Regular.ttf'],
];
await mkdir(join(base, 'public', 'fonts'), { recursive: true });
for (const [name, file, url] of fonts) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(join(base, 'public', 'fonts', file), buf);
  console.log(name, file, buf.length);
}
const licences = {
  'amiri-license.txt': 'https://1222root.us/assets/amiri-license.txt',
  'noto-license.txt': 'https://1222root.us/assets/noto-license.txt',
};
for (const [file, url] of Object.entries(licences)) {
  const res = await fetch(url);
  await writeFile(join(base, 'public', 'fonts', file), await res.text());
  console.log('licence', file, res.status);
}