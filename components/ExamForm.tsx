
import React, { useState, useEffect } from 'react';
import { Grade, ExamType, ExamRequest } from '../types';

interface Props {
  onSubmit: (req: ExamRequest) => void;
  isLoading: boolean;
}

const ExamForm: React.FC<Props> = ({ onSubmit, isLoading }) => {
  const [grade, setGrade] = useState<Grade>(Grade.GRADE_6);
  const [examType, setExamType] = useState<ExamType>(ExamType.MIDTERM_1);
  const [units, setUnits] = useState('Unit 1, 2, 3');
  const [duration, setDuration] = useState(90);
  const [versions, setVersions] = useState(1);
  const [includeSpeaking, setIncludeSpeaking] = useState(false);

  useEffect(() => {
    if (examType === ExamType.TEST_15P) {
      setDuration(15);
    } else {
      setDuration(90);
    }

    switch (examType) {
      case ExamType.MIDTERM_1: setUnits('Unit 1, 2, 3'); break;
      case ExamType.MIDTERM_2: setUnits('Unit 7, 8, 9'); break;
      case ExamType.FINAL_1: setUnits('Unit 1-6 (Trọng tâm Unit 4-6)'); break;
      case ExamType.FINAL_2: setUnits('Unit 7-12 (Trọng tâm Unit 10-12)'); break;
      default: setUnits('Unit 1');
    }
  }, [examType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({ grade, examType, units, duration, versions, includeSpeaking });
  };

  return (
    <div className="bg-white rounded-3xl shadow-2xl p-8 border-t-8 border-blue-600 overflow-hidden relative">
      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-blue-50 rounded-full opacity-50"></div>
      
      <h2 className="text-2xl font-black mb-8 text-gray-900 flex items-center relative">
        <span className="bg-blue-100 text-blue-600 w-10 h-10 rounded-xl flex items-center justify-center mr-4 shadow-sm">
            <i className="fas fa-sliders-h"></i>
        </span>
        Thiết Lập Đề Kiểm Tra
      </h2>
      
      <form onSubmit={handleSubmit} className="space-y-6 relative">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 ml-1 uppercase tracking-wider">Khối Lớp</label>
              <select 
                value={grade}
                onChange={(e) => setGrade(e.target.value as Grade)}
                className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-gray-800"
              >
                <option value={Grade.GRADE_6}>Lớp 6</option>
                <option value={Grade.GRADE_7}>Lớp 7</option>
                <option value={Grade.GRADE_8}>Lớp 8</option>
                <option value={Grade.GRADE_9}>Lớp 9</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 ml-1 uppercase tracking-wider">Loại Đề Kiểm Tra</label>
              <select 
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-gray-800"
              >
                <option value={ExamType.TEST_15P}>Kiểm tra 15 phút</option>
                <option value={ExamType.MIDTERM_1}>Giữa kỳ I</option>
                <option value={ExamType.MIDTERM_2}>Giữa kỳ II</option>
                <option value={ExamType.FINAL_1}>Cuối kỳ I</option>
                <option value={ExamType.FINAL_2}>Cuối kỳ II</option>
              </select>
            </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-gray-700 mb-2 ml-1 uppercase tracking-wider">Phạm vi (Units)</label>
          <input 
            type="text"
            value={units}
            onChange={(e) => setUnits(e.target.value)}
            placeholder="Ví dụ: Unit 1, 2, 3"
            className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-gray-800"
          />
          <p className="mt-2 text-xs text-blue-500 font-bold italic">* Hệ thống sẽ tự động phân bổ 70% trọng tâm vào các Unit cuối đối với đề học kỳ.</p>
        </div>

        <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 ml-1 uppercase tracking-wider">Thời gian (Phút)</label>
              <input 
                type="number"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-gray-800"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 ml-1 uppercase tracking-wider">Số mã đề</label>
              <input 
                type="number"
                min="1"
                max="10"
                value={versions}
                onChange={(e) => setVersions(Number(e.target.value))}
                className="w-full p-4 bg-gray-50 border-2 border-gray-100 rounded-2xl focus:ring-4 focus:ring-blue-100 focus:border-blue-500 focus:bg-white transition-all outline-none font-bold text-gray-800"
              />
            </div>
        </div>

        <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-100 flex items-center shadow-inner">
          <label className="flex items-center space-x-4 cursor-pointer w-full">
            <div className="relative">
                <input 
                    type="checkbox"
                    checked={includeSpeaking}
                    onChange={(e) => setIncludeSpeaking(e.target.checked)}
                    className="sr-only peer"
                />
                <div className="w-12 h-7 bg-gray-300 rounded-full peer peer-checked:bg-emerald-500 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:after:translate-x-full shadow-sm"></div>
            </div>
            <span className="text-emerald-900 font-black text-sm uppercase tracking-wide">
              Bao gồm kiểm tra Speaking
            </span>
          </label>
        </div>

        <button 
          type="submit"
          disabled={isLoading}
          className={`w-full py-5 rounded-2xl text-white font-black text-xl shadow-2xl transition-all relative overflow-hidden group ${
            isLoading ? 'bg-gray-400 cursor-not-allowed' : 'bg-gradient-to-r from-blue-600 to-indigo-700 hover:scale-[1.02] active:scale-95'
          }`}
        >
          {isLoading ? (
            <span className="flex items-center justify-center">
              <i className="fas fa-circle-notch fa-spin mr-3"></i> Đang xử lý...
            </span>
          ) : (
            <span className="flex items-center justify-center">
              <i className="fas fa-magic mr-3 group-hover:rotate-12 transition-transform"></i> TẠO ĐỀ KIỂM TRA NGAY
            </span>
          )}
        </button>
      </form>
    </div>
  );
};

export default ExamForm;
