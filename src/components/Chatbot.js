import React, { useState, useEffect, useRef } from "react";
import * as webllm from "@mlc-ai/web-llm";
import { KokoroTTS } from "kokoro-js";
import { pipeline, env } from "@xenova/transformers";
// Inline navigation and summarization functions (moved from dynamicPageReader.js)
const navigationPatterns = [
  /go to (\w+) page/i,
  /show me (\w+) page/i,
  /navigate to (\w+) page/i,
  /open (\w+) page/i,
  /visit (\w+) page/i,
  /(?:about|home|contact|help|phi|kokoro|whisper)/i
];

const summarizationPatterns = [
  /summarize (\w+) page/i,
  /summary of (\w+) page/i,
  /tell me about (\w+) page/i,
  /details about (\w+) page/i,
  /explain (\w+) page/i,
  /describe (\w+) page/i,
  /what is (\w+) page/i,
  /what's on (\w+) page/i
];

// Extract page name from user input
const extractPageName = (input) => {
  const pageKeywords = ['about', 'home', 'contact', 'help', 'phi', 'kokoro', 'whisper'];
  const lowerInput = input.toLowerCase();
  
  // Check for explicit page names
  for (const keyword of pageKeywords) {
    if (lowerInput.includes(keyword)) {
      return keyword;
    }
  }
  
  return null;
};

// Check if input is a summarization request (using your provided logic)
const isSummarizationRequest = (input) => {
  const summaryKeywords = ['summarize', 'summary', 'tell me about', 'details about', 'explain', 'describe'];
  const pageKeywords = ['about', 'home', 'contact', 'help', 'phi', 'kokoro', 'whisper'];
  
  const hasSummaryKeyword = summaryKeywords.some(keyword => input.toLowerCase().includes(keyword));
  const pageMatch = pageKeywords.find(page => input.toLowerCase().includes(page));
  
  if (hasSummaryKeyword && pageMatch) {
    return {
      type: 'summarize',
      page: pageMatch,
      isSummary: true
    };
  }
  
  return {
    type: 'chat',
    isSummary: false
  };
};

// Get current page name from URL
const getCurrentPageName = () => {
  const path = window.location.pathname;
  if (path === '/' || path === '/index.html') return 'home';
  return path.split('/').pop().replace('.html', '') || 'home';
};

// Extract page content dynamically from DOM
const extractPageContent = (pageName) => {
  try {
    const pageNameLower = pageName.toLowerCase();
    
    // Define content extraction strategies for different pages
    const extractionStrategies = {
      'home': () => {
        const hero = document.querySelector('.hero-section, .hero, [class*="hero"]');
        const features = document.querySelectorAll('.feature, [class*="feature"], .card, [class*="card"]');
        let content = '';
        
        if (hero) {
          const heroText = hero.textContent?.trim() || '';
          if (heroText) content += `Welcome Section: ${heroText}\n\n`;
        }
        
        if (features.length > 0) {
          content += 'Key Features:\n';
          features.forEach((feature, index) => {
            const featureText = feature.textContent?.trim();
            if (featureText && featureText.length < 200) {
              content += `${index + 1}. ${featureText}\n`;
            }
          });
        }
        
        return content || 'Welcome to AI Fusion Chat - a multimodal AI assistant with voice capabilities.';
      },
      
      'about': () => {
        const mainContent = document.querySelector('main, .main-content, .content, [role="main"]');
        const sections = document.querySelectorAll('section, .section, [class*="section"]');
        let content = '';
        
        if (mainContent) {
          const mainText = mainContent.textContent?.trim();
          if (mainText) content += mainText.substring(0, 500) + '\n\n';
        }
        
        if (sections.length > 0) {
          sections.forEach((section, index) => {
            const sectionText = section.textContent?.trim();
            if (sectionText && sectionText.length > 50 && sectionText.length < 300) {
              content += `Section ${index + 1}: ${sectionText.substring(0, 200)}\n\n`;
            }
          });
        }
        
        return content || 'This page contains information about AI Fusion Chat and its capabilities.';
      },
      
      'contact': () => {
        // Look for the main content div with text-center class
        const mainDiv = document.querySelector('.text-center, main, .main-content, .content');
        const contactInfo = document.querySelector('.contact-info, [class*="contact"], form');
        const contactDetails = document.querySelectorAll('.contact-detail, [class*="detail"]');
        let content = '';
        
        // First try to get content from the main text-center div
        if (mainDiv) {
          const mainText = mainDiv.textContent?.trim();
          if (mainText && mainText.includes('support@aifusionchat.com')) {
            content += `Contact Information: ${mainText}\n\n`;
          }
        }
        
        // Fallback to the original logic if main div doesn't work
        if (!content && contactInfo) {
          const infoText = contactInfo.textContent?.trim();
          if (infoText) content += `Contact Information: ${infoText}\n\n`;
        }
        
        if (!content && contactDetails.length > 0) {
          content += 'Contact Details:\n';
          contactDetails.forEach((detail, index) => {
            const detailText = detail.textContent?.trim();
            if (detailText && detailText.length < 150) {
              content += `${index + 1}. ${detailText}\n`;
            }
          });
        }
        
        // Final fallback - extract all text content and look for email
        if (!content) {
          const allText = document.body?.textContent?.trim();
          if (allText && allText.includes('support@aifusionchat.com')) {
            content = allText;
          }
        }
        
        return content || 'This page contains contact information and ways to get in touch.';
      },
      
      'help': () => {
        // Look for the main content area first
        const mainContent = document.querySelector('.text-center, main, .main-content, .content');
        let content = '';
        
        if (mainContent) {
          const mainText = mainContent.textContent?.trim();
          if (mainText && mainText.includes('navigate') && mainText.includes('page')) {
            content = mainText;
          }
        }
        
        // Fallback to specific help-related elements
        if (!content) {
          const helpSections = document.querySelectorAll('.help-section, .faq, [class*="help"], [class*="faq"]');
          const instructions = document.querySelectorAll('.instruction, .guide, [class*="instruction"], [class*="guide"]');
          
          if (helpSections.length > 0) {
            helpSections.forEach((section, index) => {
              const sectionText = section.textContent?.trim();
              if (sectionText && sectionText.length > 50 && sectionText.length < 400) {
                content += `Help Section ${index + 1}: ${sectionText.substring(0, 300)}\n\n`;
              }
            });
          }
          
          if (instructions.length > 0) {
            content += 'Instructions:\n';
            instructions.forEach((instruction, index) => {
              const instructionText = instruction.textContent?.trim();
              if (instructionText && instructionText.length < 200) {
                content += `${index + 1}. ${instructionText}\n`;
              }
            });
          }
        }
        
        return content || 'This page contains help information and usage instructions for navigating the website using voice or text commands.';
      },
      
      'phi': () => {
        const phiContent = document.querySelector('[class*="phi"], .model-info, .ai-info');
        const modelDetails = document.querySelectorAll('.model-detail, [class*="model"]');
        let content = '';
        
        if (phiContent) {
          const phiText = phiContent.textContent?.trim();
          if (phiText) content += `Phi Model Information: ${phiText}\n\n`;
        }
        
        if (modelDetails.length > 0) {
          modelDetails.forEach((detail, index) => {
            const detailText = detail.textContent?.trim();
            if (detailText && detailText.length < 200) {
              content += `Detail ${index + 1}: ${detailText}\n`;
            }
          });
        }
        
        return content || 'Phi-3 is a powerful language model that powers the chat functionality of this application.';
      },
      
      'kokoro': () => {
        const kokoroContent = document.querySelector('[class*="kokoro"], .tts-info, .voice-info');
        const voiceDetails = document.querySelectorAll('.voice-detail, [class*="voice"]');
        let content = '';
        
        if (kokoroContent) {
          const kokoroText = kokoroContent.textContent?.trim();
          if (kokoroText) content += `Kokoro TTS Information: ${kokoroText}\n\n`;
        }
        
        if (voiceDetails.length > 0) {
          voiceDetails.forEach((detail, index) => {
            const detailText = detail.textContent?.trim();
            if (detailText && detailText.length < 200) {
              content += `Voice Detail ${index + 1}: ${detailText}\n`;
            }
          });
        }
        
        return content || 'Kokoro TTS provides high-quality text-to-speech functionality for voice responses.';
      },
      
      'whisper': () => {
        const whisperContent = document.querySelector('[class*="whisper"], .stt-info, .speech-info');
        const speechDetails = document.querySelectorAll('.speech-detail, [class*="speech"]');
        let content = '';
        
        if (whisperContent) {
          const whisperText = whisperContent.textContent?.trim();
          if (whisperText) content += `Whisper Information: ${whisperText}\n\n`;
        }
        
        if (speechDetails.length > 0) {
          speechDetails.forEach((detail, index) => {
            const detailText = detail.textContent?.trim();
            if (detailText && detailText.length < 200) {
              content += `Speech Detail ${index + 1}: ${detailText}\n`;
            }
          });
        }
        
        return content || 'Whisper is an advanced speech recognition model that converts voice input to text.';
      }
    };
    
    // Use the appropriate extraction strategy or fallback
    const strategy = extractionStrategies[pageNameLower];
    if (strategy) {
      return strategy();
    }
    
    // Generic fallback for unknown pages (Home, About, Services, etc.)
    const textCenter = document.querySelector('.text-center');
    if (textCenter) {
      // Most pages use .text-center class, extract content from there
      const text = textCenter.textContent?.trim();
      if (text) {
        return text.substring(0, 800);
      }
    }
    
    // Fallback to other common selectors
    const mainContent = document.querySelector('main, .main-content, .content, body');
    if (mainContent) {
      const text = mainContent.textContent?.trim();
      if (text) {
        // Try to find meaningful content by looking for paragraphs, headings, or structured content
        const paragraphs = mainContent.querySelectorAll('p, h1, h2, h3, h4, h5, h6, section, div[class*="content"], div[class*="text"]');
        if (paragraphs.length > 0) {
          let meaningfulContent = '';
          paragraphs.forEach(p => {
            const pText = p.textContent?.trim();
            if (pText && pText.length > 20 && pText.length < 300) {
              meaningfulContent += pText + '\n\n';
            }
          });
          if (meaningfulContent) {
            return meaningfulContent.substring(0, 800);
          }
        }
        return text.substring(0, 800);
      }
    }
    
    return `Content for ${pageName} page`;
  } catch (error) {
    console.error('Error extracting page content:', error);
    return `Content for ${pageName} page`;
  }
};



