import { useRef, useState } from 'react';

export function useSpeechRecognition(onResult: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const isSupported =
    typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  function createRecognition() {
    const RecognitionConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!RecognitionConstructor) return null;

    const recognition = new RecognitionConstructor();
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let finalText = '';
      let interim = '';

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const text = event.results[index][0].transcript;
        if (event.results[index].isFinal) {
          finalText += text;
        } else {
          interim += text;
        }
      }

      setInterimText(interim);
      if (finalText.trim()) {
        onResult(finalText.trim());
        setInterimText('');
      }
    };

    recognition.onerror = (event) => {
      setError(event.error === 'not-allowed' ? '麦克风权限未开启，文字输入仍可使用。' : '语音识别暂不可用。');
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    return recognition;
  }

  function startListening() {
    if (!isSupported) {
      setError('当前浏览器不支持语音识别，文字输入仍可使用。');
      return;
    }

    const recognition = recognitionRef.current ?? createRecognition();
    if (!recognition) return;

    recognitionRef.current = recognition;
    setError('');
    setInterimText('');
    setIsListening(true);
    recognition.start();
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  return {
    isSupported,
    isListening,
    interimText,
    error,
    startListening,
    stopListening
  };
}
