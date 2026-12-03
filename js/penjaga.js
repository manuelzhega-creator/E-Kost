import { supabase, requireRole } from "./config.js";

const user = await requireRole(["penjaga", "super_admin"]);

const navUserName = document.getElementById("nav-user-name");
const logoutBtn = document.getElementById("logout-btn");
const pageAlert = document.getElementById("page-alert");

const statTotalKamar = document.getElementById("stat-total-kamar");
const statMenungguBayar = document.getElementById("stat-menunggu-bayar");
const statKeluhanBaru = document.getElementById("stat-keluhan-baru");
const statKeluhanProses = document.getElementById("stat-keluhan-proses");

const formUploadKamar = document.getElementById("form-upload-kamar");
const btnUploadKamar = document.getElementById("btn-upload-kamar");
const kamarTbody = document.getElementById("penjaga-kamar-tbody");

const formBuatTagihan = document.getElementById("form-buat-tagihan");
const tagihanKamarSelect = document.getElementById("tagihan-kamar");
const tagihanPeriodeInput = document.getElementById("tagihan-periode");
const tagihanJatuhTempoInput = document.getElementById("tagihan-jatuh-tempo");
const tagihanNominalInput = document.getElementById("tagihan-nominal");
const tagihanStatusAwalSelect = document.getElementById("tagihan-status-awal");
const btnSimpanTagihan = document.getElementById("btn-simpan-tagihan");

const tagihanTbody = document.getElementById("penjaga-tagihan-tbody");
const keluhanTbody = document.getElementById("penjaga-keluhan-tbody");

const tipsForm = document.getElementById("tips-form");
const tipsJudulInput = document.getElementById("tips-judul");
const tipsIsiInput = document.getElementById("tips-isi");
const tipsSubmitBtn = document.getElementById("tips-submit-btn");
const tipsTbody = document.getElementById("penjaga-tips-tbody");

const globalSearchInput = document.getElementById("global-search-penghuni");
const clearGlobalSearchBtn = document.getElementById("clear-global-search");
const searchKamarInput = document.getElementById("search-penghuni-kamar");
const searchTagihanInput = document.getElementById("search-penghuni-tagihan");
const hasilPencarianStrip = document.getElementById("hasil-pencarian-penghuni");
const daftarNamaDitemukan = document.getElementById("daftar-nama-ditemukan");
const resetPencarianBtn = document.getElementById("reset-pencarian-btn");

let daftarProfil = [];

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
  const bersih = String(nomorKamar || "").trim();
  if (!bersih) return "-";
  return /^kamar\b/i.test(bersih) ? bersih : `Kamar ${bersih}`;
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

function ambilNamaTampilPadaBaris(row, kolomNamaIndex) {
  const cell = row.cells[kolomNamaIndex];
  const nama = cell ? cell.textContent.trim() : "";
  if (!nama || nama === "-" || nama.toLowerCase() === "belum ada") return "";
  return nama;
}

function saringBarisTabel(
  tbody,
  keyword,
  colSpan,
  labelKosong,
  kolomNamaIndex = null,
) {
  if (!tbody) return [];

  const q = String(keyword || "")
    .trim()
    .toLowerCase();
  const barisKosongLama = tbody.querySelector("tr.search-empty-row");
  if (barisKosongLama) barisKosongLama.remove();

  const semuaBaris = Array.from(tbody.querySelectorAll("tr"));
  const barisData = semuaBaris.filter(
    (row) => !(row.cells.length === 1 && row.cells[0].hasAttribute("colspan")),
  );

  if (barisData.length === 0) return [];

  let jumlahTampil = 0;
  const namaCocok = [];

  barisData.forEach((row) => {
    const teksBaris =
      kolomNamaIndex !== null
        ? ambilNamaTampilPadaBaris(row, kolomNamaIndex)
        : row.textContent.trim();

    const cocok = !q || teksBaris.toLowerCase().includes(q);
    row.style.display = cocok ? "" : "none";

    if (cocok) {
      jumlahTampil++;
      if (q && kolomNamaIndex !== null) {
        const nama = ambilNamaTampilPadaBaris(row, kolomNamaIndex);
        if (nama && !namaCocok.includes(nama)) namaCocok.push(nama);
      }
    }
  });

  if (q && jumlahTampil === 0) {
    const tr = document.createElement("tr");
    tr.className = "search-empty-row";
    tr.innerHTML = `<td colspan="${colSpan}" style="text-align: center; color: var(--ink-muted);">Tidak ada ${labelKosong} dengan nama "<strong>${escapeHtml(keyword.trim())}</strong>".</td>`;
    tbody.appendChild(tr);
  }

  return namaCocok;
}

