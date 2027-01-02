import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { createDeviceIdentity, signDeviceChallenge, DeviceAuthenticator } from "../NETWORK/device-auth.js";
import { SecureTaskScheduler } from "../NETWORK/task-scheduler.js";
const cryptoImpl=globalThis.crypto??webcrypto;
async function trustedSetup(){
  const identity=await createDeviceIdentity(cryptoImpl);
  const exported=await cryptoImpl.subtle.exportKey("jwk",await cryptoImpl.subtle.importKey("jwk",identity.publicJwk,{name:"ECDSA",namedCurve:"P-256"},true,["verify"]));
  const auth=new DeviceAuthenticator({trustedKeys:{[identity.deviceId]:exported},cryptoImpl});
  const challenge=auth.issueChallenge(identity.deviceId);
  const proof=await signDeviceChallenge(identity.privateKey,challenge,cryptoImpl);
  assert.equal(await auth.verifyProof(identity.deviceId,challenge,proof),true);
  return {identity,auth};
}
test("challenge-response authenticates only a pinned public key",async()=>{
  const {identity,auth}=await trustedSetup();assert.equal(auth.isAuthenticated(identity.deviceId),true);
});
test("challenge is single-use and rejects replay",async()=>{
  const {identity,auth}=await trustedSetup();
  const challenge=auth.issueChallenge(identity.deviceId);
  const proof=await signDeviceChallenge(identity.privateKey,challenge,cryptoImpl);
  assert.equal(await auth.verifyProof(identity.deviceId,challenge,proof),true);
  assert.equal(await auth.verifyProof(identity.deviceId,challenge,proof),false);
});
test("quota enforces task and byte budgets",async()=>{
  const {identity,auth}=await trustedSetup();
  const limited=new DeviceAuthenticator({trustedKeys:{[identity.deviceId]:identity.publicJwk},quota:{tasks:1,bytes:8,windowMs:60_000},cryptoImpl});
  const challenge=limited.issueChallenge(identity.deviceId),proof=await signDeviceChallenge(identity.privateKey,challenge,cryptoImpl);
  await limited.verifyProof(identity.deviceId,challenge,proof);
  limited.consumeQuota(identity.deviceId,{tasks:1,bytes:8});
  assert.throws(()=>limited.consumeQuota(identity.deviceId,{tasks:1,bytes:1}),/quota exceeded/);
});
test("scheduler requires consent, authenticated peer, and an open channel",async()=>{
  const {identity,auth}=await trustedSetup();const scheduler=new SecureTaskScheduler({authenticator:auth,consent:false});
  const channel={readyState:"open",send(){}};
  assert.throws(()=>scheduler.addPeer({deviceId:identity.deviceId,channel}),/consent/);
  scheduler.setConsent(true);scheduler.addPeer({deviceId:identity.deviceId,channel});
  assert.throws(()=>scheduler.dispatchTensorTask({id:"x",op:"add",a:new Float32Array([1]),b:new Float32Array([2]),prompt:"private"}),/forbidden/);
  assert.equal(scheduler.dispatchTensorTask({id:"t1",op:"add",a:new Float32Array([1]),b:new Float32Array([2])}).deviceId,identity.deviceId);
});
test("scheduler rejects object/string payloads and no-peer dispatch",async()=>{
  const {identity,auth}=await trustedSetup();const scheduler=new SecureTaskScheduler({authenticator:auth,consent:true});
  assert.throws(()=>scheduler.dispatchTensorTask({id:"x",op:"add",a:[1],b:[2]}),/Float32Array/);
  assert.throws(()=>scheduler.dispatchTensorTask({id:"x",op:"add",a:new Float32Array([1]),b:new Float32Array([2])}),/no authenticated peers/);
});
