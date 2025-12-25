
import React, { useState } from 'react';
import ExamForm from './components/ExamForm';
import ExamPreview from './components/ExamPreview';
import ExamShuffler from './components/ExamShuffler';
import ListeningGenerator from './components/ListeningGenerator';
import { generateExamContent } from './services/geminiService';
import { ExamRequest, ExamContent } from './types';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'generate' | 'shuffle' | 'listening'>('generate');
  const [isLoading, setIsLoading] = useState(false);
  const [examResult, setExamResult] = useState<ExamContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async (req: ExamRequest) => {
    setIsLoading(true);
    setError(null);
    setExamResult(null);
    try {
      const content = await generateExamContent(req);
      setExamResult(content);
    } catch (err) {
      console.error(err);
      setError("Có lỗi xảy ra trong quá trình biên soạn. Vui lòng kiểm tra lại kết nối hoặc khóa API.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/90 backdrop-blur-lg border-b sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-24 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="bg-gradient-to-br from-blue-600 to-violet-600 text-white p-4 rounded-2xl shadow-xl transform rotate-2">
              <i className="fas fa-graduation-cap text-3xl"></i>
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tighter gradient-text uppercase">Đồng Yên AI</h1>
              <span className="text-[10px] text-blue-600 font-black uppercase tracking-[0.3em] block mt-1">Smart Assessment System</span>
            </div>
          </div>
          
          <nav className="flex space-x-1 bg-gray-100 p-1.5 rounded-2xl shadow-inner">
            <button 
              onClick={() => setActiveTab('generate')}
              className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center ${activeTab === 'generate' ? 'bg-white text-blue-600 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fas fa-magic mr-2"></i> BIÊN SOẠN MỚI
            </button>
            <button 
              onClick={() => setActiveTab('shuffle')}
              className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center ${activeTab === 'shuffle' ? 'bg-white text-violet-600 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fas fa-random mr-2"></i> TRỘN ĐỀ
            </button>
            <button 
              onClick={() => setActiveTab('listening')}
              className={`px-6 py-3 rounded-xl font-black text-sm transition-all flex items-center ${activeTab === 'listening' ? 'bg-white text-emerald-600 shadow-md' : 'text-gray-500 hover:text-gray-800'}`}
            >
              <i className="fas fa-volume-up mr-2"></i> TẠO AUDIO
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-grow max-w-7xl w-full mx-auto px-6 py-12">
        <div className="mb-12 text-center">
            <h2 className="text-6xl font-black text-gray-900 mb-4 tracking-tight">Hệ Thống <span className="text-blue-600">Đề Kiểm Tra</span> Thông Minh</h2>
            <p className="text-xl text-gray-500 font-medium max-w-3xl mx-auto">Trợ lý đắc lực cho giáo viên Tiếng Anh - Trường THCS Đồng Yên</p>
        </div>

        <div className="max-w-5xl mx-auto">
          {error && (
            <div className="mb-8 p-6 bg-red-50 border-4 border-red-100 rounded-3xl text-red-700 font-bold flex items-center">
              <i className="fas fa-exclamation-triangle mr-4 text-2xl"></i>
              {error}
            </div>
          )}

          {activeTab === 'generate' && (
            <div className="space-y-12">
              <ExamForm onSubmit={handleGenerate} isLoading={isLoading} />
              {examResult && <ExamPreview content={examResult} />}
              {isLoading && (
                <div className="flex flex-col items-center justify-center p-20 bg-white rounded-3xl shadow-xl border-2 border-dashed border-blue-200">
                    <div className="w-20 h-20 border-8 border-blue-100 border-t-blue-600 rounded-full animate-spin mb-6"></div>
                    <p className="text-xl font-black text-gray-800">Đang biên soạn nội dung chuyên sâu...</p>
                    <p className="text-gray-400 mt-2 font-medium italic">Quá trình này có thể mất 15-30 giây</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'shuffle' && <ExamShuffler />}
          {activeTab === 'listening' && (
            <ListeningGenerator initialScript={examResult?.listeningScript} />
          )}
        </div>
      </main>

      <footer className="bg-gray-900 text-white py-12 mt-20">
        <div className="max-w-7xl mx-auto px-6 text-center">
            <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">© 2024 THCS ĐỒNG YÊN - AI POWERED EDUCATION</p>
        </div>
      </footer>
    </div>
  );
};

export default App;