// Check if input is a navigation command
const isNavigationCommand = (input) => {
  const navigationKeywords = ['go to', 'show me', 'navigate to', 'open', 'visit', 'take me to'];
  const pageKeywords = ['about', 'home', 'contact', 'help', 'phi', 'kokoro', 'whisper'];
  
  const hasNavigationKeyword = navigationKeywords.some(keyword => input.toLowerCase().includes(keyword));
  const hasPageKeyword = pageKeywords.some(page => input.toLowerCase().includes(page));
  
  return hasNavigationKeyword && hasPageKeyword;
};

// Handle navigation commands
const handleNavigation = (input, setMessages) => {
  try {
    const pageName = extractPageName(input);
    if (!pageName) return false;
    
    const pageDisplayName = pageName === 'home' ? 'Home' : pageName.charAt(0).toUpperCase() + pageName.slice(1);
    
    setMessages(prev => [...prev, { 
      sender: "bot", 
      text: `🚀 Navigating to ${pageDisplayName} page...` 
    }]);
    
    // Navigate after a short delay to show the message
    setTimeout(() => {
      const targetUrl = pageName === 'home' ? '/' : `/${pageName}`;
      window.location.href = targetUrl;
    }, 1000);
    
    return true;
  } catch (error) {
    console.error('Navigation error:', error);
    return false;
  }
};

