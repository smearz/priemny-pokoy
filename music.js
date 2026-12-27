'use strict';
// An original chamber waltz in three sections. Each row is one bar:
// bass, three keyboard voices, then a short phrase in eighth notes.
// A dash continues the preceding note. A dot leaves the space open.
window.createClinicMusic = function (ctx, destination, settings) {
  const verse = [
    [36,51,55,62, 67,'-',72,74,75,'-'],
    [35,50,55,59, 74,'-','-',71,67,'.'],
    [34,51,55,60, 63,67,70,'-',72,'-'],
    [33,51,55,60, 67,'-','-','.','.',65],
    [29,48,55,56, 68,'-',72,75,79,'-'],
    [34,50,56,60, 77,'-',74,'-',68,70],
    [39,50,55,58, 67,'-','-',65,63,'-'],
    [38,48,53,56, '.','.',65,68,72,'-'],
    [31,47,53,56, 71,'-',67,'.',65,'-'],
    [36,51,55,62, 63,'-',62,63,67,'-'],
    [32,48,55,58, 72,'-','-',70,67,'.'],
    [39,50,55,58, 65,67,70,'-',62,'-'],
    [29,48,51,56, 63,'-',65,67,68,'-'],
    [38,48,53,56, 72,'-',68,'.',65,63],
    [31,47,53,57, 62,'-','-',59,62,'-'],
    [36,51,55,60, 60,'-','-','-','.','.']
  ];
  const bridge = [
    [39,50,55,58, '.','.',67,70,74,75],
    [38,50,53,58, 77,'-','-',74,70,'.'],
    [36,51,55,58, 75,'-',74,70,67,'-'],
    [31,50,55,59, 62,'-','-','.','.',67],
    [32,48,55,58, 63,67,70,'-',72,75],
    [34,50,56,60, 74,'-',68,'-',65,'.'],
    [39,50,55,58, 67,'-',70,74,79,'-'],
    [28,50,55,58, 76,'-','-','.','.',72],
    [29,48,51,56, 75,'-',72,68,67,'-'],
    [36,51,55,60, 63,'.',67,'.',72,'-'],
    [26,48,53,56, 68,'-','-',65,62,'-'],
    [31,47,53,56, 59,'-','.','.',62,65],
    [36,51,55,62, 67,'-',63,62,60,'-'],
    [32,48,51,55, '.','.',63,67,70,'-'],
    [38,48,53,56, 68,'-',65,'-',62,'-'],
    [31,47,53,55, 59,'-','-','.','.',62]
  ];
  const reprise = verse.map((bar,i) => {
    if (i===15) return [31,47,53,56,62,'-','-','.','.','.'];
    if (i%4===3) return bar;
    return [...bar.slice(0,4),'.','.','.','.','.','.'];
  });
  const score=[...verse,...bridge,...reprise];
  const beat=60/settings.tempo, length=3*beat;
  const level=ctx.createGain(), tune=ctx.createGain(), delay=ctx.createDelay(), room=ctx.createGain();
  level.gain.value=0;
  level.connect(destination);
  tune.connect(level);
  delay.delayTime.value=beat*.76;
  room.gain.value=.14;
  level.connect(delay);delay.connect(room);room.connect(destination);

  // The keyboard has a short tine transient, with a rounder sustained voice.
  const wave = levels => ctx.createPeriodicWave(new Float32Array(levels.length),Float32Array.from(levels));
  const piano=wave([0,1,.25,.14,.026,.043,.012]);
  const reed=wave([0,1,.055,.23,.012,.048,.01,.015]);
  const bass=wave([0,1,.42,.14,.075,.015]);
  function note(bus, timbre, midi, when, seconds, strength, attack, tail){
    const v=ctx.createOscillator(), envelope=ctx.createGain();
    v.setPeriodicWave(timbre);
    v.frequency.value=440*2**((midi-69)/12);
    const peak=when+attack, release=when+seconds, end=release+tail;
    envelope.gain.setValueAtTime(0,when);
    envelope.gain.linearRampToValueAtTime(strength,peak);
    envelope.gain.exponentialRampToValueAtTime(strength*(timbre===reed ? .75 : .22),release);
    envelope.gain.exponentialRampToValueAtTime(.00005,end);
    v.connect(envelope);envelope.connect(bus);
    v.start(when);v.stop(end+.01);
    v.onended=()=>{v.disconnect();envelope.disconnect();};
  }
  function bar(index, start){
    const [root,lo,mid,hi,...phrase]=score[index];
    const sparse=index>=32;
    note(level,bass,root,start,beat*1.72,.126,.024,.33);
    if(index%4===2)note(level,bass,root+7,start+beat*2.52,beat*.33,.064,.022,.14);
    if(sparse || index%4===1){
      [lo,mid,hi,mid,lo].forEach((key,j)=>{
        note(level,piano,key,start+(j+1)*beat/2,beat*.78,j===2 ? .067 : .048,.012,.37);
      });
    }else{
      [1,2].forEach(n=>{
        [lo,mid,hi].forEach((key,j)=>{
          note(level,piano,key,start+beat*n+.012*j,beat*(n===1 ? .85 : .56),n===1 ? .057 : .037,.014,.32);
        });
      });
    }
    phrase.forEach((key,i)=>{
      if(typeof key!=='number')return;
      let units=1;
      while(phrase[i+units]==='-')units++;
      const when=start+i*beat/2+(i%2 ? .022 : 0);
      const soft=index>=16&&index<32;
      note(tune,soft?reed:piano,key,when,(units-.16)*beat/2,
        (soft ? .076 : .117)*(i%2 ? .82 : 1),soft ? .069 : .014,soft ? .17 : .32);
      if(!soft)note(tune,piano,key+12,when,.072,.013,.008,.085);
    });
  }
  let timer=null, next=0, index=0;
  function schedule(){
    const now=ctx.currentTime;
    if(next<now)next=now+.04;
    while(next<now+.35){
      bar(index,next);index=(index+1)%score.length;next+=length;
    }
  }
  function set(enabled,screen,paused){
    const target=enabled?(paused?settings.pause:settings[screen]??settings.normal):0;
    level.gain.setTargetAtTime(target,ctx.currentTime,enabled ? .24 : .045);
    tune.gain.setTargetAtTime(screen==='operation'?settings.leadAtTable:1,ctx.currentTime,.32);
    if(enabled&&timer===null){
      schedule();timer=setInterval(schedule,140);
    }else if(!enabled&&timer!==null){
      clearInterval(timer);timer=null;
    }
  }
  return {set};
};
