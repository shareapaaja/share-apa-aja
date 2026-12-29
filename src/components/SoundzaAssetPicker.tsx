import { useState, type FormEvent } from "react";
type SoundzaSound = { id:string; title:string; description:string; type:"sound_effect"|"music"|"ambience"|null; durationSec:number|null; tags:string[]; previewUrl:string|null; soundUrl:string|null; licenseName:string; fileExtension:string|null };
type SearchType = "sound_effect"|"music"|"ambience";
export function SoundzaAssetPicker({studioKey,onStudioKeyChange,onImported}:{studioKey:string;onStudioKeyChange:(value:string)=>void;onImported:(key:string)=>void|Promise<void>}){
 const [query,setQuery]=useState(""); const [type,setType]=useState<SearchType>("sound_effect"); const [searchId,setSearchId]=useState("");
 const [sounds,setSounds]=useState<SoundzaSound[]>([]); const [loading,setLoading]=useState(false); const [importingId,setImportingId]=useState("");
 const [error,setError]=useState(""); const [status,setStatus]=useState(""); const [total,setTotal]=useState(0);
 function getKey(){const key=studioKey.trim()||window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD):")?.trim()||"";if(key&&key!==studioKey)onStudioKeyChange(key);return key;}
 async function searchSounds(event?:FormEvent){event?.preventDefault();const q=query.trim();if(q.length<2){setError("Masukkan kata pencarian minimal 2 karakter.");return;}const key=getKey();if(!key)return;setLoading(true);setError("");setStatus("");setSounds([]);setSearchId("");
  try{const params=new URLSearchParams({q,type});const response=await fetch("/api/soundza/search?"+params.toString(),{headers:{"X-Studio-Upload-Key":key,Accept:"application/json"},cache:"no-store"});
   const payload=await response.json() as {sounds?:SoundzaSound[];searchId?:string;totalResults?:number;error?:string};
   if(!response.ok||!Array.isArray(payload.sounds))throw new Error(payload.error||"Pencarian Soundza gagal.");
   setSounds(payload.sounds);setSearchId(payload.searchId||"");setTotal(payload.totalResults||0);
   setStatus(payload.sounds.length?payload.sounds.length+" hasil ditampilkan dari "+(payload.totalResults||payload.sounds.length)+" suara.":"Belum ada suara yang cocok. Coba kata kunci lain.");
  }catch(reason){setError(reason instanceof Error?reason.message:"Pencarian Soundza gagal.");}finally{setLoading(false);}
 }
 async function addSound(sound:SoundzaSound){const key=getKey();if(!key||!searchId||importingId)return;setImportingId(sound.id);setError("");setStatus("Mengunduh satu file terpilih dan menyimpannya ke pustaka privat...");
  try{const response=await fetch("/api/soundza/import",{method:"POST",headers:{"X-Studio-Upload-Key":key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({soundId:sound.id,searchId})});
   const payload=await response.json() as {stored?:boolean;alreadyExists?:boolean;assetId?:string;title?:string;error?:string};
   if(!response.ok||!payload.stored||!payload.assetId)throw new Error(payload.error||"Suara gagal ditambahkan ke pustaka.");
   setStatus(payload.alreadyExists?"Suara ini sudah ada di pustaka privat. Katalog diperbarui.":"Berhasil menyimpan "+(payload.title||sound.title)+" ke pustaka privat. Katalog diperbarui.");
   await onImported(key);
  }catch(reason){setError(reason instanceof Error?reason.message:"Impor suara Soundza gagal.");setStatus("");}finally{setImportingId("");}
 }
 return <section className="soundza-picker" aria-label="Pencarian Soundza">
  <div className="soundza-picker-heading"><div><span className="eyebrow">SOUND LIBRARY · PRIMARY SOURCE</span><h3>Cari SFX & BGM dari Soundza</h3><p>Putar preview terlebih dahulu. File master baru diunduh saat kamu menambahkannya ke pustaka.</p></div><a href="https://soundza.com" target="_blank" rel="noreferrer">Powered by soundza ↗</a></div>
  <div className="soundza-type-tabs" role="group" aria-label="Jenis suara">
   <button type="button" className={type==="sound_effect"?"is-active":""} aria-pressed={type==="sound_effect"} onClick={()=>setType("sound_effect")}>SFX</button>
   <button type="button" className={type==="music"?"is-active":""} aria-pressed={type==="music"} onClick={()=>setType("music")}>Musik / BGM</button>
   <button type="button" className={type==="ambience"?"is-active":""} aria-pressed={type==="ambience"} onClick={()=>setType("ambience")}>Ambience</button>
  </div>
  <form className="soundza-search-form" onSubmit={event=>void searchSounds(event)}>
   <input value={query} onChange={event=>setQuery(event.target.value)} placeholder={type==="sound_effect"?"Contoh: soft cinematic whoosh, footsteps...":type==="music"?"Contoh: warm inspirational piano, ambient...":"Contoh: gentle rain, forest ambience..."} maxLength={200}/>
   <button type="submit" disabled={loading}>{loading?"Mencari...":"Cari Soundza"}</button>
  </form>
  {error&&<p className="soundza-error" role="alert">{error}</p>}{status&&<p className="soundza-status" role="status">{status}</p>}
  {sounds.length>0&&<div className="soundza-results">{sounds.map(sound=><article className="soundza-result" key={sound.id}>
   <div className="soundza-result-copy"><strong>{sound.title}</strong><small>{sound.type==="sound_effect"?"SFX":sound.type==="music"?"BGM":"Ambience"}{sound.durationSec!=null?" · "+sound.durationSec.toFixed(1)+" detik":""}{sound.fileExtension?" · "+sound.fileExtension.toUpperCase():""}</small>
    {sound.description&&<p>{sound.description}</p>}{sound.tags.length>0&&<span>{sound.tags.slice(0,7).join(" · ")}</span>}
    {sound.previewUrl?<audio controls preload="none" src={sound.previewUrl}>Browser tidak mendukung preview audio.</audio>:<small>Preview belum tersedia untuk suara ini.</small>}
   </div><div className="soundza-result-action"><button type="button" onClick={()=>void addSound(sound)} disabled={Boolean(importingId)}>{importingId===sound.id?"Menyimpan...":"Tambahkan ke Pustaka"}</button>
    {sound.soundUrl&&<a href={sound.soundUrl} target="_blank" rel="noreferrer">Detail suara ↗</a>}<small>{sound.licenseName}</small>
   </div></article>)}</div>}
  <small className="soundza-picker-footnote">Suara mengikuti Soundza Standard License. File pilihan disimpan privat untuk proyek ini; tidak dibagikan sebagai file lepas. <a href="https://soundza.com/license" target="_blank" rel="noreferrer">Baca lisensi</a>.</small>
 </section>;
}
