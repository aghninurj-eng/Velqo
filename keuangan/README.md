# Keuangan Velqo

Halaman keuangan (Ringkasan, Kas & Bank, Penjualan, Pembelian, Persediaan, Daftar Akun, Jurnal Umum, Laporan). Data disimpan di Google Spreadsheet lewat Apps Script (`apps-script/Code.gs`). Tanpa konfigurasi, halaman berjalan dalam mode demo dengan data contoh di browser.

## Persediaan

- **Produk**: kode, nama, satuan, stok minimum. Dikelola di tab Persediaan.
- **Pembelian**: pilih "Barang persediaan", isi produk, qty, dan harga satuan. Stok bertambah dan jurnal otomatis `Dr 1500 Persediaan`. PPN masukan dicatat terpisah dan tidak masuk nilai stok.
- **Penjualan**: pilih "Barang persediaan". Stok berkurang dan HPP dihitung otomatis pada harga rata-rata, dengan jurnal `Dr 5100 HPP / Cr 1500 Persediaan`. Penjualan ditolak bila stok tidak cukup.
- **Nilai stok** memakai rata-rata bergerak. Total nilai di tab Persediaan selalu dicocokkan dengan saldo akun 1500 di Neraca.
- **Penyesuaian stok**: saldo awal, koreksi hasil opname, dan barang rusak/hilang/dipakai.
- Faktur atau penyesuaian yang barangnya sudah terpakai transaksi lain tidak bisa dihapus (stok akan minus).
- Pilihan "Tanpa produk" tetap tersedia untuk jasa dan transaksi lain.

## Biaya tambahan pembelian (ongkir, admin, dll.)

Di form Pembelian, klik **+ Biaya** untuk menambah baris biaya (nama, jumlah, dicatat sebagai). Biaya ditagihkan di faktur yang sama, jadi menambah total dan hutang ke pemasok.

- **Tambah ke nilai barang** (cocok untuk ongkir, asuransi, bongkar muat): ikut nilai persediaan, dibagi proporsional ke nilai tiap produk di faktur itu, sehingga harga rata-rata produk sudah memuat biaya angkut. Jurnal `Dr 1500 Persediaan`. Pada faktur "Tanpa produk", biaya ini ditambahkan ke akun faktur.
- **Beban: (pilih akun)** (cocok untuk biaya admin): dicatat langsung sebagai beban pada akun yang dipilih, misalnya 5600 Beban Lain-lain, tidak masuk nilai stok.
- PPN 11% dihitung dari subtotal barang saja, tanpa biaya.
- Biaya yang dibayar terpisah ke pihak lain (mis. ke kurir, bukan lewat pemasok) dicatat lewat **Kas & Bank → Kas Keluar**.
- Rincian biaya tampil di detail faktur dan ikut terhapus bersama fakturnya.
- Daftar rincian per baris disimpan di sheet `FakturBiaya` (Code.gs versi 4). Jika Apps Script belum diperbarui, biaya tetap tercatat benar di total faktur, stok, dan jurnal (nama biaya ada di keterangan jurnal); hanya daftar rincian di detail faktur yang belum tersedia.

## Impor pesanan dari marketplace (tab Penjualan)

Tombol **⬆ Impor dari Marketplace** di tab Penjualan membaca file ekspor pesanan (`.xlsx` atau `.csv`) dari Seller Center dan membuat faktur penjualan sekaligus. File dibaca di browser saja, tidak diunggah ke mana pun.

**Cara pakai**
1. Di Seller Center (Shopee, TikTok Shop, dll.), ekspor pesanan lewat menu Pesanan. Pilih rentang tanggal yang wajar.
2. Klik tombol impor, pilih marketplace, lalu pilih file.
3. **Periksa pemetaan kolom** di bagian "1. Kolom di file". Tebakan otomatis biasanya benar, tapi nama kolom marketplace bisa berubah antar versi, jadi lihat kolom "contoh:" di bawah tiap pilihan. Pilihan pemetaan diingat untuk impor berikutnya.
4. Pilih status pesanan yang diimpor. Otomatis hanya yang **selesai** (Selesai, Completed, Delivered). Batal, retur, belum bayar, dan masih dikirim tidak ikut.
5. Periksa pratinjau, lalu klik **Impor**.

