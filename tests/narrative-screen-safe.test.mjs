import test from 'node:test';
import assert from 'node:assert/strict';
import {narrativeScreenLayout} from '../src/sitcom.js';
import {screenSafeRect,overlaps} from '../src/screen-graphics.js';
test('Notification, chat, call, post and TV stay inside safe frame and never cover subtitles',()=>{
 for(const [w,h] of [[1920,1080],[1080,1920],[960,540],[540,960]])for(const letterbox of [0,h*.12])for(const type of ['notification','chat','call','post','tv']){
  const s=screenSafeRect(w,h,'auto',letterbox);
  for(const fraction of [0,.09,.20,.30]){
   const sub=fraction?{left:s.left,right:s.right,top:s.bottom-h*fraction,bottom:s.bottom}:null;
   const l=narrativeScreenLayout(w,h,type,sub,letterbox),b=l.bounds;
   assert.ok(l.scale>0&&b.left>=s.left-.001&&b.right<=s.right+.001&&b.top>=s.top-.001&&b.bottom<=s.bottom+.001,JSON.stringify({w,h,type,l,s}));
   if(sub)assert.ok(!overlaps(b,sub),JSON.stringify({w,h,type,l,sub}));
  }
 }
});
