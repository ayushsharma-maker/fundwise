-- FUNDWISE seed: benchmark catalogue + Meera's five starter funds.
-- Fund metadata (name, house, category, peer group) is filled in from MFAPI/AMFI
-- by the app on the first refresh; only the scheme codes and roles are seeded.

insert into benchmarks (key, name, provider, symbol, fx_symbol, is_proxy, is_tri, note) values
  ('NIFTY50',       'Nifty 50',                 'yahoo',    '^NSEI',             null,       false, false, 'Price index from Yahoo Finance. Funds are officially benchmarked to the TRI (adds ~1.2%/yr dividends).'),
  ('NIFTY100',      'Nifty 100',                'yahoo',    '^CNX100',           null,       false, false, 'Price index from Yahoo Finance (official benchmark: Nifty 100 TRI).'),
  ('NIFTY500',      'Nifty 500',                'yahoo',    '^CRSLDX',           null,       false, false, 'Price index from Yahoo Finance (official benchmark: Nifty 500 TRI).'),
  ('NIFTYNEXT50',   'Nifty Next 50',            'yahoo',    '^NSMIDCP',          null,       false, false, 'Price index from Yahoo Finance.'),
  ('MIDCAP150',     'Nifty Midcap 150',         'yahoo',    'NIFTYMIDCAP150.NS', null,       false, false, 'Price index from Yahoo Finance (official benchmark: Nifty Midcap 150 TRI).'),
  ('SMALLCAP250',   'Nifty Smallcap 250',       'yahoo',    'NIFTYSMLCAP250.NS', null,       false, false, 'Price index from Yahoo Finance (official benchmark: Nifty Smallcap 250 TRI).'),
  ('SMALLCAP100',   'Nifty Smallcap 100',       'yahoo',    'SML100CASE.NS',     null,       true,  false, 'Yahoo publishes no history for ^CNXSC, so the Zerodha Nifty Smallcap 100 ETF price is used as a proxy (tracking difference applies).'),
  ('NIFTYBANK',     'Nifty Bank',               'yahoo',    '^NSEBANK',          null,       false, false, 'Price index from Yahoo Finance.'),
  ('SP500_INR',     'S&P 500 (in ₹)',           'yahoo_fx', '^GSPC',             'USDINR=X', false, false, 'S&P 500 price index × USD/INR, both from Yahoo Finance.'),
  ('NASDAQ100_INR', 'Nasdaq-100 (in ₹)',        'yahoo_fx', '^NDX',              'USDINR=X', false, false, 'Nasdaq-100 price index × USD/INR, both from Yahoo Finance.'),
  ('CRISIL_SHORT',  'CRISIL Short Duration Debt A-II Index', 'none', null,       null,       false, true,  'CRISIL debt indices are licensed and have no free public feed. Debt funds are compared against their category average instead.')
on conflict (key) do update set
  name = excluded.name, provider = excluded.provider, symbol = excluded.symbol,
  fx_symbol = excluded.fx_symbol, is_proxy = excluded.is_proxy, is_tri = excluded.is_tri, note = excluded.note;

insert into funds (scheme_code, scheme_name, role_label, benchmark_key, benchmark_stated, display_order) values
  (120716, 'UTI Nifty 50 Index Fund - Direct Plan - Growth',        'Large-cap index',        'NIFTY50',      'Nifty 50 TRI',                         1),
  (118989, 'HDFC Mid Cap Fund - Direct Plan - Growth Option',       'Mid-cap growth',         'MIDCAP150',    'Nifty Midcap 150 TRI',                 2),
  (118778, 'Nippon India Small Cap Fund - Direct Plan - Growth',    'Small-cap',              'SMALLCAP250',  'Nifty Smallcap 250 TRI',               3),
  (119016, 'HDFC Short Term Fund - Direct Plan - Growth Option',    'Short-duration debt',    'CRISIL_SHORT', 'CRISIL Short Duration Debt A-II Index', 4),
  (148381, 'Motilal Oswal S&P 500 Index Fund - Direct Plan - Growth','International fund of funds', 'SP500_INR', 'S&P 500 TRI (in INR)',            5)
on conflict (scheme_code) do nothing;