**Yang dibuat**
- Satu No. pesanan = satu faktur penjualan atas nama marketplace, keterangannya `Shopee #<no pesanan> · <pembeli>`, **belum lunas** sampai dana cair. Jatuh tempo mengikuti pengaturan (bawaan 14 hari).
- Nilai penjualan memakai harga **setelah diskon produk**.
- Jika "Cocokkan barang lewat SKU" aktif, SKU di file dicocokkan dengan **Kode produk** di Persediaan: stok berkurang dan HPP dicatat otomatis. SKU yang belum cocok bisa dipetakan manual atau dibuat produk barunya langsung dari pratinjau. Bila dimatikan, hanya pendapatan yang dicatat.
- **Tidak akan dobel**: pesanan yang nomornya sudah pernah diimpor dilewati, jadi aman mengimpor ulang file yang sama atau file yang tumpang tindih.
- Pesanan bertanda "Stok kurang" tidak diimpor. Catat dulu pembelian atau penyesuaian stoknya, lalu impor lagi.
- Jika penyimpanan berhenti di tengah jalan (mis. koneksi putus), pesanan yang sudah masuk tetap aman. Impor ulang file yang sama untuk melanjutkan sisanya.

**Yang belum dicatat otomatis**
- Komisi, biaya layanan, ongkir yang dipotong marketplace, dan voucher penjual. Dana yang cair biasanya lebih kecil dari total faktur; selisihnya dicatat lewat Kas & Bank, Kas Keluar, ke akun beban.
- Perubahan status setelah diimpor (mis. retur setelah pesanan selesai). Faktur yang sudah dibuat tidak diubah otomatis.

**Catatan teknis**
- File Excel `.xls` lama tidak didukung: simpan sebagai `.xlsx` atau `.csv`.
- Jangan membuka lalu menyimpan ulang ekspor lewat Excel bila nomor pesanan sangat panjang (lebih dari 15 digit): Excel memotongnya menjadi `5.77E+17`. Pesanan seperti itu ditolak di pratinjau supaya tidak tertukar.
- Pemetaan SKU manual dan pemetaan kolom disimpan di browser perangkat ini, jadi perlu diulang di perangkat lain.
- Mengimpor ribuan pesanan sekaligus didukung (diuji 3.000 pesanan). Penyimpanan dikirim per 50 pesanan ke Spreadsheet, jadi butuh waktu; pantau teks "Menyimpan ... / ..." di tombol.
- Tombol "Unduh template CSV" di jendela impor menyediakan format paling sederhana bila marketplace tidak menyediakan ekspor yang cocok.

## Aset tetap dan penyusutan

**Beli aset:** di tab **Pembelian**, buat faktur baru dan pilih **Isi faktur: Aset tetap**. Isi nama aset, kategori (Peralatan Kantor, Kendaraan, Komputer & Elektronik, Furnitur & Perlengkapan Tetap), jumlah, harga satuan, umur manfaat dalam bulan, dan nilai sisa. Setiap baris otomatis masuk ke tab **Aset**. Jurnalnya Dr akun aset, Dr PPN Masukan (bila ada), Cr Hutang Usaha. Biaya tambahan seperti ongkir dan instalasi yang dicatat "Tambah ke nilai barang / aset" dibagi proporsional ke harga perolehan tiap aset. Pembayarannya sama seperti pembelian biasa (Bayar di detail faktur), jadi bisa tunai maupun hutang.

**Tab Aset:** daftar aset beserta harga perolehan, akumulasi penyusutan, dan nilai buku. Klik baris untuk melihat rincian dan faktur asalnya.

**Penyusutan:** garis lurus per bulan, (harga perolehan - nilai sisa) / umur bulan, mulai **bulan setelah** tanggal perolehan. Klik **Catat penyusutan**, pilih sampai bulan berapa, periksa pratinjau, lalu catat. Dibuat satu jurnal per bulan (Dr 5700 Beban Penyusutan, Cr 1690 Akumulasi Penyusutan). Bulan yang sudah dicatat dilewati, jadi aman diulang. Faktur pembelian aset yang sudah disusutkan tidak bisa dihapus.

