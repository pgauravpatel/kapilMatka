import mongoose from 'mongoose';

export const DEFAULT_NOTICE_BOARD = {
  content: '!!! कल्याण फिक्स सिंगल जोड़ी और पट्टी !!!\nशुक्रवार कल्याण फिक्स गेम पास\nकल्याण { 467 } और { 74 } पास\nSaturday ( शनिवार ) 12/12/2026\nकल्याण में 100% कन्फर्म गेम मिलेगा\n1 ओपन 2 जोडी 2 पत्ती\n101% फिक्स पास होगा सिर्फ 4100/- एडवांस फीस\nकॉल विजय सर',
  footerText: 'लाखो कमाने का मौका',
  phoneNumber: '9187392946',
};

const schema = new mongoose.Schema({
  _id: { type: String, default: 'primary' },
  content: { type: String, default: DEFAULT_NOTICE_BOARD.content, trim: true, maxlength: 4000 },
  footerText: { type: String, default: DEFAULT_NOTICE_BOARD.footerText, trim: true, maxlength: 200 },
  phoneNumber: { type: String, default: DEFAULT_NOTICE_BOARD.phoneNumber, trim: true, match: /^[0-9]{7,15}$/ },
}, { timestamps: true, versionKey: false });

export default mongoose.models.NoticeBoardSettings
  || mongoose.model('NoticeBoardSettings', schema);