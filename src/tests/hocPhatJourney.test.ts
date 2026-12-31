/// <reference types="node" />
import { it } from 'vitest'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

it('30 bài nhập vai khớp lộ trình, đủ nhánh và có thể chơi lại', () => {
 const source=(f:string)=> readFileSync('public/hoc-phat/'+f+'.js','utf8')
 const data: Record<string,string>={}
 const store={getItem:(k:string)=>data[k],setItem:(k:string,v:string)=>data[k]=v}
 const api = new Function('localStorage',source('guide-data')+'\nconst esc=String,textHref=id=>"#/test/"+id,canonCodeLabel=String,progressBar=()=>"";\n'+source('journey').replace('return {page,click,promo,entry};','return {page,click,promo,entry,rows,choose,guideSteps};')+';return sutraJourney')(store)
assert.deepEqual(api.rows.map((r:string[])=>r[0]),api.guideSteps.map((s:{id:string})=>s.id))
assert.equal(api.rows.length,30)
for(const r of api.rows){
  assert.equal(r.length,15)
  const id=r[0]
  assert(api.entry(id).includes('?bai='+id))
  for(const a of [0,1]) for(const b of [0,1]){
    api.choose(id,'reset',0)
    assert(api.page(id).includes(r[3]))
    api.choose(id,'look',a)
    assert(api.page(id).includes(r[5+2*a]))
    api.choose(id,'answer',b)
    const end=api.page(id)
    assert(end.includes(r[11+b])&&end.includes(r[13])&&end.includes('#/test/'+id))
    api.choose(id,'revise',0)
    assert(api.page(id).includes(r[8]))
    api.choose(id,'answer',1-b)
    assert(api.page(id).includes(r[12-b]))
  }
}
assert(api.promo().includes('30/30'))
assert(api.page().includes('30 / 30'))
assert(api.page('unknown').includes('Một thời Đức Phật'))
})
