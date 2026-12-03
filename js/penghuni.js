import { supabase, requireRole } from "./config.js";

const user = await requireRole(["penghuni"]);

const navUserName = document.getElementById("nav-user-name");
const logoutBtn = document.getElementById("logout-btn");
const pageAlert = document.getElementById("page-alert");
const statusPembayaranBanner = document.getElementById(
  "status-pembayaran-banner",
);

const statKamar = document.getElementById("stat-kamar");
const statTarif = document.getElementById("stat-tarif");
const statTagihanAktif = document.getElementById("stat-tagihan-aktif");
const statKeluhanAktif = document.getElementById("stat-keluhan-aktif");

const detailKamarContainer = document.getElementById("detail-kamar-container");
const tagihanTbody = document.getElementById("tagihan-tbody");
const keluhanForm = document.getElementById("keluhan-form");
const keluhanKamarSelect = document.getElementById("keluhan-kamar");
const keluhanSubmitBtn = document.getElementById("keluhan-submit-btn");
const keluhanTbody = document.getElementById("keluhan-tbody");
const tipsKostList = document.getElementById("tips-kost-list");

let kamarPenghuni = [];

function showAlert(message, type = "success") {
  if (!pageAlert) return;
  pageAlert.textContent = message;
  pageAlert.className = `alert show alert-${type}`;
}

function formatRupiah(angka) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(angka || 0));
}

function formatTanggal(isoString) {
  if (!isoString) return "-";
  return new Date(isoString).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function labelStatusBayar(status) {
  if (status === "lunas") return "Lunas";
  if (status === "menunggu_verifikasi") return "Menunggu Verifikasi";
  return "Menunggu Pembayaran";
}

function escapeHtml(text = "") {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "../index.html";
});

function renderBannerPembayaran(rows) {
  if (!statusPembayaranBanner) return;

  if (!rows || rows.length === 0) {
    statusPembayaranBanner.style.display = "none";
    return;
  }

  // Ambil tagihan terbaru (paling atas karena sudah diurutkan periode_bulan descending)
  const tagihanTerbaru = rows[0];
  const tanggalJatuhTempo = tagihanTerbaru.jatuh_tempo
    ? formatTanggal(tagihanTerbaru.jatuh_tempo)
    : `10 (${escapeHtml(tagihanTerbaru.periode_bulan)})`;

  statusPembayaranBanner.style.display = "block";

  if (tagihanTerbaru.status_bayar === "lunas") {
    statusPembayaranBanner.style.background = "#ecfdf5";
    statusPembayaranBanner.style.borderColor = "#a7f3d0";
    statusPembayaranBanner.style.color = "#065f46";
    statusPembayaranBanner.innerHTML = `
      <strong>Status Pembayaran Kost (${escapeHtml(tagihanTerbaru.periode_bulan)}):</strong>
      Pembayaran kost bulan ini sudah <strong>LUNAS</strong> (${formatRupiah(tagihanTerbaru.nominal)}). Terima kasih!
    `;
  } else if (tagihanTerbaru.status_bayar === "menunggu_verifikasi") {
    statusPembayaranBanner.style.background = "#eff6ff";
    statusPembayaranBanner.style.borderColor = "#bfdbfe";
    statusPembayaranBanner.style.color = "#1e40af";
    statusPembayaranBanner.innerHTML = `
      <strong>Status Pembayaran Kost (${escapeHtml(tagihanTerbaru.periode_bulan)}):</strong>
      Bukti transfer sebesar <strong>${formatRupiah(tagihanTerbaru.nominal)}</strong> sedang <strong>menunggu verifikasi Pengelola Kost</strong>.
    `;
  } else {
    statusPembayaranBanner.style.background = "#fefce8";
    statusPembayaranBanner.style.borderColor = "#fde047";
    statusPembayaranBanner.style.color = "#854d0e";
    statusPembayaranBanner.innerHTML = `
      <strong>Pemberitahuan Tagihan Kost (${escapeHtml(tagihanTerbaru.periode_bulan)}):</strong>
      Pembayaran kost bulan ini sebesar <strong>${formatRupiah(tagihanTerbaru.nominal)}</strong> jatuh tempo pada tanggal <strong>${tanggalJatuhTempo}</strong>.
    `;
  }
}