function perbaruiRingkasanNamaDitemukan(kataKunci, kumpulanNama) {
  if (!hasilPencarianStrip || !daftarNamaDitemukan) return;

  const q = String(kataKunci || "").trim();
  if (!q) {
    hasilPencarianStrip.classList.remove("show");
    daftarNamaDitemukan.innerHTML = "";
    return;
  }

  const unik = Array.from(new Set(kumpulanNama));
  hasilPencarianStrip.classList.add("show");

  if (unik.length === 0) {
    daftarNamaDitemukan.innerHTML = `<span>Nama penghuni "<strong>${escapeHtml(q)}</strong>" tidak ditemukan.</span>`;
    return;
  }

  const pills = unik
    .map((nama) => `<span class="search-name-pill">${escapeHtml(nama)}</span>`)
    .join("");

  daftarNamaDitemukan.innerHTML = `<span>Penghuni ditemukan (${unik.length}):</span> ${pills}`;
}

function terapkanFilterPenghuni() {
  const kataGlobal = globalSearchInput ? globalSearchInput.value : "";
  const kataKamar =
    searchKamarInput && searchKamarInput.value.trim()
      ? searchKamarInput.value
      : kataGlobal;
  const kataTagihan =
    searchTagihanInput && searchTagihanInput.value.trim()
      ? searchTagihanInput.value
      : kataGlobal;

  const namaKamar = saringBarisTabel(kamarTbody, kataKamar, 7, "data kamar", 3);
  const namaTagihan = saringBarisTabel(
    tagihanTbody,
    kataTagihan,
    8,
    "data tagihan",
    2,
  );
  const namaKeluhan = saringBarisTabel(
    keluhanTbody,
    kataGlobal,
    6,
    "data keluhan",
    2,
  );

  if (clearGlobalSearchBtn) {
    clearGlobalSearchBtn.classList.toggle("show", kataGlobal.trim().length > 0);
  }

  perbaruiRingkasanNamaDitemukan(kataGlobal, [
    ...namaKamar,
    ...namaTagihan,
    ...namaKeluhan,
  ]);
}

function resetSemuaPencarian(fokusInput = false) {
  if (globalSearchInput) {
    globalSearchInput.value = "";
    if (fokusInput) globalSearchInput.focus();
  }
  if (searchKamarInput) searchKamarInput.value = "";
  if (searchTagihanInput) searchTagihanInput.value = "";
  terapkanFilterPenghuni();
}

globalSearchInput?.addEventListener("input", (e) => {
  const nilai = e.target.value;
  if (searchKamarInput) searchKamarInput.value = nilai;
  if (searchTagihanInput) searchTagihanInput.value = nilai;
  terapkanFilterPenghuni();
});

clearGlobalSearchBtn?.addEventListener("click", () =>
  resetSemuaPencarian(true),
);
resetPencarianBtn?.addEventListener("click", () => resetSemuaPencarian(false));

searchKamarInput?.addEventListener("input", (e) => {
  saringBarisTabel(kamarTbody, e.target.value, 7, "data kamar", 3);
});

searchTagihanInput?.addEventListener("input", (e) => {
  saringBarisTabel(tagihanTbody, e.target.value, 8, "data tagihan", 2);
});

logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  window.location.href = "../index.html";
});

function setDefaultJatuhTempoDariPeriode(periodeValue) {
  if (!periodeValue || !tagihanJatuhTempoInput) return;
  tagihanJatuhTempoInput.value = `${periodeValue}-10`;
}

tagihanPeriodeInput.addEventListener("change", () => {
  setDefaultJatuhTempoDariPeriode(tagihanPeriodeInput.value);
});

