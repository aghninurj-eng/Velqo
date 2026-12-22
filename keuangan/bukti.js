/*
  Bukti transaksi: unggah, lihat, verifikasi dan hapus dokumen (foto/PDF) untuk faktur, kas dan jurnal manual.

  Penyimpanan: Google Drive (folder pribadi) lewat Apps Script (Code.gs versi 8); metadata + sidik jari SHA-256 di sheet Dokumen.
  Mode demo menyimpan file di IndexedDB peramban. Foto dikecilkan dulu di peramban (maks. 1600 px) agar cepat dan hemat ruang.
  Sidik jari dihitung saat unggah, diperiksa ulang oleh server, dan dicocokkan lagi setiap kali dokumen dibuka,
  sehingga bukti yang diganti atau rusak ketahuan.
  Bergantung pada keuangan.js.
*/
(function () {
  'use strict';
  const MAX = 10 * 1024 * 1024;
  const KAT = {
    faktur: ['Faktur / invoice', 'Bukti pembayaran', 'Surat jalan / resi', 'Tangkapan layar marketplace', 'Lainnya'],
    kas: ['Bukti transfer', 'Nota / kwitansi', 'Mutasi rekening', 'Lainnya'],
    jurnal: ['Dokumen pendukung', 'Lainnya']
  };
  const needDoc = () => { if (Store.live && Store.ver < 9) throw new Error('Unggah bukti butuh Code.gs versi 9. Tempel Code.gs terbaru di Apps Script, jalankan setup() dan izinDrive(), lalu Deploy → Manage deployments → New version.'); };
  const docsOf = (tipe, ref) => (S.Dokumen || []).filter(d => d.tipe === tipe && String(d.ref_id) === String(ref));
  const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

  /* ---------- Penyimpanan lokal untuk mode demo ---------- */
  const idb = () => new Promise((res, rej) => { const q = indexedDB.open('velqo_demo_files', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const idbPut = async (k, v) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
  const idbGet = async k => { const db = await idb(); return new Promise((res, rej) => { const r = db.transaction('f').objectStore('f').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };
  const idbDel = async k => { const db = await idb(); return new Promise(res => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').delete(k); t.oncomplete = res; }); };

  /* ---------- Berkas ---------- */
  const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function sha256(bytes) {
    if (!(crypto && crypto.subtle)) throw new Error('Peramban tidak mendukung SHA-256 (buka lewat https)');
    return hex(await crypto.subtle.digest('SHA-256', bytes));
  }
  const toB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  function sniff(u) {
    const a = i => u[i];
    // PDF: penanda %PDF boleh tidak di byte pertama (banyak PDF dari aplikasi/scanner diawali spasi atau byte lain, spesifikasi mengizinkan dalam 1024 byte pertama)
    for (let i = 0, n = Math.min(u.length - 4, 1024); i <= n; i++) if (a(i) === 0x25 && a(i + 1) === 0x50 && a(i + 2) === 0x44 && a(i + 3) === 0x46) return 'application/pdf';
    if (u.length > 3 && a(0) === 0xff && a(1) === 0xd8 && a(2) === 0xff) return 'image/jpeg';
    if (u.length > 8 && a(0) === 0x89 && a(1) === 0x50 && a(2) === 0x4e && a(3) === 0x47) return 'image/png';
    if (u.length > 12 && a(0) === 0x52 && a(1) === 0x49 && a(2) === 0x46 && a(3) === 0x46 && a(8) === 0x57 && a(9) === 0x45 && a(10) === 0x42 && a(11) === 0x50) return 'image/webp';
    return '';
  }
  // Foto dikecilkan ke JPEG (maks. 1600 px sisi terpanjang); PDF dipakai apa adanya.
  async function siapkan(file) {
    let u = new Uint8Array(await file.arrayBuffer());
    let mime = sniff(u);
    if (!mime) throw new Error('Format tidak didukung. Gunakan PDF, JPG, PNG atau WebP.');
    let nama = file.name || 'bukti';
    if (mime !== 'application/pdf') {
      try {
        const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
        if (blob && (blob.size < u.length || k < 1)) { u = new Uint8Array(await blob.arrayBuffer()); mime = 'image/jpeg'; nama = nama.replace(/\.\w+$/, '') + '.jpg'; }
      } catch (e) { /* gambar tidak bisa didekode ulang: pakai file asli */ }
    }
    if (u.length > MAX) throw new Error('File terlalu besar (' + kb(u.length) + '). Maksimal 10 MB.');
    return { u, mime, nama };
  }

  /* ---------- Folder dan nama file baku ----------
     Folder Drive menurut jenis transaksi; nama file: TANGGAL_NOMOR_JENIS-BUKTI_PIHAK_URUT, mis. 20261105_BILL-202611-0001_Faktur_CV-Maju_01.jpg */
  const slug = (t, n) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, n);
  const KAT_KODE = { 'Faktur / invoice': 'Faktur', 'Bukti pembayaran': 'BuktiBayar', 'Surat jalan / resi': 'SuratJalan', 'Tangkapan layar marketplace': 'Marketplace', 'Bukti transfer': 'BuktiTransfer', 'Nota / kwitansi': 'Nota', 'Mutasi rekening': 'MutasiBank', 'Dokumen pendukung': 'Pendukung' };
  function infoBaku(tipe, ref, kategori) {
    let tgl8 = '', nomor = String(ref), pihak = '', folder = 'Lainnya';
    if (tipe === 'faktur') {
      const f = S.Faktur.find(x => x.id === ref);
      if (f) {
        tgl8 = f.tanggal; nomor = f.nomor; pihak = f.pihak;
        if (f.jenis === 'penjualan') folder = 'Penjualan';
        else if (Store.asetReady && S.Aset.some(a => a.faktur_id === f.id)) folder = 'Aset Tetap';
        else if (S.FakturItem.some(i => i.faktur_id === f.id)) folder = 'Persediaan';
        else folder = 'Beban';
      }
    } else if (tipe === 'kas') {
      const k = S.KasBank.find(x => x.id === ref);
      if (k) {
        tgl8 = k.tanggal; nomor = k.nomor; pihak = k.keterangan;
        const a = akunBy(k.akun_lawan);
        folder = a && a.tipe === 'Beban' ? 'Beban' : a && a.kategori === 'Aset Tetap' ? 'Aset Tetap' : a && a.kategori === 'Persediaan' ? 'Persediaan' : 'Kas & Bank';
      }
    } else {
      const j = S.Jurnal.find(x => x.nomor === ref);
      if (j) { tgl8 = j.tanggal; pihak = j.keterangan; }
      folder = 'Jurnal Umum';
    }
    const seq = String(docsOf(tipe, ref).filter(d => d.kategori === kategori).length + 1).padStart(2, '0');
    const nama = [slug(tgl8, 10).replace(/-/g, ''), slug(nomor, 30), KAT_KODE[kategori] || slug(kategori, 14) || 'Bukti', slug(pihak, 25), seq].filter(Boolean).join('_');
    return { folder, nama };
  }

  /* ---------- Operasi ---------- */
  async function unggah(tipe, ref, file, kategori, ket) {
    needDoc();
    const { u, mime, nama: asli } = await siapkan(file), sha = await sha256(u);
    const { folder, nama: baku } = infoBaku(tipe, ref, kategori), ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime];
    const nama = baku + '.' + ext;
    ket = [ket, file.name ? 'file asli: ' + file.name : ''].filter(Boolean).join(' · ').slice(0, 190);
    let doc;
    if (Store.live) {
      const j = await Store.post({ action: 'upload', tipe, ref_id: String(ref), kategori, nama_file: nama, nama_baku: baku, folder, sha256: sha, keterangan: ket, data: toB64(u) });
      doc = j.doc; doc.ukuran = num(doc.ukuran);
    } else {
      doc = { id: uid(), tipe, ref_id: String(ref), kategori, nama_file: nama, mime, ukuran: u.length, sha256: sha, drive_id: '', waktu: new Date().toISOString().slice(0, 19).replace('T', ' '), keterangan: ket };
      await idbPut(doc.id, u);
    }
    S.Dokumen.push(doc); Store.save();
    await catat('unggah bukti', ref_nomor(tipe, ref), kategori + ': ' + nama + ' (' + kb(doc.ukuran) + ')');
    return doc;
  }
  async function ambil(d) {
    let u;
    if (Store.live) { needDoc(); const j = await Store.post({ action: 'getfile', id: d.id }); u = fromB64(j.data); }
    else { u = await idbGet(d.id); if (!u) throw new Error('File demo tidak ditemukan di peramban ini'); }
    return { u, utuh: (await sha256(u)) === d.sha256 };
  }
  async function hapusDok(d) {
    needDoc();
    if (Store.live) await Store.post({ action: 'deldoc', id: d.id }); else await idbDel(d.id);
    S.Dokumen = S.Dokumen.filter(x => x.id !== d.id); Store.save();
    await catat('hapus bukti', ref_nomor(d.tipe, d.ref_id), d.kategori + ': ' + d.nama_file);
  }
  function ref_nomor(tipe, ref) {
    if (tipe === 'faktur') { const f = S.Faktur.find(x => x.id === ref); return f ? f.nomor : ref; }
    if (tipe === 'kas') { const k = S.KasBank.find(x => x.id === ref); return k ? k.nomor : ref; }
    return ref;
  }
  // Transaksi yang punya bukti tidak boleh dihapus diam-diam: bukti dihapus lebih dulu (dan tercatat di Log).
  function cekBuktiHapus(tipe, ref) {
    const n = docsOf(tipe, ref).length;
    if (n) throw new Error('Transaksi ini punya ' + n + ' dokumen bukti. Hapus dokumennya dulu (tombol 📎 Bukti), lalu hapus transaksi.');
  }

  /* ---------- Tampilan ---------- */
  function panelHtml(tipe, ref) {
    const L = docsOf(tipe, ref).sort((a, b) => b.waktu.localeCompare(a.waktu));
    return `<div id="bkt" class="bkt" style="margin-top:14px"><h3 style="margin:0 0 6px">📎 Bukti transaksi ${L.length ? '(' + L.length + ')' : ''}</h3>
      ${L.length ? `<table>${L.map(d => `<tr><td>${esc(d.kategori)}<div class="mut" style="font-size:12px">${esc(d.nama_file)} · ${kb(d.ukuran)} · ${esc(d.waktu.slice(0, 10).split('-').reverse().join('/'))}${d.keterangan ? ' · ' + esc(d.keterangan) : ''}</div></td>
        <td class="r pay-act"><button class="sm" data-bv="${esc(d.id)}">Lihat</button> <button class="sm dan" data-bd="${esc(d.id)}">Hapus</button></td></tr>`).join('')}</table>` : '<div class="mut">Belum ada bukti. Unggah foto nota, bukti transfer, atau PDF.</div>'}
      <div class="f" style="margin-top:8px"><div><label>Jenis bukti</label><select id="bk-kat">${KAT[tipe].map(k => `<option>${esc(k)}</option>`).join('')}</select></div>
      <div><label>Catatan (opsional)</label><input id="bk-ket" maxlength="150" placeholder="mis. nomor referensi bank"></div>
      <div class="full"><label>File (foto atau PDF, maks. 10 MB)</label><input type="file" id="bk-file" accept="image/*,application/pdf"></div>
      <div class="full"><button class="pri" id="bk-up" type="button">Unggah bukti</button> <span class="mut" id="bk-msg"></span></div></div></div>`;
  }
  let bz = false;
  function bindPanel(tipe, ref) {
    const root = $('#bkt'); if (!root) return;
    const again = () => { root.outerHTML = panelHtml(tipe, ref); bindPanel(tipe, ref); refreshBadges(); };
    const msg = t => { const m = $('#bk-msg'); if (m) m.textContent = t || ''; };
    $('#bk-up').onclick = async () => {
      if (bz) return; const fl = $('#bk-file').files[0]; if (!fl) return toast('Pilih file dulu', true);
      bz = true; $('#bk-up').disabled = true; msg('Mengunggah…');
      try { await unggah(tipe, ref, fl, $('#bk-kat').value, $('#bk-ket').value.trim()); toast('Bukti tersimpan'); bz = false; again(); }
      catch (e) { bz = false; toast(e.message || String(e), true); $('#bk-up').disabled = false; msg('Gagal: ' + (e.message || e)); }
    };
    $$('[data-bv]', root).forEach(b => b.onclick = async () => {
      const d = S.Dokumen.find(x => x.id === b.dataset.bv); if (!d || bz) return;
      const w = window.open('', '_blank'); bz = true; b.disabled = true;
      try {
        const { u, utuh } = await ambil(d);
        const url = URL.createObjectURL(new Blob([u], { type: d.mime }));
        if (w) w.location.href = url; else window.open(url, '_blank');
        toast(utuh ? 'Keaslian terverifikasi: isi file sama dengan saat diunggah' : 'PERINGATAN: isi file berbeda dari saat diunggah (sidik jari tidak cocok)', !utuh);
      } catch (e) { if (w) w.close(); toast(e.message || String(e), true); }
      finally { bz = false; b.disabled = false; }
    });
    $$('[data-bd]', root).forEach(b => b.onclick = async () => {
      const d = S.Dokumen.find(x => x.id === b.dataset.bd); if (!d || bz) return;
      if (!confirm('Hapus bukti "' + d.nama_file + '"? File di Google Drive juga dipindah ke tempat sampah.')) return;
      bz = true; b.disabled = true;
      try { await hapusDok(d); toast('Bukti dihapus'); bz = false; again(); }
      catch (e) { bz = false; b.disabled = false; toast(e.message || String(e), true); }
    });
  }
  // Dialog khusus bukti untuk baris kas / jurnal
  function buktiModal(tipe, ref, judul) { modal('Bukti ' + judul, panelHtml(tipe, ref), '<button data-close>Tutup</button>'); bindPanel(tipe, ref); }
  const badge = (tipe, ref) => { const n = docsOf(tipe, ref).length; return n ? `<span class="tag" title="${n} dokumen bukti">📎${n}</span>` : ''; };
  // Lencana 📎 di daftar ikut diperbarui: segera bila tidak ada dialog, atau saat dialog ditutup.
  function refreshBadges() { if (!dlg.open) render(); else dlg.addEventListener('close', () => render(), { once: true }); }

  Object.assign(window, { docsOf, buktiPanel: panelHtml, bindBukti: bindPanel, buktiModal, buktiBadge: badge, cekBuktiHapus });
})();