Akun 1610, 1620, 1630, 1690, dan 5700 dibuat otomatis saat pertama dipakai bila belum ada. Fitur ini butuh **Code.gs versi 6** (sheet baru `Aset`): tempel Code.gs, jalankan `setup()`, lalu Deploy, Manage deployments, New version.

Belum tercakup: penjualan atau pelepasan aset, dan aset yang sudah dimiliki sebelum memakai aplikasi ini (saldo awal). Selisih antara saldo akun aset tetap di Neraca dan daftar aset ditampilkan sebagai catatan di tab Aset.

## Unduh laporan ke Excel

Di halaman **Laporan**, pilih periode lalu klik **Unduh Excel**. Akan muncul pilihan: **semua laporan** (satu file) atau **satu laporan saja** (Laba Rugi, Neraca, Neraca Saldo, atau Buku Besar).

**Format Laba Rugi** (layar dan Excel): Pendapatan (penjualan, diskon, retur) → *Beban Pokok Penjualan* (akun HPP, terpisah) → **Laba Kotor** → Beban Operasional (semua beban lain, per akun) → **Laba Bersih**. Akun diskon dikenali dari kata "diskon" pada nama akun pendapatan; retur dari akun 4150. Nama usaha di judul diubah di **Pengaturan → Nama usaha**.

Pilihan semua laporan menghasilkan satu file `.xlsx` berisi lima lembar: Ringkasan, Laba Rugi, Neraca, Neraca Saldo, dan Buku Besar (semua akun yang bergerak, lengkap dengan saldo awal dan saldo akhir). Tampilannya sudah diformat: judul dan periode, header berwarna, angka berformat ribuan, baris total berupa rumus Excel, panel judul yang membeku, dan siap cetak A4. File dibuat di browser tanpa pustaka luar (`xlsx.js` dan `ekspor.js`).

## Catatan impor pesanan

- Baris tanpa SKU dengan nilai Rp 0 (barang gratis/hadiah di pesanan Shopee) dilewati, tidak membuat pesanan gagal.
- No. resi (No. Resi Shopee, Tracking ID TikTok) dicatat di keterangan faktur: `Shopee #<no pesanan> · <pembeli> · Resi <no resi>`.
- Faktur memakai Harga Setelah Diskon (Shopee) atau SKU Subtotal After Discount (TikTok). Harga awal tidak disimpan terpisah.
- File XLSX TikTok yang menomori semua baris "1" kini terbaca benar.

## Bundel / paket di impor marketplace

Untuk SKU paket buatan penjual (mis. `PAKET-2` = 2 pcs produk yang sama dengan harga diskon, atau 1 A + 1 B).

- Di dialog Impor Pesanan, bagian **Bundel / paket**: klik **+ Bundel baru**, atau tombol **Ini bundel** di samping SKU yang belum cocok. Isi SKU persis seperti di file marketplace, pilih produk isi dan jumlah per 1 bundel.
- Saat impor, baris bundel dipecah per isi: stok dan HPP berkurang per produk. Harga bundel setelah diskon dibagi ke tiap isi menurut perbandingan modal rata-rata, dan total pendapatan tetap sama dengan file. Bila modal belum diketahui (stok 0), pembagian menurut jumlah unit.
- SKU bundel lebih diutamakan daripada kode produk yang kebetulan sama. Bundel bisa diedit atau dihapus di bagian yang sama.
- Daftar bundel disimpan di **peramban ini saja** (`localStorage`, kunci `velqo_bundel`), jadi tidak ikut ke perangkat atau peramban lain dan hilang bila data situs dibersihkan. Tidak perlu memperbarui Code.gs.

## Penerimaan dana massal marketplace

Di tab **Penjualan** klik **⬇ Terima Dana Marketplace**, lalu pilih file penghasilan dari Seller Center (Shopee: Penghasilan, Sudah Dilepas; TikTok Shop: Finance, Pendapatan). Format `.xlsx` dan `.csv` dibaca di browser, lembar kerja dan kolom dikenali otomatis dan bisa diubah.

