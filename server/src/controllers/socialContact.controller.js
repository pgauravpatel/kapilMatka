import SocialContactSettings from '../models/SocialContactSettings.js';

const emptySocialContacts = { whatsappNumber: '', telegramChannelUrl: '' };

function toSocialContacts(settings) {
  if (!settings) return emptySocialContacts;
  return {
    whatsappNumber: settings.whatsappNumber,
    telegramChannelUrl: settings.telegramChannelUrl,
  };
}

export async function getSocialContacts(_req, res) {
  const settings = await SocialContactSettings.findById('primary').lean();
  res.status(200).json({ success: true, data: { socialContacts: toSocialContacts(settings) } });
}

export async function updateSocialContacts(req, res) {
  const settings = await SocialContactSettings.findByIdAndUpdate('primary', {
    whatsappNumber: req.validated.body.whatsappNumber.replace(/\D/g, ''),
    telegramChannelUrl: req.validated.body.telegramChannelUrl,
  }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  res.status(200).json({
    success: true,
    message: 'Social contact settings saved',
    data: { socialContacts: toSocialContacts(settings) },
  });
}