async function muatKamarPenghuni() {
  const { data, error } = await supabase
    .from("kamar")
    .select(
      "id, nomor_kamar, tipe_kamar, ukuran_kamar, fasilitas, rekomendasi, harga_bulanan, status_kamar",
    )
    .eq("penghuni_id", user.id)
    .order("nomor_kamar", { ascending: true });

  if (error) {
    showAlert("Gagal memuat data kamar: " + error.message, "error");
    detailKamarContainer.innerHTML = `<p style="color: var(--text-muted);">Gagal memuat informasi kamar.</p>`;
    return;
  }

  kamarPenghuni = data || [];

  if (kamarPenghuni.length > 0) {
    statKamar.textContent = kamarPenghuni.map((k) => k.nomor_kamar).join(", ");
    statTarif.textContent = formatRupiah(kamarPenghuni[0].harga_bulanan);

    keluhanKamarSelect.innerHTML = kamarPenghuni
      .map(
        (k) =>
          `<option value="${k.id}">Kamar ${escapeHtml(k.nomor_kamar)} (${escapeHtml(k.tipe_kamar)})</option>`,
      )
      .join("");

    detailKamarContainer.innerHTML = kamarPenghuni
      .map(
        (k) => `
        <div style="padding: 1rem; border: 1px solid var(--border, #e5e7eb); border-radius: 8px; background: var(--bg-subtle, #f9fafb);">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
            <strong style="font-size: 1.05rem;">Kamar ${escapeHtml(k.nomor_kamar)} — ${escapeHtml(k.tipe_kamar)}</strong>
            <span class="badge badge-${escapeHtml(k.status_kamar)}">${escapeHtml(k.status_kamar)}</span>
          </div>
          <p style="margin: 0.25rem 0; font-size: 0.9rem;"><strong>Ukuran Kamar:</strong> ${escapeHtml(k.ukuran_kamar || "-")}</p>
          <p style="margin: 0.25rem 0; font-size: 0.9rem;"><strong>Fasilitas:</strong> ${escapeHtml(k.fasilitas || "-")}</p>
          <p style="margin: 0.25rem 0; font-size: 0.9rem;"><strong>Biaya Bulanan:</strong> ${formatRupiah(k.harga_bulanan)}</p>
          <p style="margin: 0.4rem 0 0; font-size: 0.86rem; color: var(--text-muted);">
            <strong>Rekomendasi / Catatan:</strong> ${escapeHtml(k.rekomendasi || "Tidak ada catatan tambahan")}
          </p>
        </div>
      `,
      )
      .join("");
  } else {
    statKamar.textContent = "Belum ada";
    statTarif.textContent = "Rp 0";
    keluhanKamarSelect.innerHTML =
      '<option value="">Anda belum terdaftar di kamar manapun</option>';
    detailKamarContainer.innerHTML =
      '<p style="color: var(--text-muted);">Anda belum ditempatkan di kamar manapun. Hubungi Pengelola Kost untuk penempatan kamar.</p>';
  }
}

