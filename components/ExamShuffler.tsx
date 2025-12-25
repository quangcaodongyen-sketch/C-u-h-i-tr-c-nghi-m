
import React, { useState } from 'react';
import * as mammoth from 'mammoth';
import { ShuffleConfig } from '../types';
import { Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, VerticalAlign } from "docx";

interface QuestionBlock {
  id: number;
  originalContent: string;
  body: string;
  options: { label: string; text: string }[];
  isListening: boolean;
  isAnswerShuffled?: boolean; // Đánh dấu để hiển thị preview
}

interface ShuffledResult {
  versionNum: string;
  questions: QuestionBlock[];
}

const ExamShuffler: React.FC = () => {
  const [fileName, setFileName] = useState<string>('');
  const [rawText, setRawText] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [shuffledResults, setShuffledResults] = useState<ShuffledResult[]>([]);
  const [previewVersion, setPreviewVersion] = useState<number | null>(null);

  const [config, setConfig] = useState<ShuffleConfig>({
    shuffleQuestions: true,
    shuffleAnswers: true,
    lockListening: true,
    numVersions: 2,
    qStart: 1,
    qEnd: 40,
    aStart: 1,
    aEnd: 40
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setIsProcessing(true);
    setShuffledResults([]);
    setPreviewVersion(null);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const arrayBuffer = event.target?.result as ArrayBuffer;
        const result = await mammoth.extractRawText({ arrayBuffer });
        setRawText(result.value);
        const qs = parseQuestions(result.value);
        if (qs.length > 0) {
          setConfig(prev => ({ ...prev, qEnd: qs.length, aEnd: qs.length }));
        }
      } catch (err) {
        alert("Lỗi đọc file Word.");
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const parseQuestions = (text: string): QuestionBlock[] => {
    // Regex linh hoạt hơn: bắt được Question, Câu, hoặc số thứ tự đầu dòng
    const qRegex = /(?:Question|Câu|Part|Section|\n)\s*(\d+)\s*[:\.]([\s\S]*?)(?=(?:\n\s*(?:Question|Câu|Part|Section|\d+)\s*[:\.])|$)/gi;
    // Regex đáp án: bắt A. B. C. D. bất kể khoảng trắng hay xuống dòng
    const optRegex = /\b([A-D])[\.\)]\s*([\s\S]*?)(?=\s+\b[A-D][\.\)]|$)/gi;
    
    let questions: QuestionBlock[] = [];
    let match;

    while ((match = qRegex.exec(text)) !== null) {
      const qNum = parseInt(match[1]);
      const content = match[2];
      const options: { label: string; text: string }[] = [];
      let bodyText = content;

      // Tìm tất cả đáp án trong nội dung câu hỏi
      const foundOptions = Array.from(content.matchAll(optRegex));
      foundOptions.forEach(m => {
        options.push({ label: m[1], text: m[2].trim() });
        // Loại bỏ đáp án khỏi body text để chỉ còn lại nội dung câu hỏi
        bodyText = bodyText.replace(m[0], '');
      });

      questions.push({
        id: qNum,
        originalContent: match[0],
        body: bodyText.trim(),
        options,
        isListening: qNum <= 10
      });
    }
    return questions;
  };

  const shuffleArray = <T,>(array: T[]): T[] => {
    const newArr = [...array];
    for (let i = newArr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
    }
    // Nếu mảng có từ 2 phần tử trở lên, đảm bảo nó khác mảng cũ nếu có thể
    if (newArr.length > 1 && JSON.stringify(newArr) === JSON.stringify(array)) {
        return shuffleArray(array); 
    }
    return newArr;
  };

  const handleShuffle = () => {
    if (!rawText) return;
    const originalQuestions = parseQuestions(rawText);
    const results: ShuffledResult[] = [];

    for (let v = 0; v < config.numVersions; v++) {
      let workingQs = [...originalQuestions];

      // 1. Trộn thứ tự CÂU HỎI dựa trên phạm vi index gốc
      if (config.shuffleQuestions) {
        const start = config.qStart - 1;
        const end = config.qEnd;
        const before = workingQs.slice(0, start);
        const toShuffle = workingQs.slice(start, end);
        const after = workingQs.slice(end);
        workingQs = [...before, ...shuffleArray(toShuffle), ...after];
      }

      // 2. Trộn ĐÁP ÁN dựa trên ID gốc (để chính xác với file đề của GV)
      const finalQs = workingQs.map((q, idx) => {
        let finalOptions = [...q.options];
        let isAnswerShuffled = false;

        // Kiểm tra xem ID của câu hỏi này có nằm trong dải cần trộn đáp án không
        if (config.shuffleAnswers && q.id >= config.aStart && q.id <= config.aEnd && q.options.length > 1) {
          finalOptions = shuffleArray(q.options);
          isAnswerShuffled = true;
        }

        return {
          ...q,
          newDisplayId: idx + 1, // Số thứ tự mới hiển thị trên đề
          options: finalOptions,
          isAnswerShuffled
        };
      });

      results.push({
        versionNum: (101 + v).toString(),
        questions: finalQs
      });
    }

    setShuffledResults(results);
    setPreviewVersion(0);
  };

  const generateDocx = async (shuffled: ShuffledResult) => {
    const { versionNum, questions } = shuffled;
    const docChildren: any[] = [];

    // Header & Info
    docChildren.push(createTemplateHeader(versionNum));
    docChildren.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200 },
      children: [new TextRun({ text: "Môn: Tiếng Anh", bold: true, font: "Times New Roman", size: 28 })]
    }));
    docChildren.push(new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "Thời gian: 90 phút", font: "Times New Roman", size: 24 })]
    }));
    docChildren.push(new Paragraph({
      spacing: { before: 200, after: 200 },
      children: [
        new TextRun({ text: `Full name: __________________________, Class: _________, Mã đề: ${versionNum}`, font: "Times New Roman", size: 24 })
      ]
    }));

    docChildren.push(createMarksTable());
    docChildren.push(new Paragraph({ spacing: { before: 300 } }));

    // Questions Content
    questions.forEach((q: any) => {
      docChildren.push(new Paragraph({
        children: [
          new TextRun({ text: `Question ${q.newDisplayId}: `, bold: true, font: "Times New Roman", size: 24 }),
          new TextRun({ text: q.body, font: "Times New Roman", size: 24 })
        ],
        spacing: { before: 200, after: 120 }
      }));

      if (q.options.length > 0) {
        const optionsText = q.options.map((opt: any, idx: number) => (
          new TextRun({ 
            text: `${String.fromCharCode(65 + idx)}. ${opt.text}\t\t`, 
            font: "Times New Roman", 
            size: 24 
          })
        ));
        docChildren.push(new Paragraph({ children: optionsText, spacing: { after: 150 } }));
      }
    });

    const doc = new Document({
      sections: [{
        properties: { page: { margin: { top: 720, bottom: 720, left: 1440, right: 720 } } },
        children: docChildren,
      }],
    });

    const blob = await Packer.toBlob(doc);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `DongYen_MaDe_${versionNum}_${Date.now()}.docx`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const createTemplateHeader = (versionCode: string) => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ children: [new TextRun({ text: "UBND XÃ ĐỒNG YÊN", bold: true, font: "Times New Roman", size: 24 })] })]
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "BÀI KIỂM TRA ĐÁNH GIÁ (TRỘN)", bold: true, font: "Times New Roman", size: 24 })] })]
            }),
          ]
        }),
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: "TRƯỜNG THCS ĐỒNG YÊN", bold: true, font: "Times New Roman", size: 24 })] })]
            }),
            new TableCell({
              children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "NĂM HỌC: 2025 - 2026", bold: true, font: "Times New Roman", size: 24 })] })]
            }),
          ]
        })
      ]
    });
  };

  const createMarksTable = () => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Marks", bold: true, font: "Times New Roman" })] })],
            }),
            new TableCell({
              width: { size: 15, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Total", bold: true, font: "Times New Roman" })] })],
              rowSpan: 2,
            }),
            new TableCell({
              width: { size: 55, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Teacher's remarks", bold: true, font: "Times New Roman" })] })],
              rowSpan: 2,
            }),
          ]
        }),
        new TableRow({
          children: [
            new TableCell({
              children: [
                new Table({
                  width: { size: 100, type: WidthType.PERCENTAGE },
                  rows: [
                    new TableRow({
                      children: [
                        new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Speak", font: "Times New Roman", size: 20 })] })] }),
                        new TableCell({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Write", font: "Times New Roman", size: 20 })] })] }),
                      ]
                    })
                  ]
                })
              ]
            }),
          ]
        }),
        new TableRow({
          height: { value: 600, rule: "atLeast" },
          children: [
            new TableCell({ children: [new Paragraph("")] }),
            new TableCell({ children: [new Paragraph("")] }),
            new TableCell({ children: [new Paragraph("")] }),
          ]
        })
      ]
    });
  };

  const setFullRange = () => {
      const qs = parseQuestions(rawText);
      setConfig(prev => ({
          ...prev,
          qStart: 1,
          qEnd: qs.length,
          aStart: 1,
          aEnd: qs.length
      }));
  };

  return (
    <div className="bg-white rounded-3xl shadow-2xl p-6 border-t-8 border-violet-600 animate-fadeIn">
      <div className="mb-6">
        <h2 className="text-xl font-black text-gray-900 flex items-center mb-2">
          <span className="bg-violet-100 text-violet-600 w-8 h-8 rounded-lg flex items-center justify-center mr-3 shadow-sm">
              <i className="fas fa-random text-sm"></i>
          </span>
          Trộn Đề & Đảo Đáp Án Triệt Để
        </h2>
        <p className="sparkle-rainbow-text text-[10px] ml-11 uppercase tracking-widest font-black">
          Hỗ trợ trộn theo phạm vi • Giữ nguyên logic đề bài • Đảm bảo ngẫu nhiên 100%
        </p>
      </div>
      
      <div className="space-y-4">
        <div className="border-2 border-dashed border-gray-100 rounded-2xl p-6 text-center bg-gray-50/50 hover:bg-white transition-all cursor-pointer relative group">
          <input type="file" accept=".docx" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
          <div className="flex flex-col items-center">
            <i className="fas fa-cloud-upload-alt text-3xl text-violet-400 mb-2 group-hover:scale-110 transition-transform"></i>
            <p className="text-gray-900 font-bold text-sm">{fileName || "Click để tải file Word đề gốc"}</p>
            <p className="text-gray-400 text-[10px] mt-1 italic">Hệ thống sẽ tự động nhận diện số câu hỏi</p>
          </div>
        </div>

        {rawText && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex justify-end">
                <button onClick={setFullRange} className="text-[10px] font-black text-violet-600 bg-violet-50 px-3 py-1 rounded-full hover:bg-violet-100 transition-colors">
                    <i className="fas fa-check-double mr-1"></i> CHỌN TOÀN BỘ CÂU
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 bg-violet-50/50 rounded-2xl border border-violet-100 space-y-3">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={config.shuffleQuestions} onChange={e => setConfig({...config, shuffleQuestions: e.target.checked})} className="w-4 h-4 text-violet-600 rounded" />
                  <span className="font-black text-sm text-violet-900">Trộn thứ tự CÂU HỎI</span>
                </label>
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500">
                  <div className="flex items-center space-x-2">
                    <span>Từ câu:</span>
                    <input type="number" value={config.qStart} onChange={e => setConfig({...config, qStart: parseInt(e.target.value)})} className="w-12 p-1 rounded border border-violet-200 text-center focus:ring-2 ring-violet-200 outline-none" />
                  </div>
                  <div className="flex items-center space-x-2">
                    <span>Đến câu:</span>
                    <input type="number" value={config.qEnd} onChange={e => setConfig({...config, qEnd: parseInt(e.target.value)})} className="w-12 p-1 rounded border border-violet-200 text-center focus:ring-2 ring-violet-200 outline-none" />
                  </div>
                </div>
              </div>

              <div className="p-5 bg-indigo-50/50 rounded-2xl border border-indigo-100 space-y-3">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={config.shuffleAnswers} onChange={e => setConfig({...config, shuffleAnswers: e.target.checked})} className="w-4 h-4 text-indigo-600 rounded" />
                  <span className="font-black text-sm text-indigo-900">Trộn thứ tự ĐÁP ÁN (ABC)</span>
                </label>
                <div className="flex items-center justify-between text-[11px] font-bold text-gray-500">
                  <div className="flex items-center space-x-2">
                    <span>Từ câu:</span>
                    <input type="number" value={config.aStart} onChange={e => setConfig({...config, aStart: parseInt(e.target.value)})} className="w-12 p-1 rounded border border-indigo-200 text-center focus:ring-2 ring-indigo-200 outline-none" />
                  </div>
                  <div className="flex items-center space-x-2">
                    <span>Đến câu:</span>
                    <input type="number" value={config.aEnd} onChange={e => setConfig({...config, aEnd: parseInt(e.target.value)})} className="w-12 p-1 rounded border border-indigo-200 text-center focus:ring-2 ring-indigo-200 outline-none" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl border-2 border-gray-100">
              <span className="text-xs font-black text-gray-600 uppercase tracking-widest">Số lượng mã đề cần tạo:</span>
              <div className="flex items-center space-x-3">
                  <button onClick={() => setConfig(prev => ({...prev, numVersions: Math.max(1, prev.numVersions - 1)}))} className="w-8 h-8 rounded-lg bg-white border shadow-sm text-gray-500">-</button>
                  <span className="w-8 text-center font-black text-xl text-violet-600">{config.numVersions}</span>
                  <button onClick={() => setConfig(prev => ({...prev, numVersions: Math.min(10, prev.numVersions + 1)}))} className="w-8 h-8 rounded-lg bg-white border shadow-sm text-gray-500">+</button>
              </div>
            </div>

            <button onClick={handleShuffle} className="w-full py-5 bg-gradient-to-r from-violet-600 to-indigo-700 text-white font-black rounded-2xl shadow-xl hover:shadow-2xl hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center text-lg">
              <i className="fas fa-random mr-3"></i> TIẾN HÀNH TRỘN ĐỀ
            </button>
          </div>
        )}

        {shuffledResults.length > 0 && (
          <div className="mt-10 space-y-6 border-t-2 border-gray-50 pt-8">
            <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hide">
              {shuffledResults.map((res, idx) => (
                <button 
                  key={idx}
                  onClick={() => setPreviewVersion(idx)}
                  className={`flex-shrink-0 px-5 py-2 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all ${previewVersion === idx ? 'bg-violet-600 text-white shadow-lg' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                >
                  Mã đề {res.versionNum}
                </button>
              ))}
            </div>

            {previewVersion !== null && (
              <div className="animate-fadeIn">
                <div className="flex justify-between items-center mb-4 bg-gray-900 p-4 rounded-2xl shadow-lg">
                  <h3 className="font-black text-white text-sm">
                    <i className="fas fa-eye mr-2 text-violet-400"></i>
                    Bản xem trước Mã đề {shuffledResults[previewVersion].versionNum}
                  </h3>
                  <button onClick={() => generateDocx(shuffledResults[previewVersion])} className="text-[10px] bg-emerald-500 text-white px-4 py-2 rounded-xl font-black hover:bg-emerald-600 transition-all shadow-md active:scale-95">
                    <i className="fas fa-file-download mr-1"></i> XUẤT FILE WORD
                  </button>
                </div>
                
                <div className="bg-white border-4 border-gray-100 p-8 rounded-[2rem] max-h-[500px] overflow-y-auto times-new-roman text-sm shadow-inner relative">
                  <div className="mb-6 text-[10px] font-bold flex justify-between uppercase text-gray-400">
                    <div>UBND XÃ ĐỒNG YÊN<br/>TRƯỜNG THCS ĐỒNG YÊN</div>
                    <div className="text-right">Mã đề: {shuffledResults[previewVersion].versionNum}<br/>Năm học: 2025 - 2026</div>
                  </div>
                  
                  <div className="space-y-6">
                    {shuffledResults[previewVersion].questions.map((q: any) => (
                      <div key={q.newDisplayId} className="relative group p-3 rounded-xl hover:bg-gray-50 transition-colors">
                        <div className="flex items-start">
                             <span className="font-black mr-2 text-blue-600">Question {q.newDisplayId}:</span>
                             <span className="text-gray-800">{q.body}</span>
                             {q.isAnswerShuffled && (
                                 <span className="ml-2 text-[8px] bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full font-black uppercase">Shuffled</span>
                             )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pl-4">
                          {q.options.map((opt: any, oIdx: number) => (
                            <div key={oIdx} className="text-xs italic text-gray-500">
                                <span className="font-black text-gray-700 not-italic">{String.fromCharCode(65 + oIdx)}.</span> {opt.text}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="absolute top-0 left-0 w-full h-10 bg-gradient-to-b from-white to-transparent pointer-events-none sticky"></div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ExamShuffler;
