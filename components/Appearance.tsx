"use client";
import {useEffect} from 'react';
import {ThemeProvider, useTheme} from 'next-themes';
import {SwitchMode} from './switch-mode';

/** Premium is always enabled, even for browsers with an older classic preference. */
export function readLook(): "premium" { return 'premium'; }
/** Runs before first paint (inline in <head>) so neither the theme nor the look flashes on load. */
export const earlyThemeScript = `document.documentElement.dataset.ui='premium';try{document.documentElement.dataset.theme=localStorage.getItem('alfred-theme')==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}`;

/** Shared compatibility hook for components that use the premium styling. */
export function usePremium(){ return true; }

export function ThemeInit(){useEffect(()=>{try{document.documentElement.dataset.theme=localStorage.getItem('alfred-theme')||'light';document.documentElement.dataset.ui=readLook()}catch{}},[]);return null}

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
