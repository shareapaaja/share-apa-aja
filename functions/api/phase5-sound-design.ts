interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> };
}
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const SFX = {
  soft_whoosh: "Whoosh", short_whoosh: "Short Whoosh", impact_hit: "Impact Hit",
  soft_click: "Click", pop: "Pop", footsteps: "Footsteps", rain: "Rain",
  wind: "Wind", thunder: "Thunder", birds: "Birds", crowd_ambience: "Crowd Ambience",
  room_tone: "Room Tone", water_splash: "Water Splash", paper_rustle: "Paper Rustle",
  heartbeat: "Heartbeat", riser: "Riser", reverse_cymbal: "Reverse Cymbal"
} as const;
const BGM = {
  cinematic_ambient: "Cinematic Ambient", inspirational_piano: "Inspirational Piano",
  orchestral_cinematic: "Orchestral Cinematic", suspense_drone: "Suspense Drone",
  tension_pulse: "Tension Pulse", lo_fi: "Lo-fi", acoustic_guitar: "Acoustic Guitar",
  corporate_ambient: "Corporate Ambient", electronic_beat: "Electronic Beat",
  upbeat_pop: "Upbeat Pop", documentary_ambient: "Documentary Ambient",
  nature_ambient: "Nature Ambient", minimal_piano: "Minimal Piano"
} as const;
const VFX = {
  film_grain: "Film Grain", vignette: "Vignette", light_leak: "Light Leak",
  lens_flare: "Lens Flare", glow: "Glow", motion_blur: "Motion Blur",
  gaussian_blur: "Blur", glitch: "Glitch", chromatic_aberration: "Chromatic Aberration",
  dust_particles: "Dust / Particles", smoke_overlay: "Smoke Overlay",
  color_grade_warm: "Warm Color Grade", color_grade_cool: "Cool Color Grade",
  fade_in: "Fade In", fade_out: "Fade Out"
} as const;
type Scene = { sceneId: number; displayText: string; audioDurationSec: number; emotion?: string };
type Shot = { shotId: string; sceneId: number; startSec: number; endSec: number; durationSec: number; composition?: string; lighting?: string; cameraMovement?: string };
function json(data: unknown, status=200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store", "x-content-type-options":"nosniff" } });
}
function parseObject(raw: string): any {
  try { return JSON.parse(raw); } catch {}
  const start=raw.indexOf("{"); if(start<0) throw new Error("Gemma tidak mengembalikan objek JSON.");
  let depth=0, quoted=false, escaped=false;
  for(let i=start;i<raw.length;i++){const c=raw[i];if(quoted){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')quoted=false;continue;}if(c==='"')quoted=true;else if(c==="{")depth++;else if(c==="}"&&--depth===0)return JSON.parse(raw.slice(start,i+1));}
  throw new Error("JSON Fase 5 terpotong atau tidak valid.");
}
function extractModelText(result: any): string {
  const candidates = [
    result?.response,
    result?.output_text,
    result?.generated_text,
    result?.choices?.[0]?.text,
    result?.choices?.[0]?.message?.content,
    result?.choices?.[0]?.delta?.content,
    result?.result?.response,
    result?.result?.output_text,
    result?.result?.generated_text,
    result?.result?.choices?.[0]?.text,
    result?.result?.choices?.[0]?.message?.content,
    result?.result?.choices?.[0]?.delta?.content,
    result?.content
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const text = candidate.map((part: any) =>
        typeof part === "string" ? part :
        typeof part?.text === "string" ? part.text :
        typeof part?.content === "string" ? part.content : ""
      ).filter(Boolean).join("\\n").trim();
      if (text) return text;
    }
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      if (typeof candidate.text === "string" && candidate.text.trim()) return candidate.text.trim();
      if (typeof candidate.content === "string" && candidate.content.trim()) return candidate.content.trim();
      if (Array.isArray(candidate.content)) {
        const text = candidate.content.map((part: any) =>
          typeof part === "string" ? part :
          typeof part?.text === "string" ? part.text :
          typeof part?.content === "string" ? part.content : ""
        ).filter(Boolean).join("\\n").trim();
        if (text) return text;
      }
      if (candidate.scenes || candidate.bgm || candidate.sfx || candidate.visualEffects) return JSON.stringify(candidate);
    }
  }
  return "";
}
function num(value: unknown, fallback=0): number { const n=Number(value); return Number.isFinite(n)?n:fallback; }
function clamp(value:number,min:number,max:number):number{return Math.max(min,Math.min(max,value));}
function normalizeCue<T extends Record<string,string>>(items:unknown, catalog:T, max:number, timelineEnd:number, shots:Shot[]) {
  if(!Array.isArray(items)) return [];
  const result:any[]=[];
  for(const raw of items.slice(0,max)){
    if(!raw||typeof raw!=="object")continue;
    const cue=raw as Record<string,unknown>, effectId=String(cue.effectId||"");
    if(!(effectId in catalog))continue;
    const sceneId=cue.sceneId==null?-1:Math.floor(num(cue.sceneId,-1));
    const shotId=cue.shotId==null?"":String(cue.shotId);
    const shot=sceneId>=0?shots.find(s=>s.sceneId===sceneId&&s.shotId===shotId):undefined;
    if(sceneId>=0&&!shot)continue;
    const lower=shot?shot.startSec:0;
    const upper=shot?shot.endSec:timelineEnd;
    if(upper-lower<0.1)continue;
    const startSec=clamp(num(cue.startSec,lower),lower,upper-0.1);
    const durationSec=clamp(num(cue.durationSec,1),0.1,Math.min(30,upper-startSec));
    result.push({effectId,name:catalog[effectId as keyof T],assetRequired:true,assetStatus:"asset_required",sceneId:sceneId>=0?sceneId:null,shotId:shot?shotId:null,startSec:Number(startSec.toFixed(3)),endSec:Number((startSec+durationSec).toFixed(3)),durationSec:Number(durationSec.toFixed(3)),volume:clamp(num(cue.volume,0.35),0.05,1),intensity:clamp(num(cue.intensity,0.25),0.05,1),reason:typeof cue.reason==="string"?cue.reason.slice(0,220):""});
  }
  return result;
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if(!env.AI?.run)return json({error:"Workers AI belum tersedia pada Preview."},503);
  let body:any;try{body=await request.json();}catch{return json({error:"Body request bukan JSON valid."},400);}
  const category=typeof body.category==="string"?body.category.slice(0,100):"";
  const narrative=typeof body.narrativeStyle==="string"?body.narrativeStyle.slice(0,100):"";
  const title=typeof body.ideaTitle==="string"?body.ideaTitle.slice(0,240):"";
  const scenes=(Array.isArray(body.audioScenes)?body.audioScenes:[]) as Scene[];
  const shots=(Array.isArray(body.shots)?body.shots:[]) as Shot[];
  if(!category||!scenes.length||scenes.length>80||!shots.length||shots.length>240)return json({error:"Input wajib Fase 5 tidak lengkap atau melewati batas scene/shot."},400);
  const cleanScenes=scenes.filter(s=>Number.isInteger(s.sceneId)&&typeof s.displayText==="string"&&s.displayText.length<=5000&&num(s.audioDurationSec)>0).map(s=>({...s,audioDurationSec:num(s.audioDurationSec)}));
  const cleanShots=shots.filter(s=>typeof s.shotId==="string"&&s.shotId.length<=100&&Number.isInteger(s.sceneId)&&num(s.durationSec)>0&&num(s.startSec)>=0&&num(s.endSec)>num(s.startSec));
  if(cleanScenes.length!==scenes.length||cleanShots.length!==shots.length)return json({error:"Ada scene atau shot dengan struktur/durasi tidak valid."},400);
  const sceneIds=new Set(cleanScenes.map(s=>s.sceneId));
  if(cleanShots.some(s=>!sceneIds.has(s.sceneId)))return json({error:"Shot merujuk scene yang tidak tersedia."},400);
  const timelineEnd=Math.max(...cleanShots.map(s=>s.endSec),...cleanScenes.map(s=>s.audioDurationSec));
  const context={category,narrativeStyle:narrative,ideaTitle:title,voiceScenes:cleanScenes.map(s=>({sceneId:s.sceneId,text:s.displayText,durationSec:s.audioDurationSec,emotion:s.emotion||""})),visualShots:cleanShots.map(s=>({sceneId:s.sceneId,shotId:s.shotId,startSec:s.startSec,endSec:s.endSec,durationSec:s.durationSec,composition:s.composition||"",lighting:s.lighting||"",cameraMovement:s.cameraMovement||""})),timelineEndSec:timelineEnd};
  const prompt=`Anda adalah Sound Design & Visual Post-Processing Director untuk video edukasi/motivasi. Buat cue timeline yang sederhana, fungsional, dan tepat sasaran. Jangan mengarang nama efek. Pilih effectId HANYA dari katalog ID di bawah. Jika tidak ada yang cocok, jangan buat cue.
KATALOG SFX: ${JSON.stringify(SFX)}
KATALOG BGM: ${JSON.stringify(BGM)}
KATALOG VFX: ${JSON.stringify(VFX)}
Aturan:
- Timeline memakai detik absolut yang sama dengan VO/shot. Jangan mengubah durasi atau timing input.
- SFX hanya untuk aksen/foley/ambience yang jelas didukung kejadian atau konteks. Maksimal 2 cue per shot. Hindari efek suara dekoratif berlebihan.
- BGM maksimal 1 track utama untuk seluruh video; pilih satu mood utama. Jangan menutupi VO. Volume saat VO aktif 0.12-0.22; jeda 0.25-0.40.
- VFX maksimal 1-2 instruksi per shot. Pilih efek sederhana; jangan menambah glitch, smoke, flare, atau particles tanpa alasan visual yang nyata.
- Cue yang terkait shot harus memakai sceneId dan shotId yang benar. BGM global gunakan sceneId:null dan shotId:null.
- startSec/endSec berada dalam timeline. durationSec realistis. Volume/intensity 0..1.
- Hindari cue pada setiap detik; gunakan hanya momen yang bermakna. SFX tidak boleh menutupi kata VO.
- Balas SATU objek JSON tanpa markdown dengan bentuk: {"summary":"...","bgm":[{"effectId":"...","sceneId":null,"shotId":null,"startSec":0,"durationSec":10,"volume":0.18,"reason":"..."}],"sfx":[{"effectId":"...","sceneId":1,"shotId":"...","startSec":2,"durationSec":1,"volume":0.3,"reason":"..."}],"visualEffects":[{"effectId":"...","sceneId":1,"shotId":"...","startSec":2,"durationSec":3,"intensity":0.2,"reason":"..."}],"reviewNotes":["..."]}
Input terverifikasi:
${JSON.stringify(context)}`;
  try{
    const response=await env.AI.run(MODEL,{messages:[{role:"system",content:"Keluarkan JSON valid saja. Jangan menciptakan nama efek atau field tambahan."},{role:"user",content:prompt}],max_tokens:3000,temperature:0.1,top_p:0.2,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false}});
    const raw=extractModelText(response);
    if(!raw) {
      const responseKeys = response && typeof response === "object" ? Object.keys(response).join(", ") : typeof response;
      throw new Error("Gemma tidak mengembalikan teks pada format respons yang dikenali (bentuk respons: " + (responseKeys || "kosong") + ").");
    }
    const parsed=parseObject(raw);
    const bgm=normalizeCue(parsed.bgm,BGM,1,timelineEnd,cleanShots);
    const capPerShot=(items:any[],limit:number)=>{const counts=new Map<string,number>();return items.filter(cue=>{if(!cue.shotId)return true;const key=cue.sceneId+":"+cue.shotId;const count=counts.get(key)||0;if(count>=limit)return false;counts.set(key,count+1);return true;});};
    const sfx=capPerShot(normalizeCue(parsed.sfx,SFX,cleanShots.length*2,timelineEnd,cleanShots),2);
    const visualEffects=capPerShot(normalizeCue(parsed.visualEffects,VFX,cleanShots.length*2,timelineEnd,cleanShots),2);
    const usedIds=[...bgm,...sfx,...visualEffects].map(c=>c.effectId);
    return json({schema:"share-apa-aja.phase5-sound-visual",schemaVersion:"1.0.0",projectId:String(body.projectId||"").slice(0,100),summary:typeof parsed.summary==="string"?parsed.summary.slice(0,600):"Blueprint SFX/BGM/VFX tervalidasi.",timelineEndSec:timelineEnd,bgm,sfx,visualEffects,reviewNotes:Array.isArray(parsed.reviewNotes)?parsed.reviewNotes.filter((v:any)=>typeof v==="string").slice(0,8).map((v:string)=>v.slice(0,240)):[],catalogPolicy:"canonical-vocabulary-only",catalogNotice:"Nama adalah kosakata efek standar; ketersediaan item di katalog akun Canva harus diperiksa di editor dan tidak dijamin oleh API ini.",validation:{inputScenes:cleanScenes.length,inputShots:cleanShots.length,acceptedCueCount:usedIds.length,rejectedUnknownEffectNames:true}});
  }catch(error){return json({error:error instanceof Error?error.message:"Fase 5 gagal menghasilkan blueprint tervalidasi."},502);}
};
