// Adapted from SceneSense notch cues.
// Short local synth cues: no downloaded audio or network requests.
let context:AudioContext|undefined,lastDone=0;
export type SoundKind='start'|'end'|'done'|'tap'|'correct'|'hint'|'celebrate'|'timer';
export function voiceSound(kind:SoundKind){
 try{
  const group=kind==='tap'?'buttons':'notch';
  const enabled=()=>{try{return localStorage.getItem(`alfred-sound-${group}`)!=='false'}catch{return true}};
  if(!enabled())return;

  if(kind==='done'){if(Date.now()-lastDone<700)return;lastDone=Date.now();}
  context??=new AudioContext();const audio=context;
  void audio.resume().then(()=>{
   if(!enabled())return;
 
   const at=audio.currentTime;
   const notes=kind==='tap'?[[250,180,0,.045]]:kind==='start'?[[520,780,0,.075]]:kind==='end'?[[420,300,0,.045]]
     :kind==='correct'?[[784,784,0,.12],[1047,1047,.09,.22]]                                   // G5 → C6: "that's right"
     :kind==='hint'?[[988,988,0,.28]]                                                           // a single soft bell
     :kind==='celebrate'?[[523,523,0,.12],[659,659,.08,.12],[784,784,.16,.14],[1047,1047,.26,.32]] // C-E-G-C arpeggio
     :kind==='timer'?[[880,880,0,.35],[880,880,.45,.35],[1175,1175,.9,.6]]                        // gentle end-of-session bells
     :[[660,660,0,.09],[880,880,.10,.12],[1100,1100,.23,.18]];
   for(const [from,to,delay,duration] of notes){
    const oscillator=audio.createOscillator(),gain=audio.createGain();oscillator.type='sine';
    oscillator.frequency.setValueAtTime(from,at+delay);oscillator.frequency.exponentialRampToValueAtTime(to,at+delay+duration);
    gain.gain.setValueAtTime(.0001,at+delay);gain.gain.exponentialRampToValueAtTime((kind==='done'||kind==='tap'?.30:kind==='correct'||kind==='hint'||kind==='celebrate'||kind==='timer'?.18:.44),at+delay+.006);gain.gain.exponentialRampToValueAtTime(.0001,at+delay+duration);
    oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(at+delay);oscillator.stop(at+delay+duration+.01);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
   }
  }).catch(()=>{});
 }catch{/* Sound must never interrupt dictation. */}
}

