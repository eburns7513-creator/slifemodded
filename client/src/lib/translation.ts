export async function translateText(
  text: string,
  sourceLanguage: string,
  targetLanguage: string
): Promise<string> {
  console.log(`Translating: "${text}" from ${sourceLanguage} to ${targetLanguage}`);
  
  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        sourceLanguage,
        targetLanguage,
      }),
    });
    
    console.log('Translation API response status:', response.status);
    
    if (!response.ok) {
      const errorData = await response.json();
      console.error('Translation API error response:', errorData);
      throw new Error(`Translation API returned ${response.status}: ${errorData.error || 'Unknown error'}`);
    }
    
    const data = await response.json();
    console.log('Translation API response data:', data);
    
    if (data.translatedText) {
      return data.translatedText;
    }
    
    throw new Error('Translation failed: No translated text in response');
  } catch (error) {
    if (error instanceof Error) {
      console.error('Translation error:', error.message);
      throw error;
    } else {
      console.error('Unknown translation error:', error);
      throw new Error('Translation failed with unknown error');
    }
  }
}

export async function translateTextWithAudio(
  text: string,
  sourceLanguage: string,
  targetLanguage: string
): Promise<{ translatedText: string; audioUrl: string | null }> {
  console.log(`Translating with audio: "${text}" from ${sourceLanguage} to ${targetLanguage}`);
  
  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text,
        sourceLanguage,
        targetLanguage,
      }),
    });
    
    console.log('Translation API response status:', response.status);
    
    if (!response.ok) {
      const errorData = await response.json();
      console.error('Translation API error response:', errorData);
      throw new Error(`Translation API returned ${response.status}: ${errorData.error || 'Unknown error'}`);
    }
    
    const data = await response.json();
    console.log('Translation API response data:', data);
    
    if (data.translatedText) {
      return {
        translatedText: data.translatedText,
        audioUrl: data.audioUrl || null
      };
    }
    
    throw new Error('Translation failed: No translated text in response');
  } catch (error) {
    if (error instanceof Error) {
      console.error('Translation error:', error.message);
      throw error;
    } else {
      console.error('Unknown translation error:', error);
      throw new Error('Translation failed with unknown error');
    }
  }
}
