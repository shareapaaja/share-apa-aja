import { getCategoryVoicePreset } from "../../src/categoryVoicePresets";
import { getStudioVoiceById, type VoiceSelectionState } from "../../src/utils/voiceRouter";
import { formatTtsText, formatSceneForElevenLabs, type TtsTone } from "../../src/utils/ttsScriptFormatter";
interface Env { AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> } }
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
function json(data: unknown, status=200): Response { return new Response(JSON.stringify(data), {status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}}); }
function clean(v: unknown, n:number): string { return typeof v==="string" ? v.trim().slice(0,n) : ""; }
const ONES=["nol","satu","dua","tiga","empat","lima","enam","tujuh","delapan","sembilan","sepuluh","sebelas"];
function integerToIndonesianWords(value:number):string {
 const n=Math.floor(value);
 if(n<0||n>999999999999)return String(value);
 if(n<12)return ONES[n];
 if(n<20)return ONES[n-10]+" belas";
 if(n<100){const tens=Math.floor(n/10),rest=n%10;return ONES[tens]+" puluh"+(rest?" "+integerToIndonesianWords(rest):"");}
 if(n<200)return "seratus"+(n>100?" "+integerToIndonesianWords(n-100):"");
 if(n<1000){const hundreds=Math.floor(n/100),rest=n%100;return ONES[hundreds]+" ratus"+(rest?" "+integerToIndonesianWords(rest):"");}
 if(n<2000)return "seribu"+(n>1000?" "+integerToIndonesianWords(n-1000):"");
 if(n<1000000){const thousands=Math.floor(n/1000),rest=n%1000;return integerToIndonesianWords(thousands)+" ribu"+(rest?" "+integerToIndonesianWords(rest):"");}
 if(n<1000000000){const millions=Math.floor(n/1000000),rest=n%1000000;return integerToIndonesianWords(millions)+" juta"+(rest?" "+integerToIndonesianWords(rest):"");}
 if(n<1000000000000){const billions=Math.floor(n/1000000000),rest=n%1000000000;return integerToIndonesianWords(billions)+" miliar"+(rest?" "+integerToIndonesianWords(rest):"");}
 return String(value);
}
function normalizeIndonesianNumbers(value:string):string {
 const identifierContext=/(?:nomor|no\.?|kode|id|serial|seri|telepon|telp|ponsel|hp|rekening|akun|paspor|passport|tiket|ticket|resi|otp|pin|nik|npwp|barcode|qr)\s*(?:adalah|:|#|-)?\s*$/i;
 const pattern=/(?<![\p{L}\p{N}\/-])(?:\d{1,3}(?:\.\d{3})+|\d+[,.]\d+|\d+)(?:\s*%)?(?![\p{L}\p{N}\/-])/gu;
 return value.replace(pattern,(token:string,offset:number,whole:string)=>{
  const prefix=whole.slice(Math.max(0,offset-32),offset);
  if(identifierContext.test(prefix))return token;
  const percent=/\s*%$/.test(token);
  const raw=token.replace(/\s*%$/,"");
  const grouped=/^\d{1,3}(?:\.\d{3})+$/.test(raw);
  if(!grouped&&/[,.]/.test(raw)){
   const parts=raw.split(/[,.]/); if(parts.length!==2)return token;
   const wholePart=Number(parts[0]),fraction=parts[1];
   if(!Number.isSafeInteger(wholePart)||fraction.length>6)return token;
   const spoken=integerToIndonesianWords(wholePart)+" koma "+fraction.split("").map(d=>ONES[Number(d)]).join(" ");
   return spoken+(percent?" persen":"");
  }
  const digits=raw.replace(/\./g,"");
  if(!/^\d+$/.test(digits))return token;
  const number=Number(digits);
  if(!Number.isSafeInteger(number)||number>999999999999)return token;
  // Leave long ungrouped identifiers untouched; four-digit years are read as years.
  if(!grouped&&digits.length>=7)return token;
  if(!grouped&&digits.length===4&&(number<1900||number>2099))return token;
  if(!grouped&&digits.length===5&&number>99999)return token;
  const spoken=integerToIndonesianWords(number);
  return spoken+(percent?" persen":"");
 });
}
function applyPhoneticDictionary(value:string):string {
 // Repair known model variants first, then normalize literal acronyms deterministically.
 // This affects TTS text only; displayText/sourceText remain byte-for-byte unchanged.
 const corrected=value.replace(/\bEi(?:[\s-]+)Ei(?:[\s-]+Ai)?\b/gi,"Ei-Ai");
 const expanded=corrected.replace(/\bE[\s-]+I\b/gi,"Ei-Ai");
 const acronymFixed=expanded.replace(/\bAI\b/gi,(match:string,offset:number,source:string)=>{
  const prefix=source.slice(Math.max(0,offset-3),offset);
  return /Ei-$/i.test(prefix)?match:"Ei-Ai";
 });
 return normalizeIndonesianNumbers(acronymFixed);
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
const ROLE_GUIDANCE:Record<string,string>={hook:"sound like a friendly host excited to tell one friend something surprising; smile in the voice, use bright natural energy and a lively lift on the key reveal; never shout or sound like an advertisement",problem:"stay warm and human while making the stakes clear; use a concerned but approachable tone, emphasize only the important phrase, and avoid a formal newsreader delivery",explanation:"speak like a helpful friend explaining something over coffee; relaxed, warm, approachable and lightly animated; vary pitch contour and emphasis, use natural conversational rhythm, and never sound like reading an article",shift:"make the change in thought audible with a noticeable but natural lift in energy; create a small beat of anticipation, then sound engaged rather than theatrical",payoff:"sound encouraging, friendly and genuinely pleased; deliver the takeaway with confident warmth and a satisfying conversational finish"}; 
function performanceTag(role:string,emotion:string):string {
 const e=emotion.toLowerCase();
 if(/sad|grief|melanchol/.test(e))return "sad";
 if(/angry|frustrat/.test(e))return "angry";
 if(role==="hook")return /suspense|tense|fear|intrig/.test(e)?"suspenseful":"excited";
 if(role==="payoff")return "happily";
 if(role==="shift")return /surpris|urgent|fear|tense/.test(e)?"suspenseful":"excited";
 if(role==="problem")return /serious|concern|warning|urgent/.test(e)?"serious":"curious";
 if(/calm|gentle|reflective|solemn/.test(e))return "calm";
 if(/serious|concern|warning/.test(e))return "serious";
 return "happily";
}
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
function expressiveStability(base:number, emotion:string):number { const value=emotion.toLowerCase(); const expressive=/suspense|tense|urgent|excited|angry|surpris|fear|curious|concern|happy|joy|enthusias/.test(value); const restrained=/sad|grief|reflective|solemn|calm|gentle/.test(value); return Math.max(0.22,Math.min(0.42,Number((base+(expressive?-0.13:restrained?0.01:-0.06)).toFixed(2)))); }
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
 else if(/kesehatan|kebugaran|konten buatan ai|ekonomi|berita/.test(c))base="Use a credible, lively, curious, conversational and reassuring voice; sound engaged and confident, never flat or robotic.";
 else if(/olahraga|seni kreatif|tarian/.test(c))base="Use an energetic, passionate and grounded expressive voice.";
 const s=style.toLowerCase();
 if(/object pov/.test(s))base+=" Keep the first-person object persona intimate and characterful.";
 else if(/detective|mystery/.test(s))base+=" Keep an investigative, suspenseful delivery without withholding safety information.";
 else if(/contrarian/.test(s))base+=" Deliver contrasts crisply and confidently without exaggeration.";
 else if(/raw slice/.test(s))base+=" Keep it candid, relaxed and lightly witty, never theatrical.";
 return base+" "+(ROLE_GUIDANCE[role]||ROLE_GUIDANCE.explanation)+". Emotion: "+emotion+". Speak naturally in Indonesian.";
}
export const onRequestPost: PagesFunction<Env> = async ({request,env}) => {
 const requestId=(request.headers.get("x-request-id")||"").slice(0,80)||crypto.randomUUID();
 const origin=request.headers.get("Origin"),fetchSite=request.headers.get("Sec-Fetch-Site");
 if(!origin||fetchSite==="cross-site")return json({error:"Permintaan harus berasal dari aplikasi Studio."},403);
 try{if(new URL(origin).origin!==new URL(request.url).origin)return json({error:"Origin tidak diizinkan."},403);}catch{return json({error:"Origin tidak valid."},403);}
 if(!env.AI)return json({error:"Workers AI belum tersedia pada Preview."},503);
 let body:any;try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400)}
 const script=typeof body?.script==="string"?body.script:"";if(!script.trim()||script.length>22000)return json({error:"Naskah kosong atau melebihi 22.000 karakter."},400);
 const category=clean(body?.category,100)||"Umum", narrativeStyle=clean(body?.narrativeStyle,100)||"Natural";
 const creativeDirection=body?.creativeDirection&&typeof body.creativeDirection==="object"?JSON.stringify(body.creativeDirection).slice(0,6000):"Tidak tersedia; tentukan emosi hanya dari makna naskah dan konteks kategori.";
 const rawSelection = body?.voiceSelection && typeof body.voiceSelection === "object" ? body.voiceSelection : null;
 const mode = rawSelection?.mode === "manual" || rawSelection?.mode === "male" || rawSelection?.mode === "female" ? rawSelection.mode : "auto";
 const voiceSelection: VoiceSelectionState = { mode, lockedVoiceId: typeof rawSelection?.lockedVoiceId === "string" ? rawSelection.lockedVoiceId : undefined };
 const preferredGender: "male" | "female" | "auto" = mode === "male" || mode === "female" ? mode : "auto";
 if (mode === "manual" && (!voiceSelection.lockedVoiceId || !getStudioVoiceById(voiceSelection.lockedVoiceId))) return json({error:"Pilihan suara manual tidak valid. Pilih salah satu dari 20 voice favorit Studio."},400);
 const sentences=splitSentences(script);if(!sentences.length)return json({error:"Tidak ditemukan kalimat yang dapat diproses."},422);
 const chunks=groupSentences(sentences);
 const sourceScenes=chunks.map((displayText,i)=>({sceneId:i+1,displayText,sentences:splitSentences(displayText),role:voiceRole(i,chunks.length),roleGuidance:ROLE_GUIDANCE[voiceRole(i,chunks.length)]}));
 const systemPrompt=`Kamu adalah GEMMA 4 26B, AI AUDIO DIRECTOR untuk Fase 3. Keluarkan JSON valid saja. Jangan pernah mengubah, meringkas, menghapus, menambah fakta, atau mengubah urutan naskah sumber.
KONTEKS: kategori ${category}; persona narasi Fase 2 ${narrativeStyle}.\nCREATIVE DIRECTION FASE 2 (WAJIB DIIKUTI, JANGAN MENGUBAH FAKTA): ${creativeDirection}\nGunakan emotionalJourney untuk mengatur perkembangan emosi antarbagian. Jangan membacakan seluruh scene dengan satu emosi datar. Beri kontras yang terukur: hook lebih hidup dan jelas, stakes lebih manusiawi, penjelasan tetap kredibel dengan penekanan pada kata penting, turning point lebih intens bila didukung fakta, payoff hangat dan meyakinkan.
PERSONA KATEGORI: Alam/Perjalanan = takjub, sinematik, tenang; Fesyen/Kecantikan/Gaya Hidup/Makanan = akrab, modern, stylish; Hewan/Humor = ceria, hangat, ekspresif; Kesehatan/Kebugaran/AI/Ekonomi/Berita = kredibel, tajam, meyakinkan; Olahraga/Seni/Tarian = energik, passionate, membumi.
PERSONA GAYA: Object POV = intim dan karakterful; Detective/Mystery = investigatif dan suspenseful; Contrarian = tegas, ringkas, berbasis fakta; Raw Slice-of-Life = jujur, santai, sedikit jenaka. Gabungkan persona kategori dan gaya.
KONTRAK PENYAMPAIAN FRIENDLY (PRIORITAS TINGGI):
- Bayangkan kamu teman yang antusias sedang menceritakan hal menarik kepada satu orang, bukan pembaca berita, guru yang menggurui, atau narator dokumenter yang kaku.
- Suara harus terasa ramah, hangat, mudah didekati, tersenyum, dan punya energi. Bukan sekadar jelas atau serius.
- Hook: lebih cerah, spontan, dan mengundang rasa ingin tahu; beri kenaikan energi yang terdengar jelas pada kata kunci.
- Penjelasan: tetap hangat dan akrab, seperti ngobrol; jangan jatuh ke intonasi datar meskipun informasinya faktual.
- Konflik: tunjukkan kepedulian atau rasa heran yang sesuai, bukan suara formal yang dingin.
- Penutup: terdengar suportif, optimistis, dan tulus.
- Gunakan variasi kontur intonasi dan penekanan alami. Jangan memberi tekanan yang sama pada setiap kalimat, jangan terlalu lambat, jangan terlalu formal, jangan berteriak, dan jangan terdengar seperti iklan.
- Untuk arahan per kalimat, jelaskan secara konkret bagaimana kalimat itu harus dibawakan. Namun, performa aktual harus diwujudkan melalui tag Eleven v3 yang diizinkan dan konteks teks; voice_direction hanya metadata arahan.
- Jangan mengubah kata, fakta, atau urutan naskah sumber demi membuatnya terdengar lebih santai.
KAMUS FONETIK OTOMATIS KHUSUS ttsText:
1. Singkatan Inggris dieja dengan nama huruf yang mudah dibaca penutur Indonesia: AI menjadi Ei-Ai, VO menjadi Vi-O, DNA menjadi Di-En-E. Akronim yang lazim dibaca sebagai kata (mis. NASA) tetap sebagai kata.
2. Jangan mengubah kata Inggris yang sudah lazim dipakai dalam percakapan Indonesia menjadi ejaan bunyi secara massal. Pertahankan kata seperti feedback, mindset, update, startup, dan istilah teknis dalam ejaan aslinya; biarkan ElevenLabs melakukan normalisasi otomatis.
3. Pertahankan angka, tahun, nominal, desimal, dan persentase dalam bentuk numerik pada JSON hasil model. Backend akan mengubah bilangan kardinal yang aman menjadi kata bahasa Indonesia untuk ttsText; jangan mengubah angka sendiri, dan jangan mengeja nomor telepon, kode, ID, OTP, nomor seri, atau rangkaian identifikasi.
4. Jangan menambahkan é secara massal. Gunakan hanya jika ada kebutuhan pelafalan yang benar-benar jelas.
5. Jangan mengubah tanda baca atau struktur kalimat hanya demi menambah efek dramatis. Pertahankan jeda alami dari naskah sumber.
6. Aturan fonetik hanya berlaku pada ttsText. displayText dan sourceText wajib identik karakter demi karakter dengan naskah input.
7. ttsText tidak boleh mengubah makna, menambah/menghapus klaim, atau membuat transliterasi berlebihan. sentenceDirections.text jika digabung wajib sama persis dengan ttsText scene.
ARAHAN SUARA:
- Studio memakai Eleven v3. Audio tag adalah kontrol performa utama yang benar-benar dikirim ke model. Setiap kalimat wajib memiliki satu tag yang paling sesuai di awal sentenceDirections.text; maksimal dua tag per scene. Jangan menaruh tag di displayText atau sourceText.
- Audio tag yang diizinkan: [curious], [suspenseful], [whispers], [sighs], [laughs], [excited], [serious], [calm], [sad], [angry], [happily], [clears throat]. Pilih secara kontekstual: hook biasanya [curious]; masalah/fakta serius [serious]; misteri/turning point [suspenseful]; payoff hangat [happily] atau [excited]. Jangan gunakan [excited] untuk fakta yang perlu ketenangan, jangan menambahkan tag teatrikal yang tidak sesuai, dan jangan membuat tag baru.
- Buat arahan bahasa Inggris yang spesifik untuk setiap kalimat: emosi, tempo, pitch/intonasi, penekanan, dan jeda alami. Arahan ini membantu perencanaan; jangan menganggap pitch atau speakingRate sebagai parameter API Eleven v3.
- Utamakan kalimat yang terdengar seperti orang sedang berbicara kepada satu orang: variasikan penekanan, jangan membaca seperti laporan, jangan terlalu formal, jangan berteriak, dan jangan membuat semua kalimat terdengar sama.
- Jeda sesaat boleh ditandai dengan tanda baca secara alami; jangan menyisipkan tag pause yang tidak didukung model.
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
- Jangan menentukan Voice ID sendiri. Backend Voice Router menetapkan voiceId dan voiceName dari delapan suara Indonesia berdasarkan kategori, gaya narasi, dan preferensi gender pengguna. Semua scene dalam satu proyek memakai satu pasangan suara yang konsisten.
FORMAT OUTPUT WAJIB:
{"scenes":[{"sceneId":1,"role":"hook","displayText":"teks sumber persis","ttsText":"teks fonetik untuk dibaca","voiceId":"ElevenLabsVoiceId","voiceName":"Nama Suara","voice_direction":"arahan umum scene","deliveryStyle":"gaya","emotion":"curious","speakingRate":1.0,"pitch":"natural","pauseAfterSec":0.45,"sentenceDirections":[{"sourceText":"kalimat sumber persis","text":"kalimat fonetik untuk TTS","voice_direction":"arahan bahasa Inggris khusus kalimat","deliveryStyle":"gaya kalimat","emotion":"curious","speakingRate":1.0,"pitch":"natural"}],"needsReview":false,"reviewNotes":[]}]}
Setiap scene maksimal dua kalimat. Satu sentenceDirections untuk setiap kalimat sumber. Jangan menulis prosa di luar JSON. Jika pelafalan tidak pasti, pertahankan kata asli dan tandai needsReview=true beserta reviewNotes.`;
 let parsed:any=null, parseFallback=false;
 try{
  const result=await env.AI.run(MODEL,{messages:[{role:"system",content:systemPrompt},{role:"user",content:"Buat rencana audio untuk naskah ini. Pertahankan sourceText persis.\n"+JSON.stringify({ideaTitle:clean(body.ideaTitle,250),scenes:sourceScenes})}],max_tokens:5000,temperature:0.15,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false}});
  const candidate=typeof result?.response==="string"?result.response:typeof result?.choices?.[0]?.message?.content==="string"?result.choices[0].message.content:"";
  parsed=parseModelObject(candidate);
 }catch(error){parsed=null;parseFallback=true;const detail=error instanceof Error?error.message:String(error);console.error("[audio-director] inference_failed",JSON.stringify({requestId,name:error instanceof Error?error.name:"UnknownError",message:detail.slice(0,500)}));}
 if(parseFallback)return json({error:"AI Audio Director gagal menghasilkan JSON yang valid. Belum ada scene yang dibuat agar teks fonetik tidak ditebak atau diproses dengan fallback.",deterministicFallback:true,diagnosticId:requestId},502);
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
  const tone:TtsTone=source.role==="hook"?"hook":source.role==="problem"?"warning":source.role==="payoff"?"cta":"story";
  const sceneVoiceFormat=formatSceneForElevenLabs(source.sceneId,source.displayText,tone);
  const normalizedDirections=directions.map((item:any)=>{
    const formatted=formatTtsText(applyPhoneticDictionary(item.text),tone);
    const tagMatch=formatted.match(/\[(curious|suspenseful|whispers|sighs|laughs|excited|serious|calm|sad|angry|happily|clears throat)\]/i);
    const tagName=performanceTag(source.role,clean(item.emotion,40)||clean(tag.emotion,40)||"curious");
    const tagged=tagMatch?formatted.replace(tagMatch[0],"["+tagName+"]"):"["+tagName+"] "+formatted;
    return {...item,text:tagged};
   });
  const ttsText=normalizedDirections.map((item:any)=>item.text).join("");
  const hasDigits=/[0-9]/.test(ttsText);
  const hasUnsupportedSymbols=/[\\/&]/.test(ttsText);
  const needsReview=Boolean(tag.needsReview)||!directionsValid||!modelTextMatches||hasDigits||hasUnsupportedSymbols;
  const emotion=clean(tag.emotion,40)||"curious";
  const recommendedStability=expressiveStability(sceneVoiceFormat.recommendedStability,emotion);
  const recommendedStyle=Math.max(0.25,Math.min(0.75,Number((sceneVoiceFormat.recommendedStyle+(/suspense|tense|urgent|excited|angry|surpris|fear/.test(emotion.toLowerCase())?0.15:0)).toFixed(2))));
  const reviewNotes=Array.isArray(tag.reviewNotes)?tag.reviewNotes.filter((x:any)=>typeof x==="string").slice(0,5):[];
  if(!modelTextMatches)reviewNotes.push("Teks fonetik scene tidak sama dengan gabungan arahan per kalimat; sistem memakai gabungan per kalimat.");
  if(hasDigits)reviewNotes.push("Masih ada angka numerik pada ttsText; periksa ejaan angka.");
  if(hasUnsupportedSymbols)reviewNotes.push("Masih ada simbol garis miring atau ampersand pada ttsText.");
  if(Boolean(tag.needsReview)&&reviewNotes.length===0)reviewNotes.push("Gemma menandai pelafalan scene ini perlu diperiksa.");
  reviewNotes.splice(5);
  const voicePreset=getCategoryVoicePreset(category,narrativeStyle,clean(body?.ideaTitle,200),preferredGender,script,voiceSelection);
  return {sceneId:source.sceneId,role:source.role,tone,recommendedStability,recommendedStyle,sentenceCount:source.sentences.length,displayText:source.displayText,ttsText,voiceId:voicePreset.voiceId,voiceName:voicePreset.voiceName,voiceArchetype:voicePreset.archetype,voiceGender:voicePreset.gender,voiceSelection:voicePreset.selectedBy,voiceSelectionMode:voiceSelection.mode,voiceReason:voicePreset.reason,altVoiceId:voicePreset.altVoiceId,altVoiceName:voicePreset.altVoiceName,fallbackCandidateId:getStudioVoiceById(voicePreset.voiceId)?.fallbackCandidateId,voice_direction:clean(tag.voice_direction,700)||fallbackDirection(category,narrativeStyle,source.role,emotion),deliveryStyle:clean(tag.deliveryStyle,240)||"natural, expressive Indonesian narration",emotion,speakingRate:calculateSpeakingRate(category,source.role,source.displayText),pitch:calculatePitch(category,source.role),pauseAfterSec:Math.max(.2,Math.min(1.2,Number(tag.pauseAfterSec)||.45)),sentenceDirections:normalizedDirections,needsReview,reviewNotes};
 });
 if(scenes.some((s:any)=>s.sentenceDirections.length>2))return json({error:"Validasi gagal: maksimal dua kalimat per scene."},500);
 const oversizedScene=scenes.find((s:any)=>s.ttsText.length>1800);
 if(oversizedScene)return json({error:"Scene "+oversizedScene.sceneId+" melebihi batas 1.800 karakter ElevenLabs. Naskah perlu diringkas pada Fase 2 sebelum audio dibuat."},422);
 if(scenes.map((s:any)=>s.displayText).join("")!==script)return json({error:"Pemeriksaan integritas gagal: displayText tidak identik dengan naskah sumber."},500);
 if(scenes.some((s:any)=>s.sentenceDirections.map((d:any)=>d.sourceText).join("")!==s.displayText||s.sentenceDirections.map((d:any)=>d.text).join("")!==s.ttsText))return json({error:"Pemeriksaan integritas arahan kalimat gagal."},500);
 return json({scenes,voiceSelection,integrityVerified:true,sceneCount:scenes.length,sourceSentenceCount:sentences.length,splitRule:"period-or-question-mark-only",deterministicFallback:parseFallback,model:MODEL});
};