- Tiap baris dicocokkan ke faktur hasil impor pesanan lewat nomor pesanan. Faktur harus sudah ada; pesanan tanpa faktur dilewati dan bisa dicatat setelah diimpor.
- Tiap pesanan membuat satu jurnal: Dr Kas/Saldo marketplace sebesar dana cair, Dr beban per kelompok potongan (komisi, layanan, ongkir, voucher/iklan, pajak, lain), Cr Piutang sebesar sisa faktur. Faktur menjadi lunas.
- Bila pendapatan di file berbeda dari faktur, selisih masuk akun "Selisih Penjualan Marketplace". Selisih besar ditandai **Periksa** dan tidak dipilih otomatis.
- Pesanan retur/batal tanpa dana dan faktur yang sudah lunas dilewati. File yang sama aman diunggah ulang, tidak akan dobel.
- Akun yang disarankan (1210 Saldo Shopee, 1220 Saldo TikTok Shop, 5610 sampai 5690) dibuat otomatis saat disimpan bila belum ada. Akun bisa diganti di pengaturan sebelum disimpan.
- **Akun beban potongan dipilih sendiri:** bagian "Akun beban untuk potongan marketplace" (terbuka bawaan) memuat akun tiap kelompok (komisi, komisi affiliate, layanan, ongkir, voucher/iklan, pajak, lain-lain, selisih), dan pilihannya diingat. Di bawahnya ada tabel kolom potongan yang berisi angka di file; tiap kolom bisa diarahkan ke akun beban tertentu (mis. kolom komisi affiliate atau iklan ke akun Anda sendiri), disimpan per marketplace menurut nama kolom. Ringkasan pratinjau menampilkan akun tujuan tiap kelompok.
- Disimpan per 40 pesanan. Perlu **Code.gs versi 5** agar faktur dan jurnal tersimpan bersamaan. Dengan versi lama tetap jalan tapi lebih lambat dan tidak seatomik itu. Perbarui seperti biasa: tempel Code.gs, lalu Deploy, Manage deployments, New version.

## Memperbarui Apps Script (wajib setelah fitur persediaan)

Fitur persediaan menambah tiga sheet (`Produk`, `FakturItem`, `Stok`) dan satu aksi baru di backend. Biaya tambahan menambah satu sheet lagi (`FakturBiaya`, Code.gs versi 4), jadi pembaruan di bawah juga wajib untuk fitur biaya.

1. Buka Apps Script spreadsheet-mu, tempel isi `apps-script/Code.gs` yang baru menggantikan isi lama.
2. Token: file ini berisi `TOKEN = 'GANTI_TOKEN_RAHASIA'`. Pilih salah satu:
   - isi ulang nilai `TOKEN` di editor (jangan di-commit ke GitHub), atau
   - lebih aman: **Project Settings → Script Properties → Add script property**, nama `TOKEN`, isi token rahasiamu. Bila properti ini ada, nilainya dipakai dan baris `TOKEN` di kode diabaikan.
3. Pilih fungsi `setup` lalu **Run**. Data lama tidak terhapus; hanya sheet yang belum ada yang dibuat.
4. **Deploy → Manage deployments → ikon pensil → Version: New version → Deploy**. URL Web App tidak berubah.
5. Muat ulang halaman Keuangan. Selama langkah ini belum dilakukan, tab Persediaan menampilkan petunjuk pembaruan dan faktur tetap bisa dibuat dengan subtotal manual.

## Data demo

Mode demo menyimpan data di browser. Bila sebelumnya sudah membuka mode demo, buka **Pengaturan → Reset data demo** agar produk contoh muncul.

## Jika muncul "Token salah" atau "Token belum diatur"

Halaman Pengaturan kini menjelaskan penyebabnya:

- **"Web App yang aktif masih memakai Code.gs lama"**: deployment belum diperbarui. Pakai Deploy → Manage deployments → ikon pensil → Version: New version → Deploy. Jangan membuat "New deployment" karena URL-nya berubah.
- **"Token di Pengaturan tidak sama dengan token di Apps Script"**: jalankan `cekToken()` dari editor Apps Script (pilih fungsi, Run, lalu lihat Execution log). Log menampilkan versi kode, apakah token dibaca dari Script Properties atau dari kode, dan panjang token. Script Properties selalu mengalahkan baris `TOKEN` di kode.
- **"Token belum diatur di Apps Script"**: `TOKEN` masih bernilai `GANTI_TOKEN_RAHASIA` dan Script Properties kosong.

