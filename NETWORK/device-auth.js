const encoder = new TextEncoder();
const canonical = value => JSON.stringify(value, Object.keys(value).sort());
const bytesToHex = bytes => [...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,"0")).join("");
export async function createDeviceIdentity(cryptoImpl=globalThis.crypto) {
  if (!cryptoImpl?.subtle || !cryptoImpl?.getRandomValues) throw new Error("Web Crypto is required");
  const pair=await cryptoImpl.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
  const publicJwk=await cryptoImpl.subtle.exportKey("jwk",pair.publicKey);
  const fingerprint=await cryptoImpl.subtle.digest("SHA-256",encoder.encode(JSON.stringify({crv:publicJwk.crv,kty:publicJwk.kty,x:publicJwk.x,y:publicJwk.y})));
  return Object.freeze({deviceId:bytesToHex(fingerprint),publicJwk,privateKey:pair.privateKey});
}
export async function signDeviceChallenge(privateKey, challenge, cryptoImpl=globalThis.crypto) {
  if(typeof challenge!=="string"||challenge.length<16||challenge.length>256) throw new TypeError("challenge must be 16-256 characters");
  const signature=await cryptoImpl.subtle.sign({name:"ECDSA",hash:"SHA-256"},privateKey,encoder.encode(challenge));
  return bytesToHex(signature);
}
export class DeviceAuthenticator {
  constructor({trustedKeys={},quota={tasks:30,bytes:8*1024*1024,windowMs:60_000},cryptoImpl=globalThis.crypto}={}) {
    this.crypto=cryptoImpl; this.trustedKeys=new Map(Object.entries(trustedKeys)); this.quota=quota;
    this.authenticated=new Set(); this.usage=new Map(); this.challenges=new Map();
  }
  issueChallenge(deviceId) {
    if(!this.trustedKeys.has(deviceId)) throw new Error("device is not in the trusted registry");
    const bytes=this.crypto.getRandomValues(new Uint8Array(32));
    const challenge=bytesToHex(bytes); this.challenges.set(deviceId,{challenge,expiresAt:Date.now()+60_000});
    return challenge;
  }
  async verifyProof(deviceId, challenge, signatureHex) {
    const pending=this.challenges.get(deviceId); this.challenges.delete(deviceId);
    if(!pending||pending.challenge!==challenge||pending.expiresAt<Date.now()) return false;
    const jwk=this.trustedKeys.get(deviceId);
    try {
      const key=await this.crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
      const signature=Uint8Array.from(signatureHex.match(/.{1,2}/g)||[],x=>parseInt(x,16));
      const valid=await this.crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,signature,encoder.encode(challenge));
      if(valid)this.authenticated.add(deviceId);
      return valid;
    } catch { return false; }
  }
  isAuthenticated(deviceId){return this.authenticated.has(deviceId);}
  revoke(deviceId){this.authenticated.delete(deviceId);this.usage.delete(deviceId);this.challenges.delete(deviceId);}
  consumeQuota(deviceId,{tasks=1,bytes=0}={}) {
    if(!this.isAuthenticated(deviceId)) throw new Error("device is not authenticated");
    const now=Date.now(); let entry=this.usage.get(deviceId);
    if(!entry||now-entry.startedAt>=this.quota.windowMs) entry={startedAt:now,tasks:0,bytes:0};
    if(entry.tasks+tasks>this.quota.tasks||entry.bytes+bytes>this.quota.bytes) throw new Error("device quota exceeded");
    entry.tasks+=tasks;entry.bytes+=bytes;this.usage.set(deviceId,entry);return true;
  }
}
