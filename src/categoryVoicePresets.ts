import { getStudioVoiceById, selectVoiceByNarrative, type PreferredVoiceGender } from "./utils/voiceRouter";

export interface CategoryVoicePreset {
  voiceId: string;
  voiceName: string;
  altVoiceId: string;
  altVoiceName: string;
  mainVoiceId: string;
  mainVoiceName: string;
  selectedBy: "main" | "alternate";
  archetype: string;
  gender: "male" | "female";
}

export function getCategoryVoicePreset(
  category: string,
  narrativeStyle = "Natural",
  _ideaTitle = "",
  preferredGender: PreferredVoiceGender = "auto"
): CategoryVoicePreset {
  const route = selectVoiceByNarrative({ category, narrativeStyle, preferredGender });
  return {
    voiceId: route.voice.voiceId,
    voiceName: route.voice.name,
    altVoiceId: route.alternate.voiceId,
    altVoiceName: route.alternate.name,
    mainVoiceId: route.voice.voiceId,
    mainVoiceName: route.voice.name,
    selectedBy: "main",
    archetype: route.archetype,
    gender: route.resolvedGender
  };
}

export function getElevenLabsVoiceById(voiceId: string): { voiceId: string; voiceName: string } | undefined {
  const voice = getStudioVoiceById(voiceId);
  return voice ? { voiceId: voice.voiceId, voiceName: voice.name } : undefined;
}
