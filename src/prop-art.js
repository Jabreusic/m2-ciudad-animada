// M2 Extended 2D Handheld Prop Renderer (used by characters.js for both left and right hands).
// Renders crisp cartoon visuals for all sitcom/interactive objects with open/closed and powered states.

export function drawExtendedProp(h,prop,hand,opts={}){
 const {c,path,oval,line}=h;
 const ink='#201d31', cream='#fff4db', gold='#ffca53';
 const col=opts.color||null;
 const isOpen=opts.state==='open';
 const isOn=opts.powered===true;
 const t=opts.t??0;

 if(prop==='card'){
  c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.16);
  path('M-20 -12 H20 V12 H-20Z',col||'#2b78c7',ink,3);
  path('M-14 -4 H-4 V4 H-14Z',gold,ink,1.8);
  line([-14,7],[12,7],2.5,'#d9eeff');
  c.restore();return true;
 }
 if(prop==='backpack'){
  c.save();c.translate(hand[0]+2,hand[1]+20);
  path('M-10 -22 Q0 -34 10 -22',null,ink,4);
  path('M-24 -18 Q-24 -26 0 -26 Q24 -26 24 -18 V24 H-24Z',col||'#3b5b8a',ink,4);
  path('M-16 0 H16 V18 H-16Z','#294166',ink,2.8);
  if(isOpen)path('M-18 -18 H18 V-10 H-18Z','#162233',ink,2);
  else line([-16,-12],[16,-12],3,gold);
  c.restore();return true;
 }
 if(prop==='purse'){
  c.save();c.translate(hand[0]+2,hand[1]+16);
  path('M-12 -14 Q0 -32 12 -14',null,ink,4);
  path('M-22 -12 H22 L25 18 H-25Z',col||'#b34a6c',ink,3.8);
  path(isOpen?'M-20 -12 L0 -22 L20 -12Z':'M-22 -12 L0 2 L22 -12Z',col||'#c95c7f',ink,3);
  oval(0,2,4.5,4.5,gold,ink,2);
  c.restore();return true;
 }
 if(prop==='glassesProp'){
  c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.12);
  oval(-13,0,11,8,'rgba(170,230,255,.55)',col||ink,3.5);
  oval(13,0,11,8,'rgba(170,230,255,.55)',col||ink,3.5);
  line([-2,0],[2,0],3.5,col||ink);
  line([-24,-2],[-30,-10],3,col||ink);line([24,-2],[30,-10],3,col||ink);
  c.restore();return true;
 }
 if(prop==='capProp'){
  c.save();c.translate(hand[0]+6,hand[1]-2);c.rotate(.15);
  path('M-20 4 Q-20 -18 0 -18 Q18 -18 20 4Z',col||'#d94a3d',ink,3.5);
  path('M4 2 Q24 0 32 7 Q18 11 2 8Z',col||'#b53328',ink,3.2);
  oval(0,-18,4,3,gold,ink,1.8);
  c.restore();return true;
 }
 if(prop==='remote'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.25);
  path('M-9 -22 H9 V20 H-9Z',col||'#262d38',ink,3.5);
  oval(0,-15,3.5,3.5,isOn?'#ff4444':'#992a2a',ink,1.5);
  for(const by of [-6,1,8]){
   oval(-4,by,2,2,'#9aa8b8');oval(0,by,2,2,'#9aa8b8');oval(4,by,2,2,'#9aa8b8');
  }
  if(isOn)oval(0,-25,5,5,'rgba(255,90,90,.65)');
  c.restore();return true;
 }
 if(prop==='lamp'){
  c.save();c.translate(hand[0]+4,hand[1]-8);
  if(isOn)oval(0,-20,30,26,'rgba(255,235,140,.4)');
  path('M-12 16 H12 V22 H-12Z','#4a5360',ink,3);
  line([0,-6],[0,16],6,ink);line([0,-6],[0,16],3,'#c9b27a');
  path('M-18 -6 L-11 -28 H11 L18 -6Z',isOn?'#fff1a6':(col||'#e8c47a'),ink,3.5);
  c.restore();return true;
 }
 if(prop==='bucket'){
  c.save();c.translate(hand[0]+2,hand[1]+20);
  path('M-16 -14 Q0 -30 16 -14',null,ink,3.5);
  path('M-20 -12 H20 L15 24 H-15Z',col||'#3c8bc9',ink,3.8);
  oval(0,-12,20,5,isOpen?'#7ad4ff':'#2f70a3',ink,3);
  c.restore();return true;
 }
 if(prop==='towel'){
  c.save();c.translate(hand[0]+4,hand[1]+6);
  path('M-16 -14 H16 V24 H-16Z',col||'#e8f0f5',ink,3.5);
  line([-15,12],[15,12],4,'#66a8d9');line([-15,18],[15,18],2.5,'#66a8d9');
  c.restore();return true;
 }
 if(prop==='creditBook'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(-.12);
  if(isOpen){
   path('M-26 -20 H0 V18 H-26Z','#fffdf5',ink,3);
   path('M0 -20 H26 V18 H0Z','#fffdf5',ink,3);
   line([-20,-10],[-5,-10],2,'#6e8aa8');line([-20,-2],[-5,-2],2,'#6e8aa8');
   line([5,-10],[20,-10],2,'#d94a3d');line([5,-2],[20,-2],2,'#6e8aa8');
  }else{
   path('M-18 -22 H18 V20 H-18Z',col||'#2d6a8e',ink,3.8);
   path('M-18 -22 H-11 V20 H-18Z','#1e4861',ink,2.5);
   path('M-6 -12 H13 V-2 H-6Z',cream,ink,2);
   line([-3,-7],[10,-7],2,ink);
  }
  c.restore();return true;
 }
 if(prop==='pencil'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.55);
  path('M-4 -24 H4 V18 H-4Z',col||'#f2c138',ink,2.8);
  path('M-4 -24 L0 -36 L4 -24Z','#f2d4a7',ink,2.5);
  path('M-1.5 -32 L0 -36 L1.5 -32Z',ink,null);
  path('M-4 18 H4 V24 H-4Z','#f28ca0',ink,2.5);
  c.restore();return true;
 }
 if(prop==='shoppingBag'){
  c.save();c.translate(hand[0]+2,hand[1]+20);
  path('M-12 -18 Q-12 -30 -4 -18 M4 -18 Q12 -30 12 -18',null,ink,3.5);
  path('M-22 -16 H22 L26 24 Q0 30 -26 24Z',col||'#d94e4e',ink,3.8);
  if(isOpen){
   oval(-8,-18,8,7,'#52b858',ink,2.5);oval(7,-19,9,6,'#e8b85a',ink,2.5);
  }
  path('M-14 0 H14',null,cream,3.5);
  c.restore();return true;
 }
 if(prop==='can'){
  c.save();c.translate(hand[0]+5,hand[1]-4);
  path('M-10 -15 H10 V15 H-10Z',col||'#d93b3b',ink,3.2);
  oval(0,-15,10,3.5,'#cfd8e0',ink,2.5);
  if(isOpen)oval(3,-15,3,1.8,ink);
  path('M-9 -2 H9',null,cream,4);
  c.restore();return true;
 }
 if(prop==='bread'){
  c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.18);
  oval(0,0,24,13,col||'#d99b4e',ink,3.8);
  path('M-12 -8 L-6 6 M0 -10 L6 6 M10 -7 L15 5',null,'#a86c28',3);
  c.restore();return true;
 }
 if(prop==='cannedFood'){
  c.save();c.translate(hand[0]+5,hand[1]-4);
  path('M-12 -14 H12 V14 H-12Z',col||'#cc5a38',ink,3.2);
  oval(0,-14,12,4,'#cfd8e0',ink,2.5);
  path('M-11 -6 H11 V6 H-11Z',cream,ink,2);
  oval(0,0,5,4,'#e04838',ink,1.5);
  c.restore();return true;
 }
 if(prop==='waterJug'){
  c.save();c.translate(hand[0]+6,hand[1]+6);
  path('M-18 -14 Q-18 -24 0 -24 Q18 -24 18 -14 V24 Q0 28 -18 24Z',col||'rgba(92,184,232,.82)',ink,3.8);
  path('M-7 -34 H7 V-24 H-7Z','#7fd0f5',ink,3);
  if(!isOpen)path('M-8 -38 H8 V-33 H-8Z','#2468b0',ink,2.5);
  path('M-16 0 H16 V22 Q0 25 -16 22Z','rgba(165,228,255,.55)',null);
  c.restore();return true;
 }
 if(prop==='tray'){
  c.save();c.translate(hand[0]+4,hand[1]-6);
  oval(0,0,34,11,col||'#b8c2cc',ink,3.8);
  oval(0,-1,26,7,'#dce4ec',ink,1.8);
  c.restore();return true;
 }
 if(prop==='menu'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(-.1);
  if(isOpen){
   path('M-26 -22 H0 V20 H-26Z','#fff8eb',ink,3);
   path('M0 -22 H26 V20 H0Z','#fff8eb',ink,3);
   line([-20,-10],[-6,-10],2.5,'#7a2432');line([6,-10],[20,-10],2.5,'#7a2432');
   line([-20,0],[-6,0],2,'#888');line([6,0],[20,0],2,'#888');
  }else{
   path('M-18 -24 H18 V22 H-18Z',col||'#7a2432',ink,3.8);
   path('M-12 -16 H12 V14 H-12Z',null,gold,2.2);
   line([-6,-4],[6,-4],3,gold);line([-6,4],[6,4],2,gold);
  }
  c.restore();return true;
 }
 if(prop==='cutlery'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.15);
  line([-6,18],[-6,-12],5,ink);line([-6,18],[-6,-12],2.5,'#cfd8e0');
  line([-10,-12],[-10,-24],2.5,ink);line([-6,-12],[-6,-24],2.5,ink);line([-2,-12],[-2,-24],2.5,ink);
  line([8,18],[8,-22],5,ink);line([8,18],[8,-22],2.5,'#dce4ec');
  path('M8 -24 Q15 -14 11 -2 L8 -2Z','#dce4ec',ink,2);
  c.restore();return true;
 }
 if(prop==='pitcher'){
  c.save();c.translate(hand[0]+6,hand[1]-4);
  path('M-14 -18 H12 L16 20 H-16Z',col||'rgba(140,212,240,.82)',ink,3.5);
  path('M12 -12 Q24 -12 24 0 Q24 12 14 12',null,ink,3.8);
  path('M-14 0 H14 L15 18 H-15Z','rgba(255,214,90,.75)',null);
  c.restore();return true;
 }
 if(prop==='napkin'){
  c.save();c.translate(hand[0]+5,hand[1]-2);
  path('M-16 -14 L16 -14 L12 18 L-20 14Z',col||'#ffffff',ink,3);
  line([-12,6],[10,8],2,'#d0d8e0');
  c.restore();return true;
 }
 if(prop==='apron'){
  c.save();c.translate(hand[0]+4,hand[1]+10);
  path('M-8 -18 Q0 -28 8 -18',null,ink,3);
  path('M-12 -16 H12 L22 22 H-22Z',col||'#2d5e48',ink,3.5);
  path('M-10 4 H10 V14 H-10Z','#204535',ink,2);
  c.restore();return true;
 }
 if(prop==='receipt'){
  c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(.08);
  path('M-12 -22 H12 V20 L8 16 L4 20 L0 16 L-4 20 L-8 16 L-12 20Z',col||'#fffdf2',ink,2.8);
  line([-8,-14],[8,-14],2,ink);line([-8,-6],[6,-6],2,'#7c8a99');line([-8,2],[8,2],2,'#7c8a99');line([-8,10],[4,10],2.5,'#c93434');
  c.restore();return true;
 }
 if(prop==='posTerminal'){
  c.save();c.translate(hand[0]+6,hand[1]-4);c.rotate(-.12);
  path('M-14 -22 H14 V22 H-14Z',col||'#2b3442',ink,3.5);
  path('M-10 -17 H10 V-3 H-10Z',isOn?'#6df0b0':'#415061',ink,2);
  for(const by of [3,9,15]){oval(-6,by,2,2,'#cfd8e0');oval(0,by,2,2,'#cfd8e0');oval(6,by,2,2,'#cfd8e0');}
  c.restore();return true;
 }
 if(prop==='micStand'){
  c.save();c.translate(hand[0]+4,hand[1]);
  line([0,-48],[0,42],6,ink);line([0,-48],[0,42],3,'#586370');
  line([-16,46],[0,38],5,ink);line([16,46],[0,38],5,ink);
  oval(0,-54,9,10,'#cbd6e2',ink,3);
  c.restore();return true;
 }
 if(prop==='midiKeyboard'){
  c.save();c.translate(hand[0]+6,hand[1]-2);c.rotate(-.08);
  path('M-34 -12 H34 V14 H-34Z',col||'#232933',ink,3.5);
  path('M-30 -4 H30 V11 H-30Z','#ffffff',ink,2);
  for(let k=-24;k<=24;k+=8)line([k,-4],[k,11],1.5,ink);
  for(const bx of [-20,-12,4,12,20])path(`M${bx-2.5} -4 H${bx+2.5} V4 H${bx-2.5}Z`,ink,null);
  oval(-24,-8,2.5,2.5,isOn?'#4ef2a1':'#666');
  c.restore();return true;
 }
 if(prop==='cables'){
  c.save();c.translate(hand[0]+4,hand[1]+6);
  oval(0,0,18,14,null,ink,7);oval(0,0,18,14,null,col||'#2e3642',3.5);
  oval(3,3,15,11,null,ink,6);oval(3,3,15,11,null,'#d94e4e',3);
  line([14,8],[24,18],5,gold);
  c.restore();return true;
 }
 if(prop==='audioInterface'){
  c.save();c.translate(hand[0]+6,hand[1]-4);
  path('M-22 -12 H22 V12 H-22Z',col||'#b83232',ink,3.5);
  path('M-19 -9 H19 V9 H-19Z','#20252e',ink,2);
  oval(-10,0,5,5,'#8a96a3',ink,2);oval(2,0,4,4,'#cfd8e0',ink,1.8);oval(12,0,4,4,'#cfd8e0',ink,1.8);
  oval(-15,-5,2.2,2.2,isOn?'#4ef2a1':'#4a525c');
  c.restore();return true;
 }
 if(prop==='sheetMusic'){
  c.save();c.translate(hand[0]+8,hand[1]-8);c.rotate(.1);
  path('M-18 -24 H18 V20 H-18Z',col||'#fffbf0',ink,3.2);
  for(const sy of [-14,-10,-6,4,8,12])line([-13,sy],[13,sy],1.4,'#5a6675');
  oval(-6,-8,3.2,2.4,ink);line([-3,-8],[-3,-18],2,ink);
  oval(6,8,3.2,2.4,ink);line([9,8],[9,-2],2,ink);
  c.restore();return true;
 }
 if(prop==='instrumentCase'){
  c.save();c.translate(hand[0]+2,hand[1]+18);
  path('M-10 -24 Q0 -34 10 -24',null,ink,4);
  path('M-34 -18 Q-20 -24 0 -16 Q22 -24 34 -14 V16 Q20 26 0 18 Q-22 26 -34 16Z',col||'#2a262e',ink,4);
  if(isOpen)path('M-28 -10 Q0 -14 28 -8 V10 Q0 14 -28 10Z','#8f2436',ink,2);
  else{oval(-16,-16,3.5,3.5,gold,ink,1.5);oval(16,-14,3.5,3.5,gold,ink,1.5);}
  c.restore();return true;
 }
 if(prop==='thermometer'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.45);
  path('M-4 -24 H4 V18 Q0 24 -4 18Z',col||'#f0f5fa',ink,3);
  path('M-2.5 -10 H2.5 V4 H-2.5Z',isOn?'#7af0b8':'#9cb0c2',ink,1.5);
  oval(0,18,5,5,'#e04040',ink,2);
  c.restore();return true;
 }
 if(prop==='stethoscope'){
  c.save();c.translate(hand[0]+4,hand[1]+4);
  path('M-14 -18 Q-16 8 0 12 Q16 8 14 -18',null,ink,7);
  path('M-14 -18 Q-16 8 0 12 Q16 8 14 -18',null,col||'#2c4c6e',3.5);
  line([0,12],[0,26],5,ink);
  oval(0,28,8,8,'#cfd8e0',ink,3);
  c.restore();return true;
 }
 if(prop==='medicalChart'){
  c.save();c.translate(hand[0]+6,hand[1]-6);c.rotate(.08);
  if(isOpen){
   path('M-24 -22 H0 V20 H-24Z','#fffdf5',ink,3);
   path('M0 -22 H24 V20 H0Z','#fffdf5',ink,3);
   path('M-16 -12 H-8 V-4 H-16Z','#e04343',null);
   line([5,-10],[18,-10],2.2,ink);line([5,-2],[18,-2],2.2,ink);line([5,6],[14,6],2.2,ink);
  }else{
   path('M-18 -24 H18 V22 H-18Z',col||'#4a8cc7',ink,3.5);
   path('M-4 -10 H4 V6 H-4Z M-10 -4 H10 V0 H-10Z','#ffffff',null);
  }
  c.restore();return true;
 }
 if(prop==='barbell'){
  c.save();c.translate(hand[0]+4,hand[1]-4);
  line([-46,0],[46,0],7,ink);line([-44,0],[44,0],4,'#cfd8e0');
  path('M-42 -16 H-34 V16 H-42Z',col||'#2c323b',ink,3);
  path('M-34 -12 H-28 V12 H-34Z','#49525e',ink,2.5);
  path('M34 -16 H42 V16 H34Z',col||'#2c323b',ink,3);
  path('M28 -12 H34 V12 H28Z','#49525e',ink,2.5);
  c.restore();return true;
 }
 if(prop==='waterBottle'){
  c.save();c.translate(hand[0]+5,hand[1]-6);
  path('M-10 -10 H10 V20 H-10Z',col||'#3db8e0',ink,3.2);
  path('M-6 -20 H6 V-10 H-6Z','#7cd8f5',ink,2.8);
  if(!isOpen)path('M-7 -26 H7 V-20 H-7Z','#244c7a',ink,2.5);
  path('M-9 2 H9 V14 H-9Z','rgba(255,255,255,.35)',null);
  c.restore();return true;
 }
 if(prop==='trafficCone'){
  c.save();c.translate(hand[0]+4,hand[1]);
  path('M-20 18 H20 V24 H-20Z',col||'#f06824',ink,3.2);
  path('M-14 18 L-4 -24 H4 L14 18Z',col||'#f06824',ink,3.5);
  path('M-9 0 H9 L7 -8 H-7Z','#ffffff',ink,2);
  c.restore();return true;
 }
 if(prop==='cardboardBox'){
  c.save();c.translate(hand[0]+6,hand[1]-2);
  path('M-24 -18 H24 V20 H-24Z',col||'#bd8b54',ink,3.8);
  if(isOpen){
   path('M-24 -18 L-34 -30 H-4 L0 -18Z','#d4a66e',ink,3);
   path('M24 -18 L34 -30 H4 L0 -18Z','#d4a66e',ink,3);
  }else{
   line([-24,-4],[24,-4],3,ink);line([0,-18],[0,-4],4,'#e8d0a0');
  }
  c.restore();return true;
 }
 if(prop==='toolbox'){
  c.save();c.translate(hand[0]+2,hand[1]+16);
  path('M-12 -18 Q0 -30 12 -18',null,ink,4);
  path('M-26 -14 H26 V18 H-26Z',col||'#c93434',ink,3.8);
  line([-26,-2],[26,-2],3.2,ink);
  path('M-6 -6 H6 V2 H-6Z','#cfd8e0',ink,2);
  if(isOpen)path('M-26 -14 L-22 -28 H22 L26 -14Z','#e04848',ink,3);
  c.restore();return true;
 }
 return false;
}
