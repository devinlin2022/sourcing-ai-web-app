-- =====================================================================
-- Sourcing AI · 公共示例种子数据（可选）
-- 由 supabase/generate-seed.mjs 从前端 mock 生成，与 Demo 界面一致。
-- 使用 ON CONFLICT / NOT EXISTS 跳过已有记录，不需要清空业务数据。
-- 完整非破坏式安装请使用生成的 00_all_in_one.sql。
-- =====================================================================

-- 套餐功能放权
insert into public.plan_features (plan, feature_key) values
('trial', 'category_watch'), ('trial', 'supplier_watch'), ('trial', 'thought_leadership'), ('trial', 'abi'), ('trial', 'rfp'),
('basic', 'category_watch'), ('basic', 'supplier_watch'), ('basic', 'thought_leadership'), ('basic', 'abi'), ('basic', 'rfp'), ('basic', 'mmd'),
('pro', 'category_watch'), ('pro', 'supplier_watch'), ('pro', 'thought_leadership'), ('pro', 'abi'), ('pro', 'rfp'), ('pro', 'mmd'), ('pro', 'risk_mitigation'),
('enterprise', 'category_watch'), ('enterprise', 'supplier_watch'), ('enterprise', 'thought_leadership'), ('enterprise', 'abi'), ('enterprise', 'rfp'), ('enterprise', 'mmd'), ('enterprise', 'risk_mitigation'), ('enterprise', 'strategy_flexibility')
on conflict (plan, feature_key) do nothing;

