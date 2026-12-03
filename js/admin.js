import { supabase, requireRole } from "./config.js";

const user = await requireRole(["super_admin"]);

const navUserName = document.getElementById("nav-user-name");
const logoutBtn = document.getElementById("logout-btn");
const pageAlert = document.getElementById("page-alert");

const statKamarDihuni = document.getElementById("stat-kamar-dihuni");
const statKamarKosong = document.getElementById("stat-kamar-kosong");
const statSudahBayar = document.getElementById("stat-sudah-bayar");
const statBelumBayar = document.getElementById("stat-belum-bayar");
const statPerluDiperbaiki = document.getElementById("stat-perlu-diperbaiki");
const statTotalPendapatan = document.getElementById("stat-total-pendapatan");

const perbaikanTbody = document.getElementById("admin-perbaikan-tbody");
const tagihanTbody = document.getElementById("admin-tagihan-tbody");
const kamarTbody = document.getElementById("admin-kamar-tbody");
const profilTbody = document.getElementById("admin-profil-tbody");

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

function formatNamaKamar(nomorKamar = "") {
  const bersih = String(nomorKamar || "")
    .replace(/^kamar\s+/i, "")
    .trim();
  return bersih ? `Kamar ${bersih}` : "-";
}

function labelStatusBayar(status) {
  if (status === "lunas") return "Lunas";
  if (status === "menunggu_verifikasi") return "Menunggu Verifikasi";
  return "Menunggu Pembayaran";
}

