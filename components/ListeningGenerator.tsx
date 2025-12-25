
import React, { useState, useEffect } from 'react';
import * as mammoth from 'mammoth';
import { generateTTS, SpeakerConfig } from '../services/geminiService';

interface Props {
  initialScript?: string;
}

type VoiceID = 'Kore' | 'Fenrir' | 'Charon' | 'Zephyr' | 'Puck';

const MALE_VOICES: { id: VoiceID; name: string; desc: string }[] = [
  { id: 'Kore', name: 'Nam Trầm', desc: 'Giọng nam trung, đĩnh đạc' },
  { id: 'Fenrir', name: 'Nam Mạnh', desc: 'Giọng nam khỏe, dứt khoát' },
  { id: 'Charon', name: 'Nam Ấm', desc: 'Giọng nam truyền cảm' },
];

const FEMALE_VOICES: { id: VoiceID; name: string; desc: string }[] = [
  { id: 'Zephyr', name: 'Nữ Nhẹ', desc: 'Giọng nữ trẻ trung, sáng' },
  { id: 'Puck', name: 'Nữ Ấm', desc: 'Giọng nữ dịu dàng, dễ nghe' },
];

const ListeningGenerator: React.FC<Props> = ({ initialScript }) => {
  const [textP1, setTextP1] = useState('');
  const [textP2, setTextP2] = useState('');
  const [activePart, setActivePart] = useState<1 | 2>(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<'single' | 'multi'>('single');
  
  const [s1Voice, setS1Voice] = useState<VoiceID>('Kore');
  const [s2Voice, setS2Voice] = useState<VoiceID>('Zephyr');
  
  const [repeatsP1, setRepeatsP1] = useState<number>(2);
  const [repeatsP2, setRepeatsP2] = useState<number>(2);

  useEffect(() => {
    if (initialScript) {
      const parts = initialScript.split(/PART\s*2|PHẦN\s*2|Bài\s*2|Part\s*2/i);
      setTextP1(parts[0].replace(/PART\s*1|PHẦN\s*1|Bài\s*1|Part\s*1/i, '').trim());
      if (parts[1]) setTextP2(parts[1].trim());
    }
  }, [initialScript]);

  const base64ToUint8Array = (base64: string) => {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  };

  const createSilence = (seconds: number, sampleRate: number = 24000): Uint8Array => {
    const bytesPerSample = 2; // Int16
    const length = seconds * sampleRate * bytesPerSample;
    return new Uint8Array(length).fill(0);
  };

  const createWavBlob = (pcmData: Uint8Array, sampleRate: number = 24000): Blob => {
    const header = new ArrayBuffer(44);
    const view = new DataView(header);
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 32 + pcmData.length, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, pcmData.length, true);
    return new Blob([header, pcmData], { type: 'audio/wav' });
  };

  const handleGenerateTotal = async () => {
    if (!textP1.trim() && !textP2.trim()) {
      alert("Vui lòng nhập nội dung bài nghe.");
      return;
    }
    setIsGenerating(true);
    setAudioUrl(null);

    try {
      const speakers: SpeakerConfig[] = mode === 'multi' 
        ? [{ name: 'Speaker 1', voice: s1Voice }, { name: 'Speaker 2', voice: s2Voice }]
        : [{ name: 'Narrator', voice: s1Voice }];

      // 1. Tạo các thành phần âm thanh cơ bản
      const [audioP1, audioP2, audioListenAgain, audioEnd] = await Promise.all([
        textP1.trim() ? generateTTS(textP1, speakers) : null,
        textP2.trim() ? generateTTS(textP2, speakers) : null,
        generateTTS("Now listen again.", [{ name: "System", voice: "Zephyr" }]),
        generateTTS("That is the end of the listening part. Thank you for listening. Ting ting ting!", [{ name: "System", voice: "Kore" }])
      ]);

      const silence2s = createSilence(2, 24000);
      const silence5s = createSilence(5, 24000);
      
      const pcmP1 = audioP1 ? base64ToUint8Array(audioP1) : null;
      const pcmP2 = audioP2 ? base64ToUint8Array(audioP2) : null;
      const pcmAgain = audioListenAgain ? base64ToUint8Array(audioListenAgain) : null;
      const pcmEnd = audioEnd ? base64ToUint8Array(audioEnd) : null;

      const finalSegments: Uint8Array[] = [];

      // Xử lý bài nghe 1
      if (pcmP1) {
        for (let i = 0; i < repeatsP1; i++) {
          finalSegments.push(pcmP1);
          if (i < repeatsP1 - 1) {
            finalSegments.push(silence2s);
            if (pcmAgain) finalSegments.push(pcmAgain);
            finalSegments.push(silence2s);
          }
        }
      }

      // Khoảng nghỉ giữa 2 bài
      if (pcmP1 && pcmP2) finalSegments.push(silence5s);

      // Xử lý bài nghe 2
      if (pcmP2) {
        for (let i = 0; i < repeatsP2; i++) {
          finalSegments.push(pcmP2);
          if (i < repeatsP2 - 1) {
            finalSegments.push(silence2s);
            if (pcmAgain) finalSegments.push(pcmAgain);
            finalSegments.push(silence2s);
          }
        }
      }

      // Kết thúc
      if (pcmEnd) {
        finalSegments.push(silence2s);
        finalSegments.push(pcmEnd);
      }

      const totalLength = finalSegments.reduce((acc, p) => acc + p.length, 0);
      const combinedPcm = new Uint8Array(totalLength);
      let offset = 0;
      for (const p of finalSegments) {
        combinedPcm.set(p, offset);
        offset += p.length;
      }

      const wavBlob = createWavBlob(combinedPcm, 24000);
      setAudioUrl(URL.createObjectURL(wavBlob));
    } catch (e) {
      console.error(e);
      alert("Lỗi khi tổng hợp audio. Vui lòng thử lại.");
    } finally {
      setIsGenerating(false);
    }
  };

  const VoiceSelector = ({ label, currentVoice, onSelect, colorClass }: { label: string, currentVoice: VoiceID, onSelect: (v: VoiceID) => void, colorClass: string }) => (
    <div className={`p-8 bg-white rounded-[2.5rem] border-4 border-${colorClass}-100 shadow-sm space-y-6`}>
        <label className={`text-xl font-black text-${colorClass}-700 uppercase flex items-center mb-4`}>
            <i className={`fas fa-microphone-alt mr-3 text-2xl`}></i> {label}
        </label>
        
        <div className="space-y-4">
            <p className="text-sm font-black text-gray-400 uppercase tracking-widest ml-2">Giọng Nam</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {MALE_VOICES.map(v => (
                    <button 
                        key={v.id} 
                        onClick={() => onSelect(v.id)}
                        className={`p-4 rounded-2xl border-4 transition-all flex flex-col items-center ${currentVoice === v.id ? `bg-${colorClass}-50 border-${colorClass}-500 text-${colorClass}-700 shadow-md` : 'border-gray-50 text-gray-400 hover:border-gray-200'}`}
                    >
                        <span className="font-black text-lg">{v.name}</span>
                        <span className="text-[10px] opacity-60 font-bold">{v.desc}</span>
                    </button>
                ))}
            </div>
            
            <p className="text-sm font-black text-gray-400 uppercase tracking-widest ml-2 mt-6">Giọng Nữ</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FEMALE_VOICES.map(v => (
                    <button 
                        key={v.id} 
                        onClick={() => onSelect(v.id)}
                        className={`p-4 rounded-2xl border-4 transition-all flex flex-col items-center ${currentVoice === v.id ? `bg-${colorClass}-50 border-${colorClass}-500 text-${colorClass}-700 shadow-md` : 'border-gray-50 text-gray-400 hover:border-gray-200'}`}
                    >
                        <span className="font-black text-lg">{v.name}</span>
                        <span className="text-[10px] opacity-60 font-bold">{v.desc}</span>
                    </button>
                ))}
            </div>
        </div>
    </div>
  );

  return (
    <div className="bg-white rounded-[3rem] shadow-2xl p-10 border-t-[16px] border-emerald-600 relative overflow-hidden animate-fadeIn mb-20">
      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-emerald-50 rounded-full opacity-40"></div>
      
      <h2 className="text-5xl font-black mb-12 text-gray-900 flex items-center relative uppercase tracking-tight">
        <span className="bg-emerald-100 text-emerald-600 w-20 h-20 rounded-[2rem] flex items-center justify-center mr-8 shadow-sm">
          <i className="fas fa-volume-up"></i>
        </span>
        Hệ Thống Tổng Hợp Audio Bài Nghe
      </h2>

      <div className="space-y-12 relative">
        {/* Điều hướng Part 1 / Part 2 */}
        <div className="flex bg-gray-100 p-2 rounded-[2.5rem] shadow-inner mb-8">
            <button 
                onClick={() => setActivePart(1)}
                className={`flex-1 py-6 rounded-[2rem] font-black text-2xl transition-all ${activePart === 1 ? 'bg-white text-blue-600 shadow-md' : 'text-gray-400'}`}
            >
                <i className="fas fa-edit mr-3"></i> NỘI DUNG BÀI 1
            </button>
            <button 
                onClick={() => setActivePart(2)}
                className={`flex-1 py-6 rounded-[2rem] font-black text-2xl transition-all ${activePart === 2 ? 'bg-white text-indigo-600 shadow-md' : 'text-gray-400'}`}
            >
                <i className="fas fa-edit mr-3"></i> NỘI DUNG BÀI 2
            </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="flex flex-col">
              <div className="flex justify-between items-center mb-6">
                <label className="text-2xl font-black text-gray-400 uppercase tracking-widest ml-4">
                    Kịch bản Bài {activePart}
                </label>
                <div className="flex gap-2">
                    <label className="px-4 py-2 bg-violet-100 text-violet-700 rounded-xl font-bold text-sm cursor-pointer hover:bg-violet-200">
                        <i className="fas fa-file-upload mr-2"></i> TẢI .DOCX
                        <input type="file" accept=".docx" className="hidden" onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
                            if (activePart === 1) setTextP1(result.value); else setTextP2(result.value);
                        }} />
                    </label>
                    <button onClick={() => activePart === 1 ? setTextP1('') : setTextP2('')} className="px-4 py-2 bg-gray-100 text-gray-400 rounded-xl font-bold text-sm hover:bg-gray-200">
                        <i className="fas fa-trash-alt"></i>
                    </button>
                </div>
              </div>
              <textarea 
                rows={10}
                value={activePart === 1 ? textP1 : textP2}
                onChange={(e) => activePart === 1 ? setTextP1(e.target.value) : setTextP2(e.target.value)}
                className="w-full p-10 bg-gray-50 border-4 border-gray-100 rounded-[3rem] focus:border-emerald-500 outline-none text-4xl leading-relaxed font-bold shadow-inner"
                placeholder={`Nhập nội dung bài nghe ${activePart}...`}
              ></textarea>
            </div>

            <div className="space-y-10">
                <div className="bg-emerald-50/30 p-10 rounded-[4rem] border-4 border-white shadow-xl space-y-8">
                    <h4 className="font-black text-emerald-900 uppercase text-2xl mb-2 border-b-4 border-emerald-100 pb-4 flex items-center">
                       <i className="fas fa-cog mr-4"></i> Cấu hình thông minh
                    </h4>
                    
                    <div className="grid grid-cols-2 gap-6">
                        <button onClick={() => setMode('single')} className={`p-6 rounded-[2rem] font-black text-xl transition-all border-4 flex flex-col items-center ${mode === 'single' ? 'bg-emerald-600 text-white border-emerald-300 shadow-lg scale-105' : 'bg-white text-gray-300 border-gray-100'}`}>
                            <i className="fas fa-user text-3xl mb-2"></i> ĐỘC THOẠI
                        </button>
                        <button onClick={() => setMode('multi')} className={`p-6 rounded-[2rem] font-black text-xl transition-all border-4 flex flex-col items-center ${mode === 'multi' ? 'bg-emerald-600 text-white border-emerald-300 shadow-lg scale-105' : 'bg-white text-gray-300 border-gray-100'}`}>
                            <i className="fas fa-comments text-3xl mb-2"></i> HỘI THOẠI
                        </button>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                        <div className="p-6 bg-white rounded-[2rem] border-4 border-blue-100 shadow-sm">
                            <label className="text-sm font-black text-blue-700 uppercase mb-4 block text-center">Lặp Bài 1</label>
                            <div className="flex gap-2">
                                {[1, 2, 3].map(n => (
                                    <button key={n} onClick={() => setRepeatsP1(n)} className={`flex-1 py-3 font-black rounded-xl transition-all ${repeatsP1 === n ? 'bg-blue-600 text-white' : 'bg-gray-50 text-gray-300'}`}>{n}x</button>
                                ))}
                            </div>
                        </div>
                        <div className="p-6 bg-white rounded-[2rem] border-4 border-indigo-100 shadow-sm">
                            <label className="text-sm font-black text-indigo-700 uppercase mb-4 block text-center">Lặp Bài 2</label>
                            <div className="flex gap-2">
                                {[1, 2, 3].map(n => (
                                    <button key={n} onClick={() => setRepeatsP2(n)} className={`flex-1 py-3 font-black rounded-xl transition-all ${repeatsP2 === n ? 'bg-indigo-600 text-white' : 'bg-gray-50 text-gray-300'}`}>{n}x</button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-6">
                        {mode === 'single' ? (
                            <VoiceSelector label="Giọng đọc chính" currentVoice={s1Voice} onSelect={setS1Voice} colorClass="emerald" />
                        ) : (
                            <>
                                <VoiceSelector label="Giọng Speaker 1" currentVoice={s1Voice} onSelect={setS1Voice} colorClass="blue" />
                                <VoiceSelector label="Giọng Speaker 2" currentVoice={s2Voice} onSelect={setS2Voice} colorClass="violet" />
                            </>
                        )}
                    </div>
                </div>

                <button 
                    onClick={handleGenerateTotal}
                    disabled={isGenerating || (!textP1.trim() && !textP2.trim())}
                    className="w-full py-12 bg-emerald-600 text-white font-black text-5xl rounded-[3.5rem] shadow-2xl hover:bg-emerald-700 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 border-b-[16px] border-emerald-900"
                >
                    {isGenerating ? (
                        <span className="flex items-center justify-center">
                            <i className="fas fa-compact-disc fa-spin mr-8"></i> ĐANG XỬ LÝ...
                        </span>
                    ) : (
                        <span className="flex items-center justify-center">
                            <i className="fas fa-magic mr-8"></i> XUẤT AUDIO TỔNG HỢP
                        </span>
                    )}
                </button>
            </div>
        </div>

        {audioUrl && (
          <div className="p-16 bg-gradient-to-br from-emerald-700 to-teal-900 rounded-[5rem] border-8 border-white shadow-2xl flex flex-col items-center animate-fadeIn">
            <div className="w-40 h-40 bg-white text-emerald-600 rounded-full flex items-center justify-center mb-10 shadow-2xl animate-pulse">
                <i className="fas fa-headphones text-7xl"></i>
            </div>
            <h4 className="text-white font-black text-5xl mb-4 italic text-center uppercase tracking-tighter">Audio Bài Nghe Hoàn Tất!</h4>
            <div className="flex gap-4 mb-12">
                <span className="bg-white/20 text-white px-6 py-2 rounded-full font-bold">Bài 1: {repeatsP1} lần</span>
                <span className="bg-white/20 text-white px-6 py-2 rounded-full font-bold">Bài 2: {repeatsP2} lần</span>
                <span className="bg-emerald-400 text-emerald-900 px-6 py-2 rounded-full font-bold">Có Nhạc Kết</span>
            </div>
            
            <audio controls src={audioUrl} className="w-full max-w-5xl h-32 mb-16 filter invert shadow-2xl rounded-full"></audio>
            
            <div className="flex flex-wrap gap-8 justify-center w-full">
                <a href={audioUrl} download={`Audio_Exam_Total_${Date.now()}.wav`} className="flex-1 max-w-2xl py-12 bg-white text-emerald-800 font-black rounded-[3rem] shadow-2xl hover:scale-105 transition-all flex items-center justify-center text-5xl border-b-[16px] border-gray-200">
                    <i className="fas fa-cloud-download-alt mr-8"></i> TẢI AUDIO (.WAV)
                </a>
                <button onClick={() => setAudioUrl(null)} className="px-16 py-12 bg-emerald-950 text-white font-black rounded-[2.5rem] hover:bg-black transition-all text-3xl flex items-center">
                    <i className="fas fa-redo mr-4"></i> LÀM LẠI
                </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ListeningGenerator;