-- 品类
insert into public.categories (id, slug, name, naics, unspc, spend, report_count, benchmark_count, health_score, health_label, availability, price, competition, risk, mom_delta, yoy_delta, podcast_month, podcast_next_release, podcast_audio_url) values
('cat-cocamidopropyl-betaine-capb', 'cocamidopropyl-betaine-capb', 'Cocamidopropyl Betaine (CAPB)', '325611', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-corn', 'corn', 'Corn', '311221', '10151513', 2, 37, null, 59, 'Good', 40, 60, 71, 66, 9, -3, 'October 2026', 'November 2026', null),
('cat-fatty-acids', 'fatty-acids', 'Fatty Acids', '325199', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-fatty-alcohols', 'fatty-alcohols', 'Fatty Alcohols', '325199', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-glycerin', 'glycerin', 'Glycerin', '325999', '12161909', 0, 1, null, 52, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-natural-gas', 'natural-gas', 'Natural Gas', '221210', '10101704', 100, 10, null, 64, 'Good', 55, 60, 65, 62, 3, 4, 'October 2026', 'November 2026', null),
('cat-palm-kernel-oil', 'palm-kernel-oil', 'Palm Kernel Oil', '311222', '10141016', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-polypropylene', 'polypropylene', 'Polypropylene', '325211', '13160005', 0.1, 11, null, 61, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-precipitated-silica', 'precipitated-silica', 'Precipitated Silica', '325182', '11191605', 0, 2, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-sodium-laureth-sulfate', 'sodium-laureth-sulfate', 'Sodium Laureth Sulfate', '325611', '12161909', 1, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-sodium-tripolyphosphate', 'sodium-tripolyphosphate', 'Sodium Tripolyphosphate', '325131', '12161909', 0.6, 2, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-sorbitol', 'sorbitol', 'Sorbitol', '311222', '10141016', 0.5, 1, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-specialty-surfactants', 'specialty-surfactants', 'Specialty Surfactants', '325611', '12161909', 1, 4, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null),
('cat-zeolites', 'zeolites', 'Zeolites', '325998', '11191605', 0.5, 3, null, 60, 'Good', 55, 60, 65, 62, 2, -1, 'October 2026', 'November 2026', null)
on conflict (id) do nothing;

-- 预警 / 新闻
insert into public.advisories (id, category_id, kind, title, summary, source, published_at) values
('adv-1', 'cat-corn', 'advisory', 'Advisory Update_Middle East Conflict Impacts', 'Middle East tensions escalated shipping routes and freight costs for grain exports.', null, '2026-11-23'),
('adv-2', 'cat-corn', 'advisory', 'Advisory Update_Middle East Conflict Impacts', 'The latest advisory assesses the exposure of corn supply chains to Red Sea disruptions.', null, '2026-11-13'),
('adv-3', 'cat-corn', 'advisory', 'New News Letter available for Corn', 'The monthly Corn newsletter summarizes price movements, harvest progress and trade policy.', null, '2026-11-04'),
('news-1', 'cat-corn', 'news', 'Invest $90K in three farm processors for $2.4M', 'Pluang is investing $90,000 equally in three African farm processors to secure corn sourcing.', 'Pluang', '2026-11-30'),
('news-2', 'cat-corn', 'news', 'Climate Milestones', 'Puro.earth certified and issued removal credits for regenerative corn farms.', 'Cleanthesky', '2026-11-29'),
('news-3', 'cat-corn', 'news', 'Puro.earth Issues Record 280,449 Carbon Removal Credits', 'Puro.earth has certified and issued a record volume of CORC credits in the latest issuance.', 'Carbon Herald', '2026-11-26'),
('capb-adv-1', 'cat-cocamidopropyl-betaine-capb', 'advisory', 'Advisory Update_Southeast Asia Feedstock Tightness', 'Coconut-derived feedstock prices increased on lower oleochemical output.', null, '2026-11-20'),
('capb-news-1', 'cat-cocamidopropyl-betaine-capb', 'news', 'Oleochemical capacity expansion announced in Indonesia', 'Two producers announced new fatty amine capacity coming online in 2027.', 'ICIS', '2026-11-27')
on conflict (id) do nothing;

-- 报告
insert into public.reports (id, category_id, name, type, report_date, file_url) values
('rep-1', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 1, 2026', null),
('rep-2', 'cat-corn', 'Monthly Market Update – North America', 'North America', 'November 8, 2026', null),
('rep-3', 'cat-corn', 'Cost Driver Analysis – APAC', 'APAC', 'October 15, 2026', null),
('rep-4', 'cat-corn', 'Category Forecast – Europe', 'Europe', 'September 22, 2026', null),
('rep-5', 'cat-corn', 'Monthly Market Update – Global', 'Global', 'August 2, 2026', null),
('rep-6', 'cat-corn', 'Cost Driver Analysis – North America', 'North America', 'July 9, 2026', null),
('rep-7', 'cat-corn', 'Category Forecast – APAC', 'APAC', 'June 16, 2026', null),
('rep-8', 'cat-corn', 'Monthly Market Update – Europe', 'Europe', 'May 23, 2026', null),
('rep-9', 'cat-corn', 'Cost Driver Analysis – Global', 'Global', 'April 3, 2026', null),
('rep-10', 'cat-corn', 'Category Forecast – North America', 'North America', 'March 10, 2026', null),
('rep-11', 'cat-corn', 'Monthly Market Update – APAC', 'APAC', 'February 17, 2026', null),
('rep-12', 'cat-corn', 'Cost Driver Analysis – Europe', 'Europe', 'January 24, 2026', null),
('rep-13', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 4, 2025', null),
('rep-14', 'cat-corn', 'Monthly Market Update – North America', 'North America', 'November 11, 2025', null),
('rep-15', 'cat-corn', 'Cost Driver Analysis – APAC', 'APAC', 'October 18, 2025', null),
('rep-16', 'cat-corn', 'Category Forecast – Europe', 'Europe', 'September 25, 2025', null),
('rep-17', 'cat-corn', 'Monthly Market Update – Global', 'Global', 'August 5, 2025', null),
('rep-18', 'cat-corn', 'Cost Driver Analysis – North America', 'North America', 'July 12, 2025', null),
('rep-19', 'cat-corn', 'Category Forecast – APAC', 'APAC', 'June 19, 2025', null),
('rep-20', 'cat-corn', 'Monthly Market Update – Europe', 'Europe', 'May 26, 2025', null),
('rep-21', 'cat-corn', 'Cost Driver Analysis – Global', 'Global', 'April 6, 2025', null),
('rep-22', 'cat-corn', 'Category Forecast – North America', 'North America', 'March 13, 2025', null),
('rep-23', 'cat-corn', 'Monthly Market Update – APAC', 'APAC', 'February 20, 2025', null),
('rep-24', 'cat-corn', 'Cost Driver Analysis – Europe', 'Europe', 'January 27, 2025', null),
('rep-25', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 7, 2024', null),
('rep-26', 'cat-corn', 'Monthly Market Update – North America', 'North America', 'November 14, 2024', null),
('rep-27', 'cat-corn', 'Cost Driver Analysis – APAC', 'APAC', 'October 21, 2024', null),
('rep-28', 'cat-corn', 'Category Forecast – Europe', 'Europe', 'September 1, 2024', null),
('rep-29', 'cat-corn', 'Monthly Market Update – Global', 'Global', 'August 8, 2024', null),
('rep-30', 'cat-corn', 'Cost Driver Analysis – North America', 'North America', 'July 15, 2024', null),
('rep-31', 'cat-corn', 'Category Forecast – APAC', 'APAC', 'June 22, 2024', null),
('rep-32', 'cat-corn', 'Monthly Market Update – Europe', 'Europe', 'May 2, 2024', null),
('rep-33', 'cat-corn', 'Cost Driver Analysis – Global', 'Global', 'April 9, 2024', null),
('rep-34', 'cat-corn', 'Category Forecast – North America', 'North America', 'March 16, 2024', null),
('rep-35', 'cat-corn', 'Monthly Market Update – APAC', 'APAC', 'February 23, 2024', null),
('rep-36', 'cat-corn', 'Cost Driver Analysis – Europe', 'Europe', 'January 3, 2024', null),
('rep-37', 'cat-corn', 'Category Forecast – Global', 'Global', 'December 10, 2023', null),
('rep-capb-1', 'cat-cocamidopropyl-betaine-capb', 'Cocamidopropyl Betaine (CAPB)', 'Global', 'November 16,2026', null)
on conflict (id) do nothing;

-- 供应商
insert into public.suppliers (id, duns, name, category, location, spend, srs, risk_level, attributes, updated_at, is_sample, followed, description, website, phone, hq, momentum, year_founded, employees, revenue, total_funding, diversity) values
('sup-contemporary', '421303375', 'Contemporary Amperex', 'General', 'Fujian, CHINA', 0, 57, 'med_high', '["Categories: Gene…","+8 More"]'::jsonb, 'Dec 02, 11:39 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-msc-1', '480990902', 'MSC MEDITERRANEAN SHIPPING', 'General', 'GENÈVE, SWITZERLAND', 0, 23, 'low', '[]'::jsonb, 'Dec 02, 11:28 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-msc-2', '482729055', 'MSC Mediterranea Shipping', 'Ocean Freight', 'GENÈVE, SWITZERLAND', 2.3, 18, 'low', '[]'::jsonb, 'Dec 02, 11:18 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-expeditors-1', '793871831', 'Expeditors International', 'Ocean Freight', 'Washington, USA', 0.32, 21, 'low', '["Categories: Indir…","+7 More"]'::jsonb, 'Dec 02, 10:32 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-dhl', '341020188', 'DHL AG', 'Courier, Express', 'Nordrhein-Westfalen, GERMANY', 6, 16, 'low', '["Categories: Raw …","+7 More"]'::jsonb, 'Dec 02, 10:48 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-expeditors-2', '035239425', 'EXPEDORS INTERNATIONAL', 'Road Freight', 'Washington, USA', 3.2, 24, 'low', '["Categories: Indir…","+7 More"]'::jsonb, 'Dec 02, 10:54 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-gazprom', '357489306', 'GAZPROM MEZHRREGIONGAS', 'Antibody Vac…', 'Perm region, RUSSIAN FEDERATION', 100, 100, 'high', '["Categories: Gene…","+7 More"]'::jsonb, 'Nov 28, 11:04 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-halliburton', '964409007', 'HALLIBURTON COMPANY', 'Industrial Pu…', 'Texas, USA', 100, 32, 'med', '["Categories: Gene…","+7 More"]'::jsonb, 'Dec 02, 11:41 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-ardagh', '896134660', 'ARDAGH PACKAGING', 'Glass Bottles', 'CO DUBLIN, IRELAND', 20, 21, 'low', '["Categories: Gene…","+7 More"]'::jsonb, 'Dec 02, 11:24 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-smurfit', '219548716', 'SMURFIT KAPPA PACKAGING', 'Carton Boards', 'IRELAND', 10, 35, 'med', '["Categories: Gene…","+7 More"]'::jsonb, 'Nov 28, 11:04 am', true, true, null, null, null, null, null, null, null, null, null, null),
('sup-bunge', '001847803', 'Bunge', 'Corn', 'St. Louis, USA', 0, 59, 'med', '[]'::jsonb, 'Dec 02, 11:30 am', true, false, 'Bunge Limited operates as a global agribusiness and food company. It sources, processes and supplies oilseed and grain products and ingredients.', 'bunge.com', '+1 314 292 2000', 'United States', 59, 1818, '10,000+', '$10B+', '-', '-'),
('sup-cargill', '595129230', 'Cargill', 'Corn', 'Singapore', 0, 57, 'med', '[]'::jsonb, 'Dec 02, 11:30 am', true, false, 'Cargill, Incorporated provides agricultural products. The Company produces grains and oilseeds and provides farmer services and risk management solutions, as well as offers animal nutrition, refined oils and starches.', 'cargill.com', '+1 800-227-4455', 'Singapore', 57, 1865, '1-10', '$10B+', '-', '-'),
('sup-adm', '001572276', 'ADM', 'Corn', 'Chicago, USA', 0, 55, 'med', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Archer-Daniels-Midland Company procures, transports, stores, processes, and merchandises agricultural commodities and ingredients.', 'adm.com', null, 'United States', 55, 1902, '10,000+', '$10B+', null, null),
('sup-ingredion', '001447878', 'Ingredion', 'Corn', 'Westchester, USA', 0, 48, 'med', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Ingredion Incorporated provides ingredient solutions for the food, beverage, brewing and pharmaceutical industries.', 'ingredion.com', null, 'United States', 48, 1906, '10,000+', '$10B+', null, null),
('sup-tate', '001052813', 'Tate & Lyle', 'Corn', 'London, UK', 0, 71, 'med_high', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Tate & Lyle PLC provides ingredients and solutions for the food, beverage and industrial markets.', 'tateandlyle.com', null, 'United Kingdom', 71, 1921, '1,000-10,000', '$10B+', null, null),
('sup-syngenta', '115245570', 'Syngenta', 'Corn', 'Basel, Switzerland', 0, 37, 'low', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'Syngenta Group is an agritech company providing seeds and crop protection products.', 'syngenta.com', null, 'Switzerland', 37, 2000, '10,000+', '$10B+', null, null),
('sup-cj', '001833540', 'CJ Selecta', 'Corn', 'São Paulo, Brazil', 0, 29, 'low', '[]'::jsonb, 'Dec 02, 11:00 am', true, false, 'CJ Selecta is a Brazilian soybean crusher and one of the largest producers of soybean protein concentrate and oil.', 'cjselecta.com.br', null, 'Brazil', 29, 1959, '250-1,000', '$100M-$1B', null, null)
on conflict (id) do nothing;

-- 供应商营业地
insert into public.supplier_locations (supplier_id, country) values
('sup-bunge', 'Argentina'),
('sup-bunge', 'Brazil'),
('sup-bunge', 'United States'),
('sup-bunge', 'Netherlands'),
('sup-bunge', 'Singapore'),
('sup-cargill', 'Argentina'),
('sup-cargill', 'Austria'),
('sup-cargill', 'Australia'),
('sup-cargill', 'Belgium'),
('sup-cargill', 'Brazil'),
('sup-cargill', 'Canada'),
('sup-cargill', 'Chile'),
('sup-cargill', 'China'),
('sup-cargill', 'Colombia'),
('sup-cargill', 'Costa Rica'),
('sup-cargill', 'France'),
('sup-cargill', 'Germany'),
('sup-cargill', 'India'),
('sup-cargill', 'Indonesia'),
('sup-cargill', 'Ireland'),
('sup-cargill', 'Italy'),
('sup-cargill', 'Japan'),
('sup-cargill', 'Malaysia'),
('sup-cargill', 'Mexico'),
('sup-cargill', 'Netherlands'),
('sup-adm', 'United States'),
('sup-adm', 'Brazil'),
('sup-adm', 'Argentina'),
('sup-adm', 'Netherlands'),
('sup-adm', 'Germany'),
('sup-ingredion', 'United States'),
('sup-ingredion', 'Brazil'),
('sup-ingredion', 'Canada'),
('sup-ingredion', 'United Kingdom'),
('sup-ingredion', 'Germany'),
('sup-tate', 'United Kingdom'),
('sup-tate', 'United States'),
('sup-tate', 'France'),
('sup-tate', 'Singapore'),
('sup-syngenta', 'Switzerland'),
('sup-syngenta', 'United States'),
('sup-syngenta', 'Brazil'),
('sup-syngenta', 'China'),
('sup-cj', 'Brazil')
on conflict do nothing;

-- 供应商 NAICS 分类
insert into public.supplier_naics (supplier_id, code, name, level) values
('sup-bunge', '311110', 'Animal Food Manufacturing', 4),
('sup-bunge', '311100', 'Animal Food Manufacturing', 3),
('sup-bunge', '311000', 'Food Manufacturing', 2),
('sup-bunge', '310000', 'Manufacturing', 1),
('sup-bunge', '311119', 'Other Animal Food Manufacturing', 5),
('sup-bunge', '311211', 'Flour Milling', 5),
('sup-bunge', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-bunge', '311200', 'Grain and Oilseed Milling', 3),
('sup-bunge', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-bunge', '311610', 'Animal Slaughtering and Processing', 4),
('sup-cargill', '311110', 'Animal Food Manufacturing', 4),
('sup-cargill', '311100', 'Animal Food Manufacturing', 3),
('sup-cargill', '311000', 'Food Manufacturing', 2),
('sup-cargill', '310000', 'Manufacturing', 1),
('sup-cargill', '311119', 'Other Animal Food Manufacturing', 5),
('sup-cargill', '311211', 'Flour Milling', 5),
('sup-cargill', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-cargill', '311200', 'Grain and Oilseed Milling', 3),
('sup-cargill', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-cargill', '311610', 'Animal Slaughtering and Processing', 4),
('sup-adm', '311110', 'Animal Food Manufacturing', 4),
('sup-adm', '311100', 'Animal Food Manufacturing', 3),
('sup-adm', '311000', 'Food Manufacturing', 2),
('sup-adm', '310000', 'Manufacturing', 1),
('sup-adm', '311119', 'Other Animal Food Manufacturing', 5),
('sup-adm', '311211', 'Flour Milling', 5),
('sup-adm', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-adm', '311200', 'Grain and Oilseed Milling', 3),
('sup-adm', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-adm', '311610', 'Animal Slaughtering and Processing', 4),
('sup-ingredion', '311110', 'Animal Food Manufacturing', 4),
('sup-ingredion', '311100', 'Animal Food Manufacturing', 3),
('sup-ingredion', '311000', 'Food Manufacturing', 2),
('sup-ingredion', '310000', 'Manufacturing', 1),
('sup-ingredion', '311119', 'Other Animal Food Manufacturing', 5),
('sup-ingredion', '311211', 'Flour Milling', 5),
('sup-ingredion', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-ingredion', '311200', 'Grain and Oilseed Milling', 3),
('sup-ingredion', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-ingredion', '311610', 'Animal Slaughtering and Processing', 4),
('sup-tate', '311110', 'Animal Food Manufacturing', 4),
('sup-tate', '311100', 'Animal Food Manufacturing', 3),
('sup-tate', '311000', 'Food Manufacturing', 2),
('sup-tate', '310000', 'Manufacturing', 1),
('sup-tate', '311119', 'Other Animal Food Manufacturing', 5),
('sup-tate', '311211', 'Flour Milling', 5),
('sup-tate', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-tate', '311200', 'Grain and Oilseed Milling', 3),
('sup-tate', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-tate', '311610', 'Animal Slaughtering and Processing', 4),
('sup-syngenta', '311110', 'Animal Food Manufacturing', 4),
('sup-syngenta', '311100', 'Animal Food Manufacturing', 3),
('sup-syngenta', '311000', 'Food Manufacturing', 2),
('sup-syngenta', '310000', 'Manufacturing', 1),
('sup-syngenta', '311119', 'Other Animal Food Manufacturing', 5),
('sup-syngenta', '311211', 'Flour Milling', 5),
('sup-syngenta', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-syngenta', '311200', 'Grain and Oilseed Milling', 3),
('sup-syngenta', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-syngenta', '311610', 'Animal Slaughtering and Processing', 4),
('sup-cj', '311110', 'Animal Food Manufacturing', 4),
('sup-cj', '311100', 'Animal Food Manufacturing', 3),
('sup-cj', '311000', 'Food Manufacturing', 2),
('sup-cj', '310000', 'Manufacturing', 1),
('sup-cj', '311119', 'Other Animal Food Manufacturing', 5),
('sup-cj', '311211', 'Flour Milling', 5),
('sup-cj', '311210', 'Flour Milling and Malt Manufacturing', 4),
('sup-cj', '311200', 'Grain and Oilseed Milling', 3),
('sup-cj', '311611', 'Animal (except Poultry) Slaughtering', 5),
('sup-cj', '311610', 'Animal Slaughtering and Processing', 4)
on conflict do nothing;

-- 供应商竞品（该表没有自然唯一键，用 NOT EXISTS 保证重复执行不产生重复行）
insert into public.supplier_competitors (supplier_id, name, similarity, momentum, employees, hq)
select * from (values
('sup-bunge', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-bunge', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-bunge', 'Ingredion', 0.56, 57, '10,000+', 'Brazil'),
('sup-bunge', 'Tate & Lyle', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-bunge', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-bunge', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-bunge', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-bunge', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-bunge', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-cargill', 'CJ Selecta', 0.61, 29, '250-1,000', 'Brazil'),
('sup-cargill', 'Ingredion', 0.57, 48, '10,000+', 'United States'),
('sup-cargill', 'ADM', 0.57, 55, '10,000+', 'United States'),
('sup-cargill', 'Bunge', 0.57, 59, '10,000+', 'United States'),
('sup-cargill', 'Syngenta', 0.54, 37, '1-10', 'Belgium'),
('sup-cargill', 'Tate & Lyle', 0.54, 71, '1,000-10,000', 'United Kingdom'),
('sup-cargill', 'Cargill Grain', 0.53, 62, '10,000+', 'United States'),
('sup-cargill', 'Viterra', 0.52, 44, '10,000+', 'Netherlands'),
('sup-cargill', 'COFCO', 0.51, 38, '10,000+', 'China'),
('sup-cargill', 'Louis Dreyfus', 0.5, 46, '10,000+', 'France'),
('sup-adm', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-adm', 'Bunge', 0.59, 59, '10,000+', 'United States'),
('sup-adm', 'Ingredion', 0.56, 57, '10,000+', 'Brazil'),
('sup-adm', 'Tate & Lyle', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-adm', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-adm', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-adm', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-adm', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-adm', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-ingredion', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-ingredion', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-ingredion', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-ingredion', 'Tate & Lyle', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-ingredion', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-ingredion', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-ingredion', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-ingredion', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-ingredion', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-tate', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-tate', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-tate', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-tate', 'Ingredion', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-tate', 'Syngenta', 0.5, 71, '10,000+', 'United States'),
('sup-tate', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-tate', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-tate', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-tate', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-syngenta', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-syngenta', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-syngenta', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-syngenta', 'Ingredion', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-syngenta', 'Tate & Lyle', 0.5, 71, '10,000+', 'United States'),
('sup-syngenta', 'Viterra', 0.47, 37, '10,000+', 'United States'),
('sup-syngenta', 'COFCO', 0.44, 44, '10,000+', 'Brazil'),
('sup-syngenta', 'Louis Dreyfus', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-syngenta', 'CJ Selecta', 0.38, 46, '10,000+', 'United States'),
('sup-cj', 'Cargill', 0.62, 55, '10,000+', 'United States'),
('sup-cj', 'ADM', 0.59, 59, '10,000+', 'United States'),
('sup-cj', 'Bunge', 0.56, 57, '10,000+', 'Brazil'),
('sup-cj', 'Ingredion', 0.53, 48, '10,000+', 'United Kingdom'),
('sup-cj', 'Tate & Lyle', 0.5, 71, '10,000+', 'United States'),
('sup-cj', 'Syngenta', 0.47, 37, '10,000+', 'United States'),
('sup-cj', 'Viterra', 0.44, 44, '10,000+', 'Brazil'),
('sup-cj', 'COFCO', 0.41, 38, '10,000+', 'United Kingdom'),
('sup-cj', 'Louis Dreyfus', 0.38, 46, '10,000+', 'United States')
) as v(supplier_id, name, similarity, momentum, employees, hq)
where not exists (
  select 1 from public.supplier_competitors c
  where c.supplier_id = v.supplier_id and c.name = v.name
);

-- 风险因子
insert into public.risk_factors (id, name, sort) values
('f-0', 'Events', 0),
('f-1', 'Financial', 1),
('f-2', 'Sanctions', 2),
('f-3', 'AMES', 3),
('f-4', 'Geopolitical', 4),
('f-5', 'ESG', 5),
('f-6', 'Cyber', 6),
('f-7', 'Labor', 7),
('f-8', 'Litigation', 8),
('f-9', 'Regulatory', 9),
('f-10', 'Ownership', 10),
('f-11', 'Operational', 11)
on conflict (id) do nothing;

insert into public.risk_factor_scores (factor_id, high, med_high, med, low, unrated) values
('f-0', 0, 0, 0, 0, 10),
('f-1', 1, 2, 4, 5, 2),
('f-2', 2, 1, 5, 4, 2),
('f-3', 0, 1, 3, 8, 2),
('f-4', 0, 1, 3, 8, 2),
('f-5', 0, 1, 3, 8, 2),
('f-6', 0, 1, 3, 8, 2),
('f-7', 0, 1, 3, 8, 2),
('f-8', 0, 1, 3, 8, 2),
('f-9', 0, 1, 3, 8, 2),
('f-10', 0, 1, 3, 8, 2),
('f-11', 0, 1, 3, 8, 2)
on conflict (factor_id) do nothing;

-- 思想领导力
insert into public.thought_items (id, title, summary, type, source, published_at, category, thumb) values
('t1', 'The Procurement Beige Book', 'Beroe is glad to introduce The Procurement Beige Book, which provides a snapshot of current conditions prevailing in each of your categories. The summary will tell you whether the current conditions are favorable, unfavorable or neutral.', 'Special Report', 'Beroe', '18 Nov, 2026', 'Reports', 'beige'),
('t2', 'Category Forecast 2026', 'The report discusses the category forecasts for 2026', 'Report', 'Beroe', '18 Mar, 2026', 'Reports', 'bowling'),
('t3', 'Category Forecast 2025', 'The report discusses the category forecasts for 2025', 'Report', 'Beroe', '05 Feb, 2025', 'Reports', 'bowling'),
('t4', 'Category Forecast 2024', 'The report discusses the category forecasts for 2024', 'Report', 'Beroe', '19 Jan, 2024', 'Reports', 'bowling'),
('t5', 'Category Forecast 2023', 'Beroe is releasing the Category Forecast for the year 2023. The analysis show what Procurement teams can expect in the next 12 months or so.', 'Report', 'Beroe', '12 Jan, 2023', 'Reports', 'bowling'),
('t6', 'Procurement Awards 2025', 'Celebrating the teams raising the bar for sourcing excellence this year.', 'Espresso Live Event', 'Beroe', '30 Oct, 2025', 'Espresso Live Events', 'award')
on conflict (id) do nothing;

-- RFx 问卷模板（Grains and Cereals）
insert into public.rfp_templates (id, name, scope, intro, business_need, geographic_scope, sections) values
('grains-cereals', 'RFx Questionnaire – Grains and Cereals', 'Grains & Cereals', '<XXX> engaged primarily in <insert primary/secondary business lines> is planning to engage with a grain and cereal supplier to enhance the efficiency of its operations and increase profitability.', 'The company is revisiting the preferred supplier list for the category with the aim of reducing the number of chosen suppliers from 45 to 30.', 'Global', '[{"id":"general","title":"General information: supplier details","questions":[{"id":"g1","text":"Supplier name"},{"id":"g2","text":"Head office address"},{"id":"g3","text":"Regional office address"},{"id":"g4","text":"Company website"},{"id":"g5","text":"Year founded"},{"id":"g6","text":"Revenues (global, by region, and service line)"},{"id":"g7","text":"Product details"},{"id":"g8","text":"Regional capabilities (level of coverage by region and country)"},{"id":"g9","text":"Indicate the number of permanent employees by region (North America, Europe, APAC, LATAM)"}]},{"id":"references","title":"Client references and market position","questions":[{"id":"r1","text":"Please provide three active client references outside of our company for which your organization supplies grains and cereals (company name, length of relationship, address, contact name, contact details, email)."},{"id":"r2","text":"What percentage of your revenue do these clients comprise?"},{"id":"r3","text":"Who do you consider to be your largest competitors? What is your competitive advantage compared to them?"},{"id":"r4","text":"In which factory locations is the soybean processing carried out? What are the SOPs followed in the factories?"}]},{"id":"cost","title":"Cost reduction","questions":[{"id":"c1","text":"Please state your standard rates offered for soybean, long grain rice, parboiled rice, basmati rice, raw rice, fragrant rice, jasmine rice, brown rice, red rice, broken rice, feed grade rice, organic rice, rice flour, corn flour, barley and other products."},{"id":"c2","text":"Please specify standard rates based on export to Asia, Europe, Africa, Middle East, Australia, and North America."},{"id":"c3","text":"Please state the specific discounts for all grades of soybean, soft rice, each variety of rice, corn, barley etc. in your product portfolio."},{"id":"c4","text":"Please specify discounts for various spend thresholds."},{"id":"c5","text":"What are the typical taxes charged on the rates?"},{"id":"c6","text":"What are your policies regarding price changes (seasonal fluctuations, unprecedented fluctuations)?"},{"id":"c7","text":"Do you have any additional costs associated for quality checks?"},{"id":"c8","text":"Do you offer any discounts for varied term contracts?"}]},{"id":"innovation","title":"Innovation","questions":[{"id":"i1","text":"Do you supply any other feed alternative to grains such as corn, wheat and sorghum?"},{"id":"i2","text":"If you answered YES to the question above, list the commodities offered."},{"id":"i3","text":"Please specify the feed grade varieties offered."},{"id":"i4","text":"What is your strategy to stay on top of your competitors that supply grains/cereals? Do you have more varieties specific to other end uses such as bakery, industrial use, frozen products etc.?"},{"id":"i5","text":"Is your packaging in-house or is it outsourced to third party/co-packers?"},{"id":"i6","text":"Do you have any in-house R&D/product innovation center for your products? Do you outsource any R&D/technical product innovation activities?"},{"id":"i7","text":"Do you have any recent product-based innovation (technological, functional, etc.) for grains/cereals?"},{"id":"i8","text":"Are you in the process of achieving any quality certifications for your products?"}]},{"id":"quality","title":"Quality assurance","questions":[{"id":"q1","text":"What are the quality certifications and phyto-sanitary certifications you hold? Does it include purity checks also?"},{"id":"q2","text":"What are the various quality checks carried out? Does it involve Fusarium toxins or fungal testing?"},{"id":"q3","text":"Are you vertically integrated?"},{"id":"q4","text":"If answered YES, do you undertake crop quality surveys and meet farmers?"},{"id":"q5","text":"How many farmers are you associated with?"},{"id":"q6","text":"Do you recycle the waste water from your processing plants? What is your common effluent management practice?"},{"id":"q7","text":"Are you planning to invest on/incorporate traceability processes/transparent supply chain for grains? Do you provide Certificate of Origin (COO)?"},{"id":"q8","text":"How do you ensure the avoidance of cross-contamination of organic production lines and conventional production lines?"},{"id":"q9","text":"Have you undertaken any sustainability initiatives? Does the processing techniques used leave carbon footprint?"},{"id":"q10","text":"What has been your data output for grain moisture meter?"},{"id":"q11","text":"How is the transportation of grains carried out? What are the precautionary measures taken to avoid any losses?"},{"id":"q12","text":"What method is used for drying of grains?"},{"id":"q13","text":"What is your average rejection rate per shipment, and how do you handle rejected lots?"}]},{"id":"delivery","title":"Material delivery","questions":[{"id":"d1","text":"What is the lead time to deliver grains in Asia, North America and Europe?"},{"id":"d2","text":"Is the average lead time same for all your buyers?"},{"id":"d3","text":"Do you sub-contract the transportation, logistics or warehousing? (YES/NO)"},{"id":"d4","text":"If answered YES, to whom is the sub-contracting done?"},{"id":"d5","text":"Do you have prior experience working with a company of a similar size?"},{"id":"d6","text":"Do you offer any warehousing service for the buyer?"},{"id":"d7","text":"Can you provide a dedicated global account manager for our company?"},{"id":"d8","text":"Do you provide the necessary customs clearance documents required at ports usually or does the buyer need to handle that?"},{"id":"d9","text":"Can you handle any urgent requests/deliveries? What is the least lead time to deliver grains in case of an urgent request?"},{"id":"d10","text":"What is your minimum order quantity?"},{"id":"d11","text":"What is the average inventory in your warehouse at any point of time?"},{"id":"d12","text":"What is the average annual quantity you supply in a year?"},{"id":"d13","text":"Is there an upper limit to the quantity you can supply to us in a year?"},{"id":"d14","text":"Is there any clearance charges that the buyer might have to handle during transportation?"},{"id":"d15","text":"Please specify the local sales offices that you have in each country."},{"id":"d16","text":"What are your standard payment terms (advance, net days, letter of credit)?"}]},{"id":"regulatory","title":"Assurance and regulatory","questions":[{"id":"a1","text":"In which factory locations is the grain processing carried out? What are the SOPs followed in the factories?"},{"id":"a2","text":"Do you undertake forex hedging for exports?"},{"id":"a3","text":"How often and in what circumstances have the delivery of grains and cereals been delayed to buyers?"},{"id":"a4","text":"What are the health and safety measures taken for the workers employed in the grain/cereal handling/processing?"}]},{"id":"crisis","title":"Questions specific to COVID-19 and Ukraine crisis","questions":[{"id":"x1","text":"How is your organization dealing with material movement disruptions, amid COVID times?"},{"id":"x2","text":"Is there any shortage of supply the organization is facing?"},{"id":"x3","text":"Please confirm your organization''s compliance with COVID safety measures."},{"id":"x4","text":"Please mention any additional charges incurred for delivery of grains to client site."},{"id":"x5","text":"For any shortage in supply, how do you plan to manage contracted shipments?"},{"id":"x6","text":"Are you willing to be flexible in payment terms? If yes, please specify the payment practices adopted during the pandemic."},{"id":"x7","text":"Are you facing any shortage of labor for processing of grains? What measures are being taken to tackle it?"},{"id":"x8","text":"Has the cost of grain production faced any hike post COVID-19? How much has it impacted the pricing?"},{"id":"x9","text":"What is the expected lead time currently for grain shipments?"},{"id":"x10","text":"Have any of your employees tested COVID positive recently? What safety measures are being undertaken to ensure the facility is sanitized?"},{"id":"x11","text":"Are you facing any discrepancy in supply chain due to Russia Ukraine crisis?"},{"id":"x12","text":"Are you facing any issues while delivering shipments to Europe?"},{"id":"x13","text":"What is your percentage of grain and cereal supply share from Ukraine and Russia?"},{"id":"x14","text":"Has the shipment cost to European countries increased post Russia Ukraine crisis?"},{"id":"x15","text":"How many processing facilities do you have in Russia and Ukraine? What is the current inventory levels in these facilities?"},{"id":"x16","text":"Can you provide the percentage of delay in shipments caused either due to COVID-19 or Russia Ukraine crisis?"}]}]'::jsonb)
on conflict (id) do nothing;
