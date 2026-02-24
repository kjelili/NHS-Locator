import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Loader2 } from 'lucide-react';

interface VoiceSearchProps {
  onResult: (transcript: string) => void;
  isListening?: boolean;
}

// Check if browser supports speech recognition
const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export default function VoiceSearch({ onResult }: VoiceSearchProps) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    setIsSupported(!!SpeechRecognition);
  }, []);

  const startListening = useCallback(() => {
    if (!SpeechRecognition) {
      setError('Voice search is not supported in this browser');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-GB';

    recognition.onstart = () => {
      setIsListening(true);
      setTranscript('');
      setError(null);
      setShowModal(true);
    };

    recognition.onresult = (event: any) => {
      const current = event.resultIndex;
      const result = event.results[current];
      const text = result[0].transcript;
      
      setTranscript(text);
      
      if (result.isFinal) {
        onResult(text);
        setShowModal(false);
        setIsListening(false);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'not-allowed') {
        setError('Microphone access denied. Please allow microphone access.');
      } else if (event.error === 'no-speech') {
        setError('No speech detected. Please try again.');
      } else {
        setError('Voice search error. Please try again.');
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      recognition.start();
    } catch (err) {
      console.error('Error starting recognition:', err);
      setError('Could not start voice search');
    }
  }, [onResult]);

  const stopListening = () => {
    setIsListening(false);
    setShowModal(false);
  };

  if (!isSupported) {
    return null; // Don't render if not supported
  }

  return (
    <>
      {/* Voice Search Button */}
      <button
        onClick={startListening}
        disabled={isListening}
        className="p-2.5 hover:bg-slate-100 rounded-xl transition-colors group"
        aria-label="Voice search"
        title="Voice search"
      >
        <Mic className={`w-5 h-5 transition-colors ${
          isListening ? 'text-red-500' : 'text-slate-400 group-hover:text-nhs-blue'
        }`} />
      </button>

      {/* Voice Search Modal */}
      <AnimatePresence>
        {showModal && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={stopListening}
              className="fixed inset-0 bg-black/50 z-50"
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 
                       bg-white rounded-2xl shadow-2xl p-8 z-50 w-80 text-center"
            >
              {/* Close button */}
              <button
                onClick={stopListening}
                className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>

              {/* Microphone Animation */}
              <div className="relative w-24 h-24 mx-auto mb-6">
                {/* Pulse rings */}
                {isListening && (
                  <>
                    <motion.div
                      animate={{ scale: [1, 1.5, 1.5], opacity: [0.5, 0, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity }}
                      className="absolute inset-0 bg-red-500/20 rounded-full"
                    />
                    <motion.div
                      animate={{ scale: [1, 1.3, 1.3], opacity: [0.5, 0, 0] }}
                      transition={{ duration: 1.5, repeat: Infinity, delay: 0.2 }}
                      className="absolute inset-0 bg-red-500/20 rounded-full"
                    />
                  </>
                )}
                
                {/* Mic button */}
                <motion.div
                  animate={isListening ? { scale: [1, 1.05, 1] } : {}}
                  transition={{ duration: 0.5, repeat: Infinity }}
                  className={`absolute inset-0 rounded-full flex items-center justify-center ${
                    isListening ? 'bg-red-500' : 'bg-slate-200'
                  }`}
                >
                  {isListening ? (
                    <Mic className="w-10 h-10 text-white" />
                  ) : (
                    <MicOff className="w-10 h-10 text-slate-400" />
                  )}
                </motion.div>
              </div>

              {/* Status Text */}
              <div className="mb-4">
                {isListening ? (
                  <div className="flex items-center justify-center gap-2 text-slate-600">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Listening...</span>
                  </div>
                ) : (
                  <p className="text-slate-500">Tap to speak</p>
                )}
              </div>

              {/* Transcript */}
              {transcript && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-slate-100 rounded-xl p-4 mb-4"
                >
                  <p className="text-slate-800 font-medium">"{transcript}"</p>
                </motion.div>
              )}

              {/* Error */}
              {error && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-red-500 text-sm"
                >
                  {error}
                </motion.p>
              )}

              {/* Hints */}
              <div className="mt-4 text-xs text-slate-400 space-y-1">
                <p>Try saying:</p>
                <p className="text-slate-500">"Find a pharmacy near me"</p>
                <p className="text-slate-500">"GP surgery in Newcastle"</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