async function muatDaftarPenghuni() {
  const { data, error } = await supabase
    .from("profil")
    .select("id, nama_lengkap, peran")
    .order("nama_lengkap", { ascending: true });

  if (!error && data) {
    daftarProfil = data;
  }
}

async function muatKamarPenjaga() {
  await muatDaftarPenghuni();

  const { data, error } = await supabase
    .from("kamar")
    .select(
      `
      id,
      nomor_kamar,
      tipe_kamar,
      ukuran_kamar,
      fasilitas,
      rekomendasi,
      harga_bulanan,
      status_kamar,
      penghuni_id
    `,
    )
    .order("nomor_kamar", { ascending: true });

  if (error) {
    kamarTbody.innerHTML = `<tr><td colspan="7">Gagal memuat kamar: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  statTotalKamar.textContent = String(rows.length);

  const daftarPenghuni = daftarProfil.filter((p) => p.peran === "penghuni");

  if (rows.length === 0) {
    kamarTbody.innerHTML =
      '<tr><td colspan="7">Belum ada data kamar. Silakan upload kamar baru di atas.</td></tr>';
  } else {
    kamarTbody.innerHTML = rows
      .map((k) => {
        const penghuniAktif = daftarProfil.find((p) => p.id === k.penghuni_id);
        const opsiPenghuni = [
          `<option value="">-- Kosongkan Kamar --</option>`,
          ...daftarPenghuni.map(
            (p) =>
              `<option value="${p.id}" ${k.penghuni_id === p.id ? "selected" : ""}>${escapeHtml(
                p.nama_lengkap,
              )}</option>`,
          ),
        ].join("");

        return `
          <tr>
            <td>
              <strong>${escapeHtml(formatNamaKamar(k.nomor_kamar))}</strong><br />
              <span style="font-size: 0.85rem; color: var(--ink-muted);">${escapeHtml(k.tipe_kamar)}</span><br />
              <span style="font-size: 0.82rem; color: var(--ink-muted);">Ukuran: ${escapeHtml(k.ukuran_kamar || "-")}</span>
            </td>
            <td style="max-width: 280px;">
              <div style="font-size: 0.88rem;"><strong>Fasilitas:</strong> ${escapeHtml(k.fasilitas || "-")}</div>
              <div style="font-size: 0.82rem; color: var(--ink-muted); margin-top: 0.25rem;">
                <strong>Rekomendasi:</strong> ${escapeHtml(k.rekomendasi || "-")}
              </div>
            </td>
            <td><strong>${formatRupiah(k.harga_bulanan)}</strong></td>
            <td>${escapeHtml(penghuniAktif ? penghuniAktif.nama_lengkap : "Belum ada")}</td>
            <td>
              <span class="badge badge-${escapeHtml(k.status_kamar)}">${escapeHtml(k.status_kamar)}</span><br />
              <select class="select-status-kamar" data-id="${k.id}" style="margin-top: 0.35rem; padding: 0.28rem 0.45rem; font-size: 0.8rem;">
                <option value="kosong" ${k.status_kamar === "kosong" ? "selected" : ""}>kosong</option>
                <option value="terisi" ${k.status_kamar === "terisi" ? "selected" : ""}>terisi</option>
                <option value="perbaikan" ${k.status_kamar === "perbaikan" ? "selected" : ""}>perbaikan</option>
              </select>
            </td>
            <td>
              <select class="select-penghuni-kamar" data-id="${k.id}" style="padding: 0.35rem 0.5rem; font-size: 0.85rem;">
                ${opsiPenghuni}
              </select>
            </td>
            <td>
              <button
                type="button"
                class="btn btn-outline btn-sm btn-hapus-kamar"
                data-id="${k.id}"
                style="color: #dc2626; border-color: #fecaca;"
              >
                Hapus
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  const kamarTerisi = rows.filter((k) => k.penghuni_id);
  if (kamarTerisi.length === 0) {
    tagihanKamarSelect.innerHTML =
      '<option value="">Belum ada kamar yang ditempati penghuni</option>';
    tagihanNominalInput.value = "";
  } else {
    tagihanKamarSelect.innerHTML = kamarTerisi
      .map((k) => {
        const penghuni = daftarProfil.find((p) => p.id === k.penghuni_id);
        return `<option value="${k.id}" data-harga="${k.harga_bulanan}" data-penghuni="${k.penghuni_id}">
          ${escapeHtml(formatNamaKamar(k.nomor_kamar))} — ${escapeHtml(penghuni?.nama_lengkap || "Penghuni")}
        </option>`;
      })
      .join("");
    tagihanNominalInput.value = kamarTerisi[0].harga_bulanan;
  }

  document.querySelectorAll(".select-penghuni-kamar").forEach((selectEl) => {
    selectEl.addEventListener("change", async () => {
      const kamarId = Number(selectEl.getAttribute("data-id"));
      const penghuniId = selectEl.value || null;
      const statusBaru = penghuniId ? "terisi" : "kosong";

      const { error: updateError } = await supabase
        .from("kamar")
        .update({
          penghuni_id: penghuniId,
          status_kamar: statusBaru,
          diperbarui_pada: new Date().toISOString(),
        })
        .eq("id", kamarId);

      if (updateError) {
        showAlert(
          "Gagal memperbarui penghuni kamar: " + updateError.message,
          "error",
        );
        return;
      }

      showAlert("Penempatan penghuni kamar berhasil diperbarui.", "success");
      await muatKamarPenjaga();
    });
  });

  document.querySelectorAll(".select-status-kamar").forEach((selectEl) => {
    selectEl.addEventListener("change", async () => {
      const idKamar = Number(selectEl.getAttribute("data-id"));
      const statusKamar = selectEl.value;

      const { error: updateError } = await supabase
        .from("kamar")
        .update({
          status_kamar: statusKamar,
          diperbarui_pada: new Date().toISOString(),
        })
        .eq("id", idKamar);

      if (updateError) {
        showAlert(
          "Gagal memperbarui status kamar: " + updateError.message,
          "error",
        );
        return;
      }

      showAlert(`Status kamar diperbarui menjadi "${statusKamar}".`, "success");
      await muatKamarPenjaga();
    });
  });

  document.querySelectorAll(".btn-hapus-kamar").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idKamar = Number(btn.getAttribute("data-id"));
      if (
        !confirm(
          "Hapus kamar ini? Data tagihan & keluhan terkait kamar ini juga akan terhapus.",
        )
      ) {
        return;
      }

      const { error: deleteError } = await supabase
        .from("kamar")
        .delete()
        .eq("id", idKamar);
      if (deleteError) {
        showAlert("Gagal menghapus kamar: " + deleteError.message, "error");
        return;
      }

      showAlert("Data kamar berhasil dihapus.", "success");
      await muatKamarPenjaga();
    });
  });

  terapkanFilterPenghuni();
}

