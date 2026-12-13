/** Serve the production build with a browser-driven responsive regression matrix. */
import {createServer} from 'node:http';
import {readFile,readdir,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist');
async function routes(dir=root){
 const entries=await readdir(dir,{withFileTypes:true});
 const nested=await Promise.all(entries.map(async e=>e.isDirectory()?routes(resolve(dir,e.name)):e.name==='index.html'&&dir!==root?['/'+dir.slice(root.length+1).split(sep).join('/')+'/']:[]));
 return nested.flat();
}
const paths=await routes();
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.ttf':'font/ttf','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/__responsive_qa__/results'&&req.method==='POST'){
   let body='';for await(const chunk of req){body+=chunk;if(body.length>2_000_000)throw Error('Report too large');}
   const report=JSON.parse(body);await mkdir('.local/qa/responsive',{recursive:true});
   await writeFile('.local/qa/responsive/report.json',JSON.stringify(report,null,2));
   console.log(`Responsive QA: ${report.results.length} cases, ${report.failures.length} failures`);
   res.end('Saved');return;
  }
  if(url.pathname==='/__responsive_qa__/'){
   const html=(await readFile('scripts/qa/responsive.html','utf8')).replace('/* ROUTES */[]',JSON.stringify(paths));
   res.setHeader('Content-Type','text/html');res.end(html);return;
  }
  const file=resolve(root,'.'+decodeURIComponent(url.pathname),url.pathname.endsWith('/')?'index.html':'');
  if(!file.startsWith(root+sep))throw Error('Invalid path');
  res.setHeader('Content-Type',types[extname(file)]??'application/octet-stream');res.end(await readFile(file));
 }catch{res.statusCode=404;res.end('Not found');}
});
server.listen(4325,'127.0.0.1',()=>console.log(`Open http://127.0.0.1:4325/__responsive_qa__/ — ${paths.length} generated routes. Reports stay in .local/qa/responsive/.`));
