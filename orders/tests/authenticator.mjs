// A software security key for tests. It produces the same bytes a browser would send.
import {createHash,generateKeyPairSync,randomBytes,sign} from 'node:crypto';
import {origin} from './harness.mjs';
const b64=bytes=>Buffer.from(bytes).toString('base64url');
const sha=bytes=>createHash('sha256').update(bytes).digest();
export function authenticator({site=origin,verified=true}={}){
  const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
  const id=randomBytes(32);
  let uses=0;
  const data=(flags,extra=Buffer.alloc(0))=>{
    const count=Buffer.alloc(4);count.writeUInt32BE(uses);
    return Buffer.concat([sha(new URL(site).hostname),Buffer.from([flags|(verified?4:0)]),count,extra]);
  };
  const client=(type,challenge)=>Buffer.from(JSON.stringify({type,challenge:b64(Buffer.from(challenge)),origin:site,crossOrigin:false}));
  return {
    id:b64(id),
    create(challenge,label='测试手机'){
      const length=Buffer.alloc(2);length.writeUInt16BE(id.length);
      return {id:b64(id),client:b64(client('webauthn.create',challenge)),label,algorithm:-7,
        authenticator:b64(data(0x41,Buffer.concat([Buffer.alloc(16),length,id,randomBytes(77)]))),
        publicKey:b64(publicKey.export({type:'spki',format:'der'}))};
    },
    get(challenge,{replay=false,tamper=false}={}){
      if(!replay){uses++;}
      const auth=data(1),c=client('webauthn.get',challenge);
      const signature=sign('sha256',Buffer.concat([auth,sha(c)]),privateKey);
      if(tamper){signature[signature.length-1]^=1;}
      return {id:b64(id),client:b64(c),authenticator:b64(auth),signature:b64(signature)};
    }
  };
}
