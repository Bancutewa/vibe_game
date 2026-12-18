'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {create}=require('../dist/arena-core.js');

test('wide side camera keeps an accessible portrait field and stops on hit-stop',async()=>{
  global.window={};
  const {frameSideCamera}=await import('../dist/arena-scene.js');
  const s=create(0,{advanced:true}), p=s.player, track={};
  const wide=frameSideCamera(track,s,16/9);
  assert.equal(wide.span,17.8);
  assert(wide.half*2>30);
  const portrait=frameSideCamera({},s,320/620);
  assert(Math.abs(portrait.half*2-14.5)<1e-9);
  const originalX=track.x, originalY=track.y;
  p.x+=3;p.vx=6;p.y=3.8;
  frameSideCamera(track,s,16/9);
  assert.equal(track.x,originalX,'no drift during hit-stop');
  assert.equal(track.y,originalY);
  s.clock+=1/60;
  frameSideCamera(track,s,16/9);
  assert(track.x>originalX&&track.x<p.x+3,'camera starts following without snapping');
  assert(track.y>originalY);
  const leftTrack={};p.x=s.bounds.left;frameSideCamera(leftTrack,s,16/9,true);
  const rightTrack={};p.x=s.bounds.right;frameSideCamera(rightTrack,s,16/9,true);
  assert(Math.abs(leftTrack.x-wide.half-(s.bounds.left-3.1))<1e-9);
  assert(Math.abs(rightTrack.x+wide.half-(s.bounds.right+3.1))<1e-9);
});