Spasi atau baris baru di awal dan akhir token diabaikan otomatis.

## Tampilan tidak berubah setelah pembaruan

Jika halaman di GitHub Pages terlihat masih versi lama setelah penggabungan, browser kemungkinan memakai cache. Tekan `Ctrl+Shift+R` (di HP: tutup tab lalu buka lagi). Setiap mengubah `keuangan.js` atau `keuangan.css`, naikkan angka `?v=` di `keuangan/index.html` agar cache otomatis diperbarui.

## Edit transaksi

Transaksi yang salah input bisa diedit, bukan hanya dihapus:

- **Faktur penjualan/pembelian/aset:** buka detail faktur, klik **Edit faktur**. Form terisi data lama (barang, biaya tambahan, aset, PPN). Faktur yang sudah ada pembayaran harus dihapus pembayarannya dulu (tombol **Hapus** di Riwayat), lalu diedit, lalu dibayar lagi.
- **Pembayaran/penerimaan faktur:** di Riwayat, **Edit** untuk mengubah tanggal, rekening, atau jumlah, dan **Hapus** untuk membatalkan. Penerimaan massal marketplace hanya bisa dihapus lalu dicatat ulang dari Terima Dana Marketplace.
- **Kas masuk/keluar/transfer:** tombol **Edit** di tab Kas & Bank.
- **Jurnal manual:** tombol **Edit** di Jurnal Umum.

Cara kerjanya: transaksi lama dan jurnalnya dihapus, yang baru dibuat dengan aturan yang sama seperti transaksi baru, semuanya dalam satu permintaan ke Apps Script (tidak ada kondisi setengah jadi). Nomor dipertahankan selama bulannya sama; bila tanggal pindah bulan, nomor dibuat baru. Penjaga: stok tidak boleh minus, aset yang sudah disusutkan tidak bisa diedit, dan HPP penjualan dihitung ulang dengan rata-rata stok saat ini.

Setiap edit dan hapus tercatat di sheet **Log** (waktu, aksi, nomor, ringkasan perubahan) sebagai jejak audit. Fitur ini butuh **Code.gs versi 7**: tempel Code.gs, jalankan `setup()` (membuat sheet Log), lalu Deploy, Manage deployments, New version. Versi 7 juga membuat aplikasi tetap terbuka bila sheet tambahan seperti Aset atau Log belum ada.

Belum bisa diedit: penyesuaian stok, jurnal penyusutan, dan faktur yang asetnya sudah disusutkan.

## Pesanan sampel / affiliate

Untuk pesanan marketplace yang barangnya dikirim gratis ke affiliate dan pembelinya hanya membayar ongkir. Pesanan seperti ini bukan penjualan: tidak ada pendapatan dan tidak ada piutang. Tidak perlu memperbarui Code.gs.

