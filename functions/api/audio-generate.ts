import { getElevenLabsVoiceById } from "../../src/categoryVoicePresets";
interface Env { ELEVENLABS_API_KEY?: string; }
interface SentenceDirection { sourceText:string; text:string; voice_direction?:string; deliveryStyle?:string; emotion?:string; speakingRate?:number; pitch?:string; }
interface UIScenePayload { sceneId:number; displayText?:string; text?:string; ttsText:string; role?:string; narrativeRole?:string; emotion?:string; voice_direction?:string; deliveryStyle?:string; speakingRate?:number; pitch?:string; voiceName?:string; voiceId?:string; pauseAfterSec?:number; sentenceDirections?:SentenceDirection[]; }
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
function tagsForDirection(direction:{voice_direction?:string;deliveryStyle?:string;emotion?:string;pitch?:string}):string[]{
 const hints=[direction.emotion,direction.deliveryStyle,direction.voice_direction].filter(Boolean).join(" ").toLowerCase();
 const tags:string[]=[];
 const emotion=(direction.emotion||"").toLowerCase();
 if(/curious|curiosity|penasaran|inquisitive/.test(emotion)||/curious|investigative|mystery|suspense/.test(hints))tags.push("curious");
 else if(/tense|nervous|anxious|tegang/.test(emotion)||/tense|nervous|urgent/.test(hints))tags.push("nervous");
 else if(/excited|enthusiastic|energetic|emphatic|passionate|semangat|tegas/.test(emotion+" "+hints))tags.push("excited");
 else if(/sarcastic|satirical|sarkastik|satir/.test(hints))tags.push("sarcastic");
 else if(/playful|playfully|jenaka|playful/.test(hints))tags.push("mischievously");
 if(/whisper|bisik/.test(hints))tags.push("whispers");
 else if(/shout|berteriak/.test(hints))tags.push("shouts");
 else if(/soft|gentle|calm|relaxed|tenang|lembut|reassuring/.test(hints))tags.push("softly");
 const pitch=(direction.pitch||"").toLowerCase();
 if(pitch==="low")tags.push("low, resonant voice");
 else if(pitch==="slightly-high")tags.push("bright, slightly higher-pitched voice");
 return [...new Set(tags)].slice(0,3);
}
function buildTaggedSpeechText(scene:UIScenePayload):{text:string;appliedTags:string[];expressive:boolean}{
 const directions=Array.isArray(scene.sentenceDirections)?scene.sentenceDirections:[];
 if(!directions.length){
  const tags=tagsForDirection({voice_direction:scene.voice_direction,deliveryStyle:scene.deliveryStyle,emotion:scene.emotion,pitch:scene.pitch});
  return {text:(tags.length?"["+tags.join("] [")+"] ":"")+buildSpeechText(scene),appliedTags:tags,expressive:tags.length>0};
 }
 const applied:string[]=[];
 const text=directions.map(direction=>{
  const tags=tagsForDirection(direction);
  for(const tag of tags)if(!applied.includes(tag))applied.push(tag);
  return (tags.length?"["+tags.join("] [")+"] ":"")+(direction.text||"");
 }).join("").trim();
 return {text,appliedTags:applied,expressive:applied.length>0};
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
function encodeBase64(buffer:ArrayBuffer):string{const bytes=new Uint8Array(buffer);let binary="";const chunkSize=0x8000;for(let i=0;i<bytes.length;i+=chunkSize)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(i+chunkSize,bytes.length)));return btoa(binary);}
function extractError(payload:string):string{try{const data=JSON.parse(payload);return cleanText(data?.detail?.message||data?.detail||data?.message||data?.error,payload.length?500:120)||payload.slice(0,500);}catch{return payload.slice(0,500);}}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 const origin=request.headers.get("Origin");if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(!env.ELEVENLABS_API_KEY)return json({error:"Secret ELEVENLABS_API_KEY belum dipasang pada Cloudflare Pages Preview."},503);
 let body:any;try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400);}
 const scenes:UIScenePayload[]=Array.isArray(body?.scenes)?body.scenes:[];
 if(scenes.length!==1)return json({error:"Step 3B menerima tepat satu scene per permintaan."},400);
 const scene=scenes[0];
 if(!Number.isInteger(scene.sceneId)||typeof scene.ttsText!=="string"||!scene.ttsText.trim()||scene.ttsText.length>1800)return json({error:"Scene tidak memiliki ttsText valid atau melebihi 1.800 karakter."},400);
 const selectedVoice=typeof scene.voiceId==="string"?getElevenLabsVoiceById(scene.voiceId):undefined;
 if(!selectedVoice)return json({error:"Voice ID tidak dikenal atau tidak termasuk preset ElevenLabs Share Apa Aja."},400);
 try{
  buildSpeechText(scene); // Run strict source/phonetic integrity checks before adding non-spoken audio tags.
  const tagged=buildTaggedSpeechText(scene);
  const taggedText=tagged.text;
  if(!taggedText.trim())throw new Error("Teks bertag untuk TTS kosong.");
  const rate=Math.max(.85,Math.min(1.15,Number(scene.speakingRate)||1));
  const response=await fetch("https://api.elevenlabs.io/v1/text-to-speech/"+encodeURIComponent(selectedVoice.voiceId)+"?output_format=mp3_44100_128",{
   method:"POST",headers:{"content-type":"application/json","xi-api-key":env.ELEVENLABS_API_KEY},
   body:JSON.stringify({text:taggedText,model_id:"eleven_v3",voice_settings:{stability:tagged.expressive?.38:.5,similarity_boost:.75,style:tagged.expressive?.25:.1,use_speaker_boost:true,speed:rate},apply_text_normalization:"auto"})
  });
  if(!response.ok){const detail=extractError(await response.text());throw new Error("ElevenLabs TTS gagal pada Scene "+scene.sceneId+" (HTTP "+response.status+"): "+detail);}
  const audioBuffer=await response.arrayBuffer();if(!audioBuffer.byteLength)throw new Error("ElevenLabs mengembalikan audio kosong untuk Scene "+scene.sceneId+".");
  const audioDurationSec=durationFromMp3(audioBuffer);
  const pauseAfterSec=Math.max(.2,Math.min(1.2,Number(scene.pauseAfterSec)||.45));
  const sceneDurationSec=Number((audioDurationSec+pauseAfterSec).toFixed(3));
  const base64=encodeBase64(audioBuffer);
  return json({scenes:[{sceneId:scene.sceneId,audioDataUrl:"data:audio/mpeg;base64,"+base64,audioMimeType:"audio/mpeg",audioDurationSec,pauseAfterSec,sceneDurationSec,appliedAudioTags:tagged.appliedTags}],totalAudioDurationSec:audioDurationSec,totalTimelineDurationSec:sceneDurationSec,model:"eleven_v3",voiceId:selectedVoice.voiceId,voiceName:selectedVoice.voiceName,api:"ElevenLabs Text-to-Speech API",audioFormat:"audio/mpeg",generationMode:"one-scene-per-request",performanceDirection:"sentence-level-audio-tags"});
 }catch(error){return json({error:error instanceof Error?error.message:"ElevenLabs TTS gagal menghasilkan audio."},502);}
};
