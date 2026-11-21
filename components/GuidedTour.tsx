"use client";
import {useEffect,useRef,useState} from "react";
import {usePathname,useRouter} from "next/navigation";
import {RetroComputer} from "./landing/RetroComputer";
import "./guided-tour.css";

const steps=[
 {path:"/",target:"#start-learning",title:"A little tour with Alfred.",text:"I’m your curious study companion. Explain an idea to me, find what needs another look, and try again. Let’s find your way around."},
 {path:"/studio",target:".question-card, .intro",title:"Teach it in your own words.",text:"Start a question in Study Studio. Choose an answer when choices are available, then explain how you got there. Check what I understood before confirming."},
 {path:"/studio",target:".studio-mascot",title:"Talk it through.",text:"You can type or use the microphone. Hold Ctrl + Shift + Z to dictate; double-tap Z while holding Ctrl + Shift for hands-free mode. Your transcript stays editable."},
 {path:"/learn",target:".learning-heading",title:"See the connections.",text:"Learning Journey brings together your concept map, progress and review dates. Hover or select a concept to explore its connections."},
 {path:"/notebook",target:".notebook-page-content",title:"Every mistake has a place.",text:"One notebook keeps your saved reasoning and feedback together. Open it to compare My original thinking with Reflect & revisit. Switch to Page reader whenever you like."},
 {path:"/materials",target:".materials-heading",title:"Bring your own material.",text:"Upload notes, readings or a PDF, then choose Practice with Alfred. I can prepare questions and feedback grounded in that material. Your files stay saved in this browser."},
 {path:"/teacher",target:".workspace-header nav",title:"Learn with a classroom.",text:"Create or join a classroom to share learning progress. Teachers see progress summaries, not your private explanations."},
 {path:"/studio",target:".workspace-tools",title:"Make Alfred feel like you.",text:"Settings holds appearance, sounds, the music disc and cursor options. The information button opens About Alfred. You’re ready—take it one idea at a time."}
];
export function TourButton(){return <button type="button" className="alfred-tour-link" onClick={()=>window.dispatchEvent(new Event("alfred-tour-start"))}>Take a guided tour</button>}
export function GuidedTour(){
 const router=useRouter(),path=usePathname();
 const [index,setIndex]=useState<number|null>(null),[box,setBox]=useState<{top:number;left:number;width:number;height:number}|null>(null);
 const panel=useRef<HTMLElement>(null),origin=useRef("/"),trigger=useRef<HTMLElement|null>(null);
 const step=index===null?null:steps[index];
 const finish=()=>{setIndex(null);setBox(null);router.push(origin.current);setTimeout(()=>{if(trigger.current?.isConnected)trigger.current.focus();else document.querySelector<HTMLElement>(".alfred-tour-link")?.focus()},300)};
 useEffect(()=>{const start=()=>{origin.current=window.location.pathname;trigger.current=document.activeElement as HTMLElement;setIndex(0);router.push("/")};window.addEventListener("alfred-tour-start",start);return()=>window.removeEventListener("alfred-tour-start",start)},[router]);
 useEffect(()=>{
  if(!step)return;setBox(null);panel.current?.focus({preventScroll:true});
  if(path!==step.path){router.push(step.path);return}
  let target:HTMLElement|null=null,scrolled=false;
  const locate=()=>{target=step.target.split(",").map(selector=>document.querySelector<HTMLElement>(selector.trim())).find(Boolean)||null;if(!target)return;
   if(!scrolled){target.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});scrolled=true}
   const r=target.getBoundingClientRect();setBox({top:Math.max(8,r.top-6),left:Math.max(8,r.left-6),width:Math.min(r.width+12,innerWidth-16),height:Math.min(r.height+12,innerHeight*.48)});
  };
  locate();const timer=setInterval(locate,250);window.addEventListener("resize",locate);window.addEventListener("scroll",locate,true);
  return()=>{clearInterval(timer);window.removeEventListener("resize",locate);window.removeEventListener("scroll",locate,true)};
 },[step,path,router]);
 if(!step||index===null)return null;
 return <div className="alfred-tour-layer">
  {box&&<div className="alfred-tour-highlight" aria-hidden="true" style={box}/>}
  <aside ref={panel} tabIndex={-1} role="dialog" aria-labelledby="alfred-tour-title" aria-describedby="alfred-tour-description" className="alfred-tour-panel" onKeyDown={event=>{
   if(event.key==="Escape"){event.preventDefault();finish()}
   if(event.key==="Tab"){const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));const first=buttons[0],last=buttons.at(-1);if(event.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){event.preventDefault();last?.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}}
  }}>
   <div className="alfred-tour-top"><span>ALFRED’S GUIDED TOUR · {index+1} / {steps.length}</span><button onClick={finish} aria-label="Skip tour">Skip</button></div>
   <div className="alfred-tour-mascot"><RetroComputer sound={false} faceOnly/></div>
   <div key={index} className="alfred-tour-copy"><h2 id="alfred-tour-title">{step.title}</h2><p id="alfred-tour-description">{step.text}</p></div>
   <div className="alfred-tour-progress" aria-hidden="true"><span style={{width:((index+1)/steps.length*100)+"%"}}/></div>
   <div className="alfred-tour-actions"><button disabled={index===0} onClick={()=>setIndex(index-1)}>Back</button><button className="primary-button" onClick={()=>index===steps.length-1?finish():setIndex(index+1)}>{index===steps.length-1?"Finish tour":"Next"}</button></div>
  </aside>
 </div>
}
