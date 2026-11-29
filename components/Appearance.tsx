"use client";
import {useEffect,useState} from 'react';

/** Look = "premium" (refined layer, default) or "classic" (the original design). `?ui=classic|premium` switches it too. */
export function readLook(): "premium" | "classic" {
  try {
    const asked = new URLSearchParams(window.location.search).get('ui');
    if (asked === 'classic' || asked === 'premium') { localStorage.setItem('alfred-ui', asked); return asked; }
    return localStorage.getItem('alfred-ui') === 'classic' ? 'classic' : 'premium';
  } catch { return 'premium'; }
}
/** Runs before first paint (inline in <head>) so neither the theme nor the look flashes on load. */
export const earlyThemeScript = `try{var d=document.documentElement,q=new URLSearchParams(location.search).get('ui');d.dataset.theme=localStorage.getItem('alfred-theme')||'light';if(q==='classic'||q==='premium')localStorage.setItem('alfred-ui',q);d.dataset.ui=localStorage.getItem('alfred-ui')==='classic'?'classic':'premium'}catch(e){}`;

/** True while the premium look is active; follows the Settings switch live. */
export function usePremium(){
  const [premium,setPremium]=useState(true);
  useEffect(()=>{
    const root=document.documentElement;
    const sync=()=>setPremium(root.dataset.ui!=='classic');
    sync();
    const observer=new MutationObserver(sync);
    observer.observe(root,{attributes:true,attributeFilter:['data-ui']});
    return ()=>observer.disconnect();
  },[]);
  return premium;
}

export function ThemeInit(){useEffect(()=>{try{document.documentElement.dataset.theme=localStorage.getItem('alfred-theme')||'light';document.documentElement.dataset.ui=readLook()}catch{}},[]);return null}

function Switch({label,checked,onChange}:{label:string;checked:boolean;onChange:(next:boolean)=>void}){
  return <label className="theme-choice"><span>{label}</span><button role="switch" aria-checked={checked} aria-label={label} className="theme-switch" onClick={()=>onChange(!checked)}><span/></button></label>;
}

export function Appearance(){
  const [dark,setDark]=useState(false);
  const [premium,setPremium]=useState(true);
  useEffect(()=>{setDark(document.documentElement.dataset.theme==='dark');setPremium(document.documentElement.dataset.ui!=='classic');},[]);
  return <section className="appearance-options"><h3>Appearance</h3><p>Choose the look that feels comfortable to study in.</p>
    <Switch label="Dark theme" checked={dark} onChange={(next)=>{setDark(next);document.documentElement.dataset.theme=next?'dark':'light';try{localStorage.setItem('alfred-theme',next?'dark':'light')}catch{}}}/>
    <Switch label="Premium look" checked={premium} onChange={(next)=>{setPremium(next);document.documentElement.dataset.ui=next?'premium':'classic';try{localStorage.setItem('alfred-ui',next?'premium':'classic')}catch{}}}/>
    <small>{dark?'Dark':'Light'} theme · {premium?'premium':'classic'} look · saved on this device</small></section>;
}
