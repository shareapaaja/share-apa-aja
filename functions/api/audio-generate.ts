import { getElevenLabsVoiceById } from "../../src/categoryVoicePresets";
interface Env { ELEVENLABS_API_KEY?: string; }
interface SentenceDirection { sourceText:string; text:string; voice_direction?:string; deliveryStyle?:string; emotion?:string; speakingRate?:number; pitch?:string; }
interface UIScenePayload { sceneId:number; displayText?:string; text?:string; ttsText:string; tone?:"hook"|"warning"|"story"|"cta"; recommendedStability?:number; recommendedStyle?:number; role?:string; narrativeRole?:string; emotion?:string; voice_direction?:string; deliveryStyle?:string; speakingRate?:number; pitch?:string; voiceName?:string; voiceId?:string; fallbackCandidateId?:string; pauseAfterSec?:number; sentenceDirections?:SentenceDirection[]; }
function json(data:unknown,status=200):Response{return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});}
function cleanText(v:unknown,n:number):string{return typeof v==="string"?v.trim().slice(0,n):"";}
function safeDiff(a:string,b:string):string{let i=0;while(i<a.length&&i<b.length&&a.charCodeAt(i)===b.charCodeAt(i))i++;const code=(s:string)=>i<s.length?"U+"+s.charCodeAt(i).toString(16).toUpperCase().padStart(4,"0"):"END";return "diagnostic: expectedLength="+a.length+", actualLength="+b.length+", firstDiffIndex="+i+", expectedCode="+code(a)+", actualCode="+code(b);}
function buildSpeechText(scene:UIScenePayload):string{
 const directions=Array.isArray(scene.sentenceDirections)?scene.sentenceDirections:[];
 if(directions.length){
  const joined=directions.map(x=>x.text||"").join("");
  const source=directions.map(x=>x.sourceText||"").join("");
  if(joined!==scene.ttsText)throw new Error("Teks fonetik per kalimat tidak sama dengan ttsText scene "+scene.sceneId+". Audio dibatalkan. "+safeDiff(scene.ttsText,joined));
  if(scene.displayText&&source!==scene.displayText)throw new Error("Teks sumber per kalimat tidak sama dengan displayText scene "+scene.sceneId+". Audio dibatalkan agar naskah asli tetap aman. "+safeDiff(scene.displayText,source));
 }
 return scene.ttsText.trim();
}
type MappedVoiceSettings = { stability:number; profile:"hook"|"warning"|"story"|"cta"|"balanced" };
function clampUnit(value:number,fallback:number):number{return Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;}
function mapVoiceSettings(scene:UIScenePayload):MappedVoiceSettings{
 const role=(scene.role||scene.narrativeRole||"").toLowerCase();
 const tone=scene.tone||(role==="hook"?"hook":role==="problem"?"warning":role==="payoff"?"cta":role==="explanation"||role==="shift"?"story":"balanced");
 const presets:Record<string,{stability:number}>={
  hook:{stability:.30},
  warning:{stability:.34},
  story:{stability:.42},
  cta:{stability:.36},
  balanced:{stability:.38}
 };
 const preset=presets[tone]||presets.balanced;
 const stability=clampUnit(scene.recommendedStability??preset.stability,preset.stability);
 return {stability,profile:tone in presets?tone as MappedVoiceSettings["profile"]:"balanced"};
}
const V3_AUDIO_TAGS=new Set(["curious","suspenseful","whispers","sighs","laughs","excited","serious","calm","sad","angry","happily","clears throat"]);
function sanitizeV3AudioTags(text:string):string{
 let accepted=0;
 return text.replace(/\[([^\]]+)\]/g,(match,raw:string)=>{
  const tag=raw.trim().toLowerCase();
  if(!V3_AUDIO_TAGS.has(tag))return match;
  if(accepted>=2)return "";
  accepted+=1;
  return "["+tag+"]";
 });
}
function durationFromMp3(buffer:ArrayBuffer):number{
 const bytes=new Uint8Array(buffer);let offset=0;
 if(bytes.length>=10&&String.fromCharCode(...bytes.slice(0,3))==="ID3"){const size=((bytes[6]&127)<<21)|((bytes[7]&127)<<14)|((bytes[8]&127)<<7)|(bytes[9]&127);offset=10+size;}
 const mpeg1L3=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
 const mpeg2L3=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
 let frames=0,totalSamples=0,firstSampleRate=0;
 for(let i=offset;i+4<=bytes.length;){
  if(bytes[i]!==0xff||(bytes[i+1]&0xe0)!==0xe0){i++;continue;}
  const version=(bytes[i+1]>>3)&3,layer=(bytes[i+1]>>1)&3,bitrateIndex=(bytes[i+2]>>4)&15,sampleIndex=(bytes[i+2]>>2)&3,padding=(bytes[i+2]>>1)&1;
  if(version===1||layer!==1||bitrateIndex===0||bitrateIndex===15||sampleIndex===3){i++;continue;}
  const base=[44100,48000,32000][sampleIndex],sampleRate=version===3?base:version===2?base/2:base/4;
  const bitrate=(version===3?mpeg1L3:mpeg2L3)[bitrateIndex];const frameLength=Math.floor((version===3?144000:72000)*bitrate/sampleRate)+padding;
  if(frameLength<24||i+frameLength>bytes.length){i++;continue;}
  frames++;totalSamples+=version===3?1152:576;if(!firstSampleRate)firstSampleRate=sampleRate;i+=frameLength;
 }
 if(!frames||!firstSampleRate)throw new Error("Durasi MP3 tidak dapat dibaca dari frame audio.");
 return Number((totalSamples/firstSampleRate).toFixed(3));
}
function measureMp3Duration(buffer:ArrayBuffer):{duration:number;method:"mp3-frame-scan"|"bitrate-estimate"}{
 try{return {duration:durationFromMp3(buffer),method:"mp3-frame-scan"};}
 catch{return {duration:Number((buffer.byteLength*8/128000).toFixed(3)),method:"bitrate-estimate"};}
}
function encodeBase64(buffer:ArrayBuffer):string{const bytes=new Uint8Array(buffer);let binary="";const chunkSize=0x8000;for(let i=0;i<bytes.length;i+=chunkSize)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+chunkSize,bytes.length)));return btoa(binary);}
function extractError(payload:string):string{try{const data=JSON.parse(payload);return cleanText(data?.detail?.message||data?.detail||data?.message||data?.error,payload.length?500:120)||payload.slice(0,500);}catch{return payload.slice(0,500);}}
function isCommunityVoiceAccessDenied(status:number,rawErrorBody:string):boolean{
 if(status===401||status===429||status>=500)return false;
 if(status!==400&&status!==402&&status!==403)return false;
 const body=rawErrorBody.toLowerCase();
 return body.includes("voice_not_found")||body.includes("library_voice")||body.includes("paid_plan_required")||body.includes("not permitted to use this voice")||body.includes("subscription")||body.includes("voice is not available");
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 const origin=request.headers.get("Origin");if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(!env.ELEVENLABS_API_KEY)return json({error:"Secret ELEVENLABS_API_KEY belum dipasang pada Cloudflare Pages Preview."},503);
 let body:any;try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400);}
 const scenes:UIScenePayload[]=Array.isArray(body?.scenes)?body.scenes:[];
 if(scenes.length!==1)return json({error:"Step 3B menerima tepat satu scene per permintaan."},400);
 const scene=scenes[0];
 if(!Number.isInteger(scene.sceneId)||typeof scene.displayText!=="string"||!scene.displayText.trim()||typeof scene.ttsText!=="string"||!scene.ttsText.trim()||scene.ttsText.length>1800)return json({error:"Scene tidak memiliki displayText/ttsText valid atau melebihi 1.800 karakter."},400);
 if(!Array.isArray(scene.sentenceDirections)||!scene.sentenceDirections.length)return json({error:"Arahan fonetik per kalimat tidak tersedia. Jalankan ulang Step 3A sebelum membuat audio."},400);
 const selectedVoice=typeof scene.voiceId==="string"?getElevenLabsVoiceById(scene.voiceId):undefined;
 if(!selectedVoice)return json({error:"Voice ID tidak dikenal atau tidak termasuk preset ElevenLabs Share Apa Aja."},400);
 try{
  const speechText=buildSpeechText(scene);
  if(!speechText)throw new Error("Teks TTS kosong.");
  const pauseAfterSec=Math.max(0,Math.min(3,Number.isFinite(Number(scene.pauseAfterSec))?Number(scene.pauseAfterSec):0));
  const mapped=mapVoiceSettings(scene);
  const finalSpeechText=sanitizeV3AudioTags(speechText);
  const ttsUrl=(voiceId:string)=>"https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(voiceId)+"?output_format=mp3_44100_128";
  const ttsHeaders={"content-type":"application/json","xi-api-key":env.ELEVENLABS_API_KEY};
  const ttsBody=JSON.stringify({text:finalSpeechText,model_id:"eleven_v3",voice_settings:{stability:mapped.stability},apply_text_normalization:"auto"});
  let activeVoiceId=selectedVoice.voiceId;
  let activeVoiceName=selectedVoice.voiceName;
  let usedFallbackVoice=false;
  let response=await fetch(ttsUrl(activeVoiceId),{method:"POST",headers:ttsHeaders,body:ttsBody});
  if(!response.ok){
   const rawErrorBody=await response.text();
   if(isCommunityVoiceAccessDenied(response.status,rawErrorBody)&&typeof selectedVoice.fallbackCandidateId==="string"&&selectedVoice.fallbackCandidateId!==activeVoiceId){
    // Verify the candidate against this account before any retry. This costs no TTS credits.
    const verify=await fetch("https://api.elevenlabs.io/v1/voices/"+encodeURIComponent(selectedVoice.fallbackCandidateId),{method:"GET",headers:{"xi-api-key":env.ELEVENLABS_API_KEY}});
    let verifiedVoice:any=null;
    if(verify.ok){try{verifiedVoice=await verify.json();}catch{verifiedVoice=null;}}
    if(verify.ok&&verifiedVoice?.voice_id===selectedVoice.fallbackCandidateId&&String(verifiedVoice?.category||"").toLowerCase()==="premade"){
     const retry=await fetch(ttsUrl(selectedVoice.fallbackCandidateId),{method:"POST",headers:ttsHeaders,body:ttsBody});
     if(retry.ok){response=retry;activeVoiceId=selectedVoice.fallbackCandidateId;activeVoiceName=cleanText(verifiedVoice?.name,120)||"Premade Voice (fallback)";usedFallbackVoice=true;}
     else {const retryDetail=extractError(await retry.text());throw new Error("Voice utama ditolak dan suara cadangan terverifikasi juga gagal (HTTP "+retry.status+"): "+retryDetail);}
    }else{
     throw new Error("Akses Community Voice ditolak, tetapi suara cadangan belum terbukti tersedia sebagai Premade Voice pada akun ini. Tidak ada penggantian suara otomatis.");
    }
   }else{
    const detail=extractError(rawErrorBody);
    throw new Error("ElevenLabs TTS gagal pada Scene "+scene.sceneId+" (HTTP "+response.status+"): "+detail);
   }
  }
  const audioBuffer=await response.arrayBuffer();if(!audioBuffer.byteLength)throw new Error("ElevenLabs mengembalikan audio kosong untuk Scene "+scene.sceneId+".");
  const durationMeasurement=measureMp3Duration(audioBuffer);
  const audioDurationSec=durationMeasurement.duration;
  // Eleven v3 does not support SSML break tags; pauseAfterSec remains timeline metadata.
  const sceneDurationSec=audioDurationSec;
  const base64=encodeBase64(audioBuffer);
  return json({scenes:[{sceneId:scene.sceneId,audioDataUrl:"data:audio/mpeg;base64,"+base64,audioMimeType:"audio/mpeg",audioDurationSec,durationMethod:durationMeasurement.method,pauseAfterSec,sceneDurationSec,voiceId:activeVoiceId,voiceName:activeVoiceName,usedFallbackVoice,fallbackReason:usedFallbackVoice?"Akses Community Voice ditolak; suara cadangan Premade telah diverifikasi pada akun ini.":undefined,appliedVoiceSettings:{stability:mapped.stability,profile:mapped.profile}}],totalAudioDurationSec:audioDurationSec,totalTimelineDurationSec:sceneDurationSec,model:"eleven_v3",voiceId:activeVoiceId,voiceName:usedFallbackVoice?"Premade Voice (fallback)":selectedVoice.voiceName,usedFallbackVoice,fallbackReason:usedFallbackVoice?"Akses Community Voice ditolak; suara cadangan Premade telah diverifikasi pada akun ini.":undefined,api:"ElevenLabs Text-to-Speech API",audioFormat:"audio/mpeg",generationMode:"one-scene-per-request",performanceDirection:"eleven-v3-audio-tags-and-stability"});
 }catch(error){return json({error:error instanceof Error?error.message:"ElevenLabs TTS gagal menghasilkan audio."},502);}
};
