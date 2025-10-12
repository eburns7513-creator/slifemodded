export async function translateText(
  text: string,
  sourceLanguage: string,
  targetLanguage: string
): Promise<string> {
  const encodedText = encodeURIComponent(text);
  const url = `https://ftapi.pythonanywhere.com/translate?sl=${sourceLanguage}&dl=${targetLanguage}&text=${encodedText}`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data['destination-text']) {
      return data['destination-text'];
    }
    
    throw new Error('Translation failed: No destination text in response');
  } catch (error) {
    console.error('Translation error:', error);
    throw error;
  }
}
