const DICTIONARY_API_KEY = '8608f14c-2165-4ef4-8e21-860f32106274';
const DICTIONARY_API_BASE = 'https://www.dictionaryapi.com/api/v3/references/collegiate/json';

export interface DictionaryEntry {
  word: string;
  pronunciation?: string;
  definitions: string[];
  audioUrl?: string;
  translatedWord?: string;
  translatedPronunciation?: string;
  translatedAudioUrl?: string;
}

interface DictionaryApiResponse {
  hwi?: {
    hw?: string;
    prs?: Array<{
      sound?: {
        audio?: string;
      };
    }>;
  };
  shortdef?: string[];
}

export async function fetchWordDefinition(word: string): Promise<DictionaryEntry | null> {
  try {
    // Use server proxy to enable usage tracking
    const response = await fetch(`/api/dictionary/${encodeURIComponent(word)}`);
    
    if (!response.ok) {
      throw new Error('Failed to fetch definition');
    }

    const data: DictionaryApiResponse[] = await response.json();
    
    // If no results or suggestions returned
    if (!data || data.length === 0) {
      return null;
    }

    const firstEntry = data[0];
    
    // Check if it's a suggestion (string) instead of a definition (object)
    if (typeof firstEntry === 'string') {
      return null;
    }

    // Extract pronunciation from "hw" field
    const pronunciation = firstEntry.hwi?.hw?.replace(/\*/g, '·') || undefined;

    // Extract definitions from "shortdef" field
    const definitions = firstEntry.shortdef || [];

    // Extract audio URL from "prs" field
    let audioUrl: string | undefined;
    const audioFileName = firstEntry.hwi?.prs?.[0]?.sound?.audio;
    
    if (audioFileName) {
      // Build audio URL according to Merriam-Webster's convention
      const subdirectory = audioFileName.startsWith('bix') 
        ? 'bix'
        : audioFileName.startsWith('gg')
        ? 'gg'
        : audioFileName.match(/^[0-9]/)
        ? 'number'
        : audioFileName[0];
      
      audioUrl = `https://media.merriam-webster.com/audio/prons/en/us/mp3/${subdirectory}/${audioFileName}.mp3`;
    }

    return {
      word,
      pronunciation,
      definitions,
      audioUrl,
    };
  } catch (error) {
    console.error('Error fetching word definition:', error);
    return null;
  }
}

export function extractWords(text: string, minLength: number = 4): string[] {
  // Remove HTML tags
  const cleanText = text.replace(/<[^>]*>/g, ' ');
  
  // Extract words (only letters)
  const words = cleanText.match(/[a-zA-Z]+/g) || [];
  
  // Filter by length and remove duplicates
  const filteredWords = words.filter(word => word.length >= minLength);
  const uniqueWords = Array.from(new Set(filteredWords));
  
  // Sort alphabetically
  return uniqueWords.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

export interface WordWithTranslation {
  english: string;
  translated?: string;
}

export async function extractWordsWithTranslation(
  text: string,
  minLength: number = 4,
  sourceLanguage?: string,
  targetLanguage?: string
): Promise<WordWithTranslation[]> {
  const words = extractWords(text, minLength);
  
  // If no translation languages provided, return words without translation
  if (!sourceLanguage || !targetLanguage) {
    return words.map(word => ({ english: word }));
  }
  
  // Translate all words
  const translationPromises = words.map(async (word) => {
    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: word,
          sourceLanguage,
          targetLanguage,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        return { english: word, translated: data.translatedText };
      }
    } catch (error) {
      console.error(`Failed to translate word: ${word}`, error);
    }
    return { english: word };
  });
  
  return Promise.all(translationPromises);
}