- **Pencatatan:** faktur sampel bernomor `SMP/YYYYMM/NNNN` dengan total Rp 0. Stok berkurang dan modal rata-rata barang dicatat sebagai beban pada **akun yang Anda pilih** (mis. Beban Sampel, Beban Affiliate, Beban Sponsor; bawaannya 5750 Beban Sampel & Affiliate, dibuat otomatis bila belum ada). Bukan HPP, jadi laba kotor penjualan tidak terdistorsi. Faktur sampel diberi tanda 🎁 di daftar.
- **Otomatis saat impor:** di Impor Pesanan, bagian Pengaturan, pesanan yang nilai barangnya sampai Rp ... (bawaan Rp 0) dicatat sebagai sampel. Di pratinjau tiap pesanan punya kotak **Sampel / affiliate** untuk menandai atau membatalkan tanda secara manual (mis. pesanan sampel yang masih bernilai Rp 1.000).
- **Manual:** tombol **🎁 Pesanan sampel** di tab Penjualan (marketplace, nomor pesanan, penerima, barang dan jumlah; bundel juga bisa dipilih). Untuk faktur penjualan yang sudah terlanjur masuk sebagai penjualan, buka detailnya dan klik **Jadikan sampel** (hanya bila belum ada pembayaran atau retur): pendapatan dibatalkan dan nomornya berganti ke SMP.
- **Memilih akun beban:** di Impor Pesanan ada pilihan "Bebankan sampel ke akun" (akun bawaan) dan pilihan akun per pesanan di pratinjau; di form manual dan "Jadikan sampel" ada pilihan yang sama. Pilihan terakhir diingat di peramban. Untuk pesanan sampel yang sudah tercatat, klik **Ganti akun beban** di detail fakturnya (tercatat di Log).
- **Dana ongkir:** di Terima Dana Marketplace, pesanan sampel dikenali dari nomornya. Dana yang cair (biasanya hanya ongkir) dicatat Dr Saldo marketplace, Cr Beban Ongkos Kirim; bila dananya negatif, sebaliknya. Dana yang sudah dicatat dilewati bila file diulang.
- **Batasan:** pesanan sampel tidak bisa diedit (hapus lalu catat ulang) dan tidak bisa diretur. Faktur sampel yang sudah punya penerimaan dana harus dihapus penerimaannya dulu. Butuh fitur Persediaan aktif karena stok dikurangi dari sana.

## Tab Penjualan: Penjualan, Pembayaran, Retur

Tab **Penjualan** punya tiga tampilan terpisah di bagian atas:
- **Penjualan:** daftar faktur penjualan (termasuk pesanan sampel), seperti sebelumnya.
- **Pembayaran:** satu baris per penerimaan faktur penjualan, termasuk dana marketplace: tanggal, nomor penerimaan, faktur dan pelanggan, rekening tujuan, dana diterima, potongan marketplace, dan tagihan yang dilunasi, lengkap dengan total. Tombol Terima Dana Marketplace ada di sini.
- **Retur:** satu baris per retur: barang (dan kondisinya), nilai retur, bagian yang mengurangi tagihan, dan refund.
- Filter **Dari / Sampai** berlaku di ketiga tampilan (kosong = semua tanggal), dan ada kolom cari. Klik baris untuk membuka faktur terkait. Datanya dibaca dari Jurnal, jadi selalu sama dengan buku besar. Tidak perlu memperbarui Code.gs.

## Retur penjualan

Di detail faktur penjualan, tombol **Retur** mencatat barang atau nilai yang dikembalikan pelanggan. Tidak perlu memperbarui Code.gs.

- Pilih jumlah per produk dan kondisinya: **Kembali ke stok** (stok bertambah dengan modal saat barang dijual, HPP dikurangi) atau **Rusak** (stok tidak bertambah, modalnya tetap menjadi kerugian). Faktur tanpa daftar barang (jasa) diretur dengan nilai rupiah.
- Pendapatan dikurangi lewat akun **4150 Retur Penjualan** (dibuat otomatis, tampil sebagai pengurang di Laba Rugi), PPN dibalik sebanding.
- Bila faktur belum lunas, retur mengurangi sisa tagihan. Bila pelanggan sudah membayar, selisihnya dicatat sebagai pengembalian dana dari rekening kas/bank yang dipilih. Pratinjau di form menunjukkan pembagiannya.
- Retur punya nomor `RTR/YYYYMM/NNNN`, muncul di bagian Retur pada detail faktur, di Jurnal Umum (jenis RTR), dan di kartu stok. Jumlah yang bisa diretur dibatasi sisa yang belum diretur.
- Faktur yang punya retur tidak bisa diedit atau dihapus sebelum returnya dihapus. **Hapus** retur mengembalikan jurnal, stok, dan tagihan seperti semula (butuh Code.gs versi 7+; ditolak bila stok hasil retur sudah terjual lagi). Mengubah retur = hapus lalu catat ulang. Retur tercatat di sheet Log.

## Bukti transaksi (unggah dokumen)

Setiap faktur, transaksi kas dan jurnal manual bisa diberi bukti berupa foto atau PDF (nota, bukti transfer, resi, tangkapan layar marketplace).

