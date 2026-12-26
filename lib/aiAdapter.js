'use strict';

/**
 * Model-Agnostic AI Inspection Adapter.
 * Solves Problem #6 (Vendor Lock-in & Hallucination Risk).
 * Uses real Gemini REST API if GEMINI_API_KEY is present; otherwise runs a
 * calibrated local heuristic inspector so the app works reliably offline.
 */

const MULTILINGUAL_SCRIPTS = {
  en: {
    name: 'English',
    steps: [
      'Pan slowly across the entire stacked lot so at least 80% completion is verified.',
      'Hold the paper with the handwritten challenge code next to the assigned carton shipping mark.',
      'Break the factory tape seal on camera without cutting the feed.',
      'Place a steel mm ruler beside the care label and measure seam stitching margin.',
      'Weigh the master carton on a digital scale and read the total kg clearly.'
    ],
    defectAlert: 'Hold on — zoom into the care label. Potential defect flagged with visual check required.'
  },
  hinglish: {
    name: 'Hinglish',
    steps: [
      'Poore stacked lot par camera dheere ghumaiye taaki kam se kam 80% ready cartons dikhein.',
      'Haath se likha challenge code shipping mark aur barcode ke bilkul paas rakhein.',
      'Camera band kiye bina carton ka tape seal live todiye.',
      'Care label ke paas steel mm ruler rakh kar stitching aur margin clear dikhaiye.',
      'Digital scale par master carton ka weight check karein aur reading camera mein dikhayein.'
    ],
    defectAlert: 'Rukiye — care label pe zoom kijiye. Label tilt ya stitch fault lag raha hai, photo capture karein.'
  },
  hi: {
    name: 'हिन्दी (Hindi)',
    steps: [
      'पूरे तैयार माल के ढेर पर धीरे-धीरे कैमरा घुमाएं ताकि कम से कम 80% पैकिंग सत्यापित हो सके।',
      'हाथ से लिखा चुनौती कोड शिपिंग मार्क और बारकोड के ठीक बगल में रखें।',
      'वीडियो बंद किए बिना कार्टन की टेप सील कैमरे के सामने खोलें।',
      'केयर लेबल के पास स्टील रूलर रखकर सिलाई और प्रिंट को साफ दिखाएं।',
      'डिजिटल कांटे पर मास्टर कार्टन का वजन करें और रीडिंग दिखाएं।'
    ],
    defectAlert: 'रुकिए — केयर लेबल पर ज़ूम करें। संभावित लेबल या सिलाई दोष दिखाई दे रहा है।'
  },
  zh: {
    name: '中文 (Mandarin)',
    steps: [
      '请缓慢平移摄像头扫描整批堆放的货箱，确保至少80%已完成包装。',
      '将手写验证码纸条贴在指定外箱唛头和条码旁边。',
      '请勿中断视频，在镜头前拆开外箱封口胶带。',
      '将钢尺放在洗水唛旁，清晰展示缝线边缘与印刷内容。',
      '请将外箱放在电子秤上称重并展示清晰读数。'
    ],
    defectAlert: '请稍等——放大洗水唛位置。检测到疑似缝线或标签偏差，请拍摄特写。'
  },
  vi: {
    name: 'Tiếng Việt (Vietnamese)',
    steps: [
      'Di chuyển camera chậm qua toàn bộ lô hàng để xác nhận ít nhất 80% đã đóng gói.',
      'Đặt tờ giấy ghi mã xác thực viết tay cạnh nhãn vận chuyển và mã vạch thùng.',
      'Mở băng keo niêm phong thùng trực tiếp trước camera, không cắt video.',
      'Đặt thước thép mm cạnh nhãn chăm sóc để kiểm tra đường may và chữ in.',
      'Cân thùng carton trên cân điện tử và quay rõ số ký hiển thị.'
    ],
    defectAlert: 'Dừng lại — phóng to nhãn chăm sóc. Phát hiện nghi vấn lệch nhãn hoặc lỗi đường may.'
  }
};

function getProviderStatus() {
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 8);
  return {
    provider: hasGeminiKey ? 'gemini-live-hybrid' : 'calibrated-local-fallback',
    label: hasGeminiKey ? 'Gemini API Connected' : 'Calibrated Local Simulation Engine',
    liveApiConfigured: hasGeminiKey,
    modelChain: ['gemini-4-live (guidance)', 'deterministic-iso-2859-1 (math)', 'human-qc-escalation (<82% conf)']
  };
}

async function analyzeInspectionObservation({ category, stepName, note, lighting = 'good', noiseLevel = 'moderate', imageBase64 = null }) {
  const status = getProviderStatus();

  // Optional live Gemini call if user provides GEMINI_API_KEY
  if (status.liveApiConfigured && note) {
    try {
      const apiKey = process.env.GEMINI_API_KEY.trim();
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const parts = [
        {
          text: `You are VeriSight AI, a strict visual-only pre-shipment quality inspector.
Category: ${category}
Step: ${stepName}
Lighting condition: ${lighting}
Noise level: ${noiseLevel}
Inspector note: ${note}
Return STRICT JSON only: {"verdict":"ok|defect|recheck","severity":"none|minor|major|critical","confidence":0-100,"guidance":"short actionable instruction","needsHumanEscalation":boolean}`
        }
      ];
      if (imageBase64 && imageBase64.startsWith('data:image/')) {
        const [, metaAndData] = imageBase64.split(',');
        const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z+]+);/);
        if (metaAndData && mimeMatch) {
          parts.push({ inline_data: { mime_type: mimeMatch[1], data: metaAndData } });
        }
      }
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }] })
      });
      if (res.ok) {
        const data = await res.json();
        const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return { ...parsed, source: `Gemini API (${model})` };
        }
      }
    } catch (err) {
      // Gracefully fall back to local calibrated heuristic so floor ops never crash
    }
  }

  // Calibrated deterministic fallback heuristic
  const lower = String(note || '').toLowerCase();
  let verdict = 'ok';
  let severity = 'none';
  let confidence = lighting === 'dim' ? 74 : 91;
  let guidance = 'Frame clear. Record sample and proceed to next carton zone.';

  if (/missing|wrong|barcode|broken|crack|tear|hole|burn|short|shock/.test(lower)) {
    verdict = 'defect';
    severity = /shock|fire|burn|wrong po|missing barcode|sharp/.test(lower) ? 'critical' : 'major';
    confidence = lighting === 'dim' ? 72 : 89;
    guidance = 'Hold steady and capture a macro shot with the steel mm ruler beside the defect.';
  } else if (/crooked|skew|tilt|thread|stain|scuff|crease|smudge|loose|label|blur/.test(lower)) {
    verdict = 'defect';
    severity = /label|skew|tilt/.test(lower) ? 'major' : 'minor';
    confidence = lighting === 'dim' ? 68 : 79; // Intentionally routes borderline label tilt to Human QC review!
    guidance = 'Label or stitch anomaly detected. Because confidence is borderline or visual-only, flag for 3-min Human QC sign-off.';
  } else if (lighting === 'dim') {
    verdict = 'recheck';
    severity = 'none';
    confidence = 65;
    guidance = 'Ambient light is too low for reliable visual detection. Move unit under daylight or turn on torch before continuing.';
  }

  return {
    verdict,
    severity,
    confidence,
    guidance,
    needsHumanEscalation: confidence < 82 || severity === 'critical',
    source: 'Calibrated Local Engine (Deterministic Fallback)'
  };
}

module.exports = {
  MULTILINGUAL_SCRIPTS,
  getProviderStatus,
  analyzeInspectionObservation
};
