import { GEMINI_PREBUILT_VOICES } from "../../src/categoryVoicePresets";
interface Env { GEMINI_API_KEY?: string; }
interface SentenceDirection {
 sourceText: string; text: string; voice_direction?: string; deliveryStyle?: string; emotion?: string;
 speakingRate?: number; pitch?: string;
}
interface UIScenePayload {
 sceneId:number; displayText?:string; text?:string; ttsText:string; role?:string; narrativeRole?:string;
 emotion?:string; voice_direction?:string; deliveryStyle?:string; speakingRate?:number; pitch?:string;
 voiceName?:string; pauseAfterSec?:number; sentenceDirections?:SentenceDirection[];
}
function json(data:unknown,status=200):Response{return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});}
function cleanText(v:unknown,n:number):string{return typeof v==="string"?v.trim().slice(0,n):"";}
function safeDiff(a:string,b:string):string{
 let i=0;while(i<a.length&&i<b.length&&a.charCodeAt(i)===b.charCodeAt(i))i++;
 const code=(s:string)=>i<s.length?"U+"+s.charCodeAt(i).toString(16).toUpperCase().padStart(4,"0"):"END";
 return "diagnostic: expectedLength="+a.length+", actualLength="+b.length+", firstDiffIndex="+i+", expectedCode="+code(a)+", actualCode="+code(b);
}
function durationFromWav(buffer:ArrayBuffer):number{
 const view=new DataView(buffer);
 if(buffer.byteLength<44||view.getUint32(0,false)!==0x52494646||view.getUint32(8,false)!==0x57415645)throw new Error("Respons TTS bukan WAV RIFF yang valid.");
 let offset=12,byteRate=0,dataBytes=0;
 while(offset+8<=buffer.byteLength){const id=view.getUint32(offset,false),size=view.getUint32(offset+4,true),start=offset+8;if(start+size>buffer.byteLength)throw new Error("Chunk WAV terpotong.");if(id===0x666d7420&&size>=16)byteRate=view.getUint32(start+8,true);else if(id===0x64617461)dataBytes=size;offset=start+size+(size%2);}
 if(!byteRate||!dataBytes)throw new Error("Header WAV tidak memiliki byte rate atau data chunk.");
 return Number((dataBytes/byteRate).toFixed(3));
}
function sentenceStyle(scene:UIScenePayload,item:SentenceDirection):string{
 const rate=Math.max(.85,Math.min(1.15,Number(item.speakingRate??scene.speakingRate)||1));
 const pace=rate>=1.05?"speaking slightly faster with energetic momentum":rate<=.95?"speaking slowly and deliberately":"speaking at a natural conversational pace";
 const pitch=(item.pitch||scene.pitch||"natural").toLowerCase();
 const pitchCue=pitch==="low"?"Speak in a grounded, deeper, and resonant chest voice, conveying authority, calm, or seriousness.":pitch==="slightly-high"?"Speak with a brighter, lifted, and energetic inflection, conveying curiosity, enthusiasm, or lightness.":"Speak in a balanced, conversational, and authentic everyday vocal register.";
 return [cleanText(item.voice_direction,700),cleanText(item.deliveryStyle,240),item.emotion?"Emotion: "+cleanText(item.emotion,40):"",pace,pitchCue,"Speak natural Indonesian. Read only the supplied TTS transcript verbatim. Respect punctuation and inline pause tags."].filter(Boolean).join(". ").slice(0,1400);
}
function buildParts(scene:UIScenePayload):Array<Record<string,unknown>>{
 const ttsText=scene.ttsText;
 const directions=Array.isArray(scene.sentenceDirections)?scene.sentenceDirections:[];
 if(directions.length){
  const joinedTts=directions.map(x=>x.text||"").join("");
  const joinedSource=directions.map(x=>x.sourceText||"").join("");
  if(joinedTts!==ttsText)throw new Error("Teks fonetik per kalimat tidak sama dengan ttsText scene "+scene.sceneId+". Audio dibatalkan. "+safeDiff(ttsText,joinedTts));
  if(scene.displayText&&joinedSource!==scene.displayText)throw new Error("Teks sumber per kalimat tidak sama dengan displayText scene "+scene.sceneId+". Audio dibatalkan agar naskah asli tetap aman. "+safeDiff(scene.displayText,joinedSource));
  return directions.map(item=>({text:item.text,speechMetadata:{style:sentenceStyle(scene,item)}}));
 }
 return [{text:ttsText,speechMetadata:{style:[cleanText(scene.voice_direction,700),cleanText(scene.deliveryStyle,240),"Emotion: "+cleanText(scene.emotion,40),"Speak natural Indonesian; read only the supplied transcript verbatim."].filter(Boolean).join(". ")}}];
}
function extractAudio(payload:any):{data:string;mimeType:string}|null{
 const parts=payload?.candidates?.[0]?.content?.parts;
 if(Array.isArray(parts)){for(const part of parts){const data=part?.inlineData?.data;if(typeof data==="string")return {data,mimeType:part.inlineData.mimeType||"audio/wav"};}}
 return null;
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 const origin=request.headers.get("Origin");if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(!env.GEMINI_API_KEY)return json({error:"Secret GEMINI_API_KEY belum dipasang pada Cloudflare Pages Preview."},503);
 let body:any;try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400);}
 const scenes:UIScenePayload[]=Array.isArray(body?.scenes)?body.scenes:[];
 if(scenes.length!==1)return json({error:"Step 3B saat ini menerima tepat satu scene per permintaan."},400);
 const scene=scenes[0];
 const requestedVoice=cleanText(scene.voiceName,50)||"Charon";
 const voiceName=(GEMINI_PREBUILT_VOICES as readonly string[]).includes(requestedVoice)?requestedVoice:"Charon";
 if(!Number.isInteger(scene.sceneId)||typeof scene.ttsText!=="string"||!scene.ttsText.trim()||scene.ttsText.length>1800)return json({error:"Scene tidak memiliki ttsText valid atau melebihi 1.800 karakter."},400);
 try{
  const parts=buildParts(scene);
  const response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-tts:generateContent",{
   method:"POST",headers:{"content-type":"application/json","x-goog-api-key":env.GEMINI_API_KEY!},
   body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:{responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName}}}}})
  });
  if(!response.ok){const detail=(await response.text()).slice(0,700);throw new Error("Gemini TTS gagal pada scene "+scene.sceneId+" (HTTP "+response.status+"): "+detail);}
  const payload:any=await response.json(),audio=extractAudio(payload);
  if(!audio)throw new Error("Gemini tidak mengembalikan inline audio untuk scene "+scene.sceneId+".");
  if(!audio.mimeType.toLowerCase().includes("wav"))throw new Error("Format audio tidak didukung untuk pengukuran durasi: "+audio.mimeType);
  const binary=atob(audio.data),bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  const audioDurationSec=durationFromWav(bytes.buffer);
  const pauseAfterSec=Math.max(.2,Math.min(1.2,Number(scene.pauseAfterSec)||.45));
  const sceneDurationSec=Number((audioDurationSec+pauseAfterSec).toFixed(3));
  return json({scenes:[{sceneId:scene.sceneId,audioDataUrl:"data:audio/wav;base64,"+audio.data,audioMimeType:audio.mimeType,audioDurationSec,pauseAfterSec,sceneDurationSec}],totalAudioDurationSec:audioDurationSec,totalTimelineDurationSec:sceneDurationSec,model:"gemini-3.8-flash-tts",api:"Gemini GenerateContent API",audioFormat:"audio/wav",generationMode:"one-scene-per-request"});
 }catch(error){return json({error:error instanceof Error?error.message:"Gemini TTS gagal menghasilkan audio."},502);}
};
