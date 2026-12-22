import {readFile,readdir,writeFile,mkdir} from "node:fs/promises";
import {join} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const run=promisify(execFile);
async function walk(dir,out=[]){for(const e of await readdir(dir,{withFileTypes:true})){if(e.name==="node_modules")continue;const p=join(dir,e.name);e.isDirectory()?await walk(p,out):out.push(p);}return out;}
export async function scout(target){
  const files=await walk(target);const todos=[];let drift=[];let scripts={};
  for(const f of files){if(!/\.(mjs|js|md|json)$/.test(f))continue;const s=await readFile(f,"utf8");
    s.split("\n").forEach((l,i)=>{if(/TODO|FIXME/.test(l))todos.push({file:f.replace(target+"/",""),line:i+1,text:l.trim().slice(0,120)});});
    if(f.endsWith("package.json"))scripts=JSON.parse(s).scripts??{};}
  const readme=await readFile(join(target,"README.md"),"utf8").catch(()=>"");
  for(const name of Object.keys(scripts))if(!readme.includes("npm run "+name)&&name!=="test")drift.push(name);
  if(scripts.test&&!readme.includes("npm test"))drift.push("test");
  return{todos,drift,scripts:Object.keys(scripts),files:files.length};
}
export async function fixer(target,found){
  const fixed=[];
  if(found.drift.length){const p=join(target,"README.md");let s=await readFile(p,"utf8");
    const block="\n<!-- night-shift:commands -->\n## Commands (kept in sync by Night Shift Crew)\n"+found.drift.map(n=>"- `"+(n==="test"?"npm test":"npm run "+n)+"`").join("\n")+"\n";
    if(!s.includes("night-shift:commands")){await writeFile(p,s+block);fixed.push("docs drift: documented "+found.drift.join(", "));}}
  return{fixed};
}
export async function verify(target){
  try{const{stdout}=await run("node",["--test"],{cwd:target,timeout:60000});return{tests:"pass",tail:stdout.trim().split("\n").slice(-3)};}
  catch(e){return{tests:"fail",tail:String(e.stdout||e.message).trim().split("\n").slice(-3)};}
}
export async function morningReport(dir,state){
  await mkdir(dir,{recursive:true});
  const md="# Morning report\n\nStarted: "+state.startedAt+"\nCycles completed: "+state.cycle+"\n\n## Fixed\n"+(state.fixed.length?state.fixed.map(f=>"- "+f).join("\n"):"- nothing needed fixing")+"\n\n## Needs your attention\n"+(state.todos.length?state.todos.map(t=>"- "+t.file+":"+t.line+" "+t.text).join("\n"):"- no TODO/FIXME found")+"\n\nTests: "+state.tests+"\n";
  await writeFile(join(dir,"morning-report.md"),md);return md;
}