- **Faktur**: buka detail faktur, bagian "Bukti transaksi". **Kas & Bank** dan **Jurnal Umum (jurnal manual)**: tombol 📎 di baris transaksi. Lencana 📎 dengan angka muncul di daftar bila sudah ada bukti.
- Format PDF, JPG, PNG, WebP, maksimal 10 MB. Foto otomatis dikecilkan di peramban (maks. 1600 px). Jenis file dicek dari isinya, bukan dari nama, di peramban dan di server.
- File disimpan di Google Drive pribadi (tidak dibagikan) pada folder **KEUANGAN VELQO 2026 / Bukti Transaksi**, di subfolder menurut jenis transaksi: faktur pembelian aset → `Aset Tetap`, faktur pembelian barang → `Persediaan`, faktur pembelian biaya → `Beban`, kas keluar ke akun beban/aset/persediaan → subfolder yang sesuai, penjualan → `Penjualan`, kas lainnya → `Kas & Bank`, jurnal manual → `Jurnal Umum`. Subfolder yang belum ada dibuat otomatis.
- Nama file baku: `TANGGAL_NOMOR_JENISBUKTI_PIHAK_URUT`, mis. `20261105_BILL-202611-0001_Faktur_CV-Maju-Jaya_01.jpg`. Nama file asli dicatat di kolom keterangan. Nama kembar tidak menimpa, ditambah `_2`, `_3`. Sheet `Dokumen` hanya mencatat metadata dan sidik jari SHA-256. Setiap kali dokumen dibuka, sidik jari dicocokkan; bila berbeda, muncul peringatan bahwa file berubah.
- Transaksi yang punya bukti tidak bisa dihapus sebelum buktinya dihapus; unggah dan hapus bukti tercatat di sheet `Log`. Mengedit faktur atau kas tidak melepas bukti; bila nomor jurnal manual berubah karena pindah bulan, bukti ikut dipindah.
- Pengaturan sekali: tempel Code.gs **versi 9**, jalankan `setup()`, lalu jalankan `izinDrive()` (cek di log bahwa foldernya benar; bila ingin folder lain, isi Script Property `FOLDER_ROOT` dengan ID folder, yaitu bagian akhir URL folder di Drive) dan setujui izin akses Google Drive, kemudian Deploy, Manage deployments, New version. Di mode demo, file disimpan di peramban saja.

## Pembayaran tercatat ganda

Tombol Simpan sekarang hanya menerima satu klik sampai prosesnya selesai, jadi klik ganda tidak lagi mengirim transaksi dua kali. Bila ada pembayaran yang sudah terlanjur ganda, buka detail fakturnya: muncul catatan merah dengan tombol **Hapus baris jurnal ganda** (hanya muncul bila total kas di jurnal lebih besar dari jumlah terbayar).

## Unduh persediaan dan filter Kas & Bank

- **Persediaan → Unduh Excel**: file berisi lembar *Stok* (posisi, harga rata-rata, nilai, status per produk) dan *Mutasi Stok* (kartu stok semua produk dengan saldo qty dan nilai berjalan). Di jendela kartu stok satu produk ada tombol **Unduh Excel** yang hanya memuat produk itu.
- **Kas & Bank**: mutasi rekening bisa disaring menurut **Dari/Sampai** tanggal dan kotak **cari** (nomor atau keterangan). Kolom saldo tetap saldo rekening yang sebenarnya, bukan dihitung ulang dari baris yang tampil. Tombol **Unduh Excel** mengikuti filter yang aktif (dengan baris saldo awal bila ada tanggal awal).

## Histori Kas & Bank semua rekening

Halaman **Kas & Bank** kini menampilkan histori transaksi **seluruh rekening** (dengan kolom Rekening). Klik kartu satu rekening untuk menyaring hanya rekening itu; klik lagi (atau kartu "Semua rekening") untuk kembali ke semua. Kartu saldo hanya memuat rekening yang bersaldo (rekening yang sedang dipilih tetap tampil). Filter tanggal, pencarian (termasuk nama rekening), dan Unduh Excel mengikuti tampilan yang aktif. Kolom saldo pada mode semua rekening adalah saldo rekening di baris tersebut.

## Memuat data lebih cepat (Code.gs v11)