async function muatTagihan() {
  const { data, error } = await supabase
    .from("tagihan")
    .select(
      "id, periode_bulan, jatuh_tempo, nominal, bukti_bayar_url, status_bayar, kamar:kamar_id(nomor_kamar)",
    )
    .eq("penghuni_id", user.id)
    .order("periode_bulan", { ascending: false });

  if (error) {
    tagihanTbody.innerHTML = `<tr><td colspan="6">Gagal memuat tagihan: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  renderBannerPembayaran(rows);

  const belumLunas = rows.filter((t) => t.status_bayar !== "lunas").length;
  statTagihanAktif.textContent = String(belumLunas);

  if (rows.length === 0) {
    tagihanTbody.innerHTML =
      '<tr><td colspan="6">Belum ada tagihan bulanan.</td></tr>';
    return;
  }

  tagihanTbody.innerHTML = rows
    .map((t) => {
      const nomorKamar = t.kamar?.nomor_kamar || "-";
      const buktiLink = t.bukti_bayar_url
        ? `<a href="${escapeHtml(t.bukti_bayar_url)}" target="_blank" rel="noopener noreferrer">Lihat Bukti</a>`
        : '<span style="color: var(--text-muted);">Belum ada</span>';

      const aksiHtml =
        t.status_bayar === "lunas"
          ? '<span style="color: var(--success); font-weight: 600;">Terverifikasi Lunas</span>'
          : `<div style="display: flex; gap: 0.35rem; align-items: center; flex-wrap: wrap; min-width: 240px;">
               <input
                 type="url"
                 id="bukti-input-${t.id}"
                 placeholder="Link bukti transfer (https://...)"
                 value="${escapeHtml(t.bukti_bayar_url || "")}"
                 style="padding: 0.35rem 0.55rem; font-size: 0.82rem; flex: 1; min-width: 145px;"
               />
               <button type="button" class="btn btn-outline btn-sm btn-contoh-bukti" data-target="bukti-input-${t.id}" title="Isi contoh link bukti transfer">
                 Contoh
               </button>
               <button type="button" class="btn btn-primary btn-sm btn-kirim-bukti" data-id="${t.id}">
                 Kirim
               </button>
             </div>`;

      return `
        <tr>
          <td>
            <strong>${escapeHtml(t.periode_bulan)}</strong><br />
            <span style="font-size: 0.8rem; color: var(--text-muted);">
              Jatuh tempo: ${formatTanggal(t.jatuh_tempo)}
            </span>
          </td>
          <td>Kamar ${escapeHtml(nomorKamar)}</td>
          <td>${formatRupiah(t.nominal)}</td>
          <td>
            <span class="badge badge-${escapeHtml(t.status_bayar)}">
              ${escapeHtml(labelStatusBayar(t.status_bayar))}
            </span>
          </td>
          <td>${buktiLink}</td>
          <td>${aksiHtml}</td>
        </tr>
      `;
    })
    .join("");

  document.querySelectorAll(".btn-contoh-bukti").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const inputEl = document.getElementById(targetId);
      if (inputEl) {
        inputEl.value =
          "https://placehold.co/600x400/png?text=Bukti+Transfer+Kost";
      }
    });
  });

  document.querySelectorAll(".btn-kirim-bukti").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idTagihan = btn.getAttribute("data-id");
      const inputEl = document.getElementById(`bukti-input-${idTagihan}`);
      const urlBukti = inputEl ? inputEl.value.trim() : "";

      if (!urlBukti) {
        showAlert("Masukkan link bukti pembayaran terlebih dahulu.", "error");
        return;
      }

      btn.disabled = true;
      btn.textContent = "...";

      const { error: updateError } = await supabase
        .from("tagihan")
        .update({
          bukti_bayar_url: urlBukti,
          status_bayar: "menunggu_verifikasi",
          tanggal_bayar: new Date().toISOString(),
        })
        .eq("id", idTagihan)
        .eq("penghuni_id", user.id);

      btn.disabled = false;
      btn.textContent = "Kirim";

      if (updateError) {
        showAlert(
          "Gagal mengirim bukti bayar: " + updateError.message,
          "error",
        );
        return;
      }

      showAlert(
        "Bukti pembayaran terkirim dan menunggu verifikasi Pengelola Kost.",
        "success",
      );
      await muatTagihan();
    });
  });
}

async function muatKeluhan() {
  const { data, error } = await supabase
    .from("keluhan")
    .select(
      "id, judul_keluhan, deskripsi, status_keluhan, dibuat_pada, kamar:kamar_id(nomor_kamar)",
    )
    .eq("pelapor_id", user.id)
    .order("dibuat_pada", { ascending: false });

  if (error) {
    keluhanTbody.innerHTML = `<tr><td colspan="5">Gagal memuat keluhan: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  const aktif = rows.filter((k) => k.status_keluhan !== "selesai").length;
  statKeluhanAktif.textContent = String(aktif);

  if (rows.length === 0) {
    keluhanTbody.innerHTML =
      '<tr><td colspan="5">Belum ada riwayat keluhan.</td></tr>';
    return;
  }

  keluhanTbody.innerHTML = rows
    .map(
      (k) => `
      <tr>
        <td>${formatTanggal(k.dibuat_pada)}</td>
        <td>Kamar ${escapeHtml(k.kamar?.nomor_kamar || "-")}</td>
        <td><strong>${escapeHtml(k.judul_keluhan)}</strong></td>
        <td>${escapeHtml(k.deskripsi || "-")}</td>
        <td><span class="badge badge-${escapeHtml(k.status_keluhan)}">${escapeHtml(k.status_keluhan)}</span></td>
      </tr>
    `,
    )
    .join("");
}

async function muatTipsKost() {
  if (!tipsKostList) return;

  const { data, error } = await supabase
    .from("tips_kost")
    .select(
      "id, judul, isi_tips, dibuat_pada, penulis:penulis_id(nama_lengkap)",
    )
    .order("dibuat_pada", { ascending: false });

  if (error) {
    tipsKostList.innerHTML = `<p style="color: var(--text-muted);">Gagal memuat tips kost: ${escapeHtml(error.message)}</p>`;
    return;
  }

  const rows = data || [];
  if (rows.length === 0) {
    tipsKostList.innerHTML =
      '<p style="color: var(--text-muted);">Belum ada tips kost terbaru dari pengelola.</p>';
    return;
  }

  tipsKostList.innerHTML = rows
    .map(
      (item) => `
      <article style="padding: 1rem; border: 1px solid var(--border, #e5e7eb); border-radius: 8px; background: var(--bg-subtle, #f9fafb);">
        <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; margin-bottom: 0.35rem;">
          <strong style="font-size: 1rem;">${escapeHtml(item.judul)}</strong>
          <span style="font-size: 0.78rem; color: var(--text-muted);">
            ${escapeHtml(item.penulis?.nama_lengkap || "Pengelola Kost")} • ${formatTanggal(item.dibuat_pada)}
          </span>
        </div>
        <p style="margin: 0; font-size: 0.92rem; line-height: 1.5;">${escapeHtml(item.isi_tips)}</p>
      </article>
    `,
    )
    .join("");
}

keluhanForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const kamar_id = Number(keluhanKamarSelect.value);
  const judul_keluhan = document.getElementById("keluhan-judul").value.trim();
  const deskripsi = document.getElementById("keluhan-deskripsi").value.trim();

  if (!kamar_id) {
    showAlert("Pilih kamar yang mengalami keluhan.", "error");
    return;
  }

  keluhanSubmitBtn.disabled = true;
  keluhanSubmitBtn.textContent = "Mengirim...";

  const { error } = await supabase.from("keluhan").insert({
    kamar_id,
    pelapor_id: user.id,
    judul_keluhan,
    deskripsi: deskripsi || null,
    status_keluhan: "baru",
  });

  keluhanSubmitBtn.disabled = false;
  keluhanSubmitBtn.textContent = "Kirim Keluhan";

  if (error) {
    showAlert("Gagal mengirim keluhan: " + error.message, "error");
    return;
  }

  keluhanForm.reset();
  await muatKamarPenghuni();
  showAlert("Keluhan berhasil dikirim.", "success");
  await muatKeluhan();
});

if (user) {
  navUserName.textContent = user.nama_lengkap;
  await Promise.all([
    muatKamarPenghuni(),
    muatTagihan(),
    muatKeluhan(),
    muatTipsKost(),
  ]);
}
