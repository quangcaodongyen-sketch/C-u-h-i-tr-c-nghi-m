
import React, { useState } from 'react';
import { ExamContent, ExamType } from '../types';
import { Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle, VerticalAlign, PageBreak } from "docx";

interface Props {
  content: ExamContent;
}

const ExamPreview: React.FC<Props> = ({ content }) => {
  const [activeTab, setActiveTab] = useState<'paper' | 'matrix' | 'spec' | 'keys'>('paper');
  const [isDownloading, setIsDownloading] = useState(false);

  const getExamTitle = () => {
    const type = content.request?.examType;
    if (type === ExamType.MIDTERM_1) return "GIỮA HỌC KÌ I";
    if (type === ExamType.MIDTERM_2) return "GIỮA HỌC KÌ II";
    if (type === ExamType.FINAL_1) return "CUỐI HỌC KÌ I";
    if (type === ExamType.FINAL_2) return "CUỐI HỌC KÌ II";
    return "THƯỜNG XUYÊN";
  };

  const createMarksTable = () => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Marks", bold: true, font: "Times New Roman", size: 22 })] })],
              columnSpan: 2,
            }),
            new TableCell({
              width: { size: 15, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Total", bold: true, font: "Times New Roman", size: 22 })] })],
              rowSpan: 2,
            }),
            new TableCell({
              width: { size: 60, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Teacher's remarks", bold: true, font: "Times New Roman", size: 22 })] })],
              rowSpan: 2,
            }),
          ]
        }),
        new TableRow({
          children: [
            new TableCell({
              width: { size: 12.5, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Speak", bold: true, font: "Times New Roman", size: 18 })] })],
            }),
            new TableCell({
              width: { size: 12.5, type: WidthType.PERCENTAGE },
              children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "Write", bold: true, font: "Times New Roman", size: 18 })] })],
            }),
          ]
        }),
        new TableRow({
          height: { value: 600, rule: "atLeast" },
          children: [
            new TableCell({ children: [new Paragraph("")] }),
            new TableCell({ children: [new Paragraph("")] }),
            new TableCell({ children: [new Paragraph("")] }),
            new TableCell({ children: [new Paragraph("")] }),
          ]
        })
      ]
    });
  };

  const createHeaderTable = () => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 45, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "UBND XÃ ĐỒNG YÊN", bold: true, font: "Times New Roman", size: 20 })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "TRƯỜNG THCS ĐỒNG YÊN", bold: true, font: "Times New Roman", size: 20, color: "FF0000" })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "____________________", font: "Times New Roman", size: 20 })] }),
              ]
            }),
            new TableCell({
              width: { size: 55, type: WidthType.PERCENTAGE },
              children: [
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `BÀI KIỂM TRA ĐÁNH GIÁ ${getExamTitle()}`, bold: true, font: "Times New Roman", size: 22 })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "NĂM HỌC: 2025-2026", bold: true, font: "Times New Roman", size: 20 })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Môn: Tiếng Anh ${content.request?.grade || 8}`, bold: true, font: "Times New Roman", size: 20, color: "FF0000" })] }),
                new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Thời gian: ${content.request?.duration || 90} phút`, italic: true, font: "Times New Roman", size: 18 })] }),
              ]
            }),
          ]
        })
      ]
    });
  };

  const processTextToDocx = (text: string): Paragraph[] => {
    const cleanText = text.replace(/\*/g, '').replace(/_+/g, '(........)');
    const lines = cleanText.split('\n');
    const paragraphs: Paragraph[] = [];

    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) return;

      const isMainHeader = trimmed.match(/^[I|V|X]+\./);
      const isPartHeader = trimmed.startsWith("Part");
      
      const p = new Paragraph({
        spacing: { before: (isMainHeader || isPartHeader) ? 120 : 20, after: 40 },
        lineSpacing: { line: 280 }, // 1.15 line height
        children: []
      });

      const parts = trimmed.split(/([A-C]\.)/g);
      parts.forEach(part => {
        const isOption = part.match(/^[A-C]\.$/);
        p.addChildElement(new TextRun({
          text: part,
          bold: !!(isMainHeader || isPartHeader || isOption),
          font: "Times New Roman",
          size: 24 // 12pt
        }));
      });

      paragraphs.push(p);
    });

    return paragraphs;
  };

  const downloadFullDocx = async () => {
    setIsDownloading(true);
    try {
      const docChildren: any[] = [];
      
      docChildren.push(createHeaderTable());
      docChildren.push(new Paragraph({ spacing: { before: 80 } }));
      docChildren.push(new Paragraph({
        children: [
          new TextRun({ text: `Full name: __________________________________, Class: ${content.request?.grade}___`, font: "Times New Roman", size: 24 }),
          new TextRun({ text: "\t\t\t Mã đề 101", font: "Times New Roman", size: 24 })
        ]
      }));
      docChildren.push(new Paragraph({ spacing: { before: 80 } }));
      docChildren.push(createMarksTable());
      docChildren.push(new Paragraph({ spacing: { before: 100 } })); 

      const paperParagraphs = processTextToDocx(content.paper);
      docChildren.push(...paperParagraphs);

      docChildren.push(new Paragraph({ children: [new PageBreak()] }));
      docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "ĐÁP ÁN & HƯỚNG DẪN CHẤM", bold: true, font: "Times New Roman", size: 28 })] }));
      docChildren.push(new Paragraph({ spacing: { before: 100 } }));
      content.answerKey.split('\n').forEach(line => docChildren.push(new Paragraph({ children: [new TextRun({ text: line, font: "Times New Roman", size: 24 })] })));

      docChildren.push(new Paragraph({ children: [new PageBreak()] }));
      docChildren.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "MA TRẬN & BẢNG ĐẶC TẢ", bold: true, font: "Times New Roman", size: 28 })] }));
      docChildren.push(new Paragraph({ spacing: { before: 100 } }));
      content.matrix.split('\n').forEach(line => docChildren.push(new Paragraph({ children: [new TextRun({ text: line, font: "Times New Roman", size: 22 })] })));
      docChildren.push(new Paragraph({ children: [new TextRun({ text: "---------------------------------", font: "Times New Roman", size: 24 })] }));
      content.specification.split('\n').forEach(line => docChildren.push(new Paragraph({ children: [new TextRun({ text: line, font: "Times New Roman", size: 22 })] })));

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
      a.download = `DongYen_Grade${content.request?.grade}_Full.docx`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert("Lỗi khi tạo file Word.");
    } finally {
      setIsDownloading(false);
    }
  };

  const renderFormattedPaper = (text: string) => {
    const cleanText = text.replace(/\*/g, '').replace(/_+/g, '(........)');
    const lines = cleanText.split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return null;
      
      const isMainHeader = trimmed.match(/^[I|V|X]+\./);
      const isPartHeader = trimmed.startsWith("Part");
      const parts = trimmed.split(/([A-C]\.)/g);
      
      return (
        <p key={idx} className={`${isMainHeader || isPartHeader ? 'font-bold mt-3 text-gray-900' : 'font-normal text-gray-700'} mb-1`}>
          {parts.map((part, pIdx) => {
            const isOption = part.match(/^[A-C]\.$/);
            return <span key={pIdx} className={isOption ? 'font-bold mr-1' : ''}>{part}</span>;
          })}
        </p>
      );
    });
  };

  const renderTabContent = () => {
    switch(activeTab) {
      case 'matrix': return <pre className="whitespace-pre-wrap font-serif p-6 bg-gray-50 rounded-2xl border text-sm leading-relaxed">{content.matrix}</pre>;
      case 'spec': return <pre className="whitespace-pre-wrap font-serif p-6 bg-gray-50 rounded-2xl border text-sm leading-relaxed">{content.specification}</pre>;
      case 'keys': return <pre className="whitespace-pre-wrap font-serif p-6 bg-gray-50 rounded-2xl border text-sm leading-relaxed">{content.answerKey}</pre>;
      default: return (
        <div className="max-w-[210mm] mx-auto border-2 border-gray-100 p-8 shadow-inner bg-white min-h-[1000px]">
          <div className="flex justify-between border-b-2 border-black pb-1 mb-2">
            <div className="text-center font-bold">
              <p className="text-xs uppercase">UBND XÃ ĐỒNG YÊN</p>
              <p className="text-xs text-red-600 uppercase">TRƯỜNG THCS ĐỒNG YÊN</p>
              <p className="text-[10px]">____________________</p>
            </div>
            <div className="text-center font-bold">
              <p className="text-xs uppercase">BÀI KIỂM TRA ĐÁNH GIÁ {getExamTitle()}</p>
              <p className="text-xs uppercase">NĂM HỌC: 2025-2026</p>
              <p className="text-xs text-red-600 uppercase">Môn: Tiếng Anh {content.request?.grade}</p>
              <p className="text-[10px] italic">Thời gian: {content.request?.duration} phút</p>
            </div>
          </div>
          <div className="flex justify-between text-[11px] mb-2 font-serif">
            <p>Full name: __________________________, Class: {content.request?.grade}___</p>
            <p>Mã đề 101</p>
          </div>

          <table className="w-full border-collapse border border-gray-400 text-center text-[10px] mb-3 font-serif">
            <thead>
              <tr className="bg-gray-50">
                <th className="border border-gray-400 py-1" colSpan={2}>Marks</th>
                <th className="border border-gray-400 py-1" rowSpan={2}>Total</th>
                <th className="border border-gray-400 py-1" rowSpan={2}>Teacher's remarks</th>
              </tr>
              <tr className="bg-gray-50">
                <th className="border border-gray-400 py-0.5">Speak</th>
                <th className="border border-gray-400 py-0.5">Write</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="border border-gray-400 h-10 w-16"></td><td className="border border-gray-400 h-10 w-16"></td><td className="border border-gray-400 h-10 w-20"></td><td className="border border-gray-400 h-10"></td></tr>
            </tbody>
          </table>

          <div className="times-new-roman text-[12pt] leading-snug text-justify">
            {renderFormattedPaper(content.paper)}
          </div>
        </div>
      );
    }
  };

  return (
    <div className="mt-8 mb-20 animate-fadeIn">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div className="flex bg-gray-200/50 p-1.5 rounded-2xl shadow-inner backdrop-blur-sm">
          <button onClick={() => setActiveTab('paper')} className={`px-6 py-2 rounded-xl font-black text-sm transition-all ${activeTab === 'paper' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>XEM ĐỀ THI</button>
          <button onClick={() => setActiveTab('matrix')} className={`px-6 py-2 rounded-xl font-black text-sm transition-all ${activeTab === 'matrix' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>MA TRẬN</button>
          <button onClick={() => setActiveTab('spec')} className={`px-6 py-2 rounded-xl font-black text-sm transition-all ${activeTab === 'spec' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>ĐẶC TẢ</button>
          <button onClick={() => setActiveTab('keys')} className={`px-6 py-2 rounded-xl font-black text-sm transition-all ${activeTab === 'keys' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>ĐÁP ÁN</button>
        </div>

        <button 
          onClick={downloadFullDocx} 
          disabled={isDownloading} 
          className="px-10 py-5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-black rounded-2xl hover:shadow-2xl hover:scale-105 transition-all flex items-center shadow-xl disabled:bg-gray-400 active:scale-95 text-lg"
        >
          {isDownloading ? <i className="fas fa-spinner fa-spin mr-3"></i> : <i className="fas fa-file-word mr-3"></i>}
          XUẤT ĐỀ CHUẨN ĐỒNG YÊN
        </button>
      </div>

      <div className="bg-gray-100 p-6 md:p-10 rounded-[3rem] border shadow-2xl overflow-auto max-h-[120vh]">
        {renderTabContent()}
      </div>
    </div>
  );
};

export default ExamPreview;
