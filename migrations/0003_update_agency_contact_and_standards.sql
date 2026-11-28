-- ELEVANTE Migration 0003: Update public contact email, add UPI payment policy, and remove seeded founder entries

DELETE FROM team_members
WHERE id IN (
  '11111111-1111-4111-8111-111111111101',
  '11111111-1111-4111-8111-111111111102'
);

UPDATE roles
SET description = 'Top-level administrator with full RBAC governance and platform controls.'
WHERE slug = 'super_admin';

UPDATE platform_settings
SET value = '{"name":"ELEVANTE","email":"elevante529@gmail.com","location":"Pune, Maharashtra, India","responseSla":"Within 1–2 business days"}'
WHERE key = 'agency_profile';

INSERT OR REPLACE INTO platform_settings (key, value, description, is_public)
VALUES (
  'payment_policy',
  '{"method":"UPI","upiId":"7822099005-2@ybl","payeeName":"ELEVANTE","cashOnDelivery":false}',
  'Verified UPI digital settlement details (Cash on Delivery disabled)',
  1
);

UPDATE faqs
SET
  question = 'How do project payments work, and is Cash on Delivery accepted?',
  answer = 'Cash on Delivery (COD) is not accepted. ELEVANTE follows a quotation-first model: after you review and approve your written scope quotation, milestone payments are settled digitally via verified UPI (7822099005-2@ybl) using PhonePe, Google Pay, Paytm, or BHIM.'
WHERE id = '66666666-6666-4666-8666-666666666602';

UPDATE site_sections
SET subtitle = 'ELEVANTE partners with businesses, startups, and growing organizations to ship production websites, 3D web experiences, full-stack applications, data automation, AI workflows, and strategic brand design.'
WHERE id = '55555555-5555-4555-8555-555555555501';

