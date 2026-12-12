/** Adapt the approved vector brand layout; never redraw or regenerate the official mark. */
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
const template = await readFile('public/brand/kit/02-banners-social/github-social-preview-1280x640.svg', 'utf8');
const mark = (await readFile('public/brand/official/mark.png')).toString('base64');
for (const [lang, label, tagline] of [
  ['es-pe', 'NUESTRA COMUNIDAD', 'Aprendemos, compartimos y construimos juntos.'],
  ['en', 'OUR COMMUNITY', 'Learning, sharing and building together.'],
]) {
  const svg = template
    .replace(/data:image\/png;base64,[^"]+/, `data:image/png;base64,${mark}`)
    .replace('GITHUB ORGANIZATION', label)
    .replace('x="382" y="330"', 'x="405" y="330"')
    .replace('Comunidad de Ingeniería de Plataformas, IDP, DevEx &amp; Cloud-Native', tagline)
    .replace('github.com/platform-engineering-peru', 'platformengineering.pe')
    .replaceAll('#FF1E38', '#E61530')
    .replaceAll('#00E075', '#00D96E');
  await sharp(Buffer.from(svg)).jpeg({ quality: 90, chromaSubsampling: '4:4:4' })
    .toFile(`public/brand/social/community-ukuku-v1-${lang}.jpg`);
}