formUploadKamar.addEventListener("submit", async (e) => {
  e.preventDefault();

  const nomor_kamar = document.getElementById("kamar-nomor").value.trim();
  const tipe_kamar = document.getElementById("kamar-tipe").value.trim();
  const ukuran_kamar = document.getElementById("kamar-ukuran").value.trim();
  const harga_bulanan = Number(document.getElementById("kamar-harga").value);
  const fasilitas = document.getElementById("kamar-fasilitas").value.trim();
  const rekomendasi = document.getElementById("kamar-rekomendasi").value.trim();

  btnUploadKamar.disabled = true;
  btnUploadKamar.textContent = "Mengupload...";

  const { error } = await supabase.from("kamar").insert({
    nomor_kamar,
    tipe_kamar,
    ukuran_kamar,
    fasilitas,
    rekomendasi: rekomendasi || null,
    harga_bulanan,
    status_kamar: "kosong",
  });

  btnUploadKamar.disabled = false;
  btnUploadKamar.textContent = "Upload Kamar";

  if (error) {
    showAlert("Gagal mengupload kamar: " + error.message, "error");
    return;
  }

  formUploadKamar.reset();
  showAlert(`${formatNamaKamar(nomor_kamar)} berhasil diupload.`, "success");
  await muatKamarPenjaga();
});