export default function Chatbot() {
  const [messages, setMessages] = useState([
    { sender: "bot", text: "Hello! I'm your AI assistant. Try: 'go to home page', 'show me about page', 'summarize contact page', or just talk to me!" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [modelLoading, setModelLoading] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const recordingIntervalRef = useRef(null);
  const [audioContext, setAudioContext] = useState(null);
  const engineRef = useRef(null);
  const whisperRef = useRef(null);
  const kokoroRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  // const audioChunksRef = useRef([]); // Not currently used
  const currentAudioElementRef = useRef(null);
  // const currentSpeechUtteranceRef = useRef(null); // Not currently used
  const [isChatbotOpen, setIsChatbotOpen] = useState(true); // New state for chatbot visibility

  // Load all three models from the web
  useEffect(() => {
    async function loadModels() {
      try {
        // Check available models first
        console.log("📋 Available WebLLM models:", webllm.prebuiltAppConfig.model_list.map(m => m.model_id));

        console.log("⏳ Loading Phi-3...");
        engineRef.current = await webllm.CreateMLCEngine("Phi-3-mini-4k-instruct-q4f16_1-MLC");
        console.log("✅ Phi-3 loaded");

        console.log("⏳ Loading Whisper...");
        // Load Whisper model for speech recognition using @xenova/transformers
        try {
          console.log("🎤 Loading Whisper model using @xenova/transformers...");
          
          // Configure Transformers.js environment for better accuracy
          env.allowRemoteModels = true;
          env.useBrowserCache = true;
          env.local_files_only = false;
          
          // Try loading larger model first for better accuracy, then fall back
          const modelOptions = [
            "Xenova/whisper-small",     // Better accuracy than tiny/base
            "Xenova/whisper-base",      // Good balance of speed/accuracy  
            "Xenova/whisper-tiny"       // Fastest but lowest accuracy
          ];
          
          let whisperPipeline = null;
          let loadedModel = null;
          
          for (const modelName of modelOptions) {
            try {
              console.log(`🎤 Attempting to load ${modelName}...`);
              whisperPipeline = await pipeline(
                "automatic-speech-recognition",
                modelName,
                { 
                  quantized: true,
                  use_cache: true,
                  // Add better transcription parameters
                  chunk_length_s: 30,        // Process in 30-second chunks
                  stride_length_s: 5,        // 5-second overlap for continuity
                  return_timestamps: true,   // Get word-level timestamps
                  language: 'en',             // Specify English for better accuracy
                  task: 'transcribe'          // Transcription task (not translation)
                }
              );
              loadedModel = modelName;
              console.log(`✅ ${modelName} loaded successfully`);
              break;
            } catch (modelErr) {
              console.warn(`⚠️ Failed to load ${modelName}:`, modelErr.message);
              continue;
            }
          }
          
          if (whisperPipeline) {
            whisperRef.current = whisperPipeline;
            console.log(`✅ Using ${loadedModel} for speech recognition`);
          } else {
            throw new Error("All Whisper models failed to load");
          }
          
        } catch (err) {
          console.error("❌ Failed to load any Whisper model:", err);
          
          // Final fallback: create a mock whisper function
          console.warn("⚠️ All Xenova Whisper models failed, creating fallback voice input");
          whisperRef.current = {
            isFallback: true,
            processAudio: async (audioBlob) => {
              return { text: "[Voice recognition unavailable - please type your message]" };
            }
          };
        }

        console.log("⏳ Loading Kokoro...");
        // Fix Kokoro loading - use correct API
        kokoroRef.current = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
          dtype: "q8",
          device: "wasm"
        });
        console.log("✅ Kokoro loaded");
        
        setModelLoading(false);
        setLoading(false);
      } catch (err) {
        console.error("❌ Error loading models:", err);
        console.error("Error details:", err.message);
        setLoading(false);
      }
    }

    loadModels();
  }, []);

  // Recording timer effect
  useEffect(() => {
    if (isRecording) {
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
        recordingIntervalRef.current = null;
      }
      setRecordingTime(0);
    }

    return () => {
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    };
  }, [isRecording]);

  // Auto-summarization on page load when navigate from summarize command
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const summarizeParam = urlParams.get('summarize');
    
    if (summarizeParam && !loading) {
      console.log(`🔍 Auto-summarization triggered for: ${summarizeParam}`);
      
      // Small delay to ensure page is fully loaded
      setTimeout(async () => {
        try {
          // Extract content from the current page dynamically
          const pageContent = extractPageContent(summarizeParam.toLowerCase());
          
          if (pageContent) {
            // Generate summary using Phi model with the actual page content
            const contextPrompt = `You are given the content of the ${summarizeParam} page. Please provide a summary based ONLY on the specific content provided below. Do not use any external knowledge or make assumptions about what the page should contain.

Page Content:
${pageContent}

Provide a concise summary that accurately reflects the actual content above. If the content is brief, keep the summary brief. Focus only on what is actually present in this content.`;
            
            try {
              const engine = engineRef.current;
              if (!engine) throw new Error("Phi-3 not loaded");
              
              const reply = await engine.chat.completions.create({
                messages: [{ role: "user", content: contextPrompt }],
              });
              const summary = reply.choices[0].message.content;
              
              // Check if the response is too generic
              const isGenericResponse = (summary.toLowerCase().includes("ai fusion chat") && 
                                      !summary.toLowerCase().includes(summarizeParam.toLowerCase())) ||
                                      (summary.toLowerCase().includes("contact page") && 
                                      !summary.toLowerCase().includes("support@")) ||
                                      summary.toLowerCase().includes("typically") ||
                                      summary.toLowerCase().includes("generally") ||
                                      summary.toLowerCase().includes("usually");
              
              if (isGenericResponse) {
                // Use the actual page content instead of the generic summary
                setMessages(prev => [...prev, {
                  sender: "bot",
                  text: `📋 Here's the information from the ${summarizeParam.charAt(0).toUpperCase() + summarizeParam.slice(1)} page:\n\n${pageContent}`
                }]);
              } else {
                setMessages(prev => [...prev, {
                  sender: "bot",
                  text: `📋 Here's the summary of the ${summarizeParam.charAt(0).toUpperCase() + summarizeParam.slice(1)} page:\n\n${summary}`
                }]);
              }
            } catch (error) {
              console.error('Phi model summarization error:', error);
              // Fallback to simple content display
              setMessages(prev => [...prev, {
                sender: "bot",
                text: `📋 Here's the information from the ${summarizeParam.charAt(0).toUpperCase() + summarizeParam.slice(1)} page:\n\n${pageContent}`
              }]);
            }
            
            // Clear the URL parameter to prevent repeated summarization
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
            setMessages(prev => [...prev, {
              sender: "bot",
              text: `❌ Sorry, I couldn't find content for the ${summarizeParam} page.`
            }]);
            
            // Clear the URL parameter even on error
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        } catch (error) {
          console.error('Auto-summarization error:', error);
          setMessages(prev => [...prev, {
            sender: "bot",
            text: `❌ Sorry, I encountered an error while summarizing the ${summarizeParam} page.`
          }]);
          
          // Clear the URL parameter even on error
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }, 1000);
    }
  }, [loading]); // Only run when loading state changes (page loads)

  // Initialize audio context for recording with better quality settings
  const initAudioContext = async () => {
    if (!audioContext) {
      const context = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 16000, // Whisper expects 16kHz
        latencyHint: 'interactive', // Better for real-time processing
      });
      setAudioContext(context);
      return context;
    }
    return audioContext;
  };

  // Start voice recording
  const startVoiceRecording = async () => {
    try {
      if (!whisperRef.current) {
        alert("Voice recognition model is not available. Please try refreshing the page or check your internet connection.");
        return;
      }

      // Request microphone permission with optimized settings for Whisper
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          sampleSize: 16,
          // Enhanced audio settings for better speech recognition
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          // Additional browser-specific optimizations
          googEchoCancellation: true,
          googNoiseSuppression: true,
          googAutoGainControl: true,
          googHighpassFilter: true,
          googTypingNoiseDetection: true,
          // Experimental: try to get higher quality audio
          mediaSource: 'default',
          // Prefer system default audio processing
          googAudioMirroring: false,
          googNoiseReduction: true
        } 
      });
      
      const context = await initAudioContext();
      const source = context.createMediaStreamSource(stream);
      
      // Create a ScriptProcessorNode with optimal buffer size for speech
      // Smaller buffer size for better real-time processing
      const processor = context.createScriptProcessor(2048, 1, 1);
      const audioData = [];
      let silenceStart = null;
      const silenceThreshold = 0.01; // Adjusted threshold for better voice detection
      const maxRecordingTime = 15000; // 15 seconds max
      const minRecordingTime = 1000;  // 1 second minimum
      
      processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        
        // Apply simple noise gate and normalization
        const processedData = new Float32Array(inputData.length);
        let maxAmplitude = 0;
        
        // First pass: find max amplitude
        for (let i = 0; i < inputData.length; i++) {
          const absSample = Math.abs(inputData[i]);
          if (absSample > maxAmplitude) {
            maxAmplitude = absSample;
          }
        }
        
        // Second pass: apply noise gate and gentle compression
        for (let i = 0; i < inputData.length; i++) {
          let sample = inputData[i];
          
          // Simple noise gate
          if (Math.abs(sample) < silenceThreshold && maxAmplitude < silenceThreshold * 2) {
            sample = 0;
          } else {
            // Gentle compression for better speech clarity
            sample = Math.tanh(sample * 0.8) * 1.2;
          }
          
          processedData[i] = sample;
        }
        
        audioData.push(processedData);
        
        // Voice activity detection for auto-stop
        const isSilent = maxAmplitude < silenceThreshold;
        const currentTime = Date.now();
        
        if (isSilent) {
          if (!silenceStart) {
            silenceStart = currentTime;
          } else if (currentTime - silenceStart > 2000 && audioData.length > minRecordingTime / 2048 * 16000) {
            // 2 seconds of silence and minimum recording time reached
            console.log("🎤 Auto-stopping due to silence");
            stopVoiceRecording();
          }
        } else {
          silenceStart = null; // Reset silence timer when voice detected
        }
      };
      
      source.connect(processor);
      processor.connect(context.destination);
      
      mediaRecorderRef.current = {
        stream,
        processor,
        source,
        audioData,
        startTime: Date.now(),
        silenceStart: null
      };
      
      setIsRecording(true);
      setIsListening(true);
      
      console.log("🎤 Voice recording started with enhanced audio processing");
      
      // Auto-stop after maximum recording time
      setTimeout(() => {
        if (isRecording) {
          console.log("🎤 Auto-stopping after maximum recording time");
          stopVoiceRecording();
        }
      }, maxRecordingTime);
      
    } catch (error) {
      console.error("Error starting voice recording:", error);
      if (error.name === 'NotAllowedError') {
        alert("Microphone access denied. Please allow microphone access to use voice input.");
      } else {
        alert("Failed to start voice recording: " + error.message);
      }
      setIsRecording(false);
      setIsListening(false);
    }
  };

  // Stop voice recording and process with Whisper
  const stopVoiceRecording = async () => {
    if (!mediaRecorderRef.current) return;
    
    const { stream, processor, source, audioData } = mediaRecorderRef.current;
    
    try {
      // Stop all audio processing
      processor.disconnect();
      source.disconnect();
      stream.getTracks().forEach(track => track.stop());
      
      // Combine all audio chunks
      const totalLength = audioData.reduce((acc, chunk) => acc + chunk.length, 0);
      const combinedAudio = new Float32Array(totalLength);
      let offset = 0;
      
      audioData.forEach(chunk => {
        combinedAudio.set(chunk, offset);
        offset += chunk.length;
      });
      
      // Process with Whisper (Xenova models) - Enhanced audio processing
      let transcript = "";
      
      if (whisperRef.current) {
        try {
          console.log("🎤 Processing audio with Whisper...");
          console.log("Audio data length:", combinedAudio.length, "sample rate: 16000Hz");
          
          // Apply audio preprocessing for better accuracy
          const preprocessedAudio = preprocessAudioForWhisper(combinedAudio);
          
          // Check if it's a fallback model
          if (whisperRef.current.isFallback) {
            // Use fallback transcription - convert to blob for fallback
            const audioBlob = float32ArrayToWav(preprocessedAudio);
            const result = await whisperRef.current.processAudio(audioBlob);
            transcript = result.text;
          } else {
            // Xenova Transformers.js pipeline - Pass preprocessed Float32Array
            console.log("🎤 Calling Whisper pipeline with preprocessed audio data...");
            
            // Try multiple approaches for better accuracy
            let result = null;
            
            // First try: Direct Float32Array input
            try {
              result = await whisperRef.current(preprocessedAudio);
              console.log("🎤 Whisper result (direct):", result);
            } catch (directError) {
              console.warn("🎤 Direct audio input failed, trying blob approach...");
              
              // Second try: Convert to blob if direct fails
              const audioBlob = float32ArrayToWav(preprocessedAudio);
              result = await whisperRef.current(audioBlob);
              console.log("🎤 Whisper result (blob):", result);
            }
            
            // Handle different response formats with better error handling
            if (result && result.text) {
              transcript = result.text;
              
              // Post-process the transcription for better accuracy
              transcript = postprocessTranscription(transcript);
              
            } else if (result && typeof result === 'string') {
              transcript = result;
              transcript = postprocessTranscription(transcript);
              
            } else if (result && result.chunks && result.chunks.length > 0) {
              // Handle timestamped chunks format
              transcript = result.chunks.map(chunk => chunk.text).join(' ');
              transcript = postprocessTranscription(transcript);
              
            } else {
              console.warn("🎤 Unexpected Whisper response format:", result);
              transcript = "[Voice transcription format error]";
            }
          }
        } catch (processingErr) {
          console.error("❌ Xenova Whisper transcription failed:", processingErr);
          console.error("Error details:", processingErr.message);
          console.error("Error stack:", processingErr.stack);
          
          // Try alternative approach with original audio if preprocessing failed
          try {
            console.log("🔄 Trying fallback with original audio...");
            const audioBlob = float32ArrayToWav(combinedAudio);
            const result = await whisperRef.current(audioBlob);
            if (result && result.text) {
              transcript = postprocessTranscription(result.text);
            } else {
              transcript = "[Voice transcription failed]";
            }
          } catch (altError) {
            console.error("❌ All transcription attempts failed:", altError);
            transcript = "[Voice transcription failed]";
          }
        }
      } else {
        transcript = "[Voice recognition unavailable]";
      }
      
      setInput(transcript);
      
      console.log("🎤 Whisper transcription:", transcript);
      
    } catch (error) {
      console.error("Error processing voice recording:", error);
      alert("Failed to process voice recording: " + error.message);
    } finally {
      mediaRecorderRef.current = null;
      setIsRecording(false);
      setIsListening(false);
    }
  };

  // Audio preprocessing for better Whisper accuracy
  const preprocessAudioForWhisper = (audioData) => {
    if (!audioData || audioData.length === 0) return audioData;
    
    // Apply a simple high-pass filter to remove low-frequency noise
    const filteredData = new Float32Array(audioData.length);
    const alpha = 0.95; // High-pass filter coefficient
    let previousSample = 0;
    
    for (let i = 0; i < audioData.length; i++) {
      filteredData[i] = audioData[i] - alpha * previousSample;
      previousSample = audioData[i];
    }
    
    // Apply gentle normalization
    let maxAmplitude = 0;
    for (let i = 0; i < filteredData.length; i++) {
      const absSample = Math.abs(filteredData[i]);
      if (absSample > maxAmplitude) {
        maxAmplitude = absSample;
      }
    }
    
    if (maxAmplitude > 0) {
      const targetMax = 0.8; // Target maximum amplitude
      const scaleFactor = targetMax / maxAmplitude;
      
      for (let i = 0; i < filteredData.length; i++) {
        filteredData[i] = filteredData[i] * scaleFactor;
      }
    }
    
    return filteredData;
  };

  // Post-process transcription for better accuracy
  const postprocessTranscription = (text) => {
    if (!text || typeof text !== 'string') return text;
    
    // Remove common artifacts and improve formatting
    let processedText = text;
    
    // Remove Whisper-specific artifacts
    processedText = processedText.replace(/\[.*?\]/g, ''); // Remove [Music], [Applause], etc.
    processedText = processedText.replace(/\(.*?\)/g, ''); // Remove (background noise), etc.
    
    // Clean up punctuation and spacing
    processedText = processedText.replace(/\s+/g, ' '); // Normalize whitespace
    processedText = processedText.replace(/\s*([.!?])\s*/g, '$1 '); // Normalize punctuation spacing
    processedText = processedText.replace(/\s*,\s*/g, ', '); // Normalize comma spacing
    
    // Fix common speech recognition errors
    processedText = processedText.replace(/\bgonna\b/gi, 'going to');
    processedText = processedText.replace(/\bwanna\b/gi, 'want to');
    processedText = processedText.replace(/\bgotta\b/gi, 'got to');
    processedText = processedText.replace(/\bkinda\b/gi, 'kind of');
    processedText = processedText.replace(/\bsorta\b/gi, 'sort of');
    
    // Capitalize first letter and ensure proper sentence structure
    processedText = processedText.trim();
    if (processedText.length > 0) {
      processedText = processedText.charAt(0).toUpperCase() + processedText.slice(1);
      
      // Ensure proper ending punctuation
      if (!/[.!?]$/.test(processedText)) {
        processedText += '.';
      }
    }
    
    return processedText.trim();
  };

  // Convert Float32Array to WAV format for Whisper
  const float32ArrayToWav = (float32Array) => {
    const length = float32Array.length;
    const arrayBuffer = new ArrayBuffer(44 + length * 2);
    const view = new DataView(arrayBuffer);
    
    // WAV header
    const writeString = (offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + length * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 16000, true);
    view.setUint32(28, 16000 * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, length * 2, true);
    
    // Convert float32 to int16 with better clipping
    let offset = 44;
    for (let i = 0; i < length; i++) {
      const sample = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(offset, sample * 0x7FFF, true);
      offset += 2;
    }
    
    return new Blob([arrayBuffer], { type: 'audio/wav' });
  };

  // Toggle voice recording
  const handleVoiceInput = () => {
    if (isRecording) {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  };

  // Handle message send
  async function handleSend() {
    if (!input.trim() || loading) return;
    const userMessage = input.trim();
    setInput("");
    setMessages(prev => [...prev, { sender: "user", text: userMessage }]);
    setLoading(true);

    // Enhanced Navigation commands with better intent detection
    if (isNavigationCommand(userMessage)) {
      const navigationHandled = handleNavigation(userMessage, setMessages);
      if (navigationHandled) {
        setLoading(false);
        return;
      }
    }

    // Page summarization requests
    const summaryCheck = isSummarizationRequest(userMessage);
    if (summaryCheck.isSummary) {
      const pageName = extractPageName(userMessage) || getCurrentPageName();
      console.log('Debug - User message:', userMessage);
      console.log('Debug - Extracted page name:', pageName);
      
      // Extract page content dynamically from the actual page
      const pageContent = extractPageContent(pageName.toLowerCase());
      console.log('Debug - Page content found:', pageContent);
      
      if (!pageContent) {
        setMessages(prev => [...prev, { sender: "bot", text: `Sorry, I couldn't find information about the ${pageName} page.` }]);
        setLoading(false);
        return;
      }

      // Navigate to the page being summarized (if different from current page)
      const currentPage = getCurrentPageName();
      if (pageName.toLowerCase() !== currentPage.toLowerCase()) {
        const pageDisplayName = pageName === 'home' ? 'Home' : pageName.charAt(0).toUpperCase() + pageName.slice(1);
        setMessages(prev => [...prev, { 
          sender: "bot", 
          text: `🚀 Navigating to ${pageDisplayName} page to show you the information...` 
        }]);
        
        // Navigate after a short delay to show the message, with a parameter to trigger auto-summarization
        setTimeout(() => {
          const targetUrl = pageName === 'home' ? '/' : `/${pageName}`;
          window.location.href = `${targetUrl}?summarize=${pageName}`;
        }, 1500);
        
        // Don't process further - let the page load and handle auto-summarization
        setLoading(false);
        return;
      }
      
      // Create a prompt for the Phi model using dynamically extracted content
        const contextPrompt = `CRITICAL INSTRUCTION: You must ONLY use the EXACT information provided below. Do NOT add any external knowledge, general information, or generic descriptions. Use ONLY the specific text I provide.

EXACT PAGE INFORMATION (this is the ONLY text you can use):
${pageContent}

USER REQUEST: "${userMessage}"

YOUR TASK: Provide a summary of the ${pageName} page using ONLY the exact information provided above. Do NOT add any general knowledge about what ${pageName} pages typically contain. Do NOT mention that you're using provided information. Simply summarize the specific content above.

ABSOLUTE REQUIREMENTS:
1. Use ONLY the specific information provided above
2. Do NOT add any external knowledge or generalizations
3. Do NOT talk about AI Fusion Chat as a system
4. Focus ONLY on the actual content from the ${pageName} page
5. If the content is brief, keep your summary brief and factual

RESTRICTION: If you cannot provide a summary based solely on the provided text, say "I can only provide the specific information available on this page" and then list the exact content.`;

      try {
        const engine = engineRef.current;
        if (!engine) throw new Error("Phi-3 not loaded");
        
        const reply = await engine.chat.completions.create({
          messages: [{ role: "user", content: contextPrompt }],
        });
        const aiSummary = reply.choices[0].message.content;

        // Check if Phi model gave a generic response about the system instead of the page
        const isGenericResponse = (aiSummary.toLowerCase().includes('ai fusion chat') && 
                                 !aiSummary.toLowerCase().includes(pageName.toLowerCase())) ||
                                (aiSummary.toLowerCase().includes('contact page') && 
                                !aiSummary.toLowerCase().includes('support@aifusionchat')) ||
                                aiSummary.toLowerCase().includes('typically') ||
                                aiSummary.toLowerCase().includes('generally') ||
                                aiSummary.toLowerCase().includes('usually');
        
        if (isGenericResponse) {
          // Fallback to direct page content
          console.log('Phi model gave generic response, using fallback');
          const botResponse = `📋 Here's the information from the ${pageName} page:\n\n${pageContent}`;
          
          setMessages(prev => [...prev, { sender: "bot", text: botResponse }]);
          
          // Convert fallback response to speech using Kokoro TTS with fallback to browser TTS
          try {
            if (!kokoroRef.current) {
              throw new Error("Kokoro TTS model not loaded");
            }
            
            // Try different Kokoro voices for better clarity
            const voiceOptions = ['af_sarah', 'af_bella', 'af_alloy', 'af_nova'];
            let audio = null;
            let selectedVoice = 'af_sarah';
            
            // Try to generate audio with the preferred voice
            try {
              audio = await kokoroRef.current.generate(botResponse, { voice: selectedVoice });
              console.log(`🔊 Kokoro TTS playing with ${selectedVoice}:`, botResponse);
            } catch (voiceError) {
              console.warn(`⚠️ Voice ${selectedVoice} failed, trying fallback voices...`);
              // Try other voices if the first one fails
              for (const fallbackVoice of voiceOptions.slice(1)) {
                try {
                  audio = await kokoroRef.current.generate(botResponse, { voice: fallbackVoice });
                  selectedVoice = fallbackVoice;
                  console.log(`🔊 Kokoro TTS playing with fallback voice ${selectedVoice}:`, botResponse);
                  break;
                } catch (fbError) {
                  console.warn(`⚠️ Voice ${fallbackVoice} also failed`);
                  continue;
                }
              }
            }
            
            if (audio) {
              const audioBlob = new Blob([audio.toWav()], { type: 'audio/wav' });
              const audioUrl = URL.createObjectURL(audioBlob);
              const audioElement = new Audio(audioUrl);
              
              // Store audio element for stop functionality
              currentAudioElementRef.current = audioElement;
              
              audioElement.onended = () => {
                currentAudioElementRef.current = null;
              };
              
              audioElement.play();
            } else {
              throw new Error("All Kokoro voices failed");
            }
            
          } catch (ttsError) {
            console.error("❌ Kokoro TTS failed:", ttsError);
            console.log("🔄 Falling back to browser native speech synthesis...");
            
            // Fallback to browser's native speech synthesis for clearer voice
            try {
              if ('speechSynthesis' in window) {
                // Cancel any existing speech
                window.speechSynthesis.cancel();
                
                const utterance = new SpeechSynthesisUtterance(botResponse);
                
                // Configure for better clarity
                utterance.rate = 0.9; // Slightly slower for clarity
                utterance.pitch = 1.0; // Natural pitch
                utterance.volume = 1.0; // Full volume
                
                // Try to use a high-quality voice
                const voices = window.speechSynthesis.getVoices();
                const preferredVoices = voices.filter(voice => 
                  voice.lang.includes('en') && 
                  (voice.name.includes('Google') || voice.name.includes('Natural') || voice.name.includes('Enhanced'))
                );
                
                if (preferredVoices.length > 0) {
                  utterance.voice = preferredVoices[0];
                  console.log("🔊 Using browser TTS voice:", preferredVoices[0].name);
                } else if (voices.length > 0) {
                  // Use any available English voice
                  const englishVoices = voices.filter(voice => voice.lang.includes('en'));
                  utterance.voice = englishVoices.length > 0 ? englishVoices[0] : voices[0];
                  console.log("🔊 Using fallback browser TTS voice:", utterance.voice.name);
                }
                
                // Store reference for stop functionality
                currentAudioElementRef.current = utterance;
                
                utterance.onend = () => {
                  currentAudioElementRef.current = null;
                };
                
                window.speechSynthesis.speak(utterance);
              } else {
                throw new Error("Speech synthesis not supported");
              }
            } catch (browserTTSError) {
              console.error("❌ Browser TTS also failed:", browserTTSError);
              setMessages(prev => [...prev, { sender: "bot", text: botResponse + "\n\n[Note: TTS unavailable - both Kokoro and browser speech failed]" }]);
            }
          }
        } else {
          // Use Phi model response
          setMessages(prev => [...prev, { sender: "bot", text: aiSummary }]);
          
          // Convert AI response to speech using Kokoro TTS with fallback to browser TTS
          try {
            if (!kokoroRef.current) {
              throw new Error("Kokoro TTS model not loaded");
            }
            
            // Try different Kokoro voices for better clarity
            const voiceOptions = ['af_sarah', 'af_bella', 'af_alloy', 'af_nova'];
            let audio = null;
            let selectedVoice = 'af_sarah';
            
            // Try to generate audio with the preferred voice
            try {
              audio = await kokoroRef.current.generate(aiSummary, { voice: selectedVoice });
              console.log(`🔊 Kokoro TTS playing with ${selectedVoice}:`, aiSummary);
            } catch (voiceError) {
              console.warn(`⚠️ Voice ${selectedVoice} failed, trying fallback voices...`);
              // Try other voices if the first one fails
              for (const fallbackVoice of voiceOptions.slice(1)) {
                try {
                  audio = await kokoroRef.current.generate(aiSummary, { voice: fallbackVoice });
                  selectedVoice = fallbackVoice;
                  console.log(`🔊 Kokoro TTS playing with fallback voice ${selectedVoice}:`, aiSummary);
                  break;
                } catch (fbError) {
                  console.warn(`⚠️ Voice ${fallbackVoice} also failed`);
                  continue;
                }
              }
            }
            
            if (audio) {
              const audioBlob = new Blob([audio.toWav()], { type: 'audio/wav' });
              const audioUrl = URL.createObjectURL(audioBlob);
              const audioElement = new Audio(audioUrl);
              
              // Store audio element for stop functionality
              currentAudioElementRef.current = audioElement;
              
              audioElement.onended = () => {
                currentAudioElementRef.current = null;
              };
              
              audioElement.play();
            } else {
              throw new Error("All Kokoro voices failed");
            }
            
          } catch (ttsError) {
            console.error("❌ Kokoro TTS failed:", ttsError);
            console.log("🔄 Falling back to browser native speech synthesis...");
            
            // Fallback to browser's native speech synthesis for clearer voice
            try {
              if ('speechSynthesis' in window) {
                // Cancel any existing speech
                window.speechSynthesis.cancel();
                
                const utterance = new SpeechSynthesisUtterance(aiSummary);
                
                // Configure for better clarity
                utterance.rate = 0.9; // Slightly slower for clarity
                utterance.pitch = 1.0; // Natural pitch
                utterance.volume = 1.0; // Full volume
                
                // Try to use a high-quality voice
                const voices = window.speechSynthesis.getVoices();
                const preferredVoices = voices.filter(voice => 
                  voice.lang.includes('en') && 
                  (voice.name.includes('Google') || voice.name.includes('Natural') || voice.name.includes('Enhanced'))
                );
                
                if (preferredVoices.length > 0) {
                  utterance.voice = preferredVoices[0];
                  console.log("🔊 Using browser TTS voice:", preferredVoices[0].name);
                } else if (voices.length > 0) {
                  // Use any available English voice
                  const englishVoices = voices.filter(voice => voice.lang.includes('en'));
                  utterance.voice = englishVoices.length > 0 ? englishVoices[0] : voices[0];
                  console.log("🔊 Using fallback browser TTS voice:", utterance.voice.name);
                }
                
                // Store reference for stop functionality
                currentAudioElementRef.current = utterance;
                
                utterance.onend = () => {
                  currentAudioElementRef.current = null;
                };
                
                window.speechSynthesis.speak(utterance);
              } else {
                throw new Error("Speech synthesis not supported");
              }
            } catch (browserTTSError) {
              console.error("❌ Browser TTS also failed:", browserTTSError);
              setMessages(prev => [...prev, { sender: "bot", text: aiSummary + "\n\n[Note: TTS unavailable - both Kokoro and browser speech failed]" }]);
            }
          }
        }
      } catch (error) {
        console.error("❌ Error generating summary with Phi model:", error);
        // Fallback to simple content display if Phi model fails
        setMessages(prev => [...prev, { sender: "bot", text: `📋 Here's the information from the ${pageName} page:\n\n${pageContent}` }]);
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const engine = engineRef.current;
      if (!engine) throw new Error("Phi-3 not loaded");
      const reply = await engine.chat.completions.create({
        messages: [{ role: "user", content: userMessage }],
      });
      const answer = reply.choices[0].message.content;

      // Convert AI response to speech using Kokoro TTS with fallback to browser TTS
      try {
        if (!kokoroRef.current) {
          throw new Error("Kokoro TTS model not loaded");
        }
        
        // Try different Kokoro voices for better clarity
        const voiceOptions = ['af_sarah', 'af_bella', 'af_alloy', 'af_nova'];
        let audio = null;
        let selectedVoice = 'af_sarah';
        
        // Try to generate audio with the preferred voice
        try {
          audio = await kokoroRef.current.generate(answer, { voice: selectedVoice });
          console.log(`🔊 Kokoro TTS playing with ${selectedVoice}:`, answer);
        } catch (voiceError) {
          console.warn(`⚠️ Voice ${selectedVoice} failed, trying fallback voices...`);
          // Try other voices if the first one fails
          for (const fallbackVoice of voiceOptions.slice(1)) {
            try {
              audio = await kokoroRef.current.generate(answer, { voice: fallbackVoice });
              selectedVoice = fallbackVoice;
              console.log(`🔊 Kokoro TTS playing with fallback voice ${selectedVoice}:`, answer);
              break;
            } catch (fbError) {
              console.warn(`⚠️ Voice ${fallbackVoice} also failed`);
              continue;
            }
          }
        }
        
        if (audio) {
          const audioBlob = new Blob([audio.toWav()], { type: 'audio/wav' });
          const audioUrl = URL.createObjectURL(audioBlob);
          const audioElement = new Audio(audioUrl);
          
          // Store audio element for stop functionality
          currentAudioElementRef.current = audioElement;
          
          audioElement.onended = () => {
            currentAudioElementRef.current = null;
          };
          
          audioElement.play();
        } else {
          throw new Error("All Kokoro voices failed");
        }
        
      } catch (ttsError) {
        console.error("❌ Kokoro TTS failed:", ttsError);
        console.log("🔄 Falling back to browser native speech synthesis...");
        
        // Fallback to browser's native speech synthesis for clearer voice
        try {
          if ('speechSynthesis' in window) {
            // Cancel any existing speech
            window.speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(answer);
            
            // Configure for better clarity
            utterance.rate = 0.9; // Slightly slower for clarity
            utterance.pitch = 1.0; // Natural pitch
            utterance.volume = 1.0; // Full volume
            
            // Try to use a high-quality voice
            const voices = window.speechSynthesis.getVoices();
            const preferredVoices = voices.filter(voice => 
              voice.lang.includes('en') && 
              (voice.name.includes('Google') || voice.name.includes('Natural') || voice.name.includes('Enhanced'))
            );
            
            if (preferredVoices.length > 0) {
              utterance.voice = preferredVoices[0];
              console.log("🔊 Using browser TTS voice:", preferredVoices[0].name);
            } else if (voices.length > 0) {
              // Use any available English voice
              const englishVoices = voices.filter(voice => voice.lang.includes('en'));
              utterance.voice = englishVoices.length > 0 ? englishVoices[0] : voices[0];
              console.log("🔊 Using fallback browser TTS voice:", utterance.voice.name);
            }
            
            // Store reference for stop functionality
            currentAudioElementRef.current = utterance;
            
            utterance.onend = () => {
              currentAudioElementRef.current = null;
            };
            
            window.speechSynthesis.speak(utterance);
          } else {
            throw new Error("Speech synthesis not supported");
          }
        } catch (browserTTSError) {
          console.error("❌ Browser TTS also failed:", browserTTSError);
          setMessages(prev => [...prev, { sender: "bot", text: answer + "\n\n[Note: TTS unavailable - both Kokoro and browser speech failed]" }]);
        }
      }

      setMessages(prev => [...prev, { sender: "bot", text: answer }]);
    } catch (error) {
      console.error("❌ Error generating response:", error);
      setMessages(prev => [...prev, { sender: "bot", text: "Sorry, I encountered an error. Please try again." }]);
    } finally {
      setLoading(false);
    }
  }

  // Stop current audio output (both Kokoro and browser TTS)
  const stopAudioOutput = () => {
    // Stop Kokoro audio
    if (currentAudioElementRef.current && currentAudioElementRef.current.pause) {
      currentAudioElementRef.current.pause();
      currentAudioElementRef.current.currentTime = 0;
      currentAudioElementRef.current = null;
    }
    
    // Stop browser speech synthesis
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    
    console.log("⏹️ Audio output stopped");
  };

  // Toggle chatbot visibility
  const toggleChatbot = () => {
    setIsChatbotOpen(!isChatbotOpen);
  };

  // Open chatbot
  const openChatbot = () => {
    setIsChatbotOpen(true);
  };

  return (
    <>
      {/* Floating button to open chatbot when closed */}
      {!isChatbotOpen && (
        <div style={styles.floatingButton} onClick={openChatbot}>
          <span style={styles.floatingButtonIcon}>💬</span>
        </div>
      )}
      
      {/* Main chatbot container */}
      {isChatbotOpen && (
        <div style={styles.chatContainer}>
          <div style={styles.header}>
            <div style={styles.headerTitle}>🤖 AI Assistant</div>
            <div style={styles.headerSubtitle}>Voice & Text Chat</div>
            {/* Recording indicator */}
            {isRecording && (
              <div style={styles.recordingIndicator}>
                <span style={styles.recordingDot}>🔴</span>
                <span>Recording... {recordingTime}s</span>
              </div>
            )}
            {/* Close button */}
            <button style={styles.closeButton} onClick={toggleChatbot} title="Close chatbot">
              ✕
            </button>
          </div>
          <div style={styles.chatBox}>
            {messages.map((m, i) => (
              <div key={i} style={m.sender === "bot" ? styles.botMsg : styles.userMsg}>
                {m.text}
              </div>
            ))}
            {modelLoading && <div style={styles.loading}>🔄 Loading AI models...</div>}
            {loading && <div style={styles.loading}>🤔 Thinking...</div>}
          </div>
          <div style={styles.inputRow}>
            <button 
              style={{
                ...styles.voiceBtn,
                backgroundColor: isRecording ? '#ff4444' : '#4CAF50',
                color: 'white'
              }} 
              onClick={handleVoiceInput}
              disabled={loading}
              title={isRecording ? "Stop recording" : "Start voice recording"}
            >
              {isRecording ? "⏹️" : "🎤"}
            </button>
            <input
              style={styles.input}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder={isRecording ? "🎤 Recording voice..." : "Type your message or use voice..."}
              disabled={isRecording || loading}
            />
            <button style={styles.btn} onClick={handleSend} disabled={loading || isRecording}>Send</button>
          </div>
          
          {/* Audio control buttons */}
          <div style={styles.audioControls}>
            <button 
              onClick={stopAudioOutput} 
              style={styles.stopBtn}
              disabled={!currentAudioElementRef.current}
              title="Stop current audio output"
            >
              ⏹️ Stop Audio
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// 🎨 Professional styling
  const styles = {
    chatContainer: {
    position: "fixed", bottom: "30px", right: "30px",
    width: "350px", background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", 
    borderRadius: "20px",
    boxShadow: "0 10px 40px rgba(0,0,0,0.3)", 
    display: "flex", 
    flexDirection: "column",
    backdropFilter: "blur(10px)",
    border: "1px solid rgba(255,255,255,0.2)",
  },
    header: {
    padding: "15px",
    background: "rgba(255,255,255,0.1)",
    borderRadius: "20px 20px 0 0",
    textAlign: "center",
    backdropFilter: "blur(10px)",
    position: "relative",
  },
  headerTitle: {
    color: "white",
    fontSize: "16px",
    fontWeight: "bold",
    marginBottom: "3px",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
  },
    headerSubtitle: {
    color: "rgba(255,255,255,0.8)",
    fontSize: "12px",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
  },
  closeButton: {
    position: "absolute",
    top: "15px",
    right: "15px",
    background: "rgba(255,255,255,0.2)",
    border: "none",
    color: "white",
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    cursor: "pointer",
    fontSize: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "all 0.3s ease",
  },
  floatingButton: {
    position: "fixed",
    bottom: "30px",
    right: "30px",
    width: "60px",
    height: "60px",
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    boxShadow: "0 10px 40px rgba(0,0,0,0.3)",
    transition: "all 0.3s ease",
    zIndex: "1000",
  },
  floatingButtonIcon: {
    fontSize: "24px",
    color: "white",
  },
  recordingIndicator: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginTop: "8px",
    padding: "4px 12px",
    backgroundColor: "rgba(255,68,68,0.2)",
    borderRadius: "20px",
    fontSize: "12px",
    color: "#ff4444",
    fontWeight: 500
  },
  recordingDot: {
    fontSize: "10px",
    filter: "drop-shadow(0 0 3px #ff4444)"
  },
  chatBox: { 
    padding: "15px", 
    height: "250px", 
    overflowY: "auto",
    background: "rgba(255,255,255,0.95)",
    margin: "10px",
    borderRadius: "15px",
    backdropFilter: "blur(10px)",
  },
  botMsg: { 
    background: "linear-gradient(135deg, #667eea, #764ba2)", 
    color: "white",
    margin: "6px 0", 
    padding: "8px 12px", 
    borderRadius: "15px 15px 15px 5px",
    maxWidth: "80%",
    alignSelf: "flex-start",
    boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    fontSize: "13px",
    lineHeight: "1.3",
  },
  userMsg: { 
    background: "linear-gradient(135deg, #11998e, #38ef7d)", 
    color: "white",
    margin: "6px 0", 
    padding: "8px 12px", 
    borderRadius: "15px 15px 5px 15px",
    maxWidth: "80%",
    alignSelf: "flex-end",
    textAlign: "right",
    boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    fontSize: "13px",
    lineHeight: "1.3",
  },
  inputRow: { 
    display: "flex", 
    padding: "10px",
    gap: "8px",
    background: "rgba(255,255,255,0.1)",
    margin: "0 10px 10px 10px",
    borderRadius: "20px",
    backdropFilter: "blur(10px)",
  },
  voiceBtn: {
    border: "none",
    background: "linear-gradient(135deg, #ff6b6b, #ee5a24)",
    color: "white",
    padding: "10px 12px",
    borderRadius: "50%",
    cursor: "pointer",
    fontSize: "14px",
    boxShadow: "0 4px 15px rgba(238, 90, 36, 0.4)",
    transition: "all 0.3s ease",
    minWidth: "40px",
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  audioControls: {
    display: "flex",
    justifyContent: "center",
    marginTop: "10px",
    gap: "10px"
  },
  stopBtn: {
    padding: "8px 16px",
    borderRadius: "20px",
    border: "none",
    backgroundColor: "#ff6b6b",
    color: "white",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: "bold",
    transition: "all 0.3s ease",
    opacity: 1
  },
  listening: {
    background: "linear-gradient(135deg, #ff4757, #c44569)",
    animation: "pulse 1.5s infinite",
  },
  input: { 
    flex: 1, 
    border: "none", 
    padding: "12px 15px", 
    outline: "none",
    borderRadius: "20px",
    background: "rgba(255,255,255,0.9)",
    fontSize: "13px",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    boxShadow: "inset 0 2px 5px rgba(0,0,0,0.1)",
  },
  btn: { 
    border: "none", 
    background: "linear-gradient(135deg, #667eea, #764ba2)", 
    color: "#fff", 
    padding: "12px 20px", 
    cursor: "pointer",
    borderRadius: "20px",
    fontWeight: "bold",
    fontSize: "13px",
    boxShadow: "0 4px 15px rgba(102, 126, 234, 0.4)",
    transition: "all 0.3s ease",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
  },
  loading: { 
    color: "#667eea", 
    textAlign: "center",
    fontWeight: "bold",
    padding: "10px",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
  },
};
