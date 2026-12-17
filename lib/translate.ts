const EXACT: Record<string, string> = {
  'Consumer Credit m/m': 'Kredit Konsumen m/m',
  'NFIB Small Business Index': 'Indeks Bisnis Kecil NFIB',
  'ADP Weekly Employment Change': 'Perubahan Ketenagakerjaan Mingguan ADP',
  'ADP Non-Farm Employment Change': 'Perubahan Ketenagakerjaan Non-Pertanian ADP',
  'Non-Farm Employment Change': 'NFP – Perubahan Ketenagakerjaan Non-Pertanian',
  'Nonfarm Productivity q/q': 'Produktivitas Non-Pertanian q/q',
  'Unit Labor Costs q/q': 'Biaya Tenaga Kerja per Unit q/q',
  'Trade Balance': 'Neraca Perdagangan',
  'Goods Trade Balance': 'Neraca Perdagangan Barang',
  'API Weekly Statistical Bulletin': 'Buletin Statistik Mingguan API',
  'Existing Home Sales': 'Penjualan Rumah Lama',
  'New Home Sales': 'Penjualan Rumah Baru',
  'Pending Home Sales m/m': 'Penjualan Rumah Tertunda m/m',
  'Building Permits': 'Izin Mendirikan Bangunan',
  'Housing Starts': 'Pembangunan Rumah Baru',
  'Wholesale Inventories m/m': 'Persediaan Grosir m/m',
  'Business Inventories m/m': 'Persediaan Bisnis m/m',
  'Crude Oil Inventories': 'Persediaan Minyak Mentah',
  'Natural Gas Storage': 'Persediaan Gas Alam',
  'Federal Funds Rate': 'Suku Bunga Fed (Federal Funds Rate)',
  'FOMC Economic Projections': 'Proyeksi Ekonomi FOMC',
  'FOMC Statement': 'Pernyataan FOMC',
  'FOMC Press Conference': 'Konferensi Pers FOMC',
  'FOMC Meeting Minutes': 'Notulen Rapat FOMC',
  'CPI m/m': 'CPI m/m (Inflasi Konsumen)',
  'CPI y/y': 'CPI y/y (Inflasi Konsumen)',
  'Core CPI m/m': 'CPI Inti m/m',
  'Core CPI y/y': 'CPI Inti y/y',
  'PPI m/m': 'PPI m/m (Inflasi Produsen)',
  'Core PPI m/m': 'PPI Inti m/m',
  'Core PCE Price Index m/m': 'Indeks Harga PCE Inti m/m',
  'PCE Price Index m/m': 'Indeks Harga PCE m/m',
  'Unemployment Claims': 'Klaim Pengangguran',
  'Unemployment Rate': 'Tingkat Pengangguran',
  'Average Hourly Earnings m/m': 'Rata-rata Upah per Jam m/m',
  'Retail Sales m/m': 'Retail Sales m/m (Penjualan Ritel)',
  'Core Retail Sales m/m': 'Retail Sales Inti m/m',
  'ISM Manufacturing PMI': 'PMI Manufaktur ISM',
  'ISM Services PMI': 'PMI Jasa ISM',
  'ISM Manufacturing Prices': 'Harga Manufaktur ISM',
  'Manufacturing PMI': 'PMI Manufaktur',
  'Services PMI': 'PMI Jasa',
  'Chicago PMI': 'PMI Chicago',
  'UoM Consumer Sentiment': 'Sentimen Konsumen UoM',
  'UoM Inflation Expectations': 'Ekspektasi Inflasi UoM',
  'CB Consumer Confidence': 'Kepercayaan Konsumen CB',
  'JOLTS Job Openings': 'Lowongan Kerja JOLTS',
  'Federal Budget Balance': 'Neraca Anggaran Federal',
  'Current Account': 'Neraca Transaksi Berjalan',
  'Import Prices m/m': 'Harga Impor m/m',
  'Empire State Manufacturing Index': 'Indeks Manufaktur Empire State',
  'Philly Fed Manufacturing Index': 'Indeks Manufaktur Philly Fed',
  'Richmond Manufacturing Index': 'Indeks Manufaktur Richmond',
  'GDP q/q': 'PDB (GDP) q/q',
  'GDP Price Index q/q': 'Indeks Harga PDB q/q',
  'Durable Goods Orders m/m': 'Pesanan Barang Tahan Lama m/m',
  'Core Durable Goods Orders m/m': 'Pesanan Barang Tahan Lama Inti m/m',
  'Factory Orders m/m': 'Pesanan Pabrik m/m',
  'Industrial Production m/m': 'Produksi Industri m/m',
  'Capacity Utilization Rate': 'Tingkat Utilisasi Kapasitas',
  'TIC Long-Term Purchases': 'Pembelian Jangka Panjang TIC',
  'Employment Cost Index q/q': 'Indeks Biaya Tenaga Kerja q/q',
  'Personal Income m/m': 'Pendapatan Pribadi m/m',
  'Personal Spending m/m': 'Belanja Pribadi m/m',
  'Bank Holiday': 'Hari Libur Bank',
  'Beige Book': 'Beige Book (Laporan Ekonomi Fed)',
  'Treasury Currency Report': 'Laporan Mata Uang Treasury',
  'Challenger Job Cuts y/y': 'PHK Challenger y/y',
  'Continuing Jobless Claims': 'Klaim Pengangguran Lanjutan',
}

const PREFIXES: Array<[string, string]> = [
  ['Prelim ', 'Awal'],
  ['Final ', 'Final'],
  ['Revised ', 'Revisi'],
  ['Flash ', 'Awal'],
  ['Advance ', 'Awal'],
  ['S&P Global ', 'S&P Global'],
]

function translateSpeaker(title: string) {
  const speaks = title.match(/^(.*) Speaks$/)
  if (!speaks) return null
  const who = speaks[1]
    .replace(/^Fed Chair /, 'Ketua Fed ')
    .replace(/^FOMC Member /, 'Anggota FOMC ')
    .replace(/^Treasury Secretary /, 'Menkeu AS ')
    .replace(/^President /, 'Presiden ')
  return `${who} Berpidato`
}

function translateBondAuction(title: string) {
  const m = title.match(/^(\d+)-y Bond Auction$/)
  return m ? `Lelang Obligasi ${m[1]} Tahun` : null
}

export function translateTitle(title: string): string {
  if (EXACT[title]) return EXACT[title]
  const special = translateSpeaker(title) ?? translateBondAuction(title)
  if (special) return special
  for (const [prefix, label] of PREFIXES) {
    if (title.startsWith(prefix)) {
      const rest = title.slice(prefix.length)
      const translated = EXACT[rest] ?? translateSpeaker(rest)
      if (translated) return label === 'S&P Global' ? `${translated} S&P Global` : `${translated} (${label})`
    }
  }
  return title
}
