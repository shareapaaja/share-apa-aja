interface Env { GEMINI_API_KEY?: string; GEMINI_TTS_ENABLED?: string }
function json(data:unknown,status=200):Response{return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}})}
function durationFromWav(buffer:ArrayBuffer):number{
 const v=new DataView(buffer); if(buffer.byteLength<44||v.getUint32(0,false)!==0x52494646||v.getUint32(8,false)!==0x57415645)throw new Error("Respons TTS bukan WAV RIFF yang valid.");
 let offset=12,byteRate=0,dataBytes=0;
 while(offset+8<=buffer.byteLength){const id=v.getUint32(offset,false),size=v.getUint32(offset+4,true);const start=offset+8;if(start+size>buffer.byteLength)throw new Error("Chunk WAV terpotong.");if(id===0x666d7420&&size>=16)byteRate=v.getUint32(start+8,true);if(id===0x64617461)dataBytes=size;offset=start+size+(size%2);}
 if(!byteRate||!dataBytes)throw new Error("Header WAV tidak memiliki byte rate atau data chunk.");
 return Number((dataBytes/byteRate).toFixed(3));
}
async function mapLimit<T,R>(items:T[],limit:number,fn:(item:T,index:number)=>Promise<R>):Promise<R[]>{const out:R[]=new Array(items.length);let next=0;const workers=Array.from({length:Math.min(limit,items.length)},async()=>{while(true){const i=next++;if(i>=items.length)return;out[i]=await fn(items[i],i)}});await Promise.all(workers);return out}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
 const origin=request.headers.get("Origin");if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(env.GEMINI_TTS_ENABLED!=="true")return json({error:"Gemini TTS belum diaktifkan. Perlu persetujuan biaya terlebih dahulu sebelum proses ini dapat digunakan."},503);
 if(!env.GEMINI_API_KEY)return json({error:"Secret GEMINI_API_KEY belum dipasang pada Cloudflare Pages Preview. Tidak ada audio yang dibuat."},503);
 let body:any;try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400)}
 const scenes=Array.isArray(body?.scenes)?body.scenes:[];
 if(!scenes.length||scenes.length>80)return json({error:"Jumlah scene harus antara 1 sampai 80."},400);
 if(scenes.some((s:any)=>!Number.isInteger(s.sceneId)||typeof s.ttsText!=="string"||!s.ttsText.trim()||s.ttsText.length>1800))return json({error:"Ada scene tanpa teks valid atau teks melebihi 1.800 karakter."},400);
 try{
 const rendered=await mapLimit(scenes,2,async(scene:any)=>{
 const style=[String(scene.voice_direction||"Speak in a natural, conversational Indonesian narration tone."),"Emotion: "+String(scene.emotion||"calm"),"Additional delivery style: "+String(scene.deliveryStyle||"natural Indonesian narration"),"Speaking pace: "+(Number(scene.speakingRate)>=1.03?"Slightly brisk and energetic":Number(scene.speakingRate)<=0.96?"Measured, deliberate, and slightly slower":"Natural conversational pace"),"Pitch: "+String(scene.pitch||"natural"),"Pronounce Indonesian naturally. Follow punctuation pauses. Do not read these instructions aloud. Preserve the supplied script words exactly; do not add, omit, or paraphrase."].join(" ");
 const response=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{method:"POST",headers:{"content-type":"application/json","x-goog-api-key":env.GEMINI_API_KEY!},body:JSON.stringify({model:"gemini-3.8-flash-tts",input:[{type:"user_input",content:[{type:"text",text:scene.ttsText,annotations:[{type:"speech_metadata",style}]}]}],response_format:{type:"audio"},generation_config:{speech_config:[{voice:"Kore"}]}})});
 if(!response.ok){const detail=(await response.text()).slice(0,500);throw new Error("Gemini TTS gagal pada scene "+scene.sceneId+" (HTTP "+response.status+"): "+detail);}
 const payload:any=await response.json();const audioBase64=payload?.output_audio?.data;if(typeof audioBase64!=="string"||!audioBase64)throw new Error("Gemini tidak mengembalikan audio untuk scene "+scene.sceneId+".");
 const binary=atob(audioBase64);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 const audioDurationSec=durationFromWav(bytes.buffer);return {sceneId:scene.sceneId,audioDataUrl:"data:audio/wav;base64,"+audioBase64,audioDurationSec,sceneDurationSec:Number((audioDurationSec+0.35).toFixed(3))};
 });
 return json({scenes:rendered,totalAudioDurationSec:Number(rendered.reduce((a:any,s:any)=>a+s.audioDurationSec,0).toFixed(3)),totalTimelineDurationSec:Number(rendered.reduce((a:any,s:any)=>a+s.sceneDurationSec,0).toFixed(3)),model:"gemini-3.8-flash-tts",audioFormat:"audio/wav"});
 }catch(e){return json({error:e instanceof Error?e.message:"Gemini TTS gagal menghasilkan audio."},502)}
};
