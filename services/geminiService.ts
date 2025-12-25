
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { ExamRequest, Grade, ExamType } from "../types";

const EXAM_SYSTEM_INSTRUCTION = `
You are an expert English exam creator for TRƯỜNG THCS ĐỒNG YÊN (Global Success).
Your goal is to generate a standardized exam suite based on the provided Matrix and Specification.

STRICT CONTENT STRUCTURE (36 Questions + 1 Writing Task):
I. LISTENING (10 questions - 2.0 pts)
   Part 1. Questions 1-5: True/False or A/B (1.0 pt)
   Part 2. Questions 6-10: Multiple choice A, B, or C (1.0 pt)
II. LANGUAGE FOCUS (12 questions - 2.4 pts)
   Part 3. Questions 11-22: Multiple choice A, B, or C (Grammar, Vocab, Communication)
III. READING (10 questions - 2.0 pts)
   Part 4. Questions 23-27: Cloze test, 5 blanks, A, B, or C (1.0 pt)
   Part 5. Questions 28-32: Comprehension, 5 questions, A, B, or C (1.0 pt)
IV. WRITING (4 Questions + Paragraph - 1.6 pts)
   Part 6. Questions 33-34: Closest meaning, A, B, or C (0.4 pt)
   Part 7. Questions 35-36: Sentence transformation/Reordering, A, B, or C (0.4 pt)
   Part 8. Paragraph writing (80-100 words) about a topic from Global Success (0.8 pt)

STRICT FORMATTING RULES:
1. NO OPTION D: Only A, B, and C are allowed.
2. NO UNDERLINES: Use (........) for blanks.
3. NO ASTERISKS: Do not use "*" for lists or emphasis.
4. BOLDING:
   - Bold Section Headers: I. LISTENING, II. LANGUAGE FOCUS, etc.
   - Bold Part Headers: Part 1. ..., Part 2. ...
   - Bold Option Letters: **A.**, **B.**, **C.** (Ensure they are formatted as "A. ", "B. ", "C. ")
5. CLEAN START: The "paper" field content must start directly with "I. LISTENING".
6. TOPICS: Strictly use Global Success curriculum topics for Grade {GRADE} (e.g., Communication in the future, Science, Life on other planets for Grade 8).
`;

export const generateExamContent = async (req: ExamRequest) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const examLabel = req.examType === ExamType.FINAL_1 ? "CUỐI HỌC KỲ I" 
                  : req.examType === ExamType.FINAL_2 ? "CUỐI HỌC KỲ II"
                  : req.examType === ExamType.MIDTERM_1 ? "GIỮA HỌC KỲ I"
                  : req.examType === ExamType.MIDTERM_2 ? "GIỮA HỌC KỲ II"
                  : "THƯỜNG XUYÊN";

  const prompt = `
    Hãy biên soạn ĐỀ KIỂM TRA Tiếng Anh lớp ${req.grade} (Sách Global Success).
    Loại đề: ${examLabel}. Phạm vi: ${req.units}. Năm học 2025-2026.
    
    YÊU CẦU ĐẶC BIỆT THEO MẪU:
    - Tổng cộng: 36 câu trắc nghiệm (mỗi câu 0.2đ) + 1 bài viết đoạn văn (0.8đ).
    - KHÔNG có đáp án D. Chỉ A, B, C.
    - KHÔNG có gạch chân, KHÔNG có dấu *.
    - In đậm I, II, III, IV và các Part.
    - Ma trận và đặc tả phải khớp chính xác với cấu trúc 36 câu này.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: prompt,
    config: {
      systemInstruction: EXAM_SYSTEM_INSTRUCTION.replace('{GRADE}', req.grade),
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          paper: { type: Type.STRING },
          answerKey: { type: Type.STRING },
          listeningScript: { type: Type.STRING },
          matrix: { type: Type.STRING },
          specification: { type: Type.STRING },
          rubric: { type: Type.STRING },
        },
        required: ["paper", "answerKey", "listeningScript", "matrix", "specification", "rubric"],
      },
    },
  });

  const result = JSON.parse(response.text);
  return { ...result, request: req };
};

export interface SpeakerConfig {
  name: string;
  voice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
}

export const generateTTS = async (text: string, speakers?: SpeakerConfig[]) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const config: any = {
    responseModalities: [Modality.AUDIO],
  };

  if (speakers && speakers.length >= 2) {
    config.speechConfig = {
      multiSpeakerVoiceConfig: {
        speakerVoiceConfigs: speakers.map(s => ({
          speaker: s.name,
          voiceConfig: { prebuiltVoiceConfig: { voiceName: s.voice } }
        }))
      }
    };
  } else {
    config.speechConfig = {
      voiceConfig: { prebuiltVoiceConfig: { voiceName: speakers?.[0]?.voice || 'Kore' } }
    };
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config,
  });

  return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
};
