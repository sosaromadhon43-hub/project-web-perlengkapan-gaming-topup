USE thsi_43664132_kel7dbgaming;

INSERT IGNORE INTO users (name, email, password, role, is_demo, created_at) VALUES
  ('Pembeli Demo', 'buyer@kelompok7.test', 'scrypt:0b5f7e7b7a4e89c354ede78d63ccacdd:ce6f621c703e142f12b585fff123ffaf2d5a0fe18ce875917dcde556438ef8c81f904501d682ecf9c7abc4d534be662aae3b06810f60a9482a58d8de333aa7d4', 'buyer', 1, '2026-01-01 00:00:00'),
  ('Seller Demo', 'seller@kelompok7.test', 'scrypt:9cbf87a959f4ee87f56886a66505edc7:5e22634ec29d201d0a95e2f0f94f4bdf2be43b7a2faa286facd6a3e992344073b17076c2a3aec6bd51e7ec9971420de1a0c9daa58b0eed947b2836f05426b509', 'seller', 1, '2026-01-01 00:00:00'),
  ('Admin Demo', 'admin@kelompok7.test', 'scrypt:cd677996612937b46b361b91e84298ec:b5c0e9b6bf0207b0a6b85b3b183cd0fe3982d17f710c6776f2c1ba8b1ce473d4edc525b0349c958a8b6e99dddeddac72f2cc540efe8457ce4927e1b1f4d18973', 'admin', 1, '2026-01-01 00:00:00');

INSERT IGNORE INTO seller_profiles (seller_email, name, description, address, phone, contact_email, logo_url, created_at)
SELECT 'seller@kelompok7.test', 'Kelompok7 Official Gear', 'Penyedia keyboard mekanikal, mouse gaming, dan headset pilihan.', 'Jl. Gaming Raya No. 7, Tangerang', '081234567890', 'seller@kelompok7.test', NULL, '2026-01-01 00:00:00'
WHERE NOT EXISTS (SELECT 1 FROM seller_profiles WHERE seller_email = 'seller@kelompok7.test');

INSERT INTO products (seller_email, slug, cat, name, price, description, tag, tint, image_url, hidden, created_at)
SELECT 'seller@kelompok7.test', 'keyboard', 'Keyboard', 'Keychron K2 Pro Mechanical RGB', 1350000, 'Keyboard wireless 75% hot-swappable dengan switch linear dan keycap PBT.', 'Terlaris', 'from-fuchsia-600/50 to-indigo-950', NULL, 0, '2026-01-01 00:00:00'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE seller_email = 'seller@kelompok7.test' AND slug = 'keyboard' AND name = 'Keychron K2 Pro Mechanical RGB');

INSERT INTO products (seller_email, slug, cat, name, price, description, tag, tint, image_url, hidden, created_at)
SELECT 'seller@kelompok7.test', 'mouse', 'Mouse', 'Logitech G Pro X Superlight', 1890000, 'Mouse esports ultra-ringan 63 gram dengan sensor HERO 25K presisi tinggi.', 'Pro Gear', 'from-cyan-500/50 to-slate-950', NULL, 0, '2026-01-01 00:00:00'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE seller_email = 'seller@kelompok7.test' AND slug = 'mouse' AND name = 'Logitech G Pro X Superlight');

INSERT INTO products (seller_email, slug, cat, name, price, description, tag, tint, image_url, hidden, created_at)
SELECT 'seller@kelompok7.test', 'headset', 'Headset', 'HyperX Cloud III Wireless', 1650000, 'Headset gaming DTS Spatial Audio dengan mikrofon jernih dan baterai 120 jam.', 'Baru', 'from-amber-500/50 to-stone-950', NULL, 0, '2026-01-01 00:00:00'
WHERE NOT EXISTS (SELECT 1 FROM products WHERE seller_email = 'seller@kelompok7.test' AND slug = 'headset' AND name = 'HyperX Cloud III Wireless');
