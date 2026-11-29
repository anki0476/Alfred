"use client";
import {useState} from "react";
import {Sparkles,NotebookPen,BookOpen,Settings2,X} from "lucide-react";
import {GeneralSettings} from "./GeneralSettings";
import {Appearance} from "./Appearance";
import {PomodoroTimer} from "./PomodoroTimer";
import {HeaderTodo} from "./HeaderTodo";
import {AlfredMark} from "./AlfredMark";
export function WorkspaceHeader({active,onSettings,onStudio}:{active:string;onSettings?:()=>void;onStudio?:()=>void}) {
 const [settings,setSettings]=useState(false);
 const links=[['/studio','Study studio',Sparkles],['/notebook','Mistake notebook',NotebookPen],['/materials','Study material',BookOpen]] as const;
 return <><a className="skip-link" href="#main-content">Skip to main content</a><header className="workspace-header"><a className="brand" href="/" aria-label="Alfred home">
          <span className="brand-mark" aria-hidden="true"><AlfredMark/></span>
          <span>
            <span translate="no">alfred</span><span className="brand-period">.</span>
          </span>
        </a><nav aria-label="Study navigation">{links.map(([href,label,Icon])=><a key={href} href={href} className={`nav-item ${active===href?'active':''}`} aria-current={active===href?'page':undefined} onClick={href==='/studio'&&onStudio?e=>{e.preventDefault();onStudio()}:undefined}><Icon size={19}/>{label}</a>)}</nav><div className="workspace-tools"><HeaderTodo/><PomodoroTimer/><a href="/about" className="workspace-settings workspace-settings-icon" aria-label="About Alfred" title="About Alfred" style={{textDecoration:"none",fontFamily:"Georgia, serif",fontSize:22}}>i</a><button className="workspace-settings workspace-settings-icon" aria-label="Open settings" title="Settings" onClick={onSettings||(()=>setSettings(true))}><Settings2 size={20}/></button></div></header>{settings&&<dialog open aria-label="Settings" className="shared-settings-panel" onKeyDown={e=>{if(e.key==='Escape')setSettings(false)}}><button autoFocus className="text-button" aria-label="Close settings" onClick={()=>setSettings(false)}><X size={20}/></button><h2>Settings</h2><GeneralSettings/><Appearance/></dialog>}</>;
}

