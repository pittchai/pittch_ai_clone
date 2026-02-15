-- Insert sample reply from Omakazi Beauty (re-attempt with unique ID)
INSERT INTO email_replies (
  user_id,
  email_sequence_id,
  campaign_id,
  brand_id,
  gmail_message_id,
  gmail_thread_id,
  from_email,
  snippet,
  classification,
  received_at
) VALUES (
  'c7e03fc9-778e-4298-aba7-e885378c1009',
  '3febe5a7-1914-4ff9-b7b8-3177d1a0de4d',
  '976582b5-2da8-4c6c-94d2-5156322d3d48',
  '8a586d75-d226-41aa-b683-349bd2c7d6fb',
  'demo_msg_omakazi_reply_002',
  'demo_thread_omakazi_001',
  'comfort.n@omakazi.com',
  'Hi Kainene! Thank you for reaching out. We love your content and would be interested in discussing a potential collaboration. When would you be available for a quick call this week?',
  'human_reply',
  '2025-06-04 14:30:00+00'
) ON CONFLICT DO NOTHING;