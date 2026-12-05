import fs from 'node:fs/promises';
import path from 'node:path';
import { initOrLoadWiki, WIKI_DROP_DIR } from './wiki-store.mjs';

const state = await initOrLoadWiki();

const readmePath = path.join(WIKI_DROP_DIR, 'README.md');
await fs.writeFile(
  readmePath,
  `# LLM Wiki Drop Inbox

여기에 3GPP 규격 파일(\`.zip\`, \`.docx\`, \`.pdf\`, \`.md\`, \`.txt\`, \`.html\`)을 드랍하면
백엔드 에이전트가 주기적으로(15초 간격) 파싱하여 \`wiki/docs/\` 및 \`wiki/index.md\`, \`wiki/log.md\`에 반영합니다.
`,
  'utf-8'
);

console.log(`Seeded LLM Wiki with ${state.specs.length} specifications.`);
