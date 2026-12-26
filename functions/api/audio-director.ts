import { getCategoryVoicePreset } from "../../src/categoryVoicePresets";
interface Env { AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> } }
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
function json(data: unknown, status=200): Response { return new Response(JSON.stringify(data), {status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}}); }
function clean(v: unknown, n:number): string { return typeof v==="string" ? v.trim().slice(0,n) : ""; }
function applyPhoneticDictionary(value:string):string {
 // Keep displayText/sourceText untouched; this normalized text is only for ElevenLabs TTS.
 // Match the standalone acronym, including forms such as "AI-nya", without changing words like "air".
 const expanded=value.replace(/\bE[\s-]+I\b/gi, "Ei-Ai");
 return expanded.replace(/\bAI\b/gi, (match:string, offset:number, source:string) => {
  const prefix=source.slice(Math.max(0,offset-3),offset);
  return /Ei-$/i.test(prefix) ? match : "Ei-Ai";
 });
}
function splitSentences(source:string): string[] {
 const out:string[]=[]; let start=0;
 const isDigit=(ch:string|undefined)=>!!ch && ch>="0" && ch<="9";
 const isSpace=(ch:string|undefined)=>ch===" " || ch==="\n" || ch==="\r" || ch==="\t";
 const isClosing=(ch:string|undefined)=>!!ch && "”’\"')]}»".includes(ch);
 for(let i=0;i<source.length;i++){
  const ch=source[i]; if(ch!=="." && ch!=="?") continue;
  if(ch==="." && isDigit(source[i-1]) && isDigit(source[i+1])) continue;
  let end=i+1; while(end<source.length && isClosing(source[end])) end++;
  if(end<source.length && !isSpace(source[end])) continue;
  while(end<source.length && isSpace(source[end])) end++;
  const part=source.slice(start,end); if(part.trim()) out.push(part);
  start=end; i=end-1;
 }
 const tail=source.slice(start); if(tail.trim()) out.push(tail);
 return out;
}
function groupSentences(sentences:string[]): string[] {
 const count=sentences.length;
 const sceneCount=count>=5&&count<=16?Math.min(8,Math.max(5,Math.ceil(count/2))):Math.ceil(count/2);
 const base=Math.floor(count/sceneCount),extra=count%sceneCount; const groups:string[]=[]; let cursor=0;
 for(let i=0;i<sceneCount;i++){const take=base+(i<extra?1:0);groups.push(sentences.slice(cursor,cursor+take).join(""));cursor+=take;}
 return groups;
}
function voiceRole(index:number,total:number): string {
 if(index===0)return "hook"; if(index===total-1)return "payoff"; if(total>=5&&index===total-2)return "shift"; if(index===1)return "problem"; return "explanation";
}
const ROLE_GUIDANCE:Record<string,string>={hook:"open with a scroll-stopping curiosity or contrast",problem:"sound grounded and clarify the problem or key fact",explanation:"explain clearly with conversational pacing",shift:"create a meaningful emotional or intellectual turn",payoff:"resolve warmly and make the takeaway land"};
function parseModelObject(raw:string): any {
 try{return JSON.parse(raw)}catch{}
 const start=raw.indexOf("{"); if(start<0)throw new Error("JSON model tidak ditemukan.");
 let depth=0,inString=false,escaped=false;
 for(let i=start;i<raw.length;i++){const ch=raw[i];if(inString){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch==='"')inString=false;continue;}if(ch==='"'){inString=true;continue;}if(ch==="{")depth++;if(ch==="}"&&--depth===0)return JSON.parse(raw.slice(start,i+1));}
 throw new Error("JSON model tidak lengkap.");
}
type RateProfile={base:number;hook:number;body:number;payoff:number};
const CATEGORY_RATE_PROFILE:Record<string,RateProfile>={
 "konten buatan ai":{base:1.05,hook:1.08,body:1.04,payoff:1.00},
 "humor":{base:1.06,hook:1.08,body:1.05,payoff:.98},
 "olahraga":{base:1.05,hook:1.08,body:1.04,payoff:1.02},
 "fesyen & kecantikan":{base:1.02,hook:1.05,body:1.00,payoff:.98},
 "gaya hidup":{base:1.00,hook:1.04,body:1.00,payoff:.96},
 "makanan & minuman":{base:1.00,hook:1.03,body:1.00,payoff:.95},
 "hewan peliharaan":{base:1.00,hook:1.04,body:1.00,payoff:.96},
 "kesehatan & kebugaran":{base:.98,hook:1.03,body:.96,payoff:.94},
 "tarian":{base:.98,hook:1.02,body:.98,payoff:.95},
 "seni kreatif":{base:.96,hook:1.00,body:.95,payoff:.92},
 "alam":{base:.95,hook:1.00,body:.95,payoff:.92},
 "perjalanan":{base:.95,hook:1.00,body:.95,payoff:.92}
};
function normalizeCategory(value:string):string{
 const v=value.toLowerCase().replace(/\s+/g," ").trim();
 if(v.includes("konten buatan ai")||v==="ai")return "konten buatan ai";
 if(v.includes("fesyen")||v.includes("kecantikan")||v==="fashion")return "fesyen & kecantikan";
 if(v.includes("gaya hidup")||v==="lifestyle")return "gaya hidup";
 if(v.includes("hewan")||v.includes("peliharaan")||v==="pets")return "hewan peliharaan";
 if(v.includes("kesehatan")||v.includes("kebugaran")||v==="health")return "kesehatan & kebugaran";
 if(v.includes("makanan")||v.includes("minuman")||v==="food")return "makanan & minuman";
 if(v.includes("olahraga")||v==="sports")return "olahraga";
 if(v.includes("tarian")||v==="dance")return "tarian";
 if(v.includes("seni")||v==="art")return "seni kreatif";
 if(v.includes("perjalanan")||v==="travel")return "perjalanan";
 if(v.includes("alam")||v==="nature")return "alam";
 if(v.includes("humor")||v==="comedy")return "humor";
 return v;
}
type PitchProfile={base:"low"|"natural"|"slightly-high";hook:"low"|"natural"|"slightly-high";body:"low"|"natural"|"slightly-high";payoff:"low"|"natural"|"slightly-high"};
const CATEGORY_PITCH_PROFILE:Record<string,PitchProfile>={
 "konten buatan ai":{base:"natural",hook:"slightly-high",body:"natural",payoff:"low"},
 "humor":{base:"slightly-high",hook:"slightly-high",body:"slightly-high",payoff:"natural"},
 "olahraga":{base:"slightly-high",hook:"slightly-high",body:"natural",payoff:"low"},
 "fesyen & kecantikan":{base:"slightly-high",hook:"slightly-high",body:"natural",payoff:"natural"},
 "gaya hidup":{base:"natural",hook:"slightly-high",body:"natural",payoff:"low"},
 "makanan & minuman":{base:"natural",hook:"slightly-high",body:"natural",payoff:"low"},
 "hewan peliharaan":{base:"slightly-high",hook:"slightly-high",body:"natural",payoff:"natural"},
 "kesehatan & kebugaran":{base:"low",hook:"natural",body:"low",payoff:"low"},
 "tarian":{base:"natural",hook:"slightly-high",body:"natural",payoff:"low"},
 "seni kreatif":{base:"low",hook:"natural",body:"low",payoff:"low"},
 "alam":{base:"low",hook:"natural",body:"low",payoff:"low"},
 "perjalanan":{base:"natural",hook:"slightly-high",body:"natural",payoff:"low"}
};
function calculatePitch(category:string,role:string):"low"|"natural"|"slightly-high"{
 const profile=CATEGORY_PITCH_PROFILE[normalizeCategory(category)]||{base:"natural" as const,hook:"slightly-high" as const,body:"natural" as const,payoff:"low" as const};
 const r=role.toLowerCase();
 if(r==="hook")return profile.hook;
 if(r==="payoff")return profile.payoff;
 return profile.body;
}
function clampRate(rate:number):number{return Math.max(.92,Math.min(1.10,Number(rate.toFixed(2))));}
function categoryRate(category:string):number{return CATEGORY_RATE_PROFILE[normalizeCategory(category)]?.base??1.00;}
function calculateSpeakingRate(category:string,role:string,sourceText:string):number{
 const profile=CATEGORY_RATE_PROFILE[normalizeCategory(category)]||{base:1,hook:1.04,body:1,payoff:.96};
 const r=role.toLowerCase();
 if(r==="hook")return clampRate(profile.hook);
 if(r==="payoff")return clampRate(profile.payoff);
 const dense=/\d|%|persen|tahun|statistik|adenosin|reseptor|metabolisme|hormon|neuron|enzim|molekul|protein|kafein|medis|ilmiah/i.test(sourceText);
 return clampRate(profile.body-(r==="explanation"&&dense ? 0.02 : 0));
}
function fallbackDirection(category:string,style:string,role:string,emotion:string):string {
 const c=category.toLowerCase(); let base="Use a natural, engaging Indonesian voice.";
 if(/alam|perjalanan/.test(c))base="Use an awe-filled, cinematic, calm documentary voice with gentle curiosity.";
 else if(/fesyen|kecantikan|gaya hidup|makanan|minuman/.test(c))base="Use a friendly, modern, enthusiastic and stylish voice.";
 else if(/hewan|humor/.test(c))base="Use a cheerful, warm, expressive and playful voice.";
 else if(/kesehatan|kebugaran|konten buatan ai|ekonomi|berita/.test(c))base="Use a credible, sharp, alert and reassuring voice.";
 else if(/olahraga|seni kreatif|tarian/.test(c))base="Use an energetic, passionate and grounded expressive voice.";
 const s=style.toLowerCase();
 if(/object pov/.test(s))base+=" Keep the first-person object persona intimate and characterful.";
 else if(/detective|mystery/.test(s))base+=" Keep an investigative, suspenseful delivery without withholding safety information.";
 else if(/contrarian/.test(s))base+=" Deliver contrasts crisply and confidently without exaggeration.";
 else if(/raw slice/.test(s))base+=" Keep it candid, relaxed and lightly witty, never theatrical.";
 return base+" "+(ROLE_GUIDANCE[role]||ROLE_GUIDANCE.explanation)+". Emotion: "+emotion+". Speak naturally in Indonesian.";
}
export const onRequestPost: PagesFunction<Env> = async ({request,env}) => {
 const origin=request.headers.get("Origin");if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(!env.AI)return json({error:"Workers AI belum tersedia pada Preview."},503);
 let body:any;try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400)}
 const script=typeof body?.script==="string"?body.script:"";if(!script.trim()||script.length>22000)return json({error:"Naskah kosong atau melebihi 22.000 karakter."},400);
 const category=clean(body?.category,100)||"Umum", narrativeStyle=clean(body?.narrativeStyle,100)||"Natural";
 const sentences=splitSentences(script);if(!sentences.length)return json({error:"Tidak ditemukan kalimat yang dapat diproses."},422);
 const chunks=groupSentences(sentences);
 const sourceScenes=chunks.map((displayText,i)=>({sceneId:i+1,displayText,sentences:splitSentences(displayText),role:voiceRole(i,chunks.length),roleGuidance:ROLE_GUIDANCE[voiceRole(i,chunks.length)]}));
 const systemPrompt=`Kamu adalah GEMMA 4 26B, AI AUDIO DIRECTOR untuk Fase 3. Keluarkan JSON valid saja. Jangan pernah mengubah, meringkas, menghapus, menambah fakta, atau mengubah urutan naskah sumber.
KONTEKS: kategori ${category}; persona narasi Fase 2 ${narrativeStyle}.
PERSONA KATEGORI: Alam/Perjalanan = takjub, sinematik, tenang; Fesyen/Kecantikan/Gaya Hidup/Makanan = akrab, modern, stylish; Hewan/Humor = ceria, hangat, ekspresif; Kesehatan/Kebugaran/AI/Ekonomi/Berita = kredibel, tajam, meyakinkan; Olahraga/Seni/Tarian = energik, passionate, membumi.
PERSONA GAYA: Object POV = intim dan karakterful; Detective/Mystery = investigatif dan suspenseful; Contrarian = tegas, ringkas, berbasis fakta; Raw Slice-of-Life = jujur, santai, sedikit jenaka. Gabungkan persona kategori dan gaya.
KAMUS FONETIK OTOMATIS KHUSUS ttsText:
1. Singkatan Inggris dieja dengan nama huruf yang mudah dibaca penutur Indonesia: AI menjadi Ei-Ai, VO menjadi Vi-O, DNA menjadi Di-En-E. Akronim yang lazim dibaca sebagai kata (mis. NASA) tetap sebagai kata.
2. Kata Inggris yang terselip dalam kalimat Indonesia diubah ke ejaan fonetik Indonesia yang paling mendekati bunyinya (mis. feedback menjadi fidbek, mindset menjadi mainset, update menjadi apdet). Jangan mengubah nama diri, merek, atau istilah teknis yang tidak memiliki pelafalan aman; tandai needsReview.
3. Angka, tahun, nominal mata uang, desimal, dan persentase ditulis sebagai kata yang diucapkan lengkap. Pertahankan nilai matematis persis; jangan membulatkan atau mengubah satuan.
4. Gunakan é secara selektif untuk memberi petunjuk vokal e-taling pada istilah medis/serapan bila membantu.
5. Jangan sisakan simbol garis miring atau ampersand; ubah sesuai makna menjadi kata seperti "atau" dan "dan".
6. Aturan ini HANYA untuk ttsText. displayText dan sourceText setiap kalimat wajib identik karakter demi karakter dengan naskah input. Jangan menaruh instruksi performa ke dalam teks yang diucapkan.
7. ttsText boleh memiliki tanda baca prosodik/elipsis yang membantu pembacaan, tetapi tidak boleh mengubah makna atau menambah/menghapus klaim. sentenceDirections.text jika digabung wajib sama persis dengan ttsText scene.
ARAHAN SUARA:
- Buat arahan bahasa Inggris yang spesifik untuk setiap kalimat: emosi, tempo, pitch/intonasi, penekanan, jeda alami.
- Gunakan speech metadata style untuk arahan performa; jeda sesaat boleh ditandai di ttsText dengan tanda baca atau tag <short pause>/<long pause> bila benar-benar diperlukan.
- RATE OTOMATIS BERDASARKAN KATEGORI (speakingRate):
  Gunakan profil tetap berikut sebagai nilai Hook -> Isi -> Penutup:
  Konten Buatan AI: 1.08 -> 1.04 -> 1.00 (dasar 1.05);
  Humor: 1.08 -> 1.05 -> 0.98 (dasar 1.06);
  Olahraga: 1.08 -> 1.04 -> 1.02 (dasar 1.05);
  Fesyen & Kecantikan: 1.05 -> 1.00 -> 0.98 (dasar 1.02);
  Gaya Hidup: 1.04 -> 1.00 -> 0.96 (dasar 1.00);
  Makanan & Minuman: 1.03 -> 1.00 -> 0.95 (dasar 1.00);
  Hewan Peliharaan: 1.04 -> 1.00 -> 0.96 (dasar 1.00);
  Kesehatan & Kebugaran: 1.03 -> 0.96 -> 0.94 (dasar 0.98);
  Tarian: 1.02 -> 0.98 -> 0.95 (dasar 0.98);
  Seni Kreatif: 1.00 -> 0.95 -> 0.92 (dasar 0.96);
  Alam: 1.00 -> 0.95 -> 0.92 (dasar 0.95);
  Perjalanan: 1.00 -> 0.95 -> 0.92 (dasar 0.95).
  Role hook menggunakan nilai Hook; role payoff menggunakan Penutup; role explanation menggunakan Isi. Problem dan shift menggunakan nilai Isi juga.
  Jika role explanation memuat angka statistik atau istilah medis/ilmiah, kurangi lagi 0.02 dari nilai Isi. Jangan menurunkan problem/shift otomatis.
  Rentang FINAL WAJIB 0.92–1.10x; clamp setiap nilai. Jika nilai tabel contoh berada di luar rentang, utamakan rentang final.
  Backend menghitung speakingRate deterministik dari kategori, role, dan isi kalimat. Jangan gunakan nilai rate dari model sebagai otoritas; isilah JSON dengan hasil perhitungan backend.
- PITCH OTOMATIS BERDASARKAN KATEGORI (urutan Hook -> Isi -> Penutup):
  Konten Buatan AI: slightly-high -> natural -> low (dasar natural);
  Humor: slightly-high -> slightly-high -> natural (dasar slightly-high);
  Olahraga: slightly-high -> natural -> low (dasar slightly-high);
  Fesyen & Kecantikan: slightly-high -> natural -> natural (dasar slightly-high);
  Gaya Hidup: slightly-high -> natural -> low (dasar natural);
  Makanan & Minuman: slightly-high -> natural -> low (dasar natural);
  Hewan Peliharaan: slightly-high -> natural -> natural (dasar slightly-high);
  Kesehatan & Kebugaran: natural -> low -> low (dasar low);
  Tarian: slightly-high -> natural -> low (dasar natural);
  Seni Kreatif: natural -> low -> low (dasar low);
  Alam: natural -> low -> low (dasar low);
  Perjalanan: slightly-high -> natural -> low (dasar natural).
  Role hook gunakan pitch Hook; role payoff gunakan pitch Penutup; role explanation gunakan pitch Isi. Problem dan shift gunakan pitch Isi.
  Backend menghitung pitch deterministik berdasarkan kategori dan role. Jangan gunakan pitch dari model sebagai otoritas.
- speakingRate angka 0.85–1.15; pitch natural/low/slightly-high sebagai petunjuk tekstual.
- pauseAfterSec angka 0.2–1.2 untuk jeda antar-scene (bukan jeda internal).
- voiceId dan voiceName harus mengikuti pasangan suara ElevenLabs dari CATEGORY_VOICE_PRESETS berdasarkan kategori, gaya narasi, dan judul ide. Backend memilih suara secara deterministik untuk seluruh scene dalam satu video; jangan memilih suara lain.
FORMAT OUTPUT WAJIB:
{"scenes":[{"sceneId":1,"role":"hook","displayText":"teks sumber persis","ttsText":"teks fonetik untuk dibaca","voiceId":"ElevenLabsVoiceId","voiceName":"Nama Suara","voice_direction":"arahan umum scene","deliveryStyle":"gaya","emotion":"curious","speakingRate":1.0,"pitch":"natural","pauseAfterSec":0.45,"sentenceDirections":[{"sourceText":"kalimat sumber persis","text":"kalimat fonetik untuk TTS","voice_direction":"arahan bahasa Inggris khusus kalimat","deliveryStyle":"gaya kalimat","emotion":"curious","speakingRate":1.0,"pitch":"natural"}],"needsReview":false,"reviewNotes":[]}]}
Setiap scene maksimal dua kalimat. Satu sentenceDirections untuk setiap kalimat sumber. Jangan menulis prosa di luar JSON. Jika pelafalan tidak pasti, pertahankan kata asli dan tandai needsReview=true beserta reviewNotes.`;
 let parsed:any=null, parseFallback=false;
 try{
  const result=await env.AI.run(MODEL,{messages:[{role:"system",content:systemPrompt},{role:"user",content:"Buat rencana audio untuk naskah ini. Pertahankan sourceText persis.\n"+JSON.stringify({ideaTitle:clean(body.ideaTitle,250),scenes:sourceScenes})}],max_tokens:5000,temperature:0.15,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false}});
  const candidate=typeof result?.response==="string"?result.response:typeof result?.choices?.[0]?.message?.content==="string"?result.choices[0].message.content:"";
  parsed=parseModelObject(candidate);
 }catch{parsed=null;parseFallback=true;}
 if(parseFallback)return json({error:"AI Audio Director gagal menghasilkan JSON yang valid. Belum ada scene yang dibuat agar teks fonetik tidak ditebak atau diproses dengan fallback.",deterministicFallback:true},502);
 const modelScenes=Array.isArray(parsed?.scenes)?parsed.scenes:[];
 if(modelScenes.length!==sourceScenes.length)return json({error:"Jumlah scene dari Gemma tidak cocok dengan pembagian naskah. Silakan analisis ulang; audio belum dibuat.",deterministicFallback:false},502);
 for(const source of sourceScenes){
  const candidate=modelScenes.find((x:any)=>Number(x.sceneId)===source.sceneId);
  const proposed=Array.isArray(candidate?.sentenceDirections)?candidate.sentenceDirections:[];
  if(proposed.length!==source.sentences.length||proposed.some((x:any,j:number)=>x?.sourceText!==source.sentences[j]||typeof x.text!=="string"||!x.text.trim())){
   return json({error:"Arahan fonetik per kalimat tidak lengkap atau tidak cocok dengan naskah sumber pada Scene "+source.sceneId+". Silakan analisis ulang; audio belum dibuat.",deterministicFallback:false},502);
  }
 }
 const scenes=sourceScenes.map((source,i)=>{
  const tag=modelScenes.find((x:any)=>Number(x.sceneId)===source.sceneId)||{};
  const proposed=Array.isArray(tag.sentenceDirections)?tag.sentenceDirections:[];
  const directions=source.sentences.map((sourceText,j)=>{
   const item=proposed[j]||{};
   const validSource=item.sourceText===sourceText;
   return {sourceText,text:validSource&&typeof item.text==="string"&&item.text.trim()?item.text:sourceText,voice_direction:clean(item.voice_direction,700)||fallbackDirection(category,narrativeStyle,source.role,"curious"),deliveryStyle:clean(item.deliveryStyle,240)||"natural, clear Indonesian narration",emotion:clean(item.emotion,40)||"curious",speakingRate:calculateSpeakingRate(category,source.role,sourceText),pitch:calculatePitch(category,source.role)};
  });
  const directionsValid=proposed.length===source.sentences.length&&proposed.every((x:any,j:number)=>x?.sourceText===source.sentences[j]&&typeof x.text==="string"&&x.text.trim());
  const directionJoined=directions.map((x:any)=>x.text||"").join("");
  const modelTextMatches=typeof tag.ttsText==="string"&&tag.ttsText===directionJoined;
  const normalizedDirections=directions.map((item:any)=>({...item,text:applyPhoneticDictionary(item.text)}));
  const ttsText=applyPhoneticDictionary(directionJoined);
  const hasDigits=/[0-9]/.test(ttsText);
  const hasUnsupportedSymbols=/[\\/&]/.test(ttsText);
  const needsReview=Boolean(tag.needsReview)||!directionsValid||!modelTextMatches||hasDigits||hasUnsupportedSymbols;
  const emotion=clean(tag.emotion,40)||"curious";
  const reviewNotes=Array.isArray(tag.reviewNotes)?tag.reviewNotes.filter((x:any)=>typeof x==="string").slice(0,5):[];
  if(!modelTextMatches)reviewNotes.push("Teks fonetik scene tidak sama dengan gabungan arahan per kalimat; sistem memakai gabungan per kalimat.");
  if(hasDigits)reviewNotes.push("Masih ada angka numerik pada ttsText; periksa ejaan angka.");
  if(hasUnsupportedSymbols)reviewNotes.push("Masih ada simbol garis miring atau ampersand pada ttsText.");
  if(Boolean(tag.needsReview)&&reviewNotes.length===0)reviewNotes.push("Gemma menandai pelafalan scene ini perlu diperiksa.");
  reviewNotes.splice(5);
  const voicePreset=getCategoryVoicePreset(category,narrativeStyle,clean(body?.ideaTitle,200));
  return {sceneId:source.sceneId,role:source.role,sentenceCount:source.sentences.length,displayText:source.displayText,ttsText,voiceId:voicePreset.voiceId,voiceName:voicePreset.voiceName,voiceSelection:voicePreset.selectedBy,altVoiceId:voicePreset.altVoiceId,altVoiceName:voicePreset.altVoiceName,voice_direction:clean(tag.voice_direction,700)||fallbackDirection(category,narrativeStyle,source.role,emotion),deliveryStyle:clean(tag.deliveryStyle,240)||"natural, expressive Indonesian narration",emotion,speakingRate:calculateSpeakingRate(category,source.role,source.displayText),pitch:calculatePitch(category,source.role),pauseAfterSec:Math.max(.2,Math.min(1.2,Number(tag.pauseAfterSec)||.45)),sentenceDirections:normalizedDirections,needsReview,reviewNotes};
 });
 if(scenes.some((s:any)=>s.sentenceDirections.length>2))return json({error:"Validasi gagal: maksimal dua kalimat per scene."},500);
 const oversizedScene=scenes.find((s:any)=>s.ttsText.length>1800);
 if(oversizedScene)return json({error:"Scene "+oversizedScene.sceneId+" melebihi batas 1.800 karakter ElevenLabs. Naskah perlu diringkas pada Fase 2 sebelum audio dibuat."},422);
 if(scenes.map((s:any)=>s.displayText).join("")!==script)return json({error:"Pemeriksaan integritas gagal: displayText tidak identik dengan naskah sumber."},500);
 if(scenes.some((s:any)=>s.sentenceDirections.map((d:any)=>d.sourceText).join("")!==s.displayText||s.sentenceDirections.map((d:any)=>d.text).join("")!==s.ttsText))return json({error:"Pemeriksaan integritas arahan kalimat gagal."},500);
 return json({scenes,integrityVerified:true,sceneCount:scenes.length,sourceSentenceCount:sentences.length,splitRule:"period-or-question-mark-only",deterministicFallback:parseFallback,model:MODEL});
};