tagihanKamarSelect.addEventListener("change", () => {
  const selected = tagihanKamarSelect.options[tagihanKamarSelect.selectedIndex];
  const harga = selected?.getAttribute("data-harga");
  if (harga) tagihanNominalInput.value = harga;
});

formBuatTagihan.addEventListener("submit", async (e) => {
  e.preventDefault();

  const selected = tagihanKamarSelect.options[tagihanKamarSelect.selectedIndex];
  const kamar_id = Number(tagihanKamarSelect.value);
  const penghuni_id = selected?.getAttribute("data-penghuni");
  const periode_bulan = tagihanPeriodeInput.value;
  const jatuh_tempo = tagihanJatuhTempoInput.value;
  const nominal = Number(tagihanNominalInput.value);
  const status_bayar = tagihanStatusAwalSelect.value;

  if (!kamar_id || !penghuni_id) {
    showAlert("Pilih kamar yang sudah ditempati penghuni.", "error");
    return;
  }

  btnSimpanTagihan.disabled = true;
  btnSimpanTagihan.textContent = "Menerbitkan...";

  const payload = {
    kamar_id,
    penghuni_id,
    periode_bulan,
    jatuh_tempo: jatuh_tempo || null,
    nominal,
    status_bayar,
  };

  if (status_bayar === "lunas") {
    payload.diverifikasi_oleh = user.id;
    payload.tanggal_bayar = new Date().toISOString();
  }

  const { error } = await supabase.from("tagihan").insert(payload);

  btnSimpanTagihan.disabled = false;
  btnSimpanTagihan.textContent = "Terbitkan Tagihan";

  if (error) {
    showAlert("Gagal menerbitkan tagihan: " + error.message, "error");
    return;
  }

  showAlert(
    `Tagihan periode ${periode_bulan} diterbitkan dengan status "${labelStatusBayar(status_bayar)}".`,
    "success",
  );
  await muatTagihanPenjaga();
});

