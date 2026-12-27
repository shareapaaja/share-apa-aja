export interface TokConnectTrendItem {
  hashtag: string;
  description?: string;
  sampleCaptions?: string[];
  categoryLabel?: string;
}

const STOPWORDS_ID = new Set([
  "yang","dan","di","ke","dari","ini","itu","untuk","pada","dengan","adalah","apa","dibalik","balik","tren","tiktok","viral","konteks","video","fyp","indonesia","hari","momen","sedang","ramai","dibicarakan","membuat","kenapa","mengapa","sebenarnya","tentang","sebuah","dalam","karena","jadi","atau","bisa","akan","lebih","sangat","para","agar","juga","saat","ketika","oleh","dapat","tersebut","their","there","this","that","with","from","what","when","where","why","how","trend","trending","viral","video","videos","views","posts","hashtag","for","the","and","you","your","are","was","were","have","has","into","about","just","like"
]);
const GENERIC_HASHTAGS = new Set(["fyp","foryou","foryoupage","viral","trending","tiktok","xyzbca","fyppppppppppppppppppppppppppppppppppppp","relatable","random","xyz"]);

const HASHTAG_ALIASES: Record<string, string> = {
  classmeeting: "class meeting sekolah",
  classmeet: "class meeting sekolah",
  raport: "rapor sekolah pembagian nilai",
  rapor: "rapor sekolah pembagian nilai",
  pembagianraport: "pembagian rapor sekolah",
  nilairapot: "nilai rapor siswa",
  selamathariguru: "hari guru pendidikan sekolah",
  masaindahlainnya: "nostalgia kenangan masa lalu",
  creatorsightsinsightview: "creator search insights tiktok",
};

function cleanWords(value: string): string[] {
  return value.normalize("NFKC")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLocaleLowerCase("id-ID")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(word => word.length > 3 && !STOPWORDS_ID.has(word));
}

function cleanHashtag(value: string): string {
  const raw = value.replace(/^#/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[0-9_]+/g, " ").trim();
  const compact = raw.toLocaleLowerCase("id-ID").replace(/[^\p{L}\p{N}]/gu, "");
  if (GENERIC_HASHTAGS.has(compact)) return "";
  return HASHTAG_ALIASES[compact] || raw.toLocaleLowerCase("id-ID");
}

/** Creates a grounded Google News query from trend metadata, never from generic UI template text. */
export function buildSmartNewsQuery(trend: TokConnectTrendItem): string {
  const hashtagPhrase = cleanHashtag(trend.hashtag || "");
  const context = [trend.description || "", ...(trend.sampleCaptions || [])].join(" ");
  const words = cleanWords(context);
  const frequency = new Map<string, number>();
  for (const word of words) frequency.set(word, (frequency.get(word) || 0) + 1);
  const topContextWords = [...frequency.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, 4)
    .map(([word]) => word);
  const queryTerms = [...new Set([hashtagPhrase, ...topContextWords].filter(Boolean))];
  return queryTerms.join(" ").trim().slice(0, 180);
}

/** Token overlap is used only to shortlist optional news references; it never qualifies an idea. */
export function isTrendNewsMatch(articleText: string, query: string): boolean {
  const anchors = cleanWords(query).filter(word => word.length >= 4);
  if (!anchors.length) return false;
  const articleWords = new Set(cleanWords(articleText));
  const matches = [...new Set(anchors)].filter(word => articleWords.has(word));
  return matches.length >= 2 || (anchors.length === 1 && matches.some(word => word.length >= 7));
}