function labelPeran(peran) {
  if (peran === "super_admin") return "Super Admin";
  if (peran === "penjaga") return "Pengelola Kost";
  return "Penghuni";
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

async function muatRingkasanDanPerbaikan() {
  const [kamarRes, tagihanRes, keluhanRes] = await Promise.all([
    supabase
      .from("kamar")
      .select(
        "id, nomor_kamar, tipe_kamar, ukuran_kamar, harga_bulanan, status_kamar, penghuni:penghuni_id(nama_lengkap)",
      )
      .order("nomor_kamar", { ascending: true }),
    supabase
      .from("tagihan")
      .select(
        "id, periode_bulan, jatuh_tempo, nominal, status_bayar, kamar:kamar_id(nomor_kamar), penghuni:penghuni_id(nama_lengkap)",
      )
      .order("id", { ascending: false }),
    supabase
      .from("keluhan")
      .select(
        "id, judul_keluhan, deskripsi, status_keluhan, kamar:kamar_id(nomor_kamar), pelapor:pelapor_id(nama_lengkap)",
      )
      .order("dibuat_pada", { ascending: false }),
  ]);

  if (kamarRes.error) {
    showAlert("Gagal memuat data kamar: " + kamarRes.error.message, "error");
    return;
  }

  const kamarRows = kamarRes.data || [];
  const tagihanRows = tagihanRes.data || [];
  const keluhanRows = keluhanRes.data || [];

  // 1. Kamar Dihuni & Kamar Kosong
  const kamarDihuni = kamarRows.filter(
    (k) => k.status_kamar === "terisi" || Boolean(k.penghuni?.nama_lengkap),
  );
  const kamarKosong = kamarRows.filter(
    (k) => k.status_kamar === "kosong" && !k.penghuni?.nama_lengkap,
  );

  statKamarDihuni.textContent = String(kamarDihuni.length);
  statKamarKosong.textContent = String(kamarKosong.length);

  // 2. Sudah Bayar, Belum Bayar & Total Pendapatan
  const lunasRows = tagihanRows.filter((t) => t.status_bayar === "lunas");
  const belumLunasRows = tagihanRows.filter((t) => t.status_bayar !== "lunas");
  const totalPendapatan = lunasRows.reduce(
    (sum, t) => sum + Number(t.nominal || 0),
    0,
  );

  statSudahBayar.textContent = String(lunasRows.length);
  statBelumBayar.textContent = String(belumLunasRows.length);
  statTotalPendapatan.textContent = formatRupiah(totalPendapatan);

  // 3. Tarik SEMUA item perbaikan (baik yang sudah selesai maupun yang belum)
  const itemPerbaikan = [];

  keluhanRows.forEach((k) => {
    itemPerbaikan.push({
      sumber: "Keluhan Penghuni",
      kamar: formatNamaKamar(k.kamar?.nomor_kamar),
      detail: `${k.judul_keluhan}${k.deskripsi ? ` — ${k.deskripsi}` : ""}`,
      catatan: `Pelapor: ${k.pelapor?.nama_lengkap || "-"}`,
      status: k.status_keluhan,
      sudahSelesai: k.status_keluhan === "selesai",
    });
  });

  kamarRows
    .filter((k) => k.status_kamar === "perbaikan")
    .forEach((k) => {
      itemPerbaikan.push({
        sumber: "Status Kamar",
        kamar: formatNamaKamar(k.nomor_kamar),
        detail: `${formatNamaKamar(k.nomor_kamar)} (${k.tipe_kamar}) ditandai dalam perbaikan`,
        catatan: k.penghuni?.nama_lengkap
          ? `Penghuni: ${k.penghuni.nama_lengkap}`
          : "Kamar kosong",
        status: "perbaikan",
        sudahSelesai: false,
      });
    });

  const jumlahBelumSelesai = itemPerbaikan.filter(
    (item) => !item.sudahSelesai,
  ).length;
  statPerluDiperbaiki.textContent = String(jumlahBelumSelesai);

  if (itemPerbaikan.length === 0) {
    perbaikanTbody.innerHTML =
      '<tr><td colspan="5">Belum ada data perbaikan maupun item yang perlu diperbaiki.</td></tr>';
  } else {
    perbaikanTbody.innerHTML = itemPerbaikan
      .map(
        (item) => `
        <tr>
          <td><strong>${escapeHtml(item.sumber)}</strong></td>
          <td>${escapeHtml(item.kamar)}</td>
          <td>${escapeHtml(item.detail)}</td>
          <td>${escapeHtml(item.catatan)}</td>
          <td><span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span></td>
        </tr>
      `,
      )
      .join("");
  }

  // 4. Rekap Tagihan
  if (tagihanRows.length === 0) {
    tagihanTbody.innerHTML =
      '<tr><td colspan="5">Belum ada data tagihan.</td></tr>';
  } else {
    tagihanTbody.innerHTML = tagihanRows
      .map(
        (t) => `
        <tr>
          <td>
            <strong>${escapeHtml(t.periode_bulan)}</strong><br />
            <span style="font-size: 0.8rem; color: var(--text-muted);">
              Jatuh tempo: ${formatTanggal(t.jatuh_tempo)}
            </span>
          </td>
          <td>${escapeHtml(formatNamaKamar(t.kamar?.nomor_kamar))}</td>
          <td>${escapeHtml(t.penghuni?.nama_lengkap || "-")}</td>
          <td>${formatRupiah(t.nominal)}</td>
          <td>
            <span class="badge badge-${escapeHtml(t.status_bayar)}">
              ${escapeHtml(labelStatusBayar(t.status_bayar))}
            </span>
          </td>
        </tr>
      `,
      )
      .join("");
  }

  // 5. Rekap Kamar
  if (kamarRows.length === 0) {
    kamarTbody.innerHTML =
      '<tr><td colspan="5">Belum ada data kamar.</td></tr>';
  } else {
    kamarTbody.innerHTML = kamarRows
      .map(
        (k) => `
        <tr>
          <td><strong>${escapeHtml(formatNamaKamar(k.nomor_kamar))}</strong></td>
          <td>${escapeHtml(k.tipe_kamar)} (${escapeHtml(k.ukuran_kamar || "-")})</td>
          <td>${formatRupiah(k.harga_bulanan)}</td>
          <td>${escapeHtml(k.penghuni?.nama_lengkap || "-")}</td>
          <td><span class="badge badge-${escapeHtml(k.status_kamar)}">${escapeHtml(k.status_kamar)}</span></td>
        </tr>
      `,
      )
      .join("");
  }
}

async function muatProfilPengguna() {
  const { data, error } = await supabase
    .from("profil")
    .select("id, nama_lengkap, no_hp, peran")
    .order("nama_lengkap", { ascending: true });

  if (error) {
    profilTbody.innerHTML = `<tr><td colspan="4">Gagal memuat pengguna: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  if (rows.length === 0) {
    profilTbody.innerHTML =
      '<tr><td colspan="4">Belum ada pengguna terdaftar.</td></tr>';
    return;
  }

  profilTbody.innerHTML = rows
    .map(
      (p) => `
      <tr>
        <td><strong>${escapeHtml(p.nama_lengkap)}</strong></td>
        <td>${escapeHtml(p.no_hp || "-")}</td>
        <td><span class="badge badge-info">${escapeHtml(labelPeran(p.peran))}</span></td>
        <td>
          <select class="select-peran-user" data-id="${p.id}" style="padding: 0.35rem 0.55rem; font-size: 0.85rem;">
            <option value="penghuni" ${p.peran === "penghuni" ? "selected" : ""}>Penghuni</option>
            <option value="penjaga" ${p.peran === "penjaga" ? "selected" : ""}>Pengelola Kost</option>
            <option value="super_admin" ${p.peran === "super_admin" ? "selected" : ""}>Super Admin</option>
          </select>
        </td>
      </tr>
    `,
    )
    .join("");

  document.querySelectorAll(".select-peran-user").forEach((selectEl) => {
    selectEl.addEventListener("change", async () => {
      const targetId = selectEl.getAttribute("data-id");
      const peranBaru = selectEl.value;

      const { error: updateError } = await supabase
        .from("profil")
        .update({ peran: peranBaru })
        .eq("id", targetId);

      if (updateError) {
        showAlert("Gagal memperbarui peran: " + updateError.message, "error");
        return;
      }

      showAlert(
        `Peran pengguna diperbarui menjadi ${labelPeran(peranBaru)}.`,
        "success",
      );
      await muatProfilPengguna();
    });
  });
}

if (user) {
  navUserName.textContent = user.nama_lengkap;
  await Promise.all([muatRingkasanDanPerbaikan(), muatProfilPengguna()]);
}
