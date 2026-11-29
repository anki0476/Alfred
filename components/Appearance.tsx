"use client";
import {useEffect} from 'react';
import {ThemeProvider, useTheme} from 'next-themes';
import {SwitchMode} from './switch-mode';

/** Premium is always enabled, even for browsers with an older classic preference. */
export function readLook(): "premium" { return 'premium'; }
/** Runs before first paint (inline in <head>) so neither the theme nor the look flashes on load. */
export const earlyThemeScript = `document.documentElement.dataset.ui='premium';try{document.documentElement.dataset.theme=localStorage.getItem('alfred-theme')==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}try{var m=document.querySelector('meta[name=theme-color]');if(m)m.content=document.documentElement.dataset.theme==='dark'?'#151923':'#f7f8fb'}catch(e){}`;

/** Shared compatibility hook for components that use the premium styling. */
export function usePremium(){ return true; }

/** The browser's UI colour (address bar on phones) matches the page, whichever control changes the theme. */
function syncThemeColor(){const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',document.documentElement.dataset.theme==='dark'?'#151923':'#f7f8fb');}
export function ThemeInit(){useEffect(()=>{try{document.documentElement.dataset.theme=localStorage.getItem('alfred-theme')||'light';document.documentElement.dataset.ui=readLook()}catch{}syncThemeColor();const watch=new MutationObserver(syncThemeColor);watch.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});return()=>watch.disconnect();},[]);return null}

function AppearanceOptions(){
  const {resolvedTheme}=useTheme();
  const dark=resolvedTheme==='dark';
  return <section className="appearance-options"><h3>Appearance</h3><p>Choose the look that feels comfortable to study in.</p>
    <div className="theme-choice"><span>Dark theme</span><SwitchMode width={96} height={48}/></div>
    <small>{dark?'Dark':'Light'} theme · saved on this device</small></section>;
}

export function Appearance(){
  return <ThemeProvider attribute="data-theme" storageKey="alfred-theme" defaultTheme="light" enableSystem={false} enableColorScheme={false}><AppearanceOptions/></ThemeProvider>;
}
