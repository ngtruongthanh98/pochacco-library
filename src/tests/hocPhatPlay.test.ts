/// <reference types="node" />
import { it } from 'vitest'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

it('trò chơi Học Phật: đáp án, ôn câu sai, các nhánh truyện và ghép thẻ', () => {
  const source = (f: string) => readFileSync('public/hoc-phat/'+f+'.js','utf8')
  const storage: Record<string,string> = {}
  
  const api=new Function('localStorage',source('lesson-data')+'\n'+source('patthana-data')+'\nconst esc=String,ptHref=x=>"#/24-duyen?bai="+x,dhammaHref=(a,b)=>"#/"+a+"?bai="+b;\n'+source('play').replace('return {page,click};','return {page,click,act,state:()=>game,bank,link,library};')+';return phatPlay')({getItem:(k:string)=>storage[k],setItem:(k:string,v:string)=>storage[k]=v});
  const run=(a:string,v?:string|number)=>{api.act(a,v);let html=api.page();assert(!html.includes('undefined'));return html};
  assert.equal(api.bank.length,21);for(let q of api.bank)assert(api.link(q[0]).includes('href'));
  assert.equal(api.library().length,36);
  for(let t of ['base','mind','pt','all']){
   run('quiz',t);
   for(let i=0;i<5;i++){let g=api.state();assert.equal(new Set(g.qs[i].slice(2,5)).size,3);run('answer',g.options.indexOf(i===2?1:0));run('next')}
   assert.equal(api.state().score,4);run('retry');assert.equal(api.state().qs.length,1);run('answer',api.state().options.indexOf(0));run('next');run('again');assert.equal(api.state().qs.length,5);
  }
  for(let s of [0,1])for(let n=0;n<8;n++){run('story',s);for(let i=0;i<3;i++){run('answer',(n>>i)&1);run('next')}assert(api.state().finished);run('again');assert.equal(api.state().i,0)}
  for(let n=0;n<30;n++){run('pairs');run('left',0);run('right',1);for(let i=0;i<5;i++){run('left',i);run('right',i)}run('next');assert.equal(api.state().score,4);assert(api.state().finished);run('again')}
  
})