- **Tampil dari data tersimpan:** saat Web App terhubung ke Spreadsheet, halaman langsung tampil dari data terakhir yang tersimpan di peramban, lalu data terbaru diambil di latar dan menggantikannya (indikator "Memperbarui data…" di pojok atas). Menyimpan transaksi selalu menunggu pembaruan itu selesai dulu, supaya nomor dan saldo dihitung dari data terbaru.
- **Cache di Apps Script:** hasil `action=all` disimpan 10 menit di CacheService dan dibuang otomatis setiap ada penulisan (tambah, ubah, hapus, unggah bukti). Bila ukuran data terlalu besar untuk cache, otomatis dilewati.
- **Log tidak ikut dimuat:** sheet Log hanya ditulis, tidak dibaca halaman, jadi tidak dikirim lagi (tetap bisa dilihat di Spreadsheet).
- **Edit langsung di Spreadsheet:** cache server bisa tertinggal sampai 10 menit. Di **Pengaturan → Segarkan data dari Spreadsheet** untuk memaksa baca ulang. Tombol **Hapus data tersimpan** membersihkan simpanan di peramban (penting di komputer bersama).
- Deploy `Code.gs` terbaru: Deploy → Manage deployments → ikon pensil → Version: New version.

## Diskon platform pada impor marketplace

Bila file pesanan punya kolom diskon platform (TikTok: **SKU Platform Discount**; Shopee: "Diskon dari Shopee"), kolom itu dikenali otomatis. Diskon platform ditanggung marketplace dan ikut dicairkan ke seller, jadi **penjualan = harga setelah diskon + diskon platform** (yang dikurangkan hanya diskon dari penjual / *SKU Seller Discount*). Contoh: harga 225.000, diskon platform 25.606, diskon penjual 42.100, pembeli bayar 157.294, penjualan tercatat 182.900. Di langkah Pengaturan ada kotak centang untuk mematikan ini (penjualan = nilai yang dibayar pembeli). Deteksi pesanan sampel memakai nilai yang dibayar pembeli, bukan nilai setelah penambahan ini.

## Laporan Arus Kas

Tab **Laporan → Arus Kas** (juga di Excel, lembar "Arus Kas", dan pilihan "Arus Kas saja" saat Unduh Excel) memakai **metode tidak langsung**, dihitung dari selisih saldo neraca awal dan akhir periode:

- **Operasi:** laba bersih + penyusutan (akun Akumulasi) + perubahan aset lancar (piutang, persediaan, pajak, dll) dan kewajiban lancar (hutang usaha, PPN, hutang gaji, dll).
- **Investasi:** perubahan akun kategori *Aset Tetap* (perolehan = negatif).
- **Pendanaan:** perubahan akun Ekuitas (setoran modal, prive) dan kewajiban yang namanya/kategorinya mengandung "panjang", "pinjaman", "pembiayaan", "leasing" atau "kredit".
- Kas & bank awal + kenaikan kas bersih = kas & bank akhir; ada penanda ✓ bila cocok dengan saldo Neraca. Bila tidak cocok, penyebabnya biasanya akun yang kategorinya salah (mis. akun kas yang bukan kategori "Kas & Bank").

## Diskon umum pada pembelian

Form **Faktur Pembelian** punya kolom **Diskon pembelian (umum, bukan per item)**, dalam Rp atau %. Diskon ini:
- mengurangi hutang (total faktur),
- dibagi proporsional ke nilai semua barang (atau aset), sehingga modal per item dan rata-rata persediaan ikut turun,
- mengurangi dasar PPN (PPN dihitung dari subtotal barang setelah diskon, tanpa biaya tambahan).

Contoh: barang Rp 1.000.000, diskon Rp 100.000, ongkir Rp 50.000 (ditambah ke nilai barang), PPN 11%: PPN Rp 99.000, total hutang Rp 1.049.000, nilai persediaan Rp 950.000. Di jurnal, diskon muncul sebagai kredit ke akun persediaan. Diskon tersimpan di rincian faktur sebagai baris "Diskon pembelian" bernilai negatif (tanpa perubahan Apps Script), tampil di detail faktur, dan terisi kembali saat faktur diedit. Tidak tersedia untuk penjualan.
