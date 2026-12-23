import {mkdir, readFile,writeFile,copyFile} from 'node:fs/promises';
await mkdir('dist/server',{recursive:true});
await copyFile('worker.js','dist/server/index.js');
await writeFile('dist/server/page.js','export default '+JSON.stringify(await readFile('index.html','utf8'))+';\n');
