-- AI Radar missed new laws because it only watched single old-bill pages (Colorado SB24-205,
-- Canada C-27) and had no row for Illinois, India or Vietnam. Watch listing/feed pages instead,
-- so a NEW bill on a new page is seen. URLs checked live 2026-11-29 (ilga.gov times out from
-- outside the US; kept because it is the only official Illinois source).
UPDATE "radar_coverage" SET "primary_source_urls" = ARRAY[
  'https://leg.colorado.gov/bills?field_subjects_target_id=All&search_api_views_fulltext=artificial+intelligence',
  'https://leg.colorado.gov/bills/sb24-205'
], "instruments_tracked" = 'Colorado AI Act (SB24-205) and any bill replacing or amending it'
WHERE "jurisdiction_name" = 'United States — Colorado';
--> statement-breakpoint
UPDATE "radar_coverage" SET "primary_source_urls" = ARRAY[
  'https://www.parl.ca/legisinfo/en/bills/rss',
  'https://ised-isde.canada.ca/site/innovation-better-canada/en/artificial-intelligence-and-data-act'
], "instruments_tracked" = 'Federal AI and privacy bills (AIDA, successors to C-27), federal AI guidance'
WHERE "jurisdiction_name" = 'Canada';
--> statement-breakpoint
UPDATE "radar_coverage" SET "primary_source_urls" = ARRAY[
  'https://digital-strategy.ec.europa.eu/en/policies/ai-act-implementation',
  'https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai'
], "instruments_tracked" = 'AI Act (Reg. 2024/1689), implementation timeline and Digital/AI Omnibus changes, guidelines'
WHERE "jurisdiction_name" = 'European Union';
--> statement-breakpoint
INSERT INTO "radar_coverage" ("jurisdiction_name", "tier", "region", "country", "state", "instruments_tracked", "primary_source_urls")
VALUES
  ('United States — Illinois', 1, 'North America', 'United States', 'Illinois', 'Frontier AI safety, AI in employment, chatbot and privacy (BIPA) laws', ARRAY['https://www.ilga.gov/']),
  ('India', 1, 'Asia-Pacific', 'India', NULL, 'IT Rules amendments (synthetically generated content), DPDP Act rules, MeitY AI guidance', ARRAY['https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', 'https://egazette.gov.in/']),
  ('Vietnam', 1, 'Asia-Pacific', 'Vietnam', NULL, 'Law on Artificial Intelligence, Digital Technology Industry Law, implementing decrees', ARRAY['https://english.mic.gov.vn/', 'https://chinhphu.vn/'])
ON CONFLICT ("jurisdiction_name") DO NOTHING;