async function muatTagihanPenjaga() {
  const { data, error } = await supabase
    .from("tagihan")
    .select(
      `
      id,
      periode_bulan,
      jatuh_tempo,
      nominal,
      bukti_bayar_url,
      status_bayar,
      kamar:kamar_id(nomor_kamar),
      penghuni:penghuni_id(nama_lengkap, no_hp)
    `,
    )
    .order("id", { ascending: false });

  if (error) {
    tagihanTbody.innerHTML = `<tr><td colspan="8">Gagal memuat tagihan: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  const belumLunasCount = rows.filter((t) => t.status_bayar !== "lunas").length;
  statMenungguBayar.textContent = String(belumLunasCount);

  if (rows.length === 0) {
    tagihanTbody.innerHTML =
      '<tr><td colspan="8">Belum ada data tagihan.</td></tr>';
    return;
  }

  tagihanTbody.innerHTML = rows
    .map((t) => {
      const buktiLink = t.bukti_bayar_url
        ? `<a href="${escapeHtml(t.bukti_bayar_url)}" target="_blank" rel="noopener noreferrer">Lihat Bukti</a>`
        : '<span style="color: var(--ink-muted);">Belum dikirim</span>';

      return `
        <tr>
          <td>
            <strong>${escapeHtml(t.periode_bulan)}</strong><br />
            <span style="font-size: 0.8rem; color: var(--ink-muted);">
              Jatuh tempo: ${formatTanggal(t.jatuh_tempo)}
            </span>
          </td>
          <td>${escapeHtml(formatNamaKamar(t.kamar?.nomor_kamar))}</td>
          <td>${escapeHtml(t.penghuni?.nama_lengkap || "-")}</td>
          <td>${formatRupiah(t.nominal)}</td>
          <td>${buktiLink}</td>
          <td>
            <span class="badge badge-${escapeHtml(t.status_bayar)}">
              ${escapeHtml(labelStatusBayar(t.status_bayar))}
            </span>
          </td>
          <td>
            <select class="select-status-tagihan" data-id="${t.id}" style="padding: 0.35rem 0.5rem; font-size: 0.85rem;">
              <option value="belum_bayar" ${t.status_bayar === "belum_bayar" ? "selected" : ""}>Menunggu Pembayaran</option>
              <option value="menunggu_verifikasi" ${t.status_bayar === "menunggu_verifikasi" ? "selected" : ""}>Menunggu Verifikasi</option>
              <option value="lunas" ${t.status_bayar === "lunas" ? "selected" : ""}>Lunas</option>
            </select>
          </td>
          <td>
            <button
              type="button"
              class="btn btn-outline btn-sm btn-hapus-tagihan"
              data-id="${t.id}"
              style="color: #dc2626; border-color: #fecaca;"
            >
              Hapus
            </button>
          </td>
        </tr>
      `;
    })
    .join("");

  document.querySelectorAll(".select-status-tagihan").forEach((selectEl) => {
    selectEl.addEventListener("change", async () => {
      const idTagihan = selectEl.getAttribute("data-id");
      const statusBaru = selectEl.value;

      const updateData = { status_bayar: statusBaru };
      if (statusBaru === "lunas") {
        updateData.diverifikasi_oleh = user.id;
      }

      const { error: updateError } = await supabase
        .from("tagihan")
        .update(updateData)
        .eq("id", idTagihan);

      if (updateError) {
        showAlert(
          "Gagal memperbarui status pembayaran: " + updateError.message,
          "error",
        );
        return;
      }

      showAlert(
        `Status pembayaran diperbarui menjadi "${labelStatusBayar(statusBaru)}".`,
        "success",
      );
      await muatTagihanPenjaga();
    });
  });

  document.querySelectorAll(".btn-hapus-tagihan").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idTagihan = btn.getAttribute("data-id");
      if (!confirm("Hapus tagihan ini? Tindakan ini tidak bisa dibatalkan.")) {
        return;
      }

      btn.disabled = true;
      btn.textContent = "...";

      const { error: deleteError } = await supabase
        .from("tagihan")
        .delete()
        .eq("id", idTagihan);

      if (deleteError) {
        btn.disabled = false;
        btn.textContent = "Hapus";
        showAlert("Gagal menghapus tagihan: " + deleteError.message, "error");
        return;
      }

      showAlert("Tagihan berhasil dihapus.", "success");
      await muatTagihanPenjaga();
    });
  });

  terapkanFilterPenghuni();
}

async function muatKeluhanPenjaga() {
  const { data, error } = await supabase
    .from("keluhan")
    .select(
      `
      id,
      judul_keluhan,
      deskripsi,
      status_keluhan,
      dibuat_pada,
      kamar:kamar_id(nomor_kamar),
      pelapor:pelapor_id(nama_lengkap)
    `,
    )
    .order("dibuat_pada", { ascending: false });

  if (error) {
    keluhanTbody.innerHTML = `<tr><td colspan="6">Gagal memuat keluhan: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  statKeluhanBaru.textContent = String(
    rows.filter((k) => k.status_keluhan === "baru").length,
  );
  statKeluhanProses.textContent = String(
    rows.filter((k) => k.status_keluhan === "diproses").length,
  );

  if (rows.length === 0) {
    keluhanTbody.innerHTML =
      '<tr><td colspan="6">Belum ada keluhan dari penghuni.</td></tr>';
    return;
  }

  keluhanTbody.innerHTML = rows
    .map(
      (k) => `
      <tr>
        <td>${formatTanggal(k.dibuat_pada)}</td>
        <td>${escapeHtml(formatNamaKamar(k.kamar?.nomor_kamar))}</td>
        <td>${escapeHtml(k.pelapor?.nama_lengkap || "-")}</td>
        <td>
          <strong>${escapeHtml(k.judul_keluhan)}</strong><br />
          <span style="color: var(--ink-muted); font-size: 0.85rem;">${escapeHtml(k.deskripsi || "-")}</span>
        </td>
        <td><span class="badge badge-${escapeHtml(k.status_keluhan)}">${escapeHtml(k.status_keluhan)}</span></td>
        <td>
          <select class="select-status-keluhan" data-id="${k.id}" style="padding: 0.35rem 0.5rem; font-size: 0.85rem;">
            <option value="baru" ${k.status_keluhan === "baru" ? "selected" : ""}>baru</option>
            <option value="diproses" ${k.status_keluhan === "diproses" ? "selected" : ""}>diproses</option>
            <option value="selesai" ${k.status_keluhan === "selesai" ? "selected" : ""}>selesai</option>
          </select>
        </td>
      </tr>
    `,
    )
    .join("");

  document.querySelectorAll(".select-status-keluhan").forEach((selectEl) => {
    selectEl.addEventListener("change", async () => {
      const idKeluhan = selectEl.getAttribute("data-id");
      const statusBaru = selectEl.value;

      const { error: updateError } = await supabase
        .from("keluhan")
        .update({
          status_keluhan: statusBaru,
          penjaga_id: user.id,
        })
        .eq("id", idKeluhan);

      if (updateError) {
        showAlert(
          "Gagal memperbarui status keluhan: " + updateError.message,
          "error",
        );
        return;
      }

      showAlert(
        `Status keluhan diperbarui menjadi "${statusBaru}".`,
        "success",
      );
      await muatKeluhanPenjaga();
    });
  });

  terapkanFilterPenghuni();
}

async function muatTipsPenjaga() {
  if (!tipsTbody) return;

  const { data, error } = await supabase
    .from("tips_kost")
    .select(
      "id, judul, isi_tips, dibuat_pada, penulis:penulis_id(nama_lengkap)",
    )
    .order("dibuat_pada", { ascending: false });

  if (error) {
    tipsTbody.innerHTML = `<tr><td colspan="5">Gagal memuat tips kost: ${escapeHtml(error.message)}</td></tr>`;
    return;
  }

  const rows = data || [];
  if (rows.length === 0) {
    tipsTbody.innerHTML =
      '<tr><td colspan="5">Belum ada tips kost yang dipublikasikan.</td></tr>';
    return;
  }

  tipsTbody.innerHTML = rows
    .map(
      (item) => `
      <tr>
        <td>${formatTanggal(item.dibuat_pada)}</td>
        <td><strong>${escapeHtml(item.judul)}</strong></td>
        <td>${escapeHtml(item.isi_tips)}</td>
        <td>${escapeHtml(item.penulis?.nama_lengkap || "Pengelola Kost")}</td>
        <td>
          <button
            type="button"
            class="btn btn-outline btn-sm btn-hapus-tips"
            data-id="${item.id}"
            style="color: #dc2626; border-color: #fecaca;"
          >
            Hapus
          </button>
        </td>
      </tr>
    `,
    )
    .join("");

  document.querySelectorAll(".btn-hapus-tips").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const idTips = btn.getAttribute("data-id");
      const { error: delError } = await supabase
        .from("tips_kost")
        .delete()
        .eq("id", idTips);

      if (delError) {
        showAlert("Gagal menghapus tips: " + delError.message, "error");
        return;
      }

      showAlert("Tips kost berhasil dihapus.", "success");
      await muatTipsPenjaga();
    });
  });
}

if (tipsForm) {
  tipsForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const judul = tipsJudulInput.value.trim();
    const isi_tips = tipsIsiInput.value.trim();

    if (!judul || !isi_tips) return;

    tipsSubmitBtn.disabled = true;
    tipsSubmitBtn.textContent = "Mempublikasikan...";

    const { error } = await supabase.from("tips_kost").insert({
      judul,
      isi_tips,
      penulis_id: user.id,
    });

    tipsSubmitBtn.disabled = false;
    tipsSubmitBtn.textContent = "Publikasikan Tips";

    if (error) {
      showAlert("Gagal mempublikasikan tips: " + error.message, "error");
      return;
    }

    tipsForm.reset();
    showAlert("Tips kost berhasil dipublikasikan untuk penghuni.", "success");
    await muatTipsPenjaga();
  });
}

if (user) {
  navUserName.textContent = user.nama_lengkap;
  const now = new Date();
  const periodeDefault = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  tagihanPeriodeInput.value = periodeDefault;
  setDefaultJatuhTempoDariPeriode(periodeDefault);

  await Promise.all([
    muatKamarPenjaga(),
    muatTagihanPenjaga(),
    muatKeluhanPenjaga(),
    muatTipsPenjaga(),
  ]);
}
