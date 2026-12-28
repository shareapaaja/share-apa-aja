import { getStudioVoiceById, selectVoiceByNarrative, resolveProjectVoice, type VoiceSelectionState, type VoiceGender } from "./utils/voiceRouter";

export interface CategoryVoicePreset {
  voiceId: string;
  voiceName: string;
  altVoiceId: string;
  altVoiceName: string;
  mainVoiceId: string;
  mainVoiceName: string;
  selectedBy: "main" | "alternate";
  archetype: string;
  gender: VoiceGender;
  reason?: string;
  fallbackCandidateId: string;
}

export function getCategoryVoicePreset(
  category: string,
  narrativeStyle = "Natural",
  ideaTitle = "",
  preferredGender: VoiceGender | "auto" = "auto",
  fullScriptText = "",
  selectionState?: VoiceSelectionState
): CategoryVoicePreset {
  const route = selectionState
    ? resolveProjectVoice({ category, narrativeStyle, fullScriptText: fullScriptText || ideaTitle, selectionState })
    : selectVoiceByNarrative({ category, narrativeStyle, preferredGender, scriptText: fullScriptText || ideaTitle });
  return {
    voiceId: route.voice.voiceId,
    voiceName: route.voice.name,
    altVoiceId: route.alternate.voiceId,
    altVoiceName: route.alternate.name,
    mainVoiceId: route.voice.voiceId,
    mainVoiceName: route.voice.name,
    selectedBy: "main",
    archetype: route.archetype,
    gender: route.resolvedGender,
    reason: route.reason,
    fallbackCandidateId: route.voice.fallbackCandidateId
  };
}

export function getElevenLabsVoiceById(voiceId: string): { voiceId: string; voiceName: string; fallbackCandidateId: string } | undefined {
  const voice = getStudioVoiceById(voiceId);
  return voice ? { voiceId: voice.voiceId, voiceName: voice.name, fallbackCandidateId: voice.fallbackCandidateId } : undefined;
}
