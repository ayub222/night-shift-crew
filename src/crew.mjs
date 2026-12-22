import {AgentWorkflowRunner,createOmega,defineWorkflow,inputStep,outputStep,tool,toolStep} from "@future-agi/omega-core";
import {appendFile,mkdir,readFile,rename,writeFile} from "node:fs/promises";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {scout,fixer,verify,morningReport} from "./chores.mjs";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const target=resolve(process.env.TARGET_REPO||join(root,"sample"));
const hours=Number(process.env.RUN_HOURS||6.1);
const cycleMs=Number(process.env.CYCLE_MS||15*60*1000);
const runsDir=join(root,"runs");await mkdir(runsDir,{recursive:true});
const logFile=join(runsDir,"night-shift.log");
const stateFile=join(runsDir,"state.json");
const ckptFile=join(runsDir,"checkpoint.json");
const now=()=>new Date().toISOString();
async function log(agent,msg){const line=now()+" ["+agent+"] "+msg+"\n";await appendFile(logFile,line);process.stdout.write(line);}
let state=JSON.parse(await readFile(stateFile,"utf8").catch(()=>"null"))||{startedAt:now(),cycle:0,fixed:[],todos:[],tests:"unknown",done:false};
if(state.done){await log("crew","run already complete; delete runs/state.json to start over");process.exit(0);}
await log("crew","shift started/resumed at cycle "+state.cycle+" target="+target+" plannedHours="+hours);
const scoutTool=tool({name:"scout_scan",description:"Scout agent: scan target repo for TODO/FIXME and docs drift",inputSchema:{cycle:"number"},execute:async({cycle})=>{const f=await scout(target);await log("scout","cycle "+cycle+": "+f.files+" files, "+f.todos.length+" TODO/FIXME, docs drift ["+f.drift.join(",")+"]");return f;}});
const fixerTool=tool({name:"fixer_apply",description:"Fixer agent: apply safe docs-drift fixes, then verify tests",inputSchema:{cycle:"number"},execute:async({cycle})=>{const f=await scout(target);const r=await fixer(target,f);const v=await verify(target);await log("fixer","cycle "+cycle+": fixed ["+r.fixed.join("; ")+"] tests="+v.tests);return{...r,tests:v.tests,todos:f.todos};}});
const wf=defineWorkflow({name:"night-shift-crew",steps:[inputStep(),toolStep("scout",scoutTool,{arguments:{cycle:"{{input.cycle}}"}}),toolStep("fixer",fixerTool,{arguments:{cycle:"{{input.cycle}}"}}),outputStep("final",{inputFrom:"nodes.fixer.content"})]});
const app=createOmega({providers:[],tools:[scoutTool,fixerTool]});
const runner=new AgentWorkflowRunner({runtime:app.runtime,agents:[],onEvent:async e=>{if(e.kind==="workflow.checkpointed"){await writeFile(ckptFile+".tmp",JSON.stringify(e.checkpoint));await rename(ckptFile+".tmp",ckptFile);}}});
const deadline=Date.parse(state.startedAt)+hours*3600*1000;
while(Date.now()<deadline){
  state.cycle++;
  const run=await runner.run(wf.workflow,{input:{cycle:state.cycle}});
  const out=run.output||{};
  state.fixed=[...new Set([...state.fixed,...(out.fixed||[])])];state.todos=out.todos||state.todos;state.tests=out.tests||state.tests;
  await writeFile(stateFile,JSON.stringify(state,null,2));
  await log("crew","cycle "+state.cycle+" workflow "+run.status+" checkpoint saved");
  const wait=Math.min(cycleMs,Math.max(0,deadline-Date.now()));
  if(wait>0){await log("crew","sleeping "+Math.round(wait/1000)+"s until next cycle");await new Promise(r=>setTimeout(r,wait));}
}
state.done=true;state.finishedAt=now();await writeFile(stateFile,JSON.stringify(state,null,2));
await morningReport(runsDir,state);
await log("crew","shift complete: "+state.cycle+" cycles, morning report written to runs/morning-report.md");
