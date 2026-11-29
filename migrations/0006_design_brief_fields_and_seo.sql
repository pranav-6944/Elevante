-- ELEVANTE Migration 0006: Add dynamic brief fields for all 3 design services & concise SEO metadata defaults

INSERT OR IGNORE INTO service_form_fields (id, service_id, field_key, label, field_type, placeholder, help_text, options, is_required, display_order, is_active)
VALUES
  (
    '44444444-4444-4444-8444-444444444408',
    '33333333-3333-4333-8333-333333333307',
    'brand_style',
    'Logo Style & Usage Context',
    'select',
    'Select preferred direction',
    'Guides vector geometry, mark simplicity, and typography weight.',
    '["Minimal Wordmark","Geometric Emblem","Monogram / Icon Mark","Refresh of Existing Logo"]',
    1,
    0,
    1
  ),
  (
    '44444444-4444-4444-8444-444444444409',
    '33333333-3333-4333-8333-333333333308',
    'brand_touchpoints',
    'Priority Brand Touchpoints',
    'textarea',
    'e.g. Website UI tokens, Pitch Deck, Social Media Kit, Packaging',
    'Helps scope design tokens, typography hierarchy, and guideline templates.',
    '[]',
    1,
    0,
    1
  ),
  (
    '44444444-4444-4444-8444-444444444410',
    '33333333-3333-4333-8333-333333333309',
    'deck_purpose',
    'Document / Deck Purpose & Slide Count',
    'text',
    'e.g. Seed Investor Pitch Deck (~15 slides) or Enterprise Proposal',
    'Used to estimate copy structuring, custom diagrams, and layout effort.',
    '[]',
    1,
    0,
    1
  );

UPDATE services
SET
  seo_title = COALESCE(seo_title, title || ' Services'),
  seo_description = COALESCE(seo_description, SUBSTR(short_description, 1, 155))
WHERE seo_title IS NULL OR seo_description IS NULL;

