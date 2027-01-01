import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coach} from '../../src/services/storyCoach.ts';
test('coach extracts copy and recommends missing topics without inventing amounts',()=>{
  const story='Students need books for their classroom. Our budget will buy 60 books.';
  const advice=coach('Classroom books',story);
  assert.ok(advice.summary&&story.includes(advice.summary));
  assert.ok(advice.tags.includes('books'));
  assert.equal(advice.missing.length,2);
  assert.equal(coach('',story+' We will deliver in one month. We will share receipts and updates.').missing.length,0);
});
test('coach suppresses suggestions with contact details and handles blank drafts',()=>{
  assert.equal(coach('','').missing.length,4);
  for(const s of ['Contact user@example.test for information','Call 98765 43210 to contribute']){
    const result=coach('',s);
    assert.ok(result.privateInfo);
    assert.equal(result.summary,'');
    assert.deepEqual(result.tags,[]);
  }
});

import {relevance,affinity} from '../../src/services/discovery.ts';
test('directory handles typos, location and related interests',()=>{
  const c={title:'Reading room',category:'Education',location:'Hyderabad',tags:['books']};
  assert.ok(relevance(c,'readign hyderbad'));
  assert.ok(relevance(c,'reading')>relevance(c,'readign'));
  assert.equal(relevance(c,'music'),0);
  assert.equal(affinity(c,{category:'Education',tags:['books']}),4);
});

import {recommendationScores} from '../../src/services/discovery.ts';
test('local interest profiles boost related stories and highlight questionable claims',()=>{
  const rows=['school library','library books','trees'].map((title,i)=>({title,id:String(i)}));
  const scores=recommendationScores(rows,[rows[0]]);
  assert.ok(scores.get('1')>scores.get('2'));
  assert.equal(scores.get('0'),0);
  assert.ok(coach('Campaign','Guaranteed profit for backers').warning);
});